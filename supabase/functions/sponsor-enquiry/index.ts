import {createClient} from "jsr:@supabase/supabase-js@2";
import {getIntegrationSetting} from "../_shared/integration-settings.ts";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type"};
const json=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{...cors,"Content-Type":"application/json"}});
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response(null,{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 let b:any; try{b=await req.json()}catch{return json({error:"Invalid JSON"},400)}
 if(b.website)return json({ok:true}); // honeypot
 const organisation=String(b.organisation??"").trim(),contact=String(b.contact_name??"").trim(),
 email=String(b.email??"").trim().toLowerCase(),phone=String(b.phone??"").trim()||null,
 pkg=["training","event","title","custom"].includes(b.package_id)?b.package_id:"custom",
 message=String(b.message??"").trim();
 if(organisation.length<2||contact.length<2||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||message.length<10||message.length>3000)
  return json({error:"Please complete the required fields."},400);
 const admin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
 const{error}=await admin.from("sponsor_enquiries").insert({organisation,contact_name:contact,email,phone,package_id:pkg,message});
 if(error)return json({error:"Could not save enquiry"},500);
 let emailed=false;
 try{
  const[key,from]=await Promise.all([getIntegrationSetting(admin,"resend_api_key"),getIntegrationSetting(admin,"resend_from_email")]);
  if(key&&from){
   const r=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json"},
    body:JSON.stringify({from,to:["info@go-mploy.com"],reply_to:email,
     subject:`[Sponsorship] ${organisation} — ${pkg}`,
     text:`Organisation: ${organisation}\nContact: ${contact}\nEmail: ${email}\nPhone: ${phone??"-"}\nPackage: ${pkg}\n\n${message}`,
     html:`<h2>M-Ploy sponsorship enquiry</h2><p><b>${esc(organisation)}</b> (${esc(pkg)})</p><p>${esc(contact)} · ${esc(email)}${phone?` · ${esc(phone)}`:""}</p><p>${esc(message).replace(/\n/g,"<br>")}</p>`})});
   emailed=r.ok;
  }
 }catch{/* saved in admin even if email fails */}
 return json({ok:true,emailed});
});
