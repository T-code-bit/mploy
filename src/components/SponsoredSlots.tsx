
import {useQuery} from "@tanstack/react-query";
import {ExternalLink} from "lucide-react";
import {Card} from "@/components/ui/card";
import {sponsorsDb,SLOT_COLUMNS} from "@/lib/sponsors-db";
import {isSlotLive,type SponsoredSlot,type SponsorPlacement} from "@/lib/sponsors";
export default function SponsoredSlots({placement,showEmpty=false}:{placement:SponsorPlacement;showEmpty?:boolean}){
 const {data=[]}=useQuery({queryKey:["sponsored-slots",placement],queryFn:async():Promise<SponsoredSlot[]>=>{
  const {data,error}=await sponsorsDb.from("sponsored_slots").select(SLOT_COLUMNS).eq("placement",placement).eq("is_published",true).order("sort_order");
  if(error) return []; return ((data??[]) as SponsoredSlot[]).filter(s=>isSlotLive(s));}});
 if(!data.length) return showEmpty?<Card className="p-8 text-center"><p className="font-display text-lg font-semibold">Sponsorship slots are open</p><p className="mt-2 text-sm text-muted-foreground">No sponsors are being claimed here yet. Your organisation could be the first to support tech bootcamps and events on M-Ploy.</p></Card>:null;
 return <section aria-label="Sponsored" className="grid gap-4 sm:grid-cols-2">{data.map(s=><Card key={s.id} className="p-6">
  <p className="text-[11px] font-bold uppercase tracking-widest text-primary">Sponsored</p>
  {s.logo_url&&<img src={s.logo_url} alt={`${s.sponsor_name} logo`} className="mt-3 h-12 max-w-[180px] object-contain" loading="lazy"/>}
  <h3 className="mt-3 font-display text-xl font-bold">{s.headline}</h3>
  <p className="mt-1 text-sm font-medium">{s.sponsor_name}</p>
  {s.description&&<p className="mt-2 text-sm text-muted-foreground">{s.description}</p>}
  {s.cta_url&&<a href={s.cta_url} target="_blank" rel="noopener noreferrer sponsored" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">{s.cta_label||"Learn more"}<ExternalLink className="h-4 w-4"/></a>}
 </Card>)}</section>;
}
