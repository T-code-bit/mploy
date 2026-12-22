import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Inbox, Loader2, MessageCircle, Pencil, Plus, ShieldCheck, Store, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { ApprovalBadge, KidSafeBadge, ProductCover, StockBadge } from "@/components/marketplace/ProductCard";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import usePageTitle from "@/hooks/usePageTitle";
import { supabase } from "@/integrations/supabase/client";
import { marketplaceDb } from "@/lib/marketplace-db";
import {
  AGE_TIER_OPTIONS,
  COVER_BUCKET,
  FORMAT_OPTIONS,
  ageTierLabel,
  approvalStatus,
  formatKes,
  formatLabel,
  normalizeWhatsAppNumber,
  validateCoverFile,
  validateListingInput,
  type MarketplaceEnquiry,
  type MarketplaceProduct,
  type SellerAccount,
} from "@/lib/marketplace";

interface ListingForm {
  title: string;
  author: string;
  description: string;
  priceKes: string;
  ageTier: string;
  format: string;
  stock: string;
  coverUrl: string;
  requestedKidsSafe: boolean;
  isActive: boolean;
}

const emptyForm: ListingForm = {
  title: "",
  author: "",
  description: "",
  priceKes: "",
  ageTier: "easy",
  format: "physical",
  stock: "1",
  coverUrl: "",
  requestedKidsSafe: false,
  isActive: true,
};

