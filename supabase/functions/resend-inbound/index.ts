import { createClient } from 'npm:@supabase/supabase-js@2'
import { getIntegrationSetting } from '../_shared/integration-settings.ts'
import { verifySvixSignature, isInfoRecipient, extractEmailAddress } from '../_shared/resend-inbound.ts'

const FORWARD_TO = 'tribaltechnexus@gmail.com'
const json=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{'Content-Type':'application/json'}})

Deno.serve(async(req)=>{
  if(req.method!=='POST')return json({error:'Method not allowed'},405)
  const payload=await req.text()
  const admin=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  let secret:string|null=null, apiKey:string|null=null, from:string|null=null
  try{
    secret=Deno.env.get('RESEND_WEBHOOK_SECRET')||await getIntegrationSetting(admin,'resend_webhook_secret')
    apiKey=Deno.env.get('RESEND_API_KEY')||await getIntegrationSetting(admin,'resend_api_key')
    from=await getIntegrationSetting(admin,'resend_from_email')
  }catch(e){console.error('settings load failed',String(e).slice(0,200))}
  if(!secret||!apiKey)return json({error:'Inbound forwarding not configured'},503)
  const ok=await verifySvixSignature({payload,id:req.headers.get('svix-id'),timestamp:req.headers.get('svix-timestamp'),signature:req.headers.get('svix-signature'),secret})
  if(!ok)return json({error:'Invalid signature'},401)
  let event:any; try{event=JSON.parse(payload)}catch{return json({error:'Bad JSON'},400)}
  if(event.type!=='email.received')return json({ok:true,ignored:event.type})
  const data=event.data||{}
  const recipients=data.to||data.received_for||[]
  if(!isInfoRecipient(recipients)&&!isInfoRecipient(data.received_for))return json({ok:true,ignored:'not info@'})
  const emailId=data.email_id; if(!emailId)return json({error:'Missing email_id'},400)
  // Fetch full message (webhook is metadata only)
  const getRes=await fetch(`https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}`,{headers:{Authorization:`Bearer ${apiKey}`}})
  if(!getRes.ok)return json({error:'Could not fetch received email'},502)
  const email=await getRes.json()
  const sender=email.from||data.from||'unknown sender'
  const subject=email.subject||data.subject||'(no subject)'
  const header=`Forwarded from info@go-mploy.com\nFrom: ${sender}\nTo: ${(Array.isArray(recipients)?recipients:[recipients]).join(', ')}\nSubject: ${subject}\n\n---\n\n`
  const text=header+(email.text||'(no plain-text body)')
  const html=email.html?`<p><em>Forwarded from info@go-mploy.com — From: ${String(sender).replace(/</g,'&lt;')}</em></p><hr/>${email.html}`:undefined
  // Attachments: forward content when reasonably sized
  const attachments:any[]=[]
  try{
    const listRes=await fetch(`https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}/attachments`,{headers:{Authorization:`Bearer ${apiKey}`}})
    if(listRes.ok){
      const list=await listRes.json()
      for(const att of (list.data||[]).slice(0,10)){
        if(att.download_url&&(!att.size||att.size<5_000_000)){
          const dl=await fetch(att.download_url)
          if(dl.ok){const buf=new Uint8Array(await dl.arrayBuffer());let bin='';for(const b of buf)bin+=String.fromCharCode(b);attachments.push({filename:att.filename||'attachment',content:btoa(bin)})}
        }
      }
    }
  }catch{/* attachments best-effort */}
  const sendRes=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json','Idempotency-Key':`inbound-${emailId}`},body:JSON.stringify({
    from:from||'M-Ploy <info@go-mploy.com>',
    to:[FORWARD_TO],
    reply_to:extractEmailAddress(String(sender)),
    subject:`[info@go-mploy.com] ${subject}`,
    text, ...(html?{html}:{}), ...(attachments.length?{attachments}:{}),
  })})
  if(!sendRes.ok){console.error('forward failed',sendRes.status,(await sendRes.text()).slice(0,300));return json({error:'Forward failed'},502)}
  return json({ok:true,forwarded:true})
})
