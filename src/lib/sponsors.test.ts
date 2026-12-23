import {describe,it,expect} from "vitest";
import {SPONSOR_PACKAGES,isSlotLive,validHttpUrl} from "./sponsors";
describe("sponsors",()=>{
 it("packages are honest starting prices",()=>{expect(SPONSOR_PACKAGES).toHaveLength(3);expect(SPONSOR_PACKAGES[0].price).toContain("From")});
 it("slot live window",()=>{const now=new Date("2026-12-23T00:00:00Z");
  expect(isSlotLive({is_published:true,starts_at:null,ends_at:null},now)).toBe(true);
  expect(isSlotLive({is_published:false,starts_at:null,ends_at:null},now)).toBe(false);
  expect(isSlotLive({is_published:true,starts_at:"2027-01-01T00:00:00Z",ends_at:null},now)).toBe(false);});
 it("urls",()=>{expect(validHttpUrl("https://example.com")).toBe(true);expect(validHttpUrl("javascript:alert(1)")).toBe(false)});
});