const SellerDashboard = () => {
  usePageTitle("Seller Dashboard");
  const { user, loading: authLoading } = useAuth();
  const qc = useQueryClient();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<MarketplaceProduct | null>(null);
  const [form, setForm] = useState<ListingForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const { data: seller, isLoading: sellerLoading } = useQuery({
    queryKey: ["my-seller-account", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<SellerAccount | null> => {
      const { data, error } = await supabase
        .from("seller_accounts")
        .select("*")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return (data as SellerAccount | null) ?? null;
    },
  });

  const { data: listings = [], isLoading: listingsLoading, isError: listingsError } = useQuery({
    queryKey: ["my-listings", seller?.id],
    enabled: !!seller,
    queryFn: async (): Promise<MarketplaceProduct[]> => {
      const { data, error } = await marketplaceDb
        .from("marketplace_products")
        .select("*")
        .eq("seller_id", seller!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as MarketplaceProduct[];
    },
  });

  const { data: enquiries = [], isLoading: enquiriesLoading, isError: enquiriesError } = useQuery({
    queryKey: ["my-enquiries", seller?.id],
    enabled: !!seller,
    queryFn: async (): Promise<MarketplaceEnquiry[]> => {
      const { data, error } = await marketplaceDb
        .from("marketplace_enquiries")
        .select("*, marketplace_products(title)")
        .eq("seller_id", seller!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as MarketplaceEnquiry[];
    },
  });

  const invalidateListings = () =>
    qc.invalidateQueries({ queryKey: ["my-listings", seller?.id] });

  const saveListing = useMutation({
    mutationFn: async () => {
      const input = {
        title: form.title,
        author: form.author,
        description: form.description,
        priceKes: Number(form.priceKes),
        ageTier: form.ageTier,
        format: form.format,
        stock: Number(form.stock),
        coverUrl: form.coverUrl,
      };
      const validationError = validateListingInput(input);
      if (validationError) throw new Error(validationError);
      // Approval and kid-safe fields are admin-only and are never sent here;
      // a database guard also rejects any attempt to change them.
      const payload = {
        seller_id: seller!.id,
        title: form.title.trim(),
        author: form.author.trim(),
        description: form.description.trim(),
        price_kes: Math.round(Number(form.priceKes)),
        age_tier: form.ageTier,
        format: form.format,
        stock: Math.max(0, Math.floor(Number(form.stock))),
        cover_url: form.coverUrl.trim() || null,
        requested_kids_safe: form.requestedKidsSafe,
        is_active: form.isActive,
      };
      const { error } = editing
        ? await marketplaceDb.from("marketplace_products").update(payload).eq("id", editing.id)
        : await marketplaceDb.from("marketplace_products").insert(payload);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(
        editing
          ? "Listing updated."
          : "Listing submitted — it will appear in the shop once an admin approves it.",
      );
      setDialogOpen(false);
      invalidateListings();
    },
    onError: (e: Error) => setFormError(e.message),
  });

  const deleteListing = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await marketplaceDb.from("marketplace_products").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Listing deleted.");
      invalidateListings();
    },
    onError: () => toast.error("Couldn't delete that listing. Please try again."),
  });

  const updateEnquiryStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await marketplaceDb
        .from("marketplace_enquiries")
        .update({ status })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-enquiries", seller?.id] }),
    onError: () => toast.error("Couldn't update that enquiry. Please try again."),
  });

  const [waEnabled, setWaEnabled] = useState<boolean | null>(null);
  const [waNumber, setWaNumber] = useState<string | null>(null);
  const saveWhatsApp = useMutation({
    mutationFn: async () => {
      const enabled = waEnabled ?? seller!.whatsapp_order_enabled;
      const number = normalizeWhatsAppNumber(waNumber ?? seller!.whatsapp_order_number ?? "");
      if (enabled && !number) throw new Error("Enter a valid WhatsApp number, e.g. 0712 345 678.");
      const { error } = await supabase
        .from("seller_accounts")
        .update({ whatsapp_order_enabled: enabled, whatsapp_order_number: number })
        .eq("id", seller!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("WhatsApp ordering settings saved.");
      qc.invalidateQueries({ queryKey: ["my-seller-account", user?.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setDialogOpen(true);
  };

  const openEdit = (product: MarketplaceProduct) => {
    setEditing(product);
    setForm({
      title: product.title,
      author: product.author,
      description: product.description,
      priceKes: String(product.price_kes),
      ageTier: product.age_tier,
      format: product.format,
      stock: String(product.stock),
      coverUrl: product.cover_url ?? "",
      requestedKidsSafe: product.requested_kids_safe,
      isActive: product.is_active,
    });
    setFormError(null);
    setDialogOpen(true);
  };

  const handleCoverUpload = async (file: File | undefined) => {
    if (!file || !user) return;
    const validationError = validateCoverFile(file);
    if (validationError) {
      setFormError(validationError);
      return;
    }
    setUploading(true);
    setFormError(null);
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    // First folder segment must be the seller's user id (storage RLS).
    const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage
      .from(COVER_BUCKET)
      .upload(path, file, { contentType: file.type, upsert: false });
    setUploading(false);
    if (error) {
      setFormError(
        "Cover upload failed. The marketplace may still be launching — you can paste an https:// image URL instead.",
      );
      return;
    }
    const { data } = supabase.storage.from(COVER_BUCKET).getPublicUrl(path);
    setForm((f) => ({ ...f, coverUrl: data.publicUrl }));
    toast.success("Cover uploaded.");
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pb-16 pt-8">
        <div className="container mx-auto max-w-5xl px-4">
          <h1 className="font-display text-4xl font-bold tracking-tight text-foreground">
            Seller dashboard
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            New here? Read the{" "}
            <Link to="/sell" className="text-primary underline">
              bookseller guide
            </Link>{" "}
            for step-by-step help.
          </p>

          {authLoading || (user && sellerLoading) ? (
            <Card className="mt-8 flex items-center gap-3 p-6 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" /> Loading…
            </Card>
          ) : !user ? (
            <Card className="mt-8 p-6">
              <h2 className="font-display text-xl font-semibold text-foreground">
                Sign in to manage your shop
              </h2>
              <Button asChild className="mt-5 rounded-xl">
                <Link to="/auth">Sign in</Link>
              </Button>
            </Card>
          ) : !seller ? (
            <Card className="mt-8 p-6">
              <h2 className="font-display text-xl font-semibold text-foreground">
                You don&apos;t have a shop yet
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Register as a seller to list children&apos;s books and learning
                materials. Selling is free during launch.
              </p>
              <Button asChild className="mt-5 rounded-xl">
                <Link to="/seller/register">Become a seller</Link>
              </Button>
            </Card>
          ) : (
            <>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-muted-foreground">
                <Store className="h-4 w-4" />
                <span className="font-medium text-foreground">{seller.store_name}</span>
                {seller.city && <span>· {seller.city}</span>}
                <Badge variant={seller.status === "active" ? "default" : "secondary"}>
                  {seller.status}
                </Badge>
                {seller.launch_plan === "early_partner_free" && (
                  <Badge variant="outline">Free during launch</Badge>
                )}
              </div>
              {seller.status !== "active" && (
                <Card className="mt-4 border-destructive/40 p-4 text-sm text-muted-foreground">
                  Your shop is currently {seller.status}, so your listings are hidden
                  from the marketplace. Contact{" "}
                  <a href="mailto:info@go-mploy.com" className="text-primary underline">
                    info@go-mploy.com
                  </a>{" "}
                  if you think this is a mistake.
                </Card>
              )}

              {/* WhatsApp ordering opt-in */}
              <Card className="mt-8 p-5">
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-foreground">
                  <MessageCircle className="h-5 w-5 text-[#25D366]" /> WhatsApp ordering
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Let buyers order straight to your WhatsApp. This is off by
                  default — your contact number stays private unless you turn
                  it on.
                </p>
                <div className="mt-4 flex items-center justify-between gap-4">
                  <Label htmlFor="wa-order-enabled">Show “Order on WhatsApp” on my listings</Label>
                  <Switch
                    id="wa-order-enabled"
                    checked={waEnabled ?? seller.whatsapp_order_enabled}
                    onCheckedChange={setWaEnabled}
                  />
                </div>
                {(waEnabled ?? seller.whatsapp_order_enabled) && (
                  <div className="mt-4 space-y-2">
                    <Label htmlFor="wa-order-number">WhatsApp number</Label>
                    <Input
                      id="wa-order-number"
                      inputMode="tel"
                      placeholder="0712 345 678"
                      value={waNumber ?? seller.whatsapp_order_number ?? ""}
                      onChange={(e) => setWaNumber(e.target.value)}
                    />
                    <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                      Warning: this number becomes <strong>public</strong> on
                      your listings — anyone can see it and message you.
                      Turn this off any time to hide it again.
                    </p>
                  </div>
                )}
                <Button
                  className="mt-4 rounded-xl"
                  onClick={() => saveWhatsApp.mutate()}
                  disabled={saveWhatsApp.isPending}
                >
                  {saveWhatsApp.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save WhatsApp settings
                </Button>
              </Card>

              {/* Listings */}
              <div className="mt-10 flex items-center justify-between gap-4">
                <h2 className="font-display text-2xl font-semibold text-foreground">
                  My listings
                </h2>
                <Button onClick={openNew} className="rounded-xl">
                  <Plus className="mr-2 h-4 w-4" /> New listing
                </Button>
              </div>

              <div className="mt-4 space-y-3">
                {listingsError ? (
                  <Card className="p-8 text-center text-muted-foreground">
                    Couldn't load your listings. The marketplace may still be
                    launching — please try again shortly.
                  </Card>
                ) : listingsLoading ? (
                  <Card className="flex items-center gap-3 p-6 text-muted-foreground">
                    <Loader2 className="h-5 w-5 animate-spin" /> Loading listings…
                  </Card>
                ) : listings.length === 0 ? (
                  <Card className="p-8 text-center text-muted-foreground">
                    No listings yet. Add your first book — it goes live after admin
                    approval.
                  </Card>
                ) : (
                  listings.map((product) => (
                    <Card key={product.id} className="flex gap-4 p-4">
                      <ProductCover product={product} className="h-24 w-20 shrink-0 rounded-lg" />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-foreground">{product.title}</p>
                        {product.author && (
                          <p className="text-sm text-muted-foreground">by {product.author}</p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <ApprovalBadge status={approvalStatus(product)} />
                          {product.is_kids_safe ? (
                            <KidSafeBadge />
                          ) : product.requested_kids_safe ? (
                            <Badge variant="outline" className="gap-1">
                              <ShieldCheck className="h-3 w-3" /> Kid-Safe verification requested
                            </Badge>
                          ) : null}
                          <Badge variant="outline">{ageTierLabel(product.age_tier)}</Badge>
                          <Badge variant="outline">{formatLabel(product.format)}</Badge>
                          <StockBadge stock={product.stock} />
                          {!product.is_active && <Badge variant="secondary">Hidden by you</Badge>}
                        </div>
                        <p className="mt-2 font-display font-bold text-foreground">
                          {formatKes(product.price_kes)}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(product)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete “{product.title}”?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This permanently removes the listing and its enquiries.
                                This cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                className="bg-destructive"
                                onClick={() => deleteListing.mutate(product.id)}
                              >
                                Delete listing
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </Card>
                  ))
                )}
              </div>

              {/* Enquiries inbox */}
              <h2 className="mt-12 flex items-center gap-2 font-display text-2xl font-semibold text-foreground">
                <Inbox className="h-6 w-6 text-primary" /> Buyer enquiries
              </h2>
              <div className="mt-4 space-y-3">
                {enquiriesError ? (
                  <Card className="p-8 text-center text-muted-foreground">
                    Couldn't load enquiries. The marketplace may still be
                    launching — please try again shortly.
                  </Card>
                ) : enquiriesLoading ? (
                  <Card className="flex items-center gap-3 p-6 text-muted-foreground">
                    <Loader2 className="h-5 w-5 animate-spin" /> Loading enquiries…
                  </Card>
                ) : enquiries.length === 0 ? (
                  <Card className="p-8 text-center text-muted-foreground">
                    No enquiries yet. When a buyer messages you about a listing, it
                    will appear here — your phone number is never published.
                  </Card>
                ) : (
                  enquiries.map((enquiry) => (
                    <Card key={enquiry.id} className="p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground">
                            {enquiry.marketplace_products?.title ?? "Listing"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(enquiry.created_at).toLocaleString()}
                          </p>
                          <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">
                            {enquiry.message}
                          </p>
                        </div>
                        <Select
                          value={enquiry.status}
                          onValueChange={(status) =>
                            updateEnquiryStatus.mutate({ id: enquiry.id, status })
                          }
                        >
                          <SelectTrigger className="h-9 w-32 text-xs" aria-label="Enquiry status">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="new">New</SelectItem>
                            <SelectItem value="read">Read</SelectItem>
                            <SelectItem value="replied">Replied</SelectItem>
                            <SelectItem value="closed">Closed</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </Card>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Create / edit listing */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit listing" : "New listing"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="listing-title">Title *</Label>
              <Input
                id="listing-title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                maxLength={120}
              />
            </div>
            <div>
              <Label htmlFor="listing-author">Author</Label>
              <Input
                id="listing-author"
                value={form.author}
                onChange={(e) => setForm({ ...form, author: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="listing-description">Description</Label>
              <Textarea
                id="listing-description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                rows={3}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="listing-price">Price (KES) *</Label>
                <Input
                  id="listing-price"
                  type="number"
                  min={1}
                  value={form.priceKes}
                  onChange={(e) => setForm({ ...form, priceKes: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="listing-stock">Stock quantity</Label>
                <Input
                  id="listing-stock"
                  type="number"
                  min={0}
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                />
              </div>
              <div>
                <Label>Age bracket</Label>
                <Select value={form.ageTier} onValueChange={(v) => setForm({ ...form, ageTier: v })}>
                  <SelectTrigger aria-label="Age bracket">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AGE_TIER_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Category</Label>
                <Select value={form.format} onValueChange={(v) => setForm({ ...form, format: v })}>
                  <SelectTrigger aria-label="Category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FORMAT_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label htmlFor="listing-cover-file">Cover image (JPEG, PNG or WebP, max 2 MB)</Label>
              <div className="mt-1 flex items-center gap-2">
                <Input
                  id="listing-cover-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => handleCoverUpload(e.target.files?.[0])}
                />
                {uploading && <Loader2 className="h-4 w-4 shrink-0 animate-spin" />}
                {!uploading && <Upload className="h-4 w-4 shrink-0 text-muted-foreground" />}
              </div>
              <Label htmlFor="listing-cover-url" className="mt-3 block">
                …or paste a cover image URL
              </Label>
              <Input
                id="listing-cover-url"
                value={form.coverUrl}
                onChange={(e) => setForm({ ...form, coverUrl: e.target.value })}
                placeholder="https://…"
              />
              {form.coverUrl && (
                <img
                  src={form.coverUrl}
                  alt="Cover preview"
                  className="mt-2 h-28 w-24 rounded-lg object-cover"
                />
              )}
            </div>
            <div className="flex items-start gap-3">
              <Checkbox
                id="requested-kids-safe"
                checked={form.requestedKidsSafe}
                onCheckedChange={(v) => setForm({ ...form, requestedKidsSafe: v === true })}
              />
              <Label htmlFor="requested-kids-safe" className="text-sm font-normal leading-relaxed">
                Request Kid-Safe verification. An M-Ploy admin reviews the content
                before the Kid-Safe badge is shown — sellers cannot certify their
                own listings.
              </Label>
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="listing-active">Visible in shop (once approved)</Label>
              <Switch
                id="listing-active"
                checked={form.isActive}
                onCheckedChange={(v) => setForm({ ...form, isActive: v })}
              />
            </div>
            {editing && (
              <p className="text-xs text-muted-foreground">
                Approval status: {approvalStatus(editing)}. Approval and Kid-Safe
                certification are set by M-Ploy admins and can&apos;t be edited here.
              </p>
            )}
            {formError && <p className="text-sm text-destructive">{formError}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => saveListing.mutate()} disabled={saveListing.isPending || uploading}>
              {saveListing.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editing ? "Save changes" : "Submit for approval"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  );
};

export default SellerDashboard;
