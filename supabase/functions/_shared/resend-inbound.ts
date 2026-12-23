const enc = new TextEncoder()
function b64ToBytes(s:string){const bin=atob(s);return Uint8Array.from(bin,c=>c.charCodeAt(0))}
function bytesToB64(b:Uint8Array){let s="";for(const x of b)s+=String.fromCharCode(x);return btoa(s)}
function timingSafeEqual(a:string,b:string){if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
export async function verifySvixSignature(opts:{payload:string;id:string|null;timestamp:string|null;signature:string|null;secret:string;nowSeconds?:number}):Promise<boolean>{
  const {payload,id,timestamp,signature,secret}=opts
  if(!id||!timestamp||!signature||!secret)return false
  const ts=Number(timestamp); if(!Number.isFinite(ts))return false
  const now=opts.nowSeconds??Math.floor(Date.now()/1000)
  if(Math.abs(now-ts)>300)return false
  const keyMaterial=secret.startsWith("whsec_")?secret.slice(6):secret
  let keyBytes:Uint8Array; try{keyBytes=b64ToBytes(keyMaterial)}catch{return false}
  const key=await crypto.subtle.importKey("raw",keyBytes,{name:"HMAC",hash:"SHA-256"},false,["sign"])
  const signed=await crypto.subtle.sign("HMAC",key,enc.encode(`${id}.${timestamp}.${payload}`))
  const expected=bytesToB64(new Uint8Array(signed))
  // header: space-separated v1,<sig> entries
  return signature.split(" ").some(part=>{const [v,sig]=part.split(",");return v==="v1"&&!!sig&&timingSafeEqual(sig,expected)})
}
export function isInfoRecipient(to:unknown):boolean{
  const list=Array.isArray(to)?to:[to]
  return list.some(v=>typeof v==="string"&&v.toLowerCase().includes("info@go-mploy.com"))
}
export function extractEmailAddress(v:string):string{
  const m=v.match(/<([^>]+)>/); return (m?m[1]:v).trim()
}
