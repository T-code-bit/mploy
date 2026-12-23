import { describe,it,expect } from 'vitest'
import { verifySvixSignature,isInfoRecipient } from '../../supabase/functions/_shared/resend-inbound'
describe('resend inbound',()=>{
  it('verifies svix signature and rejects tamper/stale',async()=>{
    const secret='whsec_'+btoa('test-secret-key-1234567890')
    const payload='{"type":"email.received"}', id='msg_1', ts='1700000000'
    const key=await crypto.subtle.importKey('raw',Uint8Array.from(atob(secret.slice(6)),c=>c.charCodeAt(0)),{name:'HMAC',hash:'SHA-256'},false,['sign'])
    const sig=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(`${id}.${ts}.${payload}`)))))
    expect(await verifySvixSignature({payload,id,timestamp:ts,signature:`v1,${sig}`,secret,nowSeconds:1700000000})).toBe(true)
    expect(await verifySvixSignature({payload:payload+'x',id,timestamp:ts,signature:`v1,${sig}`,secret,nowSeconds:1700000000})).toBe(false)
    expect(await verifySvixSignature({payload,id,timestamp:ts,signature:`v1,${sig}`,secret,nowSeconds:1700001000})).toBe(false)
  })
  it('matches info recipient only',()=>{
    expect(isInfoRecipient(['Info@go-mploy.com'])).toBe(true)
    expect(isInfoRecipient(['other@go-mploy.com'])).toBe(false)
  })
})
