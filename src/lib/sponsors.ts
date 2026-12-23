
export const SPONSOR_PACKAGES=[
 {id:"training",name:"Tech Bootcamp Sponsor",price:"From KES 50,000",period:"per campaign",summary:"Sponsor a tech bootcamp cohort — coding, data, AI, cybersecurity or digital skills — for Kenyan youth.",features:["Named cohort sponsor: e.g. Coding / Data / AI / Cybersecurity / Digital Skills","Sponsored slots on Academy, Events & Sponsors pages","Link to your programme or careers page","Campaign dates agreed before launch"]},
 {id:"event",name:"Event Partner",price:"From KES 100,000",period:"per event",summary:"Partner on a workshop, career fair, webinar or employability event.",features:["Sponsored slot on Events & Sponsors pages","Named event partner placement","Registration / programme link","Post-event summary of placement dates"]},
 {id:"title",name:"Title Partner",price:"Custom quote",period:"per season",summary:"A larger training + events partnership built around your youth or hiring goals.",features:["Academy + Events + Sponsors placements","Co-branded training or event concept","Priority placement order","Custom reporting agreed in writing"]},
] as const;
export type SponsorPackageId=typeof SPONSOR_PACKAGES[number]["id"]|"custom";
export const SPONSOR_PLACEMENTS=["sponsors","academy","events","home"] as const;
export type SponsorPlacement=typeof SPONSOR_PLACEMENTS[number];
export interface SponsoredSlot{id:string;sponsor_name:string;logo_url:string|null;headline:string;description:string|null;cta_label:string|null;cta_url:string|null;placement:SponsorPlacement;package_tier:string;starts_at:string|null;ends_at:string|null;is_published:boolean;sort_order:number;created_at:string;updated_at:string}
export interface SponsorEnquiry{id:string;organisation:string;contact_name:string;email:string;phone:string|null;package_id:string;message:string;status:string;created_at:string}
export const isSlotLive=(s:Pick<SponsoredSlot,"is_published"|"starts_at"|"ends_at">,now=new Date())=>s.is_published&&(!s.starts_at||new Date(s.starts_at)<=now)&&(!s.ends_at||new Date(s.ends_at)>=now);
export const validHttpUrl=(v:string)=>{try{const u=new URL(v);return u.protocol==="https:"||u.protocol==="http:"}catch{return false}};
