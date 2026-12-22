import { BookOpen, MapPin, ShieldCheck, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import WhatsAppOrderButton from "@/components/marketplace/WhatsAppOrderButton";
import { Card } from "@/components/ui/card";
import {
  ageTierLabel,
  approvalLabel,
  formatKes,
  formatLabel,
  showsKidSafeBadge,
  stockLabel,
  stockStatus,
  type ApprovalStatus,
  type CatalogProduct,
} from "@/lib/marketplace";

/** Admin-certified kid-safe badge. Never render this for a mere request. */
export const KidSafeBadge = () => (
  <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
    <ShieldCheck className="h-3 w-3" /> Kid-Safe
  </Badge>
);

export const StockBadge = ({ stock }: { stock: number }) => {
  const status = stockStatus(stock);
  return (
    <Badge
      variant={status === "in_stock" ? "secondary" : "outline"}
      className={
        status === "out_of_stock"
          ? "text-destructive border-destructive/40"
          : status === "low_stock"
            ? "text-amber-600 border-amber-500/50 dark:text-amber-400"
            : undefined
      }
    >
      {stockLabel(stock)}
    </Badge>
  );
};

export const ApprovalBadge = ({ status }: { status: ApprovalStatus }) => (
  <Badge
    variant={status === "approved" ? "default" : status === "rejected" ? "destructive" : "secondary"}
  >
    {approvalLabel(status)}
  </Badge>
);

export const ProductCover = ({
  product,
  className = "h-44 w-full",
}: {
  product: Pick<CatalogProduct, "title" | "cover_url">;
  className?: string;
}) =>
  product.cover_url ? (
    <img
      src={product.cover_url}
      alt={`Cover of ${product.title}`}
      loading="lazy"
      className={`${className} object-cover`}
    />
  ) : (
    <div className={`${className} flex items-center justify-center bg-muted`} aria-hidden="true">
      <BookOpen className="h-10 w-10 text-muted-foreground" />
    </div>
  );

const ProductCard = ({
  product,
  onSelect,
}: {
  product: CatalogProduct;
  onSelect: (product: CatalogProduct) => void;
}) => (
  <Card className="overflow-hidden flex flex-col">
    <button
      type="button"
      onClick={() => onSelect(product)}
      className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label={`View ${product.title}`}
    >
      <ProductCover product={product} />
    </button>
    <div className="flex flex-1 flex-col gap-2 p-4">
      <div className="flex flex-wrap items-center gap-1.5">
        {showsKidSafeBadge(product) && <KidSafeBadge />}
        <Badge variant="outline">{ageTierLabel(product.age_tier)}</Badge>
        <Badge variant="outline">{formatLabel(product.format)}</Badge>
      </div>
      <button type="button" onClick={() => onSelect(product)} className="text-left">
        <h3 className="font-display font-semibold leading-snug text-foreground">{product.title}</h3>
        {product.author && (
          <p className="text-sm text-muted-foreground">by {product.author}</p>
        )}
      </button>
      <p className="flex items-center gap-1 text-xs text-muted-foreground">
        <Store className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{product.store_name}</span>
        {product.seller_city && (
          <>
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{product.seller_city}</span>
          </>
        )}
      </p>
      <div className="mt-auto flex items-center justify-between gap-2 pt-2">
        <span className="font-display text-lg font-bold text-foreground">
          {formatKes(product.price_kes)}
        </span>
        <StockBadge stock={product.stock} />
      </div>
      <WhatsAppOrderButton product={product} className="mt-1 w-full" />
    </div>
  </Card>
);

export default ProductCard;
