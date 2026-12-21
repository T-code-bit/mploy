import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Info, Loader2, Store } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import usePageTitle from "@/hooks/usePageTitle";
import { supabase } from "@/integrations/supabase/client";
import { FUTURE_SELLER_FEE_USD, type SellerAccount } from "@/lib/marketplace";

const SellerRegister = () => {
  usePageTitle("Become a Seller");
  const { user, loading: authLoading } = useAuth();
  const qc = useQueryClient();

  const [storeName, setStoreName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [deliveryCoverage, setDeliveryCoverage] = useState("");
  const [bio, setBio] = useState("");
  const [acceptFutureFee, setAcceptFutureFee] = useState(false);
  const [acceptSellerTerms, setAcceptSellerTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [registered, setRegistered] = useState(false);

  const { data: existingSeller, isLoading: sellerLoading } = useQuery({
    queryKey: ["my-seller-account", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<SellerAccount | null> => {
      const { data, error: queryError } = await supabase
        .from("seller_accounts")
        .select("*")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (queryError) throw queryError;
      return (data as SellerAccount | null) ?? null;
    },
  });

  const handleSubmit = async () => {
    if (!acceptFutureFee) {
      setError("Please confirm you understand the future monthly platform fee.");
      return;
    }
    if (!acceptSellerTerms) {
      setError("Please agree to the seller terms to continue.");
      return;
    }
    setSubmitting(true);
    setError(null);
    const { error: rpcError } = await supabase.rpc("register_seller", {
      p_store_name: storeName.trim(),
      p_public_phone: phone.trim(),
      p_city: city.trim(),
      p_delivery_coverage: deliveryCoverage.trim(),
      p_bio: bio.trim(),
      p_accept_future_fee: acceptFutureFee,
    });
    setSubmitting(false);
    if (rpcError) {
      setError(
        rpcError.message ||
          "We couldn't register your shop. The marketplace may still be launching — please try again shortly.",
      );
      return;
    }
    setRegistered(true);
    qc.invalidateQueries({ queryKey: ["my-seller-account", user?.id] });
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pb-16 pt-24">
        <div className="container mx-auto max-w-2xl px-4">
          <h1 className="font-display text-4xl font-bold tracking-tight text-foreground">
            Sell on the M-Ploy Marketplace
          </h1>
          <p className="mt-2 text-muted-foreground">
            Open a shop for children&apos;s books and learning materials. Every
            listing is reviewed by our team before it appears in the shop, and
            Kid-Safe certification is verified by an admin.
          </p>

          <div className="mt-8">
            {authLoading || (user && sellerLoading) ? (
              <Card className="flex items-center gap-3 p-6 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" /> Loading…
              </Card>
            ) : !user ? (
              <Card className="p-6">
                <h2 className="font-display text-xl font-semibold text-foreground">
                  Sign in to open your shop
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Seller accounts are linked to your M-Ploy account so buyers can
                  message you through the marketplace.
                </p>
                <Button asChild className="mt-5 rounded-xl">
                  <Link to="/auth">Sign in or create an account</Link>
                </Button>
              </Card>
            ) : registered || existingSeller ? (
              <Card className="p-6">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
                  <div>
                    <h2 className="font-display text-xl font-semibold text-foreground">
                      {registered ? "Your shop is registered" : "You already have a shop"}
                    </h2>
                    {existingSeller && (
                      <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                        <Store className="h-4 w-4" /> {existingSeller.store_name}
                        <Badge variant={existingSeller.status === "active" ? "default" : "secondary"}>
                          {existingSeller.status}
                        </Badge>
                        {existingSeller.launch_plan === "early_partner_free" && (
                          <Badge variant="outline">Free during launch</Badge>
                        )}
                      </p>
                    )}
                    <p className="mt-2 text-sm text-muted-foreground">
                      Add your first listing from the seller dashboard. New
                      listings stay hidden until an admin approves them.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2">
                      <Button asChild className="rounded-xl">
                        <Link to="/seller/dashboard">Go to seller dashboard</Link>
                      </Button>
                      <Button asChild variant="outline" className="rounded-xl">
                        <Link to="/shop">View the marketplace</Link>
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            ) : (
              <Card className="space-y-5 p-6">
                <div>
                  <Label htmlFor="store-name">Store name *</Label>
                  <Input
                    id="store-name"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="e.g. Nairobi Kids Books"
                    maxLength={80}
                  />
                </div>
                <div>
                  <Label htmlFor="seller-phone">Contact phone (private) *</Label>
                  <Input
                    id="seller-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+254 7XX XXX XXX"
                    inputMode="tel"
                    autoComplete="tel"
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    For M-Ploy admin use only. Your number is{" "}
                    <strong>not shown publicly</strong> — buyers contact you through
                    marketplace enquiries instead.
                  </p>
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="seller-city">City / town</Label>
                    <Input
                      id="seller-city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Nairobi"
                    />
                  </div>
                  <div>
                    <Label htmlFor="delivery-coverage">Delivery coverage</Label>
                    <Input
                      id="delivery-coverage"
                      value={deliveryCoverage}
                      onChange={(e) => setDeliveryCoverage(e.target.value)}
                      placeholder="e.g. Nairobi & countrywide courier"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="seller-bio">About your shop</Label>
                  <Textarea
                    id="seller-bio"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    rows={3}
                    placeholder="What you sell, who it's for, how delivery works…"
                  />
                </div>

                {/* Future-fee disclosure — must be explicit before agreement. */}
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
                  <p className="flex items-center gap-2 font-semibold text-foreground">
                    <Info className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    Pricing disclosure — please read
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
                    <li>
                      Selling is <strong>free during the launch period</strong>.
                    </li>
                    <li>
                      In future, M-Ploy plans to charge a platform maintenance fee
                      of <strong>${FUTURE_SELLER_FEE_USD} USD per month</strong> per
                      seller account.
                    </li>
                    <li>
                      <strong>No payment is taken now</strong>, and no card or
                      M-Pesa details are collected at registration.
                    </li>
                    <li>
                      We will give you advance notice before any fee starts. If
                      you don&apos;t want to pay it, you can simply close your shop
                      before the fee begins and owe nothing.
                    </li>
                  </ul>
                </div>

                <div className="flex items-start gap-3">
                  <Checkbox
                    id="accept-future-fee"
                    checked={acceptFutureFee}
                    onCheckedChange={(v) => setAcceptFutureFee(v === true)}
                  />
                  <Label htmlFor="accept-future-fee" className="text-sm font-normal leading-relaxed">
                    I understand selling is free during launch, that a $
                    {FUTURE_SELLER_FEE_USD} USD/month platform maintenance fee is
                    planned for the future, that nothing is charged now, and that I
                    can close my shop before any fee starts. *
                  </Label>
                </div>
                <div className="flex items-start gap-3">
                  <Checkbox
                    id="accept-seller-terms"
                    checked={acceptSellerTerms}
                    onCheckedChange={(v) => setAcceptSellerTerms(v === true)}
                  />
                  <Label htmlFor="accept-seller-terms" className="text-sm font-normal leading-relaxed">
                    I agree to the seller terms in the{" "}
                    <Link to="/terms" className="text-primary underline" target="_blank">
                      Terms of Service
                    </Link>
                    : listings need admin approval, Kid-Safe badges are verified by
                    M-Ploy, prohibited items are not allowed, and I am responsible
                    for fulfilment, delivery and refunds for my sales. *
                  </Label>
                </div>

                {error && <p className="text-sm text-destructive">{error}</p>}
                <Button
                  onClick={handleSubmit}
                  disabled={submitting || !acceptFutureFee || !acceptSellerTerms}
                  className="w-full rounded-xl"
                >
                  {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Register my shop — free during launch
                </Button>
              </Card>
            )}
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default SellerRegister;
