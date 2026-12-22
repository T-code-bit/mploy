/**
 * Marketplace (Kids Hub book shop) — pure helpers and shared types.
 *
 * Schema notes (see supabase/migrations/20261221200000_marketplace.sql):
 * - `marketplace_products.age_tier` is the age bracket:
 *   easy = ages 4–8, medium = 9–14, hard = 15–18, all = all ages.
 * - `format` is the category: physical | digital_pdf | stationery.
 * - `price_kes` is whole Kenyan shillings (not minor units).
 * - A listing is only ever shown as kid-safe when an admin has set
 *   `is_kids_safe`; `requested_kids_safe` is the seller's unverified request.
 * - Seller phone numbers are private and never appear in catalog data,
 *   except a WhatsApp order number the seller explicitly opted in to
 *   publish (whatsapp_order_enabled, default off).
 */

export type AgeTier = "easy" | "medium" | "hard" | "all";
export type ProductFormat = "physical" | "digital_pdf" | "stationery";
export type ApprovalStatus = "pending" | "approved" | "rejected";
export type EnquiryStatus = "new" | "read" | "replied" | "closed";
export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

/** Disclosed future seller platform fee. Not charged during launch. */
export const FUTURE_SELLER_FEE_USD = 1;

/** Stock at or below this (but above zero) is shown as "Low stock". */
export const LOW_STOCK_THRESHOLD = 3;

export const COVER_BUCKET = "marketplace-covers";
export const COVER_MAX_BYTES = 2 * 1024 * 1024; // matches the bucket limit
export const COVER_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export const ENQUIRY_MAX_LENGTH = 1000;

export const AGE_TIER_OPTIONS: { value: AgeTier; label: string }[] = [
  { value: "easy", label: "Ages 4–8" },
  { value: "medium", label: "Ages 9–14" },
  { value: "hard", label: "Ages 15–18" },
  { value: "all", label: "All ages" },
];

export const FORMAT_OPTIONS: { value: ProductFormat; label: string }[] = [
  { value: "physical", label: "Physical book" },
  { value: "digital_pdf", label: "Digital PDF" },
  { value: "stationery", label: "Stationery" },
];

export interface CatalogProduct {
  id: string;
  seller_id: string;
  title: string;
  author: string;
  description: string;
  price_kes: number;
  age_tier: string;
  format: string;
  cover_url: string | null;
  stock: number;
  is_kids_safe: boolean;
  store_name: string;
  seller_city: string;
  seller_bio: string;
  seller_delivery_coverage?: string;
  /** Only present when the seller opted in to public WhatsApp ordering. */
  seller_whatsapp_number?: string | null;
  created_at?: string;
}

export interface SellerAccount {
  id: string;
  user_id: string;
  store_name: string;
  /** Private contact number — owner/admin only, never shown publicly. */
  public_phone: string;
  city: string;
  delivery_coverage: string;
  bio: string;
  status: string;
  launch_plan: string;
  future_fee_usd: number;
  fee_disclosure_accepted_at: string;
  is_active: boolean;
  /** Opt-in: publish whatsapp_order_number for WhatsApp ordering. Default off. */
  whatsapp_order_enabled: boolean;
  whatsapp_order_number: string | null;
  created_at: string;
  updated_at: string;
}

