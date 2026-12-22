import { MessageCircle } from "lucide-react";
import { whatsappOrderUrl, type CatalogProduct } from "@/lib/marketplace";

/**
 * "Order on WhatsApp" — rendered only when the seller opted in to public
 * WhatsApp ordering (catalog carries their number). Otherwise null.
 */
const WhatsAppOrderButton = ({
  product,
  className = "",
}: {
  product: CatalogProduct;
  className?: string;
}) => {
  const url = whatsappOrderUrl(product);
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Order ${product.title} on WhatsApp`}
      className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1fb857] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]/60 ${className}`}
    >
      <MessageCircle className="h-4 w-4 shrink-0" />
      Order on WhatsApp
    </a>
  );
};

export default WhatsAppOrderButton;
