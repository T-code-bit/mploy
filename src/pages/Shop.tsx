import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Search, Store } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ProductCard from "@/components/marketplace/ProductCard";
import ProductDetailDialog from "@/components/marketplace/ProductDetailDialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import usePageTitle from "@/hooks/usePageTitle";
import { isAppMode } from "@/lib/app-shell";
import { marketplaceDb } from "@/lib/marketplace-db";
import {
  AGE_TIER_OPTIONS,
  FORMAT_OPTIONS,
  filterCatalogProducts,
  type AgeTier,
  type CatalogProduct,
  type ProductFormat,
} from "@/lib/marketplace";

// Catalog view columns. The only phone ever selected is
// seller_whatsapp_number, which the view returns solely for sellers who
// explicitly opted in to public WhatsApp ordering (default off).
const CATALOG_COLUMNS =
  "id,seller_id,title,author,description,price_kes,age_tier,format,cover_url,stock,is_kids_safe,store_name,seller_city,seller_bio,seller_delivery_coverage,seller_whatsapp_number";

const Shop = () => {
  usePageTitle("Marketplace — Kids' Books");
  const [savedShop] = useState(() => { try { return JSON.parse(localStorage.getItem("mploy-state-shop-filters") ?? "{}"); } catch { return {}; } });
  const [query, setQuery] = useState(savedShop.query ?? "");
  const [ageTier, setAgeTier] = useState<AgeTier | "any">(savedShop.ageTier ?? "any");
  const [format, setFormat] = useState<ProductFormat | "any">(savedShop.format ?? "any");
  const [kidSafeOnly, setKidSafeOnly] = useState(Boolean(savedShop.kidSafeOnly));
  const [inStockOnly, setInStockOnly] = useState(Boolean(savedShop.inStockOnly));
  useEffect(() => {
    try { localStorage.setItem("mploy-state-shop-filters", JSON.stringify({ query, ageTier, format, kidSafeOnly, inStockOnly })); } catch { /* ignore */ }
  }, [query, ageTier, format, kidSafeOnly, inStockOnly]);
  const [selected, setSelected] = useState<CatalogProduct | null>(null);

  const {
    data: products = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["marketplace-catalog"],
    queryFn: async (): Promise<CatalogProduct[]> => {
      const { data, error } = await marketplaceDb
        .from("marketplace_catalog")
        .select(CATALOG_COLUMNS)
        .order("title", { ascending: true });
      if (error) throw error;
      return (data ?? []) as CatalogProduct[];
    },
  });

  const visible = useMemo(
    () =>
      filterCatalogProducts(products, {
        query,
        ageTier,
        format,
        kidSafeOnly,
        inStockOnly,
      }),
    [products, query, ageTier, format, kidSafeOnly, inStockOnly],
  );

  const hasFilters =
    query.trim() !== "" || ageTier !== "any" || format !== "any" || kidSafeOnly || inStockOnly;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pb-16 pt-8">
        <div className="container mx-auto px-4">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-4xl font-bold tracking-tight text-foreground">
                Marketplace
              </h1>
              <p className="mt-2 max-w-2xl text-muted-foreground">
                Books and learning materials from Kenyan sellers for the Kids Hub.
                Listings marked <strong>Kid-Safe</strong> have been reviewed and
                certified by the M-Ploy team. Message a seller to arrange payment
                and delivery.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {isAppMode() && (
                <Button asChild variant="ghost" className="rounded-xl">
                  <Link to="/app/more">← More</Link>
                </Button>
              )}
              <Button asChild variant="outline" className="rounded-xl">
                <Link to="/seller/dashboard">
                  <Store className="mr-2 h-4 w-4" /> Seller dashboard
                </Link>
              </Button>
              <Button asChild variant="outline" className="rounded-xl">
                <Link to="/sell">Seller guide</Link>
              </Button>
              <Button asChild variant="outline" className="rounded-xl">
                <Link to="/seller/register">
                  <Store className="mr-2 h-4 w-4" /> Become a seller
                </Link>
              </Button>
            </div>
          </div>

          {/* Filters */}
          <Card className="mb-8 grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by title or author…"
                aria-label="Search by title or author"
                className="pl-9"
              />
            </div>
            <Select value={ageTier} onValueChange={(v) => setAgeTier(v as AgeTier | "any")}>
              <SelectTrigger aria-label="Age bracket">
                <SelectValue placeholder="Age bracket" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">All age brackets</SelectItem>
                {AGE_TIER_OPTIONS.filter((o) => o.value !== "all").map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={format} onValueChange={(v) => setFormat(v as ProductFormat | "any")}>
              <SelectTrigger aria-label="Category">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">All categories</SelectItem>
                {FORMAT_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex items-center gap-5">
              <div className="flex items-center gap-2">
                <Switch id="kid-safe-only" checked={kidSafeOnly} onCheckedChange={setKidSafeOnly} />
                <Label htmlFor="kid-safe-only" className="text-sm">
                  Kid-Safe only
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch id="in-stock-only" checked={inStockOnly} onCheckedChange={setInStockOnly} />
                <Label htmlFor="in-stock-only" className="text-sm">
                  In stock
                </Label>
              </div>
            </div>
          </Card>

          {isLoading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-72 rounded-xl" />
              ))}
            </div>
          ) : isError ? (
            <Card className="p-10 text-center">
              <BookOpen className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
              <h2 className="font-display text-xl font-semibold text-foreground">
                The marketplace is still launching
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                We couldn&apos;t load the catalog just now. This usually means the
                marketplace is being set up — please check back shortly.
              </p>
              <Button variant="outline" className="mt-5 rounded-xl" onClick={() => refetch()}>
                Try again
              </Button>
            </Card>
          ) : products.length === 0 ? (
            <Card className="p-10 text-center">
              <BookOpen className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
              <h2 className="font-display text-xl font-semibold text-foreground">
                No books listed yet
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                Our first sellers are setting up their shops. If you sell
                children&apos;s books or learning materials, you can be one of the
                first on the shelves — selling is free during launch.
              </p>
              <Button asChild className="mt-5 rounded-xl">
                <Link to="/seller/register">Become a seller</Link>
              </Button>
            </Card>
          ) : visible.length === 0 ? (
            <Card className="p-10 text-center">
              <h2 className="font-display text-xl font-semibold text-foreground">
                Nothing matches those filters
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Try a different search, age bracket or category.
              </p>
              {hasFilters && (
                <Button
                  variant="outline"
                  className="mt-5 rounded-xl"
                  onClick={() => {
                    setQuery("");
                    setAgeTier("any");
                    setFormat("any");
                    setKidSafeOnly(false);
                    setInStockOnly(false);
                  }}
                >
                  Clear filters
                </Button>
              )}
            </Card>
          ) : (
            <>
              <p className="mb-4 text-sm text-muted-foreground">
                {visible.length} {visible.length === 1 ? "listing" : "listings"}
              </p>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {visible.map((product) => (
                  <ProductCard key={product.id} product={product} onSelect={setSelected} />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      <ProductDetailDialog product={selected} onClose={() => setSelected(null)} />
      <Footer />
    </div>
  );
};

export default Shop;
