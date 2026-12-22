import { MapPin, Store, Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import EnquiryForm from "@/components/marketplace/EnquiryForm";
import WhatsAppOrderButton from "@/components/marketplace/WhatsAppOrderButton";
import { KidSafeBadge, ProductCover, StockBadge } from "@/components/marketplace/ProductCard";
import {
  ageTierLabel,
  formatKes,
  formatLabel,
  showsKidSafeBadge,
  type CatalogProduct,
} from "@/lib/marketplace";

const ProductDetailDialog = ({
  product,
  onClose,
}: {
  product: CatalogProduct | null;
  onClose: () => void;
}) => (
  <Dialog open={!!product} onOpenChange={(open) => !open && onClose()}>
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
      {product && (
        <>
          <DialogHeader>
            <DialogTitle className="font-display pr-6">{product.title}</DialogTitle>
            <DialogDescription>
              {product.author ? `by ${product.author} · ` : ""}
              {formatLabel(product.format)} · {ageTierLabel(product.age_tier)}
            </DialogDescription>
          </DialogHeader>

          <ProductCover product={product} className="h-56 w-full rounded-xl" />

          <div className="flex flex-wrap items-center gap-2">
            {showsKidSafeBadge(product) && <KidSafeBadge />}
            <Badge variant="outline">{ageTierLabel(product.age_tier)}</Badge>
            <StockBadge stock={product.stock} />
            <span className="ml-auto font-display text-2xl font-bold text-foreground">
              {formatKes(product.price_kes)}
            </span>
          </div>

          {product.description && (
            <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              {product.description}
            </p>
          )}

          <div className="space-y-1.5 rounded-xl bg-muted/60 p-4 text-sm">
            <p className="flex items-center gap-2 font-medium text-foreground">
              <Store className="h-4 w-4 text-primary" /> {product.store_name}
              {product.seller_city && (
                <span className="flex items-center gap-1 font-normal text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" /> {product.seller_city}
                </span>
              )}
            </p>
            {product.seller_bio && (
              <p className="text-muted-foreground">{product.seller_bio}</p>
            )}
            {product.seller_delivery_coverage && (
              <p className="flex items-center gap-2 text-muted-foreground">
                <Truck className="h-4 w-4 shrink-0" /> Delivers: {product.seller_delivery_coverage}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Sold and fulfilled by {product.store_name}. M-Ploy provides the
              marketplace; payment, delivery and refunds are arranged with the seller.
            </p>
          </div>

          <WhatsAppOrderButton product={product} className="w-full py-3 text-base" />

          <EnquiryForm product={product} />
        </>
      )}
    </DialogContent>
  </Dialog>
);

export default ProductDetailDialog;
