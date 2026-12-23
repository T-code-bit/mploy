
import {useState} from "react";
import {Check,Mail,Send,Loader2,GraduationCap,CalendarDays,Handshake} from "lucide-react";
import {toast} from "sonner";
import Navbar from "@/components/Navbar"; import Footer from "@/components/Footer";
import SponsoredSlots from "@/components/SponsoredSlots";
import {Button} from "@/components/ui/button"; import {Card} from "@/components/ui/card";
import {Input} from "@/components/ui/input"; import {Textarea} from "@/components/ui/textarea"; import {Label} from "@/components/ui/label";
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from "@/components/ui/select";
import usePageTitle from "@/hooks/usePageTitle";
import {supabase} from "@/integrations/supabase/client";
import {SPONSOR_PACKAGES} from "@/lib/sponsors";
const Sponsors=()=>{
 usePageTitle("Sponsor Training & Events",{description:"Sponsor tech bootcamps — coding, data, AI, cybersecurity and digital-skills cohorts — plus employability events on M-Ploy. Packages for companies and organisations in Kenya.",path:"/sponsors"});
 const [form,setForm]=useState({organisation:"",contact_name:"",email:"",phone:"",package_id:"training",message:"",website:""});
 const [sending,setSending]=useState(false);
 const set=(k:string,v:string)=>setForm(f=>({...f,[k]:v}));
 const submit=async(e:React.FormEvent)=>{e.preventDefault();setSending(true);
  const {data,error}=await supabase.functions.invoke("sponsor-enquiry",{body:form});
  setSending(false);
  if(error||!data?.ok){toast.error("Could not send enquiry. Please email info@go-mploy.com.");return;}
  toast.success("Enquiry sent to info@go-mploy.com. We will reply to your email.");
  setForm({organisation:"",contact_name:"",email:"",phone:"",package_id:"training",message:"",website:""});};
 return <div className="min-h-screen bg-background"><Navbar/><main className="container mx-auto px-4 pb-16 pt-8">
  <section className="overflow-hidden rounded-3xl bg-gradient-primary px-6 py-12 text-primary-foreground sm:px-10">
   <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest"><Handshake className="h-4 w-4"/> Sponsor M-Ploy</p>
   <h1 className="mt-3 font-display text-4xl font-bold sm:text-5xl">Fund a tech bootcamp. Reach future hires.</h1>
   <p className="mt-3 max-w-2xl text-primary-foreground/90">Companies and organisations can sponsor tech bootcamp cohorts (coding, data, AI, cybersecurity, digital skills) and employability events — so job seekers learn free, and your brand is clearly shown as the sponsor. No fake logos, no invented reach: placements and dates are agreed in writing before launch.</p>
   <Button asChild variant="secondary" className="mt-6 rounded-xl"><a href="#enquiry">Start an enquiry</a></Button>
  </section>
  <section className="mt-10 grid gap-4 md:grid-cols-3">
   {[{icon:GraduationCap,t:"Tech bootcamps",d:"Coding, data, AI, cybersecurity and digital-skills cohorts."},{icon:CalendarDays,t:"Events",d:"Workshops, webinars and career events."},{icon:Handshake,t:"Trust",d:"Every paid placement is labelled Sponsored."}].map(x=><Card key={x.t} className="p-6"><x.icon className="h-6 w-6 text-primary"/><h2 className="mt-3 font-display text-lg font-bold">{x.t}</h2><p className="mt-1 text-sm text-muted-foreground">{x.d}</p></Card>)}
  </section>
  <h2 className="mb-5 mt-14 font-display text-3xl font-bold">Bootcamp tracks sponsors can fund</h2>
  <section className="flex flex-wrap gap-2">{["Coding","Data","AI","Cybersecurity","Digital Skills"].map(t=><span key={t} className="rounded-full bg-primary/10 px-4 py-2 text-sm font-semibold text-primary">{t} cohort</span>)}</section>
  <p className="mt-3 text-sm text-muted-foreground">Cohort size, schedule, venue/online format and curriculum are agreed with the sponsor before launch — nothing is announced until it is real and funded.</p>
  <h2 className="mb-5 mt-14 font-display text-3xl font-bold">Sponsorship packages</h2>
  <section className="grid gap-5 lg:grid-cols-3">{SPONSOR_PACKAGES.map(p=><Card key={p.id} className="flex flex-col p-6">
   <h3 className="font-display text-xl font-bold">{p.name}</h3><p className="mt-3 text-3xl font-bold">{p.price}</p><p className="text-sm text-muted-foreground">{p.period}</p>
   <p className="mt-3 text-sm text-muted-foreground">{p.summary}</p>
   <ul className="mt-4 flex-1 space-y-2">{p.features.map(f=><li key={f} className="flex gap-2 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary"/>{f}</li>)}</ul>
   <Button className="mt-6 rounded-xl" onClick={()=>{set("package_id",p.id);document.getElementById("enquiry")?.scrollIntoView({behavior:"smooth"});}}>Enquire about {p.name}</Button>
  </Card>)}</section>
  <p className="mt-4 text-sm text-muted-foreground">Prices are starting points for a written quote. Sponsorship does not buy job listings, candidate data, or guaranteed hires.</p>
  <h2 className="mb-5 mt-14 font-display text-3xl font-bold">Current sponsors</h2>
  <SponsoredSlots placement="sponsors" showEmpty/>
  <section id="enquiry" className="mt-14 grid gap-6 lg:grid-cols-5">
   <div className="lg:col-span-2"><h2 className="font-display text-3xl font-bold">Tell us your goal</h2>
   <p className="mt-3 text-muted-foreground">Send the enquiry and it lands at <a className="font-semibold text-primary hover:underline" href="mailto:info@go-mploy.com">info@go-mploy.com</a>, forwarded to the M-Ploy team inbox. Prefer email? Write to us directly.</p>
   <Button asChild variant="outline" className="mt-5 rounded-xl"><a href="mailto:info@go-mploy.com?subject=M-Ploy%20sponsorship%20enquiry"><Mail className="mr-2 h-4 w-4"/>info@go-mploy.com</a></Button></div>
   <Card className="p-6 lg:col-span-3"><form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
    <div><Label htmlFor="org">Organisation *</Label><Input id="org" required maxLength={160} value={form.organisation} onChange={e=>set("organisation",e.target.value)}/></div>
    <div><Label htmlFor="contact">Contact name *</Label><Input id="contact" required maxLength={120} value={form.contact_name} onChange={e=>set("contact_name",e.target.value)}/></div>
    <div><Label htmlFor="email">Work email *</Label><Input id="email" type="email" required maxLength={200} value={form.email} onChange={e=>set("email",e.target.value)}/></div>
    <div><Label htmlFor="phone">Phone / WhatsApp</Label><Input id="phone" maxLength={40} value={form.phone} onChange={e=>set("phone",e.target.value)}/></div>
    <div className="sm:col-span-2"><Label>Package</Label><Select value={form.package_id} onValueChange={v=>set("package_id",v)}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{SPONSOR_PACKAGES.map(p=><SelectItem key={p.id} value={p.id}>{p.name} — {p.price}</SelectItem>)}<SelectItem value="custom">Custom partnership</SelectItem></SelectContent></Select></div>
    <div className="sm:col-span-2"><Label htmlFor="msg">What would you like to sponsor? *</Label><Textarea id="msg" required minLength={10} maxLength={3000} rows={5} value={form.message} onChange={e=>set("message",e.target.value)} placeholder="Audience, timing, budget range, and what success looks like…"/></div>
    <input aria-hidden="true" tabIndex={-1} autoComplete="off" className="hidden" value={form.website} onChange={e=>set("website",e.target.value)}/>
    <Button disabled={sending} className="rounded-xl sm:col-span-2">{sending?<Loader2 className="mr-2 h-4 w-4 animate-spin"/>:<Send className="mr-2 h-4 w-4"/>}Send sponsorship enquiry</Button>
   </form></Card>
  </section>
 </main><Footer/></div>;
};
export default Sponsors;
