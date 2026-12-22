import { Link } from "react-router-dom";
import {
  BookOpen,
  Inbox,
  MessageCircle,
  ShieldCheck,
  Store,
  Truck,
  UserPlus,
  Wallet,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import usePageTitle from "@/hooks/usePageTitle";

const STEPS = [
  {
    icon: UserPlus,
    title: "1. Create your account",
    body: "One login, multiple roles: if you already use M-Ploy as a job seeker or employer, sign in with that same email — do not create a second account. Selling is added to your existing account. New here? Sign up on M-Ploy with your email and set your own password. If the M-Ploy team invited you, open the invite email (check Spam/Junk), tap the link, and set your password there. Never share your password or any one-time code (OTP) with anyone — M-Ploy will never ask for them.",
  },
  {
    icon: Store,
    title: "2. Open your storefront",
    body: "Go to Become a Seller and register your shop: store name, your city, where you deliver, and a short bio. Your contact phone is private by default — buyers do not see it. Then manage everything from your Seller Dashboard.",
  },
  {
    icon: BookOpen,
    title: "3. Add your book or product",
    body: "In the Seller Dashboard tap New listing. Add the title, author, a clear cover photo, price in KES, how many copies you have in stock, and the age bracket or category. Listings are reviewed by an M-Ploy admin before they appear in the shop, so use a real photo and an honest description.",
  },
  {
    icon: MessageCircle,
    title: "4. How customers order",
    body: "Buyers can message you through the shop with an in-app enquiry — your number stays private. If you prefer, turn on WhatsApp ordering in your Seller Dashboard: an “Order on WhatsApp” button then appears on your listings with your number prefilled. That number becomes public only while the toggle is on, and you can turn it off at any time.",
  },
  {
    icon: Inbox,
    title: "5. Respond and arrange the sale",
    body: "Check Buyer enquiries in your Seller Dashboard and reply promptly. Agree the total price, delivery, and payment directly with the buyer, and keep a record of the transaction. M-Ploy provides the marketplace; payment, delivery and refunds are arranged between you and the buyer.",
  },
  {
    icon: Wallet,
    title: "6. Fees — free during launch",
    body: "Selling is free during the launch period and nothing is charged now. M-Ploy plans a future platform fee of $1 USD per month per seller account; we will give advance notice before any fee starts, and you may close your shop before then and owe nothing.",
  },
  {
    icon: ShieldCheck,
    title: "7. Kid-Safe badge and safety",
    body: "The Kid-Safe badge is certified by M-Ploy admins only — you can request verification on a listing, but sellers cannot certify their own books. Sell only genuine books and learning materials, keep stock and prices accurate, and be careful with buyers who ask you to pay fees or share codes to “release” a payment — that is a scam.",
  },
];

const FAQS = [
  {
    q: "I was invited by email. What do I do?",
    a: "Open the invite email sent to your address (check Spam/Junk), tap the link, set your own password, then sign in and open your Seller Dashboard. If the link has expired, contact info@go-mploy.com and we will resend it.",
  },
  {
    q: "Will buyers see my phone number?",
    a: "No — not unless you choose it. Your contact number is private by default and buyers reach you through in-app enquiries. Only if you turn on WhatsApp ordering in your Seller Dashboard does that WhatsApp number appear publicly on your listings, and turning it off hides it again immediately.",
  },
  {
    q: "How do I get paid?",
    a: "You arrange payment directly with the buyer (for example M-Pesa to your own number or Till) and agree delivery between yourselves. M-Ploy does not collect the book payment for you, so confirm payment before dispatching.",
  },
  {
    q: "Why is my listing not in the shop yet?",
    a: "Every listing is approved by an M-Ploy admin before it goes live. Your Seller Dashboard shows whether a listing is pending, approved, or rejected. A clear cover photo, correct price and stock help approval go faster.",
  },
  {
    q: "What does it cost to sell?",
    a: "Nothing during launch. A future fee of $1 USD per month per seller account is planned and disclosed when you register; no payment details are collected at registration, and we will notify sellers in advance before any fee begins.",
  },
  {
    q: "How do I get the Kid-Safe badge?",
    a: "Tick “Request Kid-Safe verification” when creating or editing a listing. An M-Ploy admin reviews the content and only then shows the badge. Sellers cannot award it to themselves.",
  },
];

const SellerGuide = () => {
  usePageTitle("Sell on M-Ploy — Bookseller Guide");
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pb-16 pt-8">
        <div className="container mx-auto max-w-4xl px-4">
          <p className="text-sm font-semibold uppercase tracking-wide text-primary">
            Marketplace guide
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-foreground">
            How to sell books on M-Ploy
          </h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            A step-by-step guide for booksellers and learning-material sellers:
            open your account, list your books, and take orders — by in-app
            enquiry, or on WhatsApp if you choose to switch that on.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild className="rounded-xl">
              <Link to="/seller/register">
                <Store className="mr-2 h-4 w-4" /> Become a seller
              </Link>
            </Button>
            <Button asChild variant="outline" className="rounded-xl">
              <Link to="/auth">Sign in</Link>
            </Button>
            <Button asChild variant="outline" className="rounded-xl">
              <Link to="/shop">
                <BookOpen className="mr-2 h-4 w-4" /> View the shop
              </Link>
            </Button>
          </div>

          <div className="mt-10 space-y-4">
            {STEPS.map((step) => (
              <Card key={step.title} className="flex gap-4 p-5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <step.icon className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-semibold text-foreground">
                    {step.title}
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {step.body}
                  </p>
                </div>
              </Card>
            ))}
          </div>

          <Card className="mt-8 flex gap-4 border-emerald-600/30 bg-emerald-50 p-5 dark:bg-emerald-950/40">
            <Truck className="h-6 w-6 shrink-0 text-emerald-700 dark:text-emerald-300" />
            <p className="text-sm leading-relaxed text-emerald-900 dark:text-emerald-100">
              Tip: keep your stock count and delivery areas up to date in your
              Seller Dashboard. Buyers trust listings with a real cover photo,
              a clear price in KES, and a fast reply.
            </p>
          </Card>

          <h2 className="mt-12 font-display text-2xl font-semibold text-foreground">
            Seller questions
          </h2>
          <Accordion type="single" collapsible className="mt-4">
            {FAQS.map((faq) => (
              <AccordionItem key={faq.q} value={faq.q}>
                <AccordionTrigger className="text-left">{faq.q}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  {faq.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>

          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild className="rounded-xl">
              <Link to="/seller/register">Open your storefront</Link>
            </Button>
            <Button asChild variant="outline" className="rounded-xl">
              <Link to="/seller/dashboard">Go to Seller Dashboard</Link>
            </Button>
          </div>
          <p className="mt-6 text-sm text-muted-foreground">
            Stuck? Email{" "}
            <a href="mailto:info@go-mploy.com" className="text-primary underline">
              info@go-mploy.com
            </a>{" "}
            and the M-Ploy team will help you get set up.
          </p>
        </div>
      </div>
      <Footer />
    </div>

  );
};

export default SellerGuide;
