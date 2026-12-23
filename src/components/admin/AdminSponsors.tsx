import {useState} from "react";
import {useMutation,useQuery,useQueryClient} from "@tanstack/react-query";
import {toast} from "sonner";
import {Loader2,Plus,Trash2} from "lucide-react";
import {Button} from "@/components/ui/button"; import {Card} from "@/components/ui/card";
import {Input} from "@/components/ui/input"; import {Label} from "@/components/ui/label";
import {Textarea} from "@/components/ui/textarea"; import {Switch} from "@/components/ui/switch";
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from "@/components/ui/select";
import {sponsorsDb,SLOT_COLUMNS} from "@/lib/sponsors-db";
import {SPONSOR_PLACEMENTS,type SponsoredSlot,type SponsorEnquiry} from "@/lib/sponsors";
const empty={sponsor_name:"",logo_url:"",headline:"",description:"",cta_label:"Learn more",cta_url:"",placement:"sponsors",package_tier:"training",starts_at:"",ends_at:"",is_published:false,sort_order:0};
export default function AdminSponsors(){
 const qc=useQueryClient(); const [form,setForm]=useState<any>(empty); const [editing,setEditing]=useState<string|null>(null);
 const slots=useQuery({queryKey:["admin-sponsored-slots"],queryFn:async():Promise<SponsoredSlot[]>=>{const{data,error}=await sponsorsDb.from("sponsored_slots").select(SLOT_COLUMNS).order("sort_order");if(error)throw error;return data??[]}});
 const enquiries=useQuery({queryKey:["admin-sponsor-enquiries"],queryFn:async():Promise<SponsorEnquiry[]>=>{const{data,error}=await sponsorsDb.from("sponsor_enquiries").select("*").order("created_at",{ascending:false}).limit(200);if(error)throw error;return data??[]}});
 const save=useMutation({mutationFn:async()=>{const payload={...form,logo_url:form.logo_url||null,description:form.description||null,cta_url:form.cta_url||null,starts_at:form.starts_at?new Date(form.starts_at).toISOString():null,ends_at:form.ends_at?new Date(form.ends_at).toISOString():null,sort_order:Number(form.sort_order)||0};
   const q=editing?sponsorsDb.from("sponsored_slots").update(payload).eq("id",editing):sponsorsDb.from("sponsored_slots").insert(payload); const{error}=await q; if(error)throw error;},
  onSuccess:()=>{toast.success("Sponsored slot saved");setForm(empty);setEditing(null);qc.invalidateQueries({queryKey:["admin-sponsored-slots"]});qc.invalidateQueries({queryKey:["sponsored-slots"]});},
  onError:(e:any)=>toast.error(e?.message||"Save failed")});
 const del=useMutation({mutationFn:async(id:string)=>{const{error}=await sponsorsDb.from("sponsored_slots").delete().eq("id",id);if(error)throw error;},onSuccess:()=>qc.invalidateQueries({queryKey:["admin-sponsored-slots"]})});
 const status=useMutation({mutationFn:async({id,s}:{id:string;s:string})=>{const{error}=await sponsorsDb.from("sponsor_enquiries").update({status:s}).eq("id",id);if(error)throw error;},onSuccess:()=>qc.invalidateQueries({queryKey:["admin-sponsor-enquiries"]})});
 const set=(k:string,v:any)=>setForm((f:any)=>({...f,[k]:v}));
 return <div className="space-y-8"><div><h2 className="font-display text-2xl font-bold">Sponsors & Revenue</h2><p className="text-sm text-muted-foreground">Manage paid sponsored slots and enquiries from /sponsors. Only publish real, agreed sponsors.</p></div>
 <Card className="grid gap-4 p-5 sm:grid-cols-2">
  {[["sponsor_name","Sponsor name *"],["headline","Headline *"],["logo_url","Logo URL"],["cta_url","CTA URL"],["cta_label","CTA label"],["package_tier","Package tier"]].map(([k,l])=><div key={k}><Label>{l}</Label><Input value={form[k]} onChange={e=>set(k,e.target.value)}/></div>)}
  <div><Label>Placement</Label><Select value={form.placement} onValueChange={v=>set("placement",v)}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{SPONSOR_PLACEMENTS.map(p=><SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent></Select></div>
  <div><Label>Sort order</Label><Input type="number" value={form.sort_order} onChange={e=>set("sort_order",e.target.value)}/></div>
  <div><Label>Starts</Label><Input type="datetime-local" value={form.starts_at} onChange={e=>set("starts_at",e.target.value)}/></div>
  <div><Label>Ends</Label><Input type="datetime-local" value={form.ends_at} onChange={e=>set("ends_at",e.target.value)}/></div>
  <div className="sm:col-span-2"><Label>Description</Label><Textarea value={form.description} onChange={e=>set("description",e.target.value)}/></div>
  <label className="flex items-center gap-2 text-sm"><Switch checked={form.is_published} onCheckedChange={v=>set("is_published",v)}/>Published</label>
  <div className="flex gap-2"><Button disabled={save.isPending||!form.sponsor_name||!form.headline} onClick={()=>save.mutate()}>{save.isPending?<Loader2 className="mr-2 h-4 w-4 animate-spin"/>:<Plus className="mr-2 h-4 w-4"/>}{editing?"Save changes":"Add slot"}</Button>
  {editing&&<Button variant="outline" onClick={()=>{setEditing(null);setForm(empty)}}>Cancel</Button>}</div>
 </Card>
 <section className="space-y-3"><h3 className="font-display text-lg font-bold">Sponsored slots ({slots.data?.length??0})</h3>
  {slots.isLoading?<Loader2 className="animate-spin"/>:slots.isError?<p className="text-sm text-destructive">Slots unavailable — apply the sponsors migration.</p>:
  slots.data?.map(s=><Card key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-semibold">{s.sponsor_name} — {s.headline}</p><p className="text-sm text-muted-foreground">{s.placement} · {s.package_tier} · {s.is_published?"Published":"Draft"}</p></div>
   <div className="flex gap-2"><Button size="sm" variant="outline" onClick={()=>{setEditing(s.id);setForm({...s,logo_url:s.logo_url??"",description:s.description??"",cta_url:s.cta_url??"",starts_at:s.starts_at?.slice(0,16)??"",ends_at:s.ends_at?.slice(0,16)??""})}}>Edit</Button>
   <Button size="sm" variant="destructive" onClick={()=>del.mutate(s.id)}><Trash2 className="h-4 w-4"/></Button></div></Card>)}
 </section>
 <section className="space-y-3"><h3 className="font-display text-lg font-bold">Enquiries ({enquiries.data?.length??0})</h3>
  {enquiries.data?.map(e=><Card key={e.id} className="space-y-2 p-4"><div className="flex flex-wrap justify-between gap-2"><p className="font-semibold">{e.organisation} — {e.package_id}</p>
   <Select value={e.status} onValueChange={s=>status.mutate({id:e.id,s})}><SelectTrigger className="w-36"><SelectValue/></SelectTrigger><SelectContent>{["new","contacted","won","lost"].map(s=><SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></div>
   <p className="text-sm">{e.contact_name} · <a className="text-primary hover:underline" href={`mailto:${e.email}`}>{e.email}</a>{e.phone?` · ${e.phone}`:""}</p><p className="whitespace-pre-wrap text-sm text-muted-foreground">{e.message}</p></Card>)}
 </section></div>;
}