export interface MarketplaceProduct {
  id: string;
  seller_id: string;
  title: string;
  author: string;
  description: string;
  price_kes: number;
  age_tier: string;
  format: string;
  cover_url: string | null;
  stock: number;
  requested_kids_safe: boolean;
  is_kids_safe: boolean;
  is_approved: boolean;
  approval_status?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface MarketplaceEnquiry {
  id: string;
  product_id: string;
  seller_id: string;
  buyer_id: string;
  message: string;
  status: string;
  created_at: string;
  updated_at: string;
  /** Joined listing title when fetched with marketplace_products(title). */
  marketplace_products?: { title: string } | null;
}

/** Whole-shilling KES formatting, e.g. 1250 -> "KES 1,250". */
export const formatKes = (priceKes: number | string | null | undefined): string => {
  const value = Number(priceKes);
  const safe = Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
  return `KES ${safe.toLocaleString("en-KE")}`;
};

export const ageTierLabel = (ageTier: string | null | undefined): string =>
  AGE_TIER_OPTIONS.find((o) => o.value === ageTier)?.label ?? "All ages";

export const formatLabel = (format: string | null | undefined): string =>
  FORMAT_OPTIONS.find((o) => o.value === format)?.label ?? "Book";

export const stockStatus = (stock: number | null | undefined): StockStatus => {
  const value = Number(stock ?? 0);
  if (!Number.isFinite(value) || value <= 0) return "out_of_stock";
  if (value <= LOW_STOCK_THRESHOLD) return "low_stock";
  return "in_stock";
};

export const stockLabel = (stock: number | null | undefined): string => {
  switch (stockStatus(stock)) {
    case "out_of_stock":
      return "Out of stock";
    case "low_stock":
      return `Low stock — only ${Math.floor(Number(stock))} left`;
    default:
      return "In stock";
  }
};

/**
 * The Kid-Safe badge is an admin certification. A seller merely requesting
 * it (`requested_kids_safe`) must never surface as a badge.
 */
export const showsKidSafeBadge = (product: {
  is_kids_safe?: boolean | null;
  requested_kids_safe?: boolean | null;
}): boolean => product.is_kids_safe === true;

/** Normalises approval state, tolerating rows from before approval_status. */
export const approvalStatus = (product: {
  approval_status?: string | null;
  is_approved?: boolean | null;
}): ApprovalStatus => {
  if (
    product.approval_status === "pending" ||
    product.approval_status === "approved" ||
    product.approval_status === "rejected"
  ) {
    return product.approval_status;
  }
  return product.is_approved ? "approved" : "pending";
};

export const approvalLabel = (status: ApprovalStatus): string =>
  status === "approved"
    ? "Approved — live in the shop"
    : status === "rejected"
      ? "Rejected — not shown in the shop"
      : "Pending admin review";

export interface CatalogFilters {
  query?: string;
  /** "any" = no age filter. A specific bracket also matches "all ages" books. */
  ageTier?: AgeTier | "any";
  format?: ProductFormat | "any";
  kidSafeOnly?: boolean;
  inStockOnly?: boolean;
}

export const filterCatalogProducts = <T extends CatalogProduct>(
  products: T[],
  filters: CatalogFilters,
): T[] => {
  const query = (filters.query ?? "").trim().toLowerCase();
  return products.filter((p) => {
    if (query) {
      const haystack = [p.title, p.author, p.description, p.store_name]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    if (filters.ageTier && filters.ageTier !== "any") {
      // An "all ages" book is suitable for every bracket.
      if (p.age_tier !== filters.ageTier && p.age_tier !== "all") return false;
    }
    if (filters.format && filters.format !== "any" && p.format !== filters.format) {
      return false;
    }
    if (filters.kidSafeOnly && !showsKidSafeBadge(p)) return false;
    if (filters.inStockOnly && stockStatus(p.stock) === "out_of_stock") return false;
    return true;
  });
};

/** Returns an error message, or null when the cover file is acceptable. */
export const validateCoverFile = (file: { type: string; size: number }): string | null => {
  if (!(COVER_MIME_TYPES as readonly string[]).includes(file.type)) {
    return "Cover must be a JPEG, PNG or WebP image.";
  }
  if (file.size <= 0) return "That cover file looks empty.";
  if (file.size > COVER_MAX_BYTES) return "Cover must be 2 MB or smaller.";
  return null;
};

/** Returns an error message, or null when the enquiry message is acceptable. */
export const validateEnquiryMessage = (message: string): string | null => {
  const trimmed = message.trim();
  if (trimmed.length < 1) return "Please write a short message to the seller.";
  if (trimmed.length > ENQUIRY_MAX_LENGTH) {
    return `Please keep your message under ${ENQUIRY_MAX_LENGTH} characters.`;
  }
  return null;
};

export interface ListingInput {
  title: string;
  author: string;
  description: string;
  priceKes: number;
  ageTier: string;
  format: string;
  stock: number;
  coverUrl: string;
}

/** Returns the first validation error, or null when the listing is acceptable. */
export const validateListingInput = (input: ListingInput): string | null => {
  if (input.title.trim().length < 2 || input.title.trim().length > 120) {
    return "Title must be between 2 and 120 characters.";
  }
  if (!Number.isFinite(input.priceKes) || input.priceKes <= 0) {
    return "Price must be more than KES 0.";
  }
  if (!AGE_TIER_OPTIONS.some((o) => o.value === input.ageTier)) {
    return "Please choose an age bracket.";
  }
  if (!FORMAT_OPTIONS.some((o) => o.value === input.format)) {
    return "Please choose a format.";
  }
  if (!Number.isFinite(input.stock) || input.stock < 0) {
    return "Stock cannot be negative.";
  }
  const cover = input.coverUrl.trim();
  if (cover && !/^https:\/\//i.test(cover)) {
    return "Cover image URL must start with https://";
  }
  return null;
};

/**
 * Normalises a WhatsApp number to digits-only international form for wa.me,
 * or returns null when it cannot be a valid number. Kenyan local numbers
 * (07… / 01…, 10 digits) are converted to 254… form.
 */
export const normalizeWhatsAppNumber = (
  raw: string | null | undefined,
): string | null => {
  const digits = (raw ?? "").replace(/\D/g, "");
  const intl =
    digits.length === 10 && digits.startsWith("0") ? `254${digits.slice(1)}` : digits;
  return /^[0-9]{9,15}$/.test(intl) ? intl : null;
};

/**
 * wa.me order link for a catalog product, or null when the seller has not
 * opted in to public WhatsApp ordering (no number in catalog data).
 */
export const whatsappOrderUrl = (
  product: Pick<CatalogProduct, "title" | "price_kes" | "seller_whatsapp_number">,
): string | null => {
  const number = normalizeWhatsAppNumber(product.seller_whatsapp_number);
  if (!number) return null;
  const message = `Hello, I'd like to order "${product.title}" (${formatKes(product.price_kes)}) from M-Ploy. Is it available?`;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
};
