import { describe, expect, it } from "vitest";
import {
  ageTierLabel,
  approvalStatus,
  filterCatalogProducts,
  formatKes,
  normalizeWhatsAppNumber,
  showsKidSafeBadge,
  stockLabel,
  stockStatus,
  validateCoverFile,
  validateEnquiryMessage,
  validateListingInput,
  whatsappOrderUrl,
  type CatalogProduct,
} from "./marketplace";

const product = (overrides: Partial<CatalogProduct>): CatalogProduct => ({
  id: "p1",
  seller_id: "s1",
  title: "The Brave Little Seed",
  author: "Amina Otieno",
  description: "A story about growing up.",
  price_kes: 450,
  age_tier: "easy",
  format: "physical",
  cover_url: null,
  stock: 10,
  is_kids_safe: false,
  store_name: "Nairobi Kids Books",
  seller_city: "Nairobi",
  seller_bio: "",
  ...overrides,
});

describe("formatKes", () => {
  it("formats whole shillings with a thousands separator", () => {
    expect(formatKes(450)).toBe("KES 450");
    expect(formatKes(1250)).toBe("KES 1,250");
  });

  it("never renders NaN or a negative price", () => {
    expect(formatKes(null)).toBe("KES 0");
    expect(formatKes(undefined)).toBe("KES 0");
    expect(formatKes(-50)).toBe("KES 0");
  });
});

describe("stock status", () => {
  it("classifies out / low / in stock", () => {
    expect(stockStatus(0)).toBe("out_of_stock");
    expect(stockStatus(1)).toBe("low_stock");
    expect(stockStatus(3)).toBe("low_stock");
    expect(stockStatus(4)).toBe("in_stock");
  });

  it("labels low stock with the remaining count", () => {
    expect(stockLabel(0)).toBe("Out of stock");
    expect(stockLabel(2)).toContain("2");
    expect(stockLabel(20)).toBe("In stock");
  });
});

describe("kid-safe badge logic", () => {
  it("only admin-certified listings get the badge", () => {
    expect(showsKidSafeBadge({ is_kids_safe: true })).toBe(true);
    expect(showsKidSafeBadge({ is_kids_safe: false, requested_kids_safe: true })).toBe(false);
    expect(showsKidSafeBadge({})).toBe(false);
  });
});

describe("approval status", () => {
  it("prefers approval_status and falls back to is_approved", () => {
    expect(approvalStatus({ approval_status: "rejected", is_approved: false })).toBe("rejected");
    expect(approvalStatus({ approval_status: null, is_approved: true })).toBe("approved");
    expect(approvalStatus({ is_approved: false })).toBe("pending");
  });
});

describe("age tier labels", () => {
  it("maps tiers to brackets", () => {
    expect(ageTierLabel("easy")).toBe("Ages 4–8");
    expect(ageTierLabel("medium")).toBe("Ages 9–14");
    expect(ageTierLabel("hard")).toBe("Ages 15–18");
    expect(ageTierLabel("all")).toBe("All ages");
  });
});

describe("filterCatalogProducts", () => {
  const catalog = [
    product({ id: "a", title: "Seed Story", author: "Amina Otieno", age_tier: "easy", is_kids_safe: true }),
    product({ id: "b", title: "Space Explorers", author: "Brian Kiprop", age_tier: "medium", format: "digital_pdf", stock: 0 }),
    product({ id: "c", title: "Family Atlas", author: "Amina Otieno", age_tier: "all", format: "stationery" }),
  ];

  it("searches title and author case-insensitively", () => {
    expect(filterCatalogProducts(catalog, { query: "seed" }).map((p) => p.id)).toEqual(["a"]);
    expect(filterCatalogProducts(catalog, { query: "AMINA" }).map((p) => p.id)).toEqual(["a", "c"]);
    expect(filterCatalogProducts(catalog, { query: "no such book" })).toEqual([]);
  });

  it("age bracket filter includes all-ages books", () => {
    expect(filterCatalogProducts(catalog, { ageTier: "easy" }).map((p) => p.id)).toEqual(["a", "c"]);
    expect(filterCatalogProducts(catalog, { ageTier: "hard" }).map((p) => p.id)).toEqual(["c"]);
    expect(filterCatalogProducts(catalog, { ageTier: "any" })).toHaveLength(3);
  });

  it("filters by format, kid-safe and stock", () => {
    expect(filterCatalogProducts(catalog, { format: "digital_pdf" }).map((p) => p.id)).toEqual(["b"]);
    expect(filterCatalogProducts(catalog, { kidSafeOnly: true }).map((p) => p.id)).toEqual(["a"]);
    expect(filterCatalogProducts(catalog, { inStockOnly: true }).map((p) => p.id)).toEqual(["a", "c"]);
  });
});

describe("validation helpers", () => {
  it("validates cover type and size", () => {
    expect(validateCoverFile({ type: "image/png", size: 1000 })).toBeNull();
    expect(validateCoverFile({ type: "application/pdf", size: 1000 })).toMatch(/JPEG, PNG or WebP/);
    expect(validateCoverFile({ type: "image/jpeg", size: 3 * 1024 * 1024 })).toMatch(/2 MB/);
  });

  it("validates enquiry messages", () => {
    expect(validateEnquiryMessage("  Is this available in Kisumu? ")).toBeNull();
    expect(validateEnquiryMessage("   ")).not.toBeNull();
    expect(validateEnquiryMessage("x".repeat(1001))).not.toBeNull();
  });

  it("validates listing input", () => {
    const ok = {
      title: "Seed Story", author: "", description: "", priceKes: 450,
      ageTier: "easy", format: "physical", stock: 5, coverUrl: "",
    };
    expect(validateListingInput(ok)).toBeNull();
    expect(validateListingInput({ ...ok, priceKes: 0 })).toMatch(/Price/);
    expect(validateListingInput({ ...ok, coverUrl: "http://example.com/x.png" })).toMatch(/https/);
    expect(validateListingInput({ ...ok, ageTier: "toddler" })).toMatch(/age bracket/);
  });
});

describe("WhatsApp ordering opt-in", () => {
  it("normalises Kenyan and international numbers", () => {
    expect(normalizeWhatsAppNumber("0717 627 632")).toBe("254717627632");
    expect(normalizeWhatsAppNumber("+254 717 627632")).toBe("254717627632");
    expect(normalizeWhatsAppNumber("123")).toBeNull();
    expect(normalizeWhatsAppNumber(null)).toBeNull();
    expect(normalizeWhatsAppNumber("")).toBeNull();
  });

  it("returns no link when the seller has not opted in (no number)", () => {
    const base = { title: "The Agile Jobseeker", price_kes: 1000 };
    expect(whatsappOrderUrl({ ...base, seller_whatsapp_number: null })).toBeNull();
    expect(whatsappOrderUrl({ ...base, seller_whatsapp_number: undefined })).toBeNull();
    expect(whatsappOrderUrl({ ...base, seller_whatsapp_number: "bad" })).toBeNull();
  });

  it("builds a wa.me link naming the book and price when opted in", () => {
    const url = whatsappOrderUrl({
      title: "The Agile Jobseeker",
      price_kes: 1000,
      seller_whatsapp_number: "254717627632",
    });
    expect(url).toContain("https://wa.me/254717627632?text=");
    const text = decodeURIComponent(url!.split("text=")[1]);
    expect(text).toContain("The Agile Jobseeker");
    expect(text).toContain("KES 1,000");
    expect(text).toContain("M-Ploy");
  });
});
