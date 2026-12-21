import { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { marketplaceDb } from "@/lib/marketplace-db";
import {
  ENQUIRY_MAX_LENGTH,
  validateEnquiryMessage,
  type CatalogProduct,
} from "@/lib/marketplace";

/**
 * Contact-the-seller without publishing anyone's phone number: the enquiry
 * is stored in marketplace_enquiries and appears in the seller's inbox.
 */
const EnquiryForm = ({ product }: { product: CatalogProduct }) => {
  const { user, loading } = useAuth();
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }

  if (!user) {
    return (
      <div className="rounded-xl bg-muted/60 p-4 text-sm text-muted-foreground">
        <p className="mb-3">
          Sign in to message {product.store_name} about this book. We never publish
          sellers&apos; phone numbers — your enquiry goes straight to their inbox.
        </p>
        <Button asChild size="sm" className="rounded-xl">
          <Link to="/auth">Sign in to contact seller</Link>
        </Button>
      </div>
    );
  }

  if (sent) {
    return (
      <div className="flex items-start gap-2 rounded-xl bg-emerald-600/10 p-4 text-sm text-foreground">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        <p>
          Enquiry sent to {product.store_name}. The seller can see it in their
          dashboard and will arrange payment and delivery with you.
        </p>
      </div>
    );
  }

  const handleSubmit = async () => {
    const validationError = validateEnquiryMessage(message);
    if (validationError) {
      setError(validationError);
      return;
    }
    setSending(true);
    setError(null);
    // seller_id is filled in server-side from the product by a trigger.
    const { error: insertError } = await marketplaceDb
      .from("marketplace_enquiries")
      .insert({ product_id: product.id, buyer_id: user.id, message: message.trim() });
    setSending(false);
    if (insertError) {
      setError(
        "We couldn't send your enquiry. The marketplace may still be launching — please try again shortly.",
      );
      return;
    }
    setSent(true);
  };

  return (
    <div className="space-y-2">
      <Label htmlFor={`enquiry-${product.id}`}>Message {product.store_name}</Label>
      <Textarea
        id={`enquiry-${product.id}`}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        maxLength={ENQUIRY_MAX_LENGTH}
        rows={3}
        placeholder={`Hi, is "${product.title}" available? Where do you deliver?`}
      />
      <p className="text-xs text-muted-foreground">
        {message.length}/{ENQUIRY_MAX_LENGTH} · Don&apos;t share payment details or
        passwords. The seller is responsible for fulfilment and refunds.
      </p>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button onClick={handleSubmit} disabled={sending} className="rounded-xl">
        {sending ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <Send className="mr-2 h-4 w-4" />
        )}
        Send enquiry
      </Button>
    </div>
  );
};

export default EnquiryForm;
