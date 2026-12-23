import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Activity,
  BarChart3,
  Briefcase,
  CalendarDays,
  Handshake,
  Check,
  CreditCard,
  DollarSign,
  ExternalLink,
  FileText,
  HelpCircle,
  Home,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  MessageSquare,
  Pencil,
  RefreshCw,
  Send,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Trash2,
  TrendingUp,
  UserCheck,
  UserCog,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import AdminEvents from "@/components/admin/AdminEvents";
import AdminSponsors from "@/components/admin/AdminSponsors";
import AdminSuccess from "@/components/admin/AdminSuccess";
import KidsPinReset from "@/components/admin/KidsPinReset";
import JobDescriptionEditor from "@/components/JobDescriptionEditor";
import ApplicationStatusHistory from "@/components/ApplicationStatusHistory";
import RichEmailEditor from "@/components/RichEmailEditor";
import {
  ConfirmActionButton,
  EmptyState,
  ErrorState,
  LoadingState,
  PaginationControls,
  SearchInput,
  StatusBadge,
} from "@/components/admin/AdminStates";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import usePageTitle from "@/hooks/usePageTitle";
import { useAuth } from "@/contexts/AuthContext";
import mployLogo from "@/assets/mploy-logo.png";
import { formatMinorCurrency } from "@/lib/currency";
import type { ApplicationTimestamps } from "@/lib/date-time";
import { marketplaceDb } from "@/lib/marketplace-db";
import {
  ageTierLabel,
  approvalStatus,
  formatKes,
  formatLabel,
  type MarketplaceProduct,
} from "@/lib/marketplace";
import {
  ADMIN_LIST_LIMIT,
  ADMIN_STALE_TIME_MS,
  edgeFunctionBodyError,
  edgeFunctionErrorMessage,
  errorMessage,
  filterBySearch,
  formatAdminDate,
  formatAdminDateTime,
  formatKesAmount,
  maskCode,
  maskPhone,
  paginate,
  parseAdminTab,
  statusLabel,
  tierLabel,
  tierPrice,
  type AdminView,
  type SearchField,
} from "@/lib/admin";

/* ------------------------------------------------------------------ types */

type Tables = Database["public"]["Tables"];
type AppRole = Database["public"]["Enums"]["app_role"];

/** Only the job columns the console displays or edits. */
type JobRow = Pick<
  Tables["jobs"]["Row"],
  | "id" | "title" | "company" | "location" | "type" | "category"
  | "salary_range" | "description" | "is_active" | "is_verified" | "created_at"
>;
/** Generated types lag the status-timestamp migrations; those columns exist
 *  at runtime, so they are merged in explicitly. Applicant PII columns are
 *  deliberately not selected. */
type ApplicationRow = Pick<
  Tables["applications"]["Row"],
  "id" | "status" | "created_at"
> &
  ApplicationTimestamps & {
    jobs: { title: string; company: string } | null;
  };
/** Only the profile columns the console displays — no address is fetched. */
type ProfileRow = Pick<
  Tables["profiles"]["Row"],
  "id" | "user_id" | "full_name" | "phone" | "created_at"
>;
type RoleRow = Tables["user_roles"]["Row"];
type SubscriberRow = Tables["newsletter_subscribers"]["Row"];
type MessageRow = Tables["contact_messages"]["Row"];
type ReviewRow = Pick<
  Tables["reviews"]["Row"],
  | "id" | "name" | "role" | "location" | "highlight" | "text"
  | "rating" | "is_approved" | "created_at"
>;
/** `email_token` is deliberately never selected into the browser. */
type PaystackSubscriberRow = Pick<
  Tables["paystack_subscribers"]["Row"],
  | "id"
  | "email"
  | "tier"
  | "status"
  | "customer_code"
  | "subscription_code"
  | "current_period_end"
  | "created_at"
>;
type LearningModuleRow = Pick<
  Tables["learning_modules"]["Row"],
  "id" | "title" | "subject" | "age_tier" | "sort_order" | "is_active"
>;
type SellerRow = Pick<
  Tables["seller_accounts"]["Row"],
  "id" | "store_name" | "city" | "status" | "launch_plan" | "is_active" | "created_at"
>;
type MarketplaceListing = MarketplaceProduct & {
  seller_accounts: { store_name: string; city: string; status: string } | null;
};

type DeleteTable =
  | "jobs"
  | "applications"
  | "newsletter_subscribers"
  | "contact_messages"
  | "reviews"
  | "paystack_subscribers";

type BroadcastAudience =
  | "all_users"
  | "active_subscribers"
  | "newsletter"
  | "selected_users";

interface BroadcastState {
  subject: string;
  body: string;
  audience: BroadcastAudience;
  selected_user_ids: string[];
}

interface Recipient {
  id: string;
  email: string;
  name: string;
}

interface IntegrationSetting {
  key: string;
  configured: boolean;
  updated_at: string;
  value: string | null;
  secret: boolean;
}

interface OverviewCounts {
  profiles: number;
  jobs: number;
  activeJobs: number;
  applications: number;
  reviews: number;
  newsletter: number;
  activeSubscribers: number;
  admins: number;
  employers: number;
  jobSeekers: number;
}

interface ActivityItem {
  type: "application" | "job" | "tx" | "review";
  at: string;
  label: string;
}

interface PendingRoleChange {
  userId: string;
  name: string;
  from: AppRole;
  to: AppRole;
}

interface PendingSellerChange {
  id: string;
  storeName: string;
  from: string;
  to: string;
}

/* --------------------------------------------------------------- constants */

const NAV: { key: AdminView; label: string; icon: LucideIcon }[] = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "jobs", label: "Jobs", icon: Briefcase },
  { key: "applications", label: "Applications", icon: FileText },
  { key: "users", label: "Users & Roles", icon: UserCog },
  { key: "reviews", label: "Reviews", icon: Star },
  { key: "transactions", label: "Transactions", icon: CreditCard },
  { key: "subscribers", label: "Newsletter", icon: Mail },
  { key: "messages", label: "Messages", icon: MessageSquare },
  { key: "broadcast", label: "Broadcast", icon: Megaphone },
  { key: "kids", label: "Kids Oversight", icon: Sparkles },
  { key: "marketplace", label: "Marketplace", icon: Store },
  { key: "events", label: "Events", icon: CalendarDays },
  { key: "sponsors", label: "Sponsors", icon: Handshake },
  { key: "success", label: "Success & Verified", icon: Star },
  { key: "settings", label: "Integrations", icon: Settings },
];

const ROLE_LABELS: Record<AppRole, string> = {
  job_seeker: "Job Seeker",
  employer: "Employer",
  admin: "Admin",
};

const isAppRole = (value: string): value is AppRole =>
  value === "job_seeker" || value === "employer" || value === "admin";

const AUDIENCE_LABELS: Record<BroadcastAudience, string> = {
  all_users: "All platform users",
  active_subscribers: "Active paid subscribers",
  newsletter: "Newsletter subscribers",
  selected_users: "Selected users",
};

interface IntegrationField {
  key: string;
  label: string;
  description: string;
  secret: boolean;
  placeholder: string;
  options?: { value: string; label: string }[];
}

/** Secrets are write-only: values are sent to the edge function, encrypted
 *  server-side, and never returned — only `configured` state comes back. */
const INTEGRATION_FIELDS: IntegrationField[] = [
  { key: "resend_api_key", label: "Resend API key", description: "Powers platform emails, job alerts, and broadcasts.", secret: true, placeholder: "re_…" },
  { key: "resend_from_email", label: "Resend From address", description: "A verified Resend sender, e.g. M-Ploy <hello@go-mploy.com>.", secret: false, placeholder: "M-Ploy <hello@go-mploy.com>" },
  { key: "resend_webhook_secret", label: "Resend webhook secret", description: "Signing secret for the Resend email.received webhook that forwards info@go-mploy.com mail. Paste the whsec_… value from Resend → Webhooks.", secret: true, placeholder: "whsec_…" },
  { key: "paystack_secret_key", label: "Paystack secret key", description: "Enables M-Pesa, cards, and Paystack subscriptions.", secret: true, placeholder: "sk_live_…" },
  { key: "recaptcha_secret_key", label: "reCAPTCHA secret key", description: "Verifies CAPTCHA challenges server-side.", secret: true, placeholder: "6L…" },
  { key: "ai_provider", label: "Career Coach provider", description: "Primary chatbot provider. Fallback chain: Gemini, then OpenRouter, then Groq, then other Gemini models, then OpenAI. The rest of the platform uses Google Gemini.", secret: false, placeholder: "Google Gemini (default)", options: [{ value: "gemini", label: "Google Gemini" }, { value: "openrouter", label: "OpenRouter" }, { value: "groq", label: "Groq" }, { value: "openai", label: "OpenAI" }] },
  { key: "openrouter_api_key", label: "OpenRouter API key", description: "Free Career Coach fallback (openrouter.ai/keys). Free limit: 50 requests/day, rising to 1,000/day after buying $10 of credits once. Used when Gemini is overloaded; skipped until a key is saved.", secret: true, placeholder: "sk-or-…" },
  { key: "openrouter_model", label: "OpenRouter chatbot model", description: "Career Coach fallback model. Default: openrouter/free (routes to an available free model).", secret: false, placeholder: "openrouter/free" },
  { key: "groq_api_key", label: "Groq API key", description: "Free Career Coach fallback (console.groq.com/keys, no card needed). Used when Gemini is overloaded; skipped until a key is saved.", secret: true, placeholder: "gsk_…" },
  { key: "groq_model", label: "Groq chatbot model", description: "Career Coach fallback model. Default: openai/gpt-oss-120b.", secret: false, placeholder: "openai/gpt-oss-120b" },
  { key: "openai_api_key", label: "OpenAI API key", description: "Optional last-resort Career Coach fallback, used only if the earlier providers are unavailable and the account has quota.", secret: true, placeholder: "sk-…" },
  { key: "openai_model", label: "OpenAI chatbot model", description: "Used only by Career Coach when OpenAI is reached. Default: gpt-4o-mini.", secret: false, placeholder: "gpt-4o-mini" },
  { key: "gemini_api_key", label: "Google Gemini API key", description: "Primary platform AI provider and one of the Career Coach options.", secret: true, placeholder: "AIza…" },
  { key: "gemini_model", label: "Google Gemini model", description: "Used for platform AI and Career Coach when Gemini is selected. Default: gemini-3.5-flash.", secret: false, placeholder: "gemini-3.5-flash" },
  { key: "google_client_id", label: "Google OAuth client ID", description: "Public identifier for the custom Google sign-in application.", secret: false, placeholder: "1234567890-….apps.googleusercontent.com" },
  { key: "google_client_secret", label: "Google OAuth client secret", description: "Encrypted server-side and never returned to the browser.", secret: true, placeholder: "GOCSPX-…" },
  { key: "google_allowed_origins", label: "Google sign-in origins", description: "Comma-separated application origins allowed to receive sign-in, including Vercel or Netlify domains.", secret: false, placeholder: "https://go-mploy.com, https://your-site.vercel.app" },
  { key: "app_url", label: "Public application URL", description: "Used in email links and payment return URLs.", secret: false, placeholder: "https://go-mploy.com" },
];

/* ------------------------------------------------------- search field sets */

const JOB_SEARCH_FIELDS: SearchField<JobRow>[] = ["title", "company", "location"];
const APPLICATION_SEARCH_FIELDS: SearchField<ApplicationRow>[] = [
  (row) => row.jobs?.title,
  (row) => row.jobs?.company,
  "status",
];
const USER_SEARCH_FIELDS: SearchField<ProfileRow>[] = ["full_name", "phone"];
const REVIEW_SEARCH_FIELDS: SearchField<ReviewRow>[] = ["name", "text"];
const TRANSACTION_SEARCH_FIELDS: SearchField<PaystackSubscriberRow>[] = [
  "email",
  "tier",
  "status",
];
const SUBSCRIBER_SEARCH_FIELDS: SearchField<SubscriberRow>[] = ["email"];
const MESSAGE_SEARCH_FIELDS: SearchField<MessageRow>[] = ["name", "email", "subject"];
const LISTING_SEARCH_FIELDS: SearchField<MarketplaceListing>[] = [
  "title",
  (row) => row.seller_accounts?.store_name,
];
const SELLER_SEARCH_FIELDS: SearchField<SellerRow>[] = ["store_name", "city"];
const MODULE_SEARCH_FIELDS: SearchField<LearningModuleRow>[] = ["title", "subject"];

/* ------------------------------------------------------------ small helpers */

const asRecord = (data: unknown): Record<string, unknown> | null =>
  data && typeof data === "object" && !Array.isArray(data)
    ? (data as Record<string, unknown>)
    : null;

const stringField = (data: unknown, key: string): string | null => {
  const value = asRecord(data)?.[key];
  return typeof value === "string" && value.trim() ? value : null;
};

const numberField = (data: unknown, key: string): number => {
  const value = Number(asRecord(data)?.[key] ?? 0);
  return Number.isFinite(value) ? value : 0;
};

/** Visible text of the rich-text broadcast body (tags/entities stripped). */
const broadcastBodyText = (html: string): string =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .trim();

const cappedNote = (count: number): ReactNode =>
  count >= ADMIN_LIST_LIMIT ? (
    <p className="text-xs text-muted-foreground">
      Showing the most recent {ADMIN_LIST_LIMIT} records. Search narrows within
      these; older records are not loaded.
    </p>
  ) : null;

/* --------------------------------------------------------- stable components */

const KpiCard = ({
  icon: Icon,
  label,
  value,
  sub,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  sub?: string;
  tone: string;
}) => (
  <Card className="relative overflow-hidden p-5">
    <div className={`absolute -right-6 -top-6 h-24 w-24 rounded-full opacity-10 ${tone}`} aria-hidden="true" />
    <div className="relative flex items-start justify-between">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
        <p className="mt-1 font-display text-3xl font-bold">{value}</p>
        {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
      </div>
      <div className={`rounded-xl p-2.5 ${tone}`}>
        <Icon className="h-5 w-5 text-primary-foreground" aria-hidden="true" />
      </div>
    </div>
  </Card>
);

const ConfirmDeleteButton = ({
  label,
  description,
  pending,
  onConfirm,
}: {
  /** Short noun for the title/aria-label, e.g. "job". */
  label: string;
  /** Specific consequence shown in the dialog. */
  description: string;
  pending: boolean;
  onConfirm: () => Promise<void>;
}) => (
  <ConfirmActionButton
    title={`Delete ${label}?`}
    description={description}
    confirmLabel="Delete"
    destructive
    pending={pending}
    iconOnly
    triggerVariant="ghost"
    triggerClassName="text-destructive hover:text-destructive"
    ariaLabel={`Delete ${label}`}
    onConfirm={onConfirm}
  >
    <Trash2 className="h-4 w-4" aria-hidden="true" />
  </ConfirmActionButton>
);

/**
 * Search + pagination state for one admin list. The input value updates
 * immediately (focus is never lost); filtering uses the deferred value so
 * typing stays responsive over the capped row set.
 */
const useAdminList = <T,>(rows: readonly T[], fields: readonly SearchField<T>[]) => {
  const [query, setQueryState] = useState("");
  const [page, setPage] = useState(1);
  const deferredQuery = useDeferredValue(query);
  const setQuery = useCallback((value: string) => {
    setQueryState(value);
    setPage(1);
  }, []);
  const filtered = useMemo(
    () => filterBySearch(rows, deferredQuery, fields),
    [rows, deferredQuery, fields],
  );
  const paged = useMemo(() => paginate(filtered, page), [filtered, page]);
  return { query, setQuery, deferredQuery, filtered, paged, setPage };
};

/* ------------------------------------------------------------------- Admin */

const Admin = () => {
  usePageTitle("Admin Console");
  const qc = useQueryClient();
  const { profile, signOut } = useAuth();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  // Tab state lives in ?tab= so links are shareable and back/forward works.
  // Legacy #hash links are honoured on load and normalised (replace) below.
  const view = parseAdminTab(searchParams, location.hash);

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam !== view || location.hash) {
      const next = new URLSearchParams(searchParams);
      next.set("tab", view);
      navigate(
        { pathname: location.pathname, search: `?${next.toString()}`, hash: "" },
        { replace: true },
      );
    }
  }, [searchParams, location.hash, location.pathname, view, navigate]);

  const navigateView = useCallback(
    (next: AdminView) => {
      if (next === view) return;
      const params = new URLSearchParams(searchParams);
      params.set("tab", next);
      // Push (not replace) so browser back/forward moves between tabs.
      navigate({ pathname: location.pathname, search: `?${params.toString()}`, hash: "" });
    },
    [view, searchParams, location.pathname, navigate],
  );

  const [editingJob, setEditingJob] = useState<JobRow | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [broadcast, setBroadcast] = useState<BroadcastState>({
    subject: "",
    body: "",
    audience: "all_users",
    selected_user_ids: [],
  });
  const [broadcastAttempted, setBroadcastAttempted] = useState(false);
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [recipientSearch, setRecipientSearch] = useState("");
  const [recipientResults, setRecipientResults] = useState<Recipient[]>([]);
  const [recipientSearchError, setRecipientSearchError] = useState<string | null>(null);
  const [settingValues, setSettingValues] = useState<Record<string, string>>({});
  const [savingSetting, setSavingSetting] = useState<string | null>(null);
  const [resendTestTo, setResendTestTo] = useState("");
  const [sendingResendTest, setSendingResendTest] = useState(false);
  const [testingAI, setTestingAI] = useState(false);
  const [testingPayments, setTestingPayments] = useState(false);
  const [googleGuideOpen, setGoogleGuideOpen] = useState(false);
  const [pendingRoleChange, setPendingRoleChange] = useState<PendingRoleChange | null>(null);
  const [pendingSellerChange, setPendingSellerChange] = useState<PendingSellerChange | null>(null);
  const [pendingKidSafe, setPendingKidSafe] = useState<MarketplaceListing | null>(null);
  const [sellerPage, setSellerPage] = useState(1);

  const invalidateAdmin = useCallback(() => {
    void qc.invalidateQueries({
      predicate: (query) =>
        typeof query.queryKey[0] === "string" &&
        (query.queryKey[0].startsWith("admin-") ||
          query.queryKey[0].startsWith("approved-reviews")),
    });
  }, [qc]);

  // Realtime — refresh admin data on any change. Only active queries
  // refetch; the rest are marked stale for when their tab opens.
  useEffect(() => {
    const tables = [
      "jobs", "applications", "profiles", "user_roles", "paystack_subscribers",
      "cv_export_purchases", "reviews", "newsletter_subscribers",
      "contact_messages", "learning_modules", "marketplace_products",
      "seller_accounts", "events",
    ];
    const channel = supabase.channel("admin-live");
    tables.forEach((table) => {
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table },
        () => invalidateAdmin(),
      );
    });
    channel.subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [invalidateAdmin]);

  // Broadcast recipient search (server-verified edge function).
  useEffect(() => {
    if (view !== "broadcast" || broadcast.audience !== "selected_users") return;
    const query = recipientSearch.trim();
    if (query.length <= 1) {
      setRecipientResults([]);
      setRecipientSearchError(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        const { data, error } = await supabase.functions.invoke("admin-broadcast", {
          body: { action: "search_users", query },
        });
        if (cancelled) return;
        const bodyError = edgeFunctionBodyError(data);
        if (error || bodyError) {
          setRecipientResults([]);
          setRecipientSearchError(
            bodyError ??
              (await edgeFunctionErrorMessage(error, "Recipient search failed. Try again.")),
          );
          return;
        }
        const users = asRecord(data)?.users;
        setRecipientSearchError(null);
        setRecipientResults(
          Array.isArray(users)
            ? users.flatMap((user) => {
                const record = asRecord(user);
                const id = stringField(record, "id");
                if (!id) return [];
                return [{
                  id,
                  email: stringField(record, "email") ?? "",
                  name: stringField(record, "name") ?? "",
                }];
              })
            : [],
        );
      })();
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [recipientSearch, view, broadcast.audience]);

  /* -------------------------------------------------------------- queries
     Each query is enabled only for the view(s) that display it, throws on
     error (surfaced as an ErrorState with retry), and stays fresh 30s. */

  const countsQuery = useQuery({
    queryKey: ["admin-overview-counts"],
    enabled: view === "overview" || view === "broadcast",
    staleTime: ADMIN_STALE_TIME_MS,
    queryFn: async (): Promise<OverviewCounts> => {
      const head = { count: "exact" as const, head: true };
      const results = await Promise.all([
        supabase.from("profiles").select("id", head),
        supabase.from("jobs").select("id", head),
        supabase.from("jobs").select("id", head).eq("is_active", true),
        supabase.from("applications").select("id", head),
        supabase.from("reviews").select("id", head),
        supabase.from("newsletter_subscribers").select("id", head),
        supabase.from("paystack_subscribers").select("id", head).eq("status", "active"),
        supabase.from("user_roles").select("id", head).eq("role", "admin"),
        supabase.from("user_roles").select("id", head).eq("role", "employer"),
        supabase.from("user_roles").select("id", head).eq("role", "job_seeker"),
      ]);
      const counts = results.map((result) => {
        if (result.error) throw result.error;
        return result.count ?? 0;
      });
      return {
        profiles: counts[0],
        jobs: counts[1],
        activeJobs: counts[2],
        applications: counts[3],
        reviews: counts[4],
        newsletter: counts[5],
        activeSubscribers: counts[6],
        admins: counts[7],
        employers: counts[8],
        jobSeekers: counts[9],
      };
    },
  });

  /** Sidebar badge + overview KPI; one cheap head-count, always relevant. */
  const pendingReviewsQuery = useQuery({
    queryKey: ["admin-pending-reviews-count"],
    staleTime: ADMIN_STALE_TIME_MS,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("reviews")
        .select("id", { count: "exact", head: true })
        .eq("is_approved", false);
      if (error) throw error;
      return count ?? 0;
    },
  });

  /** Tier/status only, capped — enough to aggregate MRR without PII. */
  const activeSubsQuery = useQuery({
    queryKey: ["admin-active-subs-aggregate"],
    enabled: view === "overview" || view === "transactions",
    staleTime: ADMIN_STALE_TIME_MS,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("paystack_subscribers")
        .select("tier, status")
        .eq("status", "active")
        .limit(ADMIN_LIST_LIMIT);
      if (error) throw error;
      return data ?? [];
    },
  });

  const activityQuery = useQuery({
    queryKey: ["admin-recent-activity"],
    enabled: view === "overview",
    staleTime: ADMIN_STALE_TIME_MS,
    queryFn: async (): Promise<ActivityItem[]> => {
      const [applications, jobs, subs, reviews] = await Promise.all([
        supabase
          .from("applications")
          .select("id, created_at, jobs(title)")
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("jobs")
          .select("id, title, created_at")
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("paystack_subscribers")
          .select("id, tier, email, created_at")
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("reviews")
          .select("id, name, is_approved, created_at")
          .order("created_at", { ascending: false })
          .limit(5),
      ]);
      for (const result of [applications, jobs, subs, reviews]) {
        if (result.error) throw result.error;
      }
      const items: ActivityItem[] = [
        ...(applications.data ?? []).map((row) => ({
          type: "application" as const,
          at: row.created_at,
          label: `New application for ${row.jobs?.title || "a job"}`,
        })),
        ...(jobs.data ?? []).map((row) => ({
          type: "job" as const,
          at: row.created_at,
          label: `Job posted: ${row.title}`,
        })),
        ...(subs.data ?? []).map((row) => ({
          type: "tx" as const,
          at: row.created_at,
          label: `${tierLabel(row.tier)} subscription · ${row.email}`,
        })),
        ...(reviews.data ?? []).map((row) => ({
          type: "review" as const,
          at: row.created_at,
          label: `Review by ${row.name}${row.is_approved ? "" : " (pending)"}`,
        })),
      ];
      return items
        .sort((a, b) => +new Date(b.at) - +new Date(a.at))
        .slice(0, 10);
    },
  });

  const cvExportRevenueQuery = useQuery({
    queryKey: ["admin-cv-export-revenue"],
    enabled: view === "overview",
    staleTime: ADMIN_STALE_TIME_MS,
    refetchInterval: 30_000,
    queryFn: async () => {
      // The generated client types have not picked up this migration's RPC yet.
      const revenueRpc = supabase.rpc as unknown as (
        name: "admin_cv_export_revenue",
      ) => PromiseLike<{
        data: { total_amount: number; purchase_count: number }[] | null;
        error: Error | null;
      }>;
      const { data, error } = await revenueRpc("admin_cv_export_revenue");
      if (error) throw error;
      return data?.[0] ?? { total_amount: 0, purchase_count: 0 };
    },
  });

  const jobsQuery = useQuery({
    queryKey: ["admin-jobs"],
    enabled: view === "jobs",
    staleTime: ADMIN_STALE_TIME_MS,
    queryFn: async (): Promise<JobRow[]> => {
      const { data, error } = await supabase
        .from("jobs")
        .select(
          "id, title, company, location, type, category, salary_range, description, is_active, is_verified, created_at",
        )
        .order("created_at", { ascending: false })
        .limit(ADMIN_LIST_LIMIT);
      if (error) throw error;
      return data ?? [];
    },
  });

  const applicationsQuery = useQuery({
    queryKey: ["admin-applications"],
    enabled: view === "applications",
    staleTime: ADMIN_STALE_TIME_MS,
    queryFn: async (): Promise<ApplicationRow[]> => {
      const { data, error } = await supabase
        .from("applications")
        .select(
          "id, status, created_at, reviewing_at, reviewed_at, shortlisted_at, hired_at, rejected_at, jobs(title, company)",
        )
        .order("created_at", { ascending: false })
        .limit(ADMIN_LIST_LIMIT);
      if (error) throw error;
      return (data ?? []) as unknown as ApplicationRow[];
    },
  });

  const profilesQuery = useQuery({
    queryKey: ["admin-profiles"],
    enabled: view === "users",
    staleTime: ADMIN_STALE_TIME_MS,
    queryFn: async (): Promise<ProfileRow[]> => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, user_id, full_name, phone, created_at")
        .order("created_at", { ascending: false })
        .limit(ADMIN_LIST_LIMIT);
      if (error) throw error;
      return data ?? [];
    },
  });

  const profileIds = (profilesQuery.data ?? []).map((row) => row.user_id);
  const rolesQuery = useQuery({
    // Roles for exactly the displayed profiles, so the 500-row cap can
    // never silently mislabel a visible user's role.
    queryKey: ["admin-roles", profileIds],
    enabled: view === "users" && profilesQuery.data !== undefined,
    staleTime: ADMIN_STALE_TIME_MS,
    queryFn: async (): Promise<RoleRow[]> => {
      if (profileIds.length === 0) return [];
      const { data, error } = await supabase
        .from("user_roles")
        .select("*")
        .in("user_id", profileIds)
        .limit(ADMIN_LIST_LIMIT);
      if (error) throw error;
      return data ?? [];
    },
  });

  const subscribersQuery = useQuery({
    queryKey: ["admin-subscribers"],
    enabled: view === "subscribers",
    staleTime: ADMIN_STALE_TIME_MS,
    queryFn: async (): Promise<SubscriberRow[]> => {
      const { data, error } = await supabase
        .from("newsletter_subscribers")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(ADMIN_LIST_LIMIT);
      if (error) throw error;
      return data ?? [];
    },
  });

  const messagesQuery = useQuery({
    queryKey: ["admin-messages"],
    enabled: view === "messages",
    staleTime: ADMIN_STALE_TIME_MS,
    queryFn: async (): Promise<MessageRow[]> => {
      const { data, error } = await supabase
        .from("contact_messages")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(ADMIN_LIST_LIMIT);
      if (error) throw error;
      return data ?? [];
    },
  });

  const reviewsQuery = useQuery({
    queryKey: ["admin-reviews"],
    enabled: view === "reviews",
    staleTime: ADMIN_STALE_TIME_MS,
    queryFn: async (): Promise<ReviewRow[]> => {
      const { data, error } = await supabase
        .from("reviews")
        .select("id, name, role, location, highlight, text, rating, is_approved, created_at")
        .order("created_at", { ascending: false })
        .limit(ADMIN_LIST_LIMIT);
      if (error) throw error;
      return data ?? [];
    },
  });

  const paystackSubsQuery = useQuery({
    queryKey: ["admin-paystack-subs"],
    enabled: view === "transactions",
    staleTime: ADMIN_STALE_TIME_MS,
    queryFn: async (): Promise<PaystackSubscriberRow[]> => {
      const { data, error } = await supabase
        .from("paystack_subscribers")
        .select(
          "id, email, tier, status, customer_code, subscription_code, current_period_end, created_at",
        )
        .order("created_at", { ascending: false })
        .limit(ADMIN_LIST_LIMIT);
      if (error) throw error;
      return data ?? [];
    },
  });

  const integrationSettingsQuery = useQuery({
    queryKey: ["admin-integration-settings"],
    enabled: view === "settings",
    staleTime: ADMIN_STALE_TIME_MS,
    queryFn: async (): Promise<IntegrationSetting[]> => {
      const { data, error } = await supabase.functions.invoke(
        "admin-provider-settings",
        { body: { action: "list" } },
      );
      if (error) {
        throw new Error(
          await edgeFunctionErrorMessage(error, "Could not load integration settings"),
        );
      }
      const bodyError = edgeFunctionBodyError(data);
      if (bodyError) throw new Error(bodyError);
      const settings = asRecord(data)?.settings;
      if (!Array.isArray(settings)) return [];
      return settings.flatMap((setting) => {
        const record = asRecord(setting);
        const key = stringField(record, "key");
        if (!record || !key) return [];
        return [{
          key,
          configured: record.configured === true,
          updated_at: stringField(record, "updated_at") ?? "",
          value: typeof record.value === "string" ? record.value : null,
          secret: record.secret === true,
        }];
      });
    },
  });

  // Kids Oversight: aggregates only — deliberately no child names/PII here.
  const kidsStatsQuery = useQuery({
    queryKey: ["admin-kids-stats"],
    enabled: view === "kids",
    staleTime: ADMIN_STALE_TIME_MS,
    queryFn: async () => {
      const head = { count: "exact" as const, head: true };
      const results = await Promise.all([
        supabase.from("kid_profiles").select("id", head),
        supabase.from("learning_modules").select("id", head),
        supabase.from("learning_modules").select("id", head).eq("is_active", true),
        supabase.from("kid_quiz_attempts").select("id", head),
        supabase.from("kid_learning_progress").select("id", head),
        supabase.from("kid_learning_progress").select("id", head).eq("status", "mastered"),
      ]);
      const counts = results.map((result) => {
        if (result.error) throw result.error;
        return result.count ?? 0;
      });
      return {
        kidProfiles: counts[0],
        modules: counts[1],
        activeModules: counts[2],
        attempts: counts[3],
        progressTotal: counts[4],
        progressMastered: counts[5],
      };
    },
  });

  const learningModulesQuery = useQuery({
    queryKey: ["admin-learning-modules"],
    enabled: view === "kids",
    staleTime: ADMIN_STALE_TIME_MS,
    queryFn: async (): Promise<LearningModuleRow[]> => {
      const { data, error } = await supabase
        .from("learning_modules")
        .select("id, title, subject, age_tier, sort_order, is_active")
        .order("age_tier", { ascending: true })
        .order("sort_order", { ascending: true })
        .limit(ADMIN_LIST_LIMIT);
      if (error) throw error;
      return data ?? [];
    },
  });

  // Marketplace moderation. RLS admin policies gate every query below.
  const marketplaceListingsQuery = useQuery({
    queryKey: ["admin-marketplace-listings"],
    enabled: view === "marketplace",
    staleTime: ADMIN_STALE_TIME_MS,
    queryFn: async (): Promise<MarketplaceListing[]> => {
      const { data, error } = await marketplaceDb
        .from("marketplace_products")
        .select(
          "id, seller_id, title, author, description, price_kes, age_tier, format, cover_url, stock, requested_kids_safe, is_kids_safe, is_approved, approval_status, is_active, created_at, updated_at, seller_accounts(store_name, city, status)",
        )
        .order("created_at", { ascending: false })
        .limit(ADMIN_LIST_LIMIT);
      if (error) throw error;
      return (data ?? []) as unknown as MarketplaceListing[];
    },
  });

  const sellerAccountsQuery = useQuery({
    queryKey: ["admin-seller-accounts"],
    enabled: view === "marketplace",
    staleTime: ADMIN_STALE_TIME_MS,
    queryFn: async (): Promise<SellerRow[]> => {
      const { data, error } = await supabase
        .from("seller_accounts")
        .select("id, store_name, city, status, launch_plan, is_active, created_at")
        .order("created_at", { ascending: false })
        .limit(ADMIN_LIST_LIMIT);
      if (error) throw error;
      return data ?? [];
    },
  });

  /* ------------------------------------------------------------ mutations
     Every mutation toasts on error; buttons disable (per-row where the
     mutation variables identify the row) while pending. */

  const toggleModuleActive = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const { error } = await supabase
        .from("learning_modules")
        .update({ is_active: isActive })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Module updated.");
      invalidateAdmin();
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Couldn't update that module.")),
  });

  const moderateListing = useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: Record<string, unknown>;
    }) => {
      const { error } = await marketplaceDb
        .from("marketplace_products")
        .update(patch)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Listing updated.");
      invalidateAdmin();
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Couldn't update that listing.")),
  });

  const updateSellerStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase
        .from("seller_accounts")
        .update({ status })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Seller updated.");
      invalidateAdmin();
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Couldn't update that seller.")),
  });

  const deleteMutation = useMutation({
    mutationFn: async ({ table, id }: { table: DeleteTable; id: string }) => {
      let error: { message: string } | null = null;
      switch (table) {
        case "jobs":
          ({ error } = await supabase.from("jobs").delete().eq("id", id));
          break;
        case "applications":
          ({ error } = await supabase.from("applications").delete().eq("id", id));
          break;
        case "newsletter_subscribers":
          ({ error } = await supabase
            .from("newsletter_subscribers")
            .delete()
            .eq("id", id));
          break;
        case "contact_messages":
          ({ error } = await supabase.from("contact_messages").delete().eq("id", id));
          break;
        case "reviews":
          ({ error } = await supabase.from("reviews").delete().eq("id", id));
          break;
        case "paystack_subscribers":
          ({ error } = await supabase
            .from("paystack_subscribers")
            .delete()
            .eq("id", id));
          break;
      }
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Deleted");
      invalidateAdmin();
    },
    onError: (error) => toast.error(errorMessage(error, "Couldn't delete that record.")),
  });

  const deleteUser = useMutation({
    mutationFn: async (userId: string) => {
      const { data, error } = await supabase.functions.invoke("admin-delete-user", {
        body: { user_id: userId },
      });
      if (error) {
        throw new Error(await edgeFunctionErrorMessage(error, "Couldn't delete that user."));
      }
      const bodyError = edgeFunctionBodyError(data);
      if (bodyError) throw new Error(bodyError);
    },
    onSuccess: () => {
      toast.success("User account deleted");
      invalidateAdmin();
    },
    onError: (error) => toast.error(errorMessage(error, "Couldn't delete that user.")),
  });

  const approveReview = useMutation({
    mutationFn: async ({ id, approved }: { id: string; approved: boolean }) => {
      const { error } = await supabase
        .from("reviews")
        .update({ is_approved: approved })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Review updated");
      invalidateAdmin();
    },
    onError: (error) => toast.error(errorMessage(error, "Couldn't update that review.")),
  });

  const updateJob = useMutation({
    mutationFn: async (job: JobRow) => {
      const { error } = await supabase
        .from("jobs")
        .update({
          title: job.title,
          company: job.company,
          location: job.location,
          type: job.type,
          category: job.category,
          salary_range: job.salary_range,
          description: job.description,
          is_active: job.is_active,
          is_verified: job.is_verified,
        })
        .eq("id", job.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Job updated");
      invalidateAdmin();
      setEditingJob(null);
    },
    onError: (error) => toast.error(errorMessage(error, "Couldn't update that job.")),
  });

  const updateAppStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase
        .from("applications")
        .update({ status })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Application updated");
      invalidateAdmin();
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Couldn't update that application.")),
  });

  const changeUserRole = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: AppRole }) => {
      const { error: deleteError } = await supabase
        .from("user_roles")
        .delete()
        .eq("user_id", userId);
      if (deleteError) throw deleteError;
      const { error } = await supabase
        .from("user_roles")
        .insert({ user_id: userId, role });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Role updated");
      invalidateAdmin();
    },
    onError: (error) => toast.error(errorMessage(error, "Couldn't change that role.")),
  });

  /* ------------------------------------------------- edge-function actions */

  const broadcastErrors = {
    subject: broadcast.subject.trim() ? null : "Subject is required.",
    body: broadcastBodyText(broadcast.body) ? null : "Message is required.",
    recipients:
      broadcast.audience === "selected_users" &&
      broadcast.selected_user_ids.length === 0
        ? "Select at least one recipient."
        : null,
  };
  const broadcastValid =
    !broadcastErrors.subject && !broadcastErrors.body && !broadcastErrors.recipients;

  const sendBroadcast = async () => {
    if (!broadcastValid) {
      setBroadcastAttempted(true);
      toast.error("Fix the highlighted broadcast fields first.");
      throw new Error("Broadcast is incomplete");
    }
    setSendingBroadcast(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-broadcast", {
        body: broadcast,
      });
      if (error) throw error;
      const bodyError = edgeFunctionBodyError(data);
      if (bodyError) throw new Error(bodyError);
      const queued = numberField(data, "queued");
      const failed = numberField(data, "failed");
      if (failed) {
        toast.warning(`Queued ${queued} recipients; ${failed} could not be queued.`);
      } else {
        toast.success(`Broadcast queued to ${queued} recipients`);
      }
      setBroadcast((current) => ({
        subject: "",
        body: "",
        audience: current.audience,
        selected_user_ids: [],
      }));
      setBroadcastAttempted(false);
      setRecipientSearch("");
    } catch (error) {
      toast.error(await edgeFunctionErrorMessage(error, "Broadcast failed"));
      throw error instanceof Error ? error : new Error("Broadcast failed");
    } finally {
      setSendingBroadcast(false);
    }
  };

  const integrationMap = useMemo(
    () =>
      Object.fromEntries(
        (integrationSettingsQuery.data ?? []).map((setting) => [setting.key, setting]),
      ) as Record<string, IntegrationSetting | undefined>,
    [integrationSettingsQuery.data],
  );

  const saveIntegrationSetting = async (key: string, effectiveValue: string) => {
    const value = effectiveValue.trim();
    if (!value) {
      toast.error("Enter a value before saving");
      return;
    }
    setSavingSetting(key);
    try {
      const { data, error } = await supabase.functions.invoke(
        "admin-provider-settings",
        { body: { action: "save", key, value } },
      );
      if (error) throw error;
      const bodyError = edgeFunctionBodyError(data);
      if (bodyError) throw new Error(bodyError);
      setSettingValues((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
      invalidateAdmin();
      toast.success("Integration setting saved securely");
    } catch (error) {
      toast.error(
        await edgeFunctionErrorMessage(error, "Could not save integration setting"),
      );
    } finally {
      setSavingSetting(null);
    }
  };

  const sendResendTest = async () => {
    setSendingResendTest(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "admin-provider-settings",
        { body: { action: "test_resend", to: resendTestTo } },
      );
      if (error) throw error;
      const bodyError = edgeFunctionBodyError(data);
      if (bodyError) throw new Error(bodyError);
      toast.success("Resend test email sent");
    } catch (error) {
      toast.error(await edgeFunctionErrorMessage(error, "Could not send Resend test"));
    } finally {
      setSendingResendTest(false);
    }
  };

  const testActiveAI = async () => {
    setTestingAI(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "admin-provider-settings",
        { body: { action: "test_ai_provider" } },
      );
      if (error) throw error;
      const bodyError = edgeFunctionBodyError(data);
      if (bodyError) throw new Error(bodyError);
      const provider =
        stringField(data, "provider") === "gemini" ? "Google Gemini" : "OpenAI";
      toast.success(
        `${provider} is working with ${stringField(data, "model") ?? "the configured model"}`,
      );
    } catch (error) {
      toast.error(
        await edgeFunctionErrorMessage(error, "Could not test the active AI provider"),
      );
    } finally {
      setTestingAI(false);
    }
  };

  const testPayments = async () => {
    setTestingPayments(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "admin-provider-settings",
        { body: { action: "test_payments" } },
      );
      if (error) throw error;
      const bodyError = edgeFunctionBodyError(data);
      if (bodyError) throw new Error(bodyError);
      const providers = asRecord(data)?.providers;
      const names = Array.isArray(providers)
        ? providers.filter((name): name is string => typeof name === "string")
        : [];
      toast.success(
        `${names.length ? names.join(" and ") : "Paystack"} payment credentials are working`,
      );
    } catch (error) {
      toast.error(
        await edgeFunctionErrorMessage(error, "Could not test payment credentials"),
      );
    } finally {
      setTestingPayments(false);
    }
  };

  /* ------------------------------------------------------------ derived */

  const counts = countsQuery.data;
  const pendingReviews = pendingReviewsQuery.data ?? 0;
  const activeSubsRows = activeSubsQuery.data ?? [];
  const activeSubsCapped = activeSubsRows.length >= ADMIN_LIST_LIMIT;
  const totalRevenue = activeSubsRows.reduce(
    (sum, row) => sum + tierPrice(row.tier),
    0,
  );
  const activeSubs = counts?.activeSubscribers ?? activeSubsRows.length;

  const roleMap = useMemo(() => {
    const map: Record<string, AppRole> = {};
    (rolesQuery.data ?? []).forEach((row) => {
      map[row.user_id] = row.role;
    });
    return map;
  }, [rolesQuery.data]);

  const sortedListings = useMemo(() => {
    const rank = (listing: MarketplaceListing) => {
      const status = approvalStatus(listing);
      return status === "pending" ? 0 : status === "approved" ? 1 : 2;
    };
    return [...(marketplaceListingsQuery.data ?? [])].sort(
      (a, b) =>
        rank(a) - rank(b) || +new Date(b.created_at) - +new Date(a.created_at),
    );
  }, [marketplaceListingsQuery.data]);
  const pendingListings = sortedListings.filter(
    (listing) => approvalStatus(listing) === "pending",
  ).length;

  const jobsList = useAdminList(jobsQuery.data ?? [], JOB_SEARCH_FIELDS);
  const applicationsList = useAdminList(
    applicationsQuery.data ?? [],
    APPLICATION_SEARCH_FIELDS,
  );
  const usersList = useAdminList(profilesQuery.data ?? [], USER_SEARCH_FIELDS);
  const reviewsList = useAdminList(reviewsQuery.data ?? [], REVIEW_SEARCH_FIELDS);
  const transactionsList = useAdminList(
    paystackSubsQuery.data ?? [],
    TRANSACTION_SEARCH_FIELDS,
  );
  const subscribersList = useAdminList(
    subscribersQuery.data ?? [],
    SUBSCRIBER_SEARCH_FIELDS,
  );
  const messagesList = useAdminList(messagesQuery.data ?? [], MESSAGE_SEARCH_FIELDS);
  const listingsList = useAdminList(sortedListings, LISTING_SEARCH_FIELDS);
  const modulesList = useAdminList(
    learningModulesQuery.data ?? [],
    MODULE_SEARCH_FIELDS,
  );

  const filteredSellers = useMemo(
    () =>
      filterBySearch(
        sellerAccountsQuery.data ?? [],
        listingsList.deferredQuery,
        SELLER_SEARCH_FIELDS,
      ),
    [sellerAccountsQuery.data, listingsList.deferredQuery],
  );
  const pagedSellers = useMemo(
    () => paginate(filteredSellers, sellerPage),
    [filteredSellers, sellerPage],
  );

  const audienceCount: Record<BroadcastAudience, number | null> = {
    all_users: counts?.profiles ?? null,
    active_subscribers: counts?.activeSubscribers ?? null,
    newsletter: counts?.newsletter ?? null,
    selected_users: broadcast.selected_user_ids.length,
  };
  const broadcastRecipientCount = audienceCount[broadcast.audience];

  const overviewAsOf = Math.max(
    countsQuery.dataUpdatedAt,
    activityQuery.dataUpdatedAt,
    activeSubsQuery.dataUpdatedAt,
    cvExportRevenueQuery.dataUpdatedAt,
  );
  const overviewFetching =
    countsQuery.isFetching ||
    activityQuery.isFetching ||
    activeSubsQuery.isFetching ||
    cvExportRevenueQuery.isFetching;

  const deletePendingFor = (table: DeleteTable, id: string) =>
    deleteMutation.isPending &&
    deleteMutation.variables?.table === table &&
    deleteMutation.variables?.id === id;

  /** Standard list shell: search, capped note, states, rows, pagination. */
  const listShell = ({
    searchId,
    searchLabel,
    searchPlaceholder,
    list,
    totalRows,
    emptyTitle,
    emptyHint,
    children,
  }: {
    searchId: string;
    searchLabel: string;
    searchPlaceholder: string;
    list: ReturnType<typeof useAdminList<never>> | {
      query: string;
      setQuery: (value: string) => void;
      filtered: readonly unknown[];
      paged: ReturnType<typeof paginate<unknown>>;
      setPage: (page: number) => void;
    };
    totalRows: number;
    emptyTitle: string;
    emptyHint: string;
    children: ReactNode;
  }) => (
    <div className="space-y-3">
      <SearchInput
        id={searchId}
        label={searchLabel}
        value={list.query}
        onChange={list.setQuery}
        placeholder={searchPlaceholder}
      />
      {cappedNote(totalRows)}
      {totalRows === 0 ? (
        <EmptyState title={emptyTitle} hint={emptyHint} />
      ) : list.filtered.length === 0 ? (
        <EmptyState
          title="No matches for that search"
          hint="Try a different search, or clear it to see everything."
        />
      ) : (
        <>
          {children}
          <PaginationControls
            page={list.paged.page}
            totalPages={list.paged.totalPages}
            total={list.paged.total}
            start={list.paged.start}
            end={list.paged.end}
            onPageChange={list.setPage}
            label={`${searchLabel} pagination`}
          />
        </>
      )}
    </div>
  );

  /* ---------------------------------------------------------------- views
     Views are inline JSX returned from a switch — never nested component
     definitions — so search/broadcast inputs keep focus while typing. */

  const renderView = (): ReactNode => {
    switch (view) {
      case "overview": {
        if (countsQuery.isLoading || activityQuery.isLoading) {
          return <LoadingState label="Loading overview…" />;
        }
        const overviewError =
          countsQuery.error ?? activityQuery.error ?? activeSubsQuery.error;
        if (overviewError || !counts) {
          return (
            <ErrorState
              title="Couldn't load the overview"
              message={errorMessage(overviewError, "Overview data failed to load.")}
              retrying={overviewFetching}
              onRetry={invalidateAdmin}
            />
          );
        }
        const activity = activityQuery.data ?? [];
        return (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground" aria-live="polite">
                {overviewAsOf
                  ? `Counts as of ${formatAdminDateTime(overviewAsOf)} (Africa/Nairobi)`
                  : "Counts loading…"}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-2"
                disabled={overviewFetching}
                onClick={invalidateAdmin}
              >
                <RefreshCw
                  className={`h-4 w-4 ${overviewFetching ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                Refresh
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard
                icon={DollarSign}
                label="MRR (Active)"
                value={formatKesAmount(totalRevenue)}
                sub={`${activeSubs} active subs${activeSubsCapped ? ` · based on first ${ADMIN_LIST_LIMIT}` : ""}`}
                tone="bg-primary"
              />
              <KpiCard
                icon={CreditCard}
                label="CV Export Revenue"
                value={
                  cvExportRevenueQuery.isLoading
                    ? "…"
                    : cvExportRevenueQuery.isError
                      ? "—"
                      : formatMinorCurrency(cvExportRevenueQuery.data?.total_amount)
                }
                sub={
                  cvExportRevenueQuery.isError
                    ? "couldn't load live total"
                    : `${cvExportRevenueQuery.data?.purchase_count ?? 0} verified/exported purchases · live`
                }
                tone="bg-secondary"
              />
              <KpiCard
                icon={Users}
                label="Total Users"
                value={counts.profiles}
                sub={`${counts.admins} admins · ${counts.employers} employers`}
                tone="bg-primary"
              />
              <KpiCard
                icon={Star}
                label="Pending Reviews"
                value={pendingReviews}
                sub={`${counts.reviews} total`}
                tone="bg-secondary"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard icon={UserCheck} label="Job Seekers" value={counts.jobSeekers} tone="bg-primary" />
              <KpiCard icon={Briefcase} label="Employers" value={counts.employers} tone="bg-secondary" />
              <KpiCard
                icon={BarChart3}
                label="Jobs Posted"
                value={counts.jobs}
                sub={`${counts.activeJobs} active`}
                tone="bg-primary"
              />
              <KpiCard icon={FileText} label="Applications" value={counts.applications} tone="bg-secondary" />
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <Card className="p-6 lg:col-span-2">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
                    <h2 className="font-display font-semibold">Live Activity Feed</h2>
                  </div>
                  <Badge variant="outline" className="text-[10px]">real-time</Badge>
                </div>
                {activity.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No activity yet.</p>
                ) : (
                  <div className="space-y-3">
                    {activity.map((item, index) => (
                      <div
                        key={`${item.type}-${item.at}-${index}`}
                        className="flex items-center justify-between gap-3 border-b pb-3 text-sm last:border-0 last:pb-0"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted">
                            {item.type === "application" && <FileText className="h-4 w-4 text-primary" aria-hidden="true" />}
                            {item.type === "job" && <Briefcase className="h-4 w-4 text-secondary" aria-hidden="true" />}
                            {item.type === "tx" && <CreditCard className="h-4 w-4 text-primary" aria-hidden="true" />}
                            {item.type === "review" && <Star className="h-4 w-4 text-secondary" aria-hidden="true" />}
                          </div>
                          <span className="truncate">{item.label}</span>
                        </div>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {formatAdminDateTime(item.at)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="p-6">
                <div className="mb-4 flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" />
                  <h2 className="font-display font-semibold">Quick Actions</h2>
                </div>
                <div className="space-y-2">
                  <Button type="button" variant="outline" className="w-full justify-start gap-2" onClick={() => navigateView("jobs")}>
                    <Briefcase className="h-4 w-4" aria-hidden="true" /> Manage jobs
                  </Button>
                  <Button type="button" variant="outline" className="w-full justify-start gap-2" onClick={() => navigateView("users")}>
                    <UserCog className="h-4 w-4" aria-hidden="true" /> Manage users
                  </Button>
                  <Button type="button" variant="outline" className="w-full justify-start gap-2" onClick={() => navigateView("reviews")}>
                    <Star className="h-4 w-4" aria-hidden="true" /> Moderate reviews ({pendingReviews})
                  </Button>
                  <Button type="button" variant="outline" className="w-full justify-start gap-2" onClick={() => navigateView("transactions")}>
                    <CreditCard className="h-4 w-4" aria-hidden="true" /> View transactions
                  </Button>
                </div>
              </Card>
            </div>
          </div>
        );
      }

      case "jobs": {
        if (jobsQuery.isLoading) return <LoadingState label="Loading jobs…" />;
        if (jobsQuery.isError) {
          return (
            <ErrorState
              title="Couldn't load jobs"
              message={errorMessage(jobsQuery.error, "Jobs failed to load.")}
              retrying={jobsQuery.isFetching}
              onRetry={() => void jobsQuery.refetch()}
            />
          );
        }
        return listShell({
          searchId: "admin-jobs-search",
          searchLabel: "Search jobs",
          searchPlaceholder: "Search title, company or location…",
          list: jobsList,
          totalRows: jobsQuery.data?.length ?? 0,
          emptyTitle: "No jobs posted yet.",
          emptyHint: "Jobs posted by employers will appear here for moderation.",
          children: jobsList.paged.items.map((job) => (
            <Card
              key={job.id}
              className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{job.title}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {job.company} · {job.location}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1">
                  <StatusBadge status={job.is_active} label={job.is_active ? "Active" : "Inactive"} />
                  {job.is_verified && <StatusBadge status="verified" label="Verified" />}
                  <span className="text-[10px] text-muted-foreground">
                    {formatAdminDate(job.created_at)}
                  </span>
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={`Edit job ${job.title}`}
                  onClick={() => setEditingJob(job)}
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </Button>
                <ConfirmDeleteButton
                  label="job"
                  description={`"${job.title}" at ${job.company} will be removed from the platform. This cannot be undone.`}
                  pending={deletePendingFor("jobs", job.id)}
                  onConfirm={() =>
                    deleteMutation.mutateAsync({ table: "jobs", id: job.id })
                  }
                />
              </div>
            </Card>
          )),
        });
      }

      case "applications": {
        if (applicationsQuery.isLoading) {
          return <LoadingState label="Loading applications…" />;
        }
        if (applicationsQuery.isError) {
          return (
            <ErrorState
              title="Couldn't load applications"
              message={errorMessage(applicationsQuery.error, "Applications failed to load.")}
              retrying={applicationsQuery.isFetching}
              onRetry={() => void applicationsQuery.refetch()}
            />
          );
        }
        return listShell({
          searchId: "admin-applications-search",
          searchLabel: "Search applications",
          searchPlaceholder: "Search job, company or status…",
          list: applicationsList,
          totalRows: applicationsQuery.data?.length ?? 0,
          emptyTitle: "No applications yet.",
          emptyHint: "Applications submitted by job seekers will appear here.",
          children: applicationsList.paged.items.map((application) => {
            const pending =
              updateAppStatus.isPending &&
              updateAppStatus.variables?.id === application.id;
            return (
              <Card
                key={application.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {application.jobs?.title || "Job"} — {application.jobs?.company ?? "—"}
                  </p>
                  <div className="mt-1">
                    <StatusBadge status={application.status} />
                  </div>
                  <ApplicationStatusHistory
                    compact
                    className="mt-2"
                    created_at={application.created_at}
                    reviewing_at={application.reviewing_at}
                    reviewed_at={application.reviewed_at}
                    shortlisted_at={application.shortlisted_at}
                    hired_at={application.hired_at}
                    rejected_at={application.rejected_at}
                  />
                </div>
                <div className="flex w-full items-center gap-2 sm:w-auto sm:shrink-0">
                  <Select
                    value={application.status}
                    disabled={pending}
                    onValueChange={(status) =>
                      updateAppStatus.mutate({ id: application.id, status })
                    }
                  >
                    <SelectTrigger
                      className="h-9 min-w-0 flex-1 text-xs sm:w-32"
                      aria-label={`Status for application to ${application.jobs?.title || "job"}`}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="reviewing">Reviewing</SelectItem>
                      <SelectItem value="reviewed">Reviewed</SelectItem>
                      <SelectItem value="shortlisted">Shortlisted</SelectItem>
                      <SelectItem value="rejected">Rejected</SelectItem>
                      <SelectItem value="hired">Hired</SelectItem>
                    </SelectContent>
                  </Select>
                  {pending && (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                  )}
                  <ConfirmDeleteButton
                    label="application"
                    description={`This application for "${application.jobs?.title || "a job"}" will be permanently deleted, including its status history. This cannot be undone.`}
                    pending={deletePendingFor("applications", application.id)}
                    onConfirm={() =>
                      deleteMutation.mutateAsync({
                        table: "applications",
                        id: application.id,
                      })
                    }
                  />
                </div>
              </Card>
            );
          }),
        });
      }

      case "users": {
        if (profilesQuery.isLoading || rolesQuery.isLoading) {
          return <LoadingState label="Loading users…" />;
        }
        const usersError = profilesQuery.error ?? rolesQuery.error;
        if (usersError) {
          return (
            <ErrorState
              title="Couldn't load users"
              message={errorMessage(usersError, "Users failed to load.")}
              retrying={profilesQuery.isFetching || rolesQuery.isFetching}
              onRetry={() => {
                void profilesQuery.refetch();
                void rolesQuery.refetch();
              }}
            />
          );
        }
        return listShell({
          searchId: "admin-users-search",
          searchLabel: "Search users",
          searchPlaceholder: "Search name or phone…",
          list: usersList,
          totalRows: profilesQuery.data?.length ?? 0,
          emptyTitle: "No users yet.",
          emptyHint: "Registered users will appear here with their roles.",
          children: usersList.paged.items.map((userProfile) => {
            const currentRole = roleMap[userProfile.user_id] ?? "job_seeker";
            const rolePending =
              changeUserRole.isPending &&
              changeUserRole.variables?.userId === userProfile.user_id;
            const deletePending =
              deleteUser.isPending && deleteUser.variables === userProfile.user_id;
            return (
              <Card
                key={userProfile.id}
                className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-semibold">
                      {userProfile.full_name || "Unnamed"}
                    </p>
                    <StatusBadge status={currentRole} label={ROLE_LABELS[currentRole]} />
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {maskPhone(userProfile.phone)}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    Joined {formatAdminDate(userProfile.created_at)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Select
                    value={currentRole}
                    disabled={rolePending}
                    onValueChange={(value) => {
                      if (!isAppRole(value) || value === currentRole) return;
                      setPendingRoleChange({
                        userId: userProfile.user_id,
                        name: userProfile.full_name || "Unnamed user",
                        from: currentRole,
                        to: value,
                      });
                    }}
                  >
                    <SelectTrigger
                      className="h-8 w-32 text-xs"
                      aria-label={`Role for ${userProfile.full_name || "user"}`}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="job_seeker">Job Seeker</SelectItem>
                      <SelectItem value="employer">Employer</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                  {rolePending && (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                  )}
                  <ConfirmDeleteButton
                    label="user account"
                    description={`${userProfile.full_name || "This user"}'s account, profile and roles will be permanently deleted via the admin service. This cannot be undone.`}
                    pending={deletePending}
                    onConfirm={() => deleteUser.mutateAsync(userProfile.user_id)}
                  />
                </div>
              </Card>
            );
          }),
        });
      }

      case "reviews": {
        if (reviewsQuery.isLoading) return <LoadingState label="Loading reviews…" />;
        if (reviewsQuery.isError) {
          return (
            <ErrorState
              title="Couldn't load reviews"
              message={errorMessage(reviewsQuery.error, "Reviews failed to load.")}
              retrying={reviewsQuery.isFetching}
              onRetry={() => void reviewsQuery.refetch()}
            />
          );
        }
        return listShell({
          searchId: "admin-reviews-search",
          searchLabel: "Search reviews",
          searchPlaceholder: "Search reviewer name or review text…",
          list: reviewsList,
          totalRows: reviewsQuery.data?.length ?? 0,
          emptyTitle: "No reviews submitted yet.",
          emptyHint: "Reviews awaiting moderation will appear here.",
          children: reviewsList.paged.items.map((review) => {
            const pending =
              approveReview.isPending && approveReview.variables?.id === review.id;
            return (
              <Card key={review.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{review.name}</p>
                      <StatusBadge
                        status={review.is_approved ? "approved" : "pending"}
                        label={review.is_approved ? "Approved" : "Pending"}
                      />
                      <span
                        className="flex items-center gap-0.5 text-muted-foreground"
                        role="img"
                        aria-label={`${review.rating} out of 5 stars`}
                      >
                        {Array.from({ length: review.rating }).map((_, index) => (
                          <Star key={index} className="h-3 w-3 fill-current" aria-hidden="true" />
                        ))}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {formatAdminDate(review.created_at)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {[review.role, review.location].filter(Boolean).join(" · ") || "—"}
                    </p>
                    {review.highlight && (
                      <p className="mt-1 text-xs font-bold uppercase text-primary">
                        {review.highlight}
                      </p>
                    )}
                    <p className="mt-2 whitespace-pre-line text-sm">{review.text}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {review.is_approved ? (
                      <ConfirmActionButton
                        title="Unapprove this review?"
                        description={`The review by ${review.name} will be hidden from the public site until it is approved again.`}
                        confirmLabel="Unapprove"
                        pending={pending}
                        ariaLabel={`Unapprove review by ${review.name}`}
                        onConfirm={() =>
                          approveReview.mutateAsync({ id: review.id, approved: false })
                        }
                      >
                        <X className="mr-1 h-4 w-4" aria-hidden="true" />
                        Unapprove
                      </ConfirmActionButton>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        disabled={pending}
                        aria-label={`Approve review by ${review.name}`}
                        onClick={() =>
                          approveReview.mutate({ id: review.id, approved: true })
                        }
                      >
                        {pending ? (
                          <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Check className="mr-1 h-4 w-4" aria-hidden="true" />
                        )}
                        Approve
                      </Button>
                    )}
                    <ConfirmDeleteButton
                      label="review"
                      description={`The review by ${review.name} will be permanently deleted. This cannot be undone.`}
                      pending={deletePendingFor("reviews", review.id)}
                      onConfirm={() =>
                        deleteMutation.mutateAsync({ table: "reviews", id: review.id })
                      }
                    />
                  </div>
                </div>
              </Card>
            );
          }),
        });
      }

      case "transactions": {
        if (paystackSubsQuery.isLoading) {
          return <LoadingState label="Loading transactions…" />;
        }
        if (paystackSubsQuery.isError) {
          return (
            <ErrorState
              title="Couldn't load transactions"
              message={errorMessage(
                paystackSubsQuery.error,
                "Transactions failed to load.",
              )}
              retrying={paystackSubsQuery.isFetching}
              onRetry={() => void paystackSubsQuery.refetch()}
            />
          );
        }
        return (
          <div className="space-y-3">
            <Card className="border-primary/20 bg-primary/5 p-4">
              <div className="flex items-center gap-3">
                <TrendingUp className="h-5 w-5 text-primary" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold">Monthly recurring revenue</p>
                  <p className="text-xs text-muted-foreground">
                    {formatKesAmount(totalRevenue)} from {activeSubsRows.length} active
                    subscriptions
                    {activeSubsCapped
                      ? ` (based on the first ${ADMIN_LIST_LIMIT} active subscriptions)`
                      : ""}
                  </p>
                </div>
              </div>
            </Card>
            {listShell({
              searchId: "admin-transactions-search",
              searchLabel: "Search transactions",
              searchPlaceholder: "Search email, tier or status…",
              list: transactionsList,
              totalRows: paystackSubsQuery.data?.length ?? 0,
              emptyTitle: "No transactions yet.",
              emptyHint: "Paystack subscriptions will appear here once users subscribe.",
              children: transactionsList.paged.items.map((subscription) => (
                <Card
                  key={subscription.id}
                  className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{subscription.email}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {maskCode(subscription.customer_code)} ·{" "}
                      {subscription.subscription_code
                        ? maskCode(subscription.subscription_code)
                        : "no sub"}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      <StatusBadge
                        status={subscription.tier}
                        label={tierLabel(subscription.tier)}
                      />
                      <StatusBadge status={subscription.status} />
                      <span className="text-xs font-semibold text-primary">
                        {formatKesAmount(tierPrice(subscription.tier))}/mo
                      </span>
                      {subscription.current_period_end && (
                        <span className="text-xs text-muted-foreground">
                          until {formatAdminDate(subscription.current_period_end)}
                        </span>
                      )}
                    </div>
                  </div>
                  <ConfirmDeleteButton
                    label="subscription record"
                    description={`This deletes M-Ploy's local record for ${subscription.email} only — it does not cancel the subscription in Paystack, and billing there will continue. This cannot be undone.`}
                    pending={deletePendingFor("paystack_subscribers", subscription.id)}
                    onConfirm={() =>
                      deleteMutation.mutateAsync({
                        table: "paystack_subscribers",
                        id: subscription.id,
                      })
                    }
                  />
                </Card>
              )),
            })}
          </div>
        );
      }

      case "subscribers": {
        if (subscribersQuery.isLoading) {
          return <LoadingState label="Loading subscribers…" />;
        }
        if (subscribersQuery.isError) {
          return (
            <ErrorState
              title="Couldn't load subscribers"
              message={errorMessage(subscribersQuery.error, "Subscribers failed to load.")}
              retrying={subscribersQuery.isFetching}
              onRetry={() => void subscribersQuery.refetch()}
            />
          );
        }
        return listShell({
          searchId: "admin-subscribers-search",
          searchLabel: "Search newsletter subscribers",
          searchPlaceholder: "Search email…",
          list: subscribersList,
          totalRows: subscribersQuery.data?.length ?? 0,
          emptyTitle: "No newsletter subscribers yet.",
          emptyHint: "People who join the newsletter will appear here.",
          children: subscribersList.paged.items.map((subscriber) => (
            <Card
              key={subscriber.id}
              className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate">{subscriber.email}</p>
                <p className="text-[10px] text-muted-foreground">
                  {formatAdminDate(subscriber.created_at)}
                </p>
              </div>
              <ConfirmDeleteButton
                label="subscriber"
                description={`${subscriber.email} will be removed from the newsletter list and will no longer receive newsletter broadcasts. This cannot be undone.`}
                pending={deletePendingFor("newsletter_subscribers", subscriber.id)}
                onConfirm={() =>
                  deleteMutation.mutateAsync({
                    table: "newsletter_subscribers",
                    id: subscriber.id,
                  })
                }
              />
            </Card>
          )),
        });
      }

      case "messages": {
        if (messagesQuery.isLoading) return <LoadingState label="Loading messages…" />;
        if (messagesQuery.isError) {
          return (
            <ErrorState
              title="Couldn't load messages"
              message={errorMessage(messagesQuery.error, "Messages failed to load.")}
              retrying={messagesQuery.isFetching}
              onRetry={() => void messagesQuery.refetch()}
            />
          );
        }
        return listShell({
          searchId: "admin-messages-search",
          searchLabel: "Search messages",
          searchPlaceholder: "Search name, email or subject…",
          list: messagesList,
          totalRows: messagesQuery.data?.length ?? 0,
          emptyTitle: "No messages yet.",
          emptyHint: "Contact-form messages will appear here.",
          children: messagesList.paged.items.map((message) => (
            <Card key={message.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {message.name}{" "}
                    <span className="text-sm font-normal text-muted-foreground">
                      ({message.email})
                    </span>
                  </p>
                  {message.subject && (
                    <p className="mt-1 text-sm font-medium">{message.subject}</p>
                  )}
                  <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">
                    {message.message}
                  </p>
                  <p className="mt-2 text-[10px] text-muted-foreground">
                    {formatAdminDateTime(message.created_at)}
                  </p>
                </div>
                <ConfirmDeleteButton
                  label="message"
                  description={`The message from ${message.name} will be permanently deleted. This cannot be undone.`}
                  pending={deletePendingFor("contact_messages", message.id)}
                  onConfirm={() =>
                    deleteMutation.mutateAsync({
                      table: "contact_messages",
                      id: message.id,
                    })
                  }
                />
              </div>
            </Card>
          )),
        });
      }

      case "broadcast": {
        const showErrors = broadcastAttempted;
        return (
          <div className="max-w-2xl space-y-4">
            {countsQuery.isError && (
              <ErrorState
                title="Couldn't load audience counts"
                message={errorMessage(countsQuery.error, "Audience counts failed to load.")}
                retrying={countsQuery.isFetching}
                onRetry={() => void countsQuery.refetch()}
              />
            )}
            <Card className="space-y-4 p-6">
              <div className="flex items-center gap-2">
                <Megaphone className="h-5 w-5 text-primary" aria-hidden="true" />
                <h2 className="font-display text-lg font-semibold">Send a Broadcast</h2>
              </div>
              <p className="text-sm text-muted-foreground">
                Send an email to your users or subscribers. Delivered via the M-Ploy
                email queue.
              </p>

              <div className="space-y-2">
                <Label htmlFor="broadcast-audience">Audience</Label>
                <Select
                  value={broadcast.audience}
                  onValueChange={(value) => {
                    const audience = value as BroadcastAudience;
                    setBroadcast((current) => ({ ...current, audience }));
                  }}
                >
                  <SelectTrigger id="broadcast-audience">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(AUDIENCE_LABELS) as BroadcastAudience[]).map(
                      (audience) => (
                        <SelectItem key={audience} value={audience}>
                          {AUDIENCE_LABELS[audience]} (
                          {audienceCount[audience] ?? "…"})
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </div>

              {broadcast.audience === "selected_users" && (
                <div className="space-y-2 rounded-xl border bg-muted/20 p-3">
                  <Label htmlFor="broadcast-recipient-search">Find recipients</Label>
                  <Input
                    id="broadcast-recipient-search"
                    value={recipientSearch}
                    onChange={(event) => setRecipientSearch(event.target.value)}
                    placeholder="Search by username or email…"
                    autoComplete="off"
                  />
                  {recipientSearchError && (
                    <p className="text-xs text-destructive" role="alert">
                      {recipientSearchError}
                    </p>
                  )}
                  {recipientResults.length > 0 && (
                    <div className="max-h-40 space-y-1 overflow-y-auto">
                      {recipientResults.map((user) => {
                        const chosen = broadcast.selected_user_ids.includes(user.id);
                        return (
                          <button
                            type="button"
                            key={user.id}
                            aria-pressed={chosen}
                            onClick={() =>
                              setBroadcast((current) => ({
                                ...current,
                                selected_user_ids: chosen
                                  ? current.selected_user_ids.filter(
                                      (id) => id !== user.id,
                                    )
                                  : [...current.selected_user_ids, user.id],
                              }))
                            }
                            className={`flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm ${
                              chosen ? "bg-primary/10" : "hover:bg-muted"
                            }`}
                          >
                            <span className="min-w-0 truncate">
                              <strong>{user.name || "Unnamed user"}</strong>{" "}
                              <span className="text-muted-foreground">{user.email}</span>
                            </span>
                            {chosen && (
                              <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {broadcast.selected_user_ids.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      {broadcast.selected_user_ids.length} recipient
                      {broadcast.selected_user_ids.length === 1 ? "" : "s"} selected.
                    </p>
                  )}
                  {showErrors && broadcastErrors.recipients && (
                    <p className="text-xs text-destructive" role="alert">
                      {broadcastErrors.recipients}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="broadcast-subject">Subject</Label>
                <Input
                  id="broadcast-subject"
                  value={broadcast.subject}
                  onChange={(event) =>
                    setBroadcast((current) => ({
                      ...current,
                      subject: event.target.value,
                    }))
                  }
                  placeholder="Subject line"
                  aria-invalid={showErrors && Boolean(broadcastErrors.subject)}
                  aria-describedby={
                    showErrors && broadcastErrors.subject
                      ? "broadcast-subject-error"
                      : undefined
                  }
                />
                {showErrors && broadcastErrors.subject && (
                  <p id="broadcast-subject-error" className="text-xs text-destructive" role="alert">
                    {broadcastErrors.subject}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label>Message</Label>
                <div id="broadcast-message">
                  <RichEmailEditor
                    value={broadcast.body}
                    onChange={(body) =>
                      setBroadcast((current) => ({ ...current, body }))
                    }
                  />
                </div>
                {showErrors && broadcastErrors.body && (
                  <p className="text-xs text-destructive" role="alert">
                    {broadcastErrors.body}
                  </p>
                )}
              </div>

              <ConfirmActionButton
                title="Send this broadcast?"
                description={
                  <>
                    Audience: {AUDIENCE_LABELS[broadcast.audience]}
                    {broadcastRecipientCount !== null
                      ? ` (${broadcastRecipientCount} recipient${broadcastRecipientCount === 1 ? "" : "s"})`
                      : " (recipient count unavailable)"}
                    . Subject: “{broadcast.subject.trim() || "—"}”. The email will be
                    queued immediately and cannot be recalled.
                  </>
                }
                confirmLabel="Send broadcast"
                pending={sendingBroadcast}
                triggerVariant="default"
                triggerSize="default"
                triggerClassName="gap-2"
                ariaLabel="Send broadcast"
                onBeforeOpen={() => {
                  if (broadcastValid) return true;
                  setBroadcastAttempted(true);
                  toast.error("Fix the highlighted broadcast fields first.");
                  return false;
                }}
                onConfirm={sendBroadcast}
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                Send Broadcast
              </ConfirmActionButton>
            </Card>
          </div>
        );
      }

      case "settings": {
        const anyTestRunning = sendingResendTest || testingAI || testingPayments;
        return (
          <div className="max-w-5xl space-y-6">
            <Card className="border-primary/20 bg-primary/5 p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3">
                  <Settings className="mt-0.5 h-5 w-5 text-primary" aria-hidden="true" />
                  <div>
                    <h2 className="font-display font-semibold">
                      Secure provider configuration
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Keys are encrypted before storage and are never returned to this
                      browser. Replace a value to rotate it.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="shrink-0 gap-2 rounded-xl"
                  onClick={() => setGoogleGuideOpen(true)}
                >
                  <HelpCircle className="h-4 w-4" aria-hidden="true" /> See Google Guide
                </Button>
              </div>
            </Card>

            <Dialog open={googleGuideOpen} onOpenChange={setGoogleGuideOpen}>
              <DialogContent className="max-h-[90vh] w-[calc(100%-1rem)] max-w-2xl overflow-y-auto rounded-2xl">
                <DialogHeader>
                  <DialogTitle>Configure custom Google sign-in</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 text-sm">
                  <p className="text-muted-foreground">
                    The client secret stays encrypted in M-Ploy. Google redirects to the
                    server-side callback, which creates a one-time Supabase session after
                    verifying the Google email.
                  </p>
                  <ol className="list-decimal space-y-3 pl-5">
                    <li>
                      Open the{" "}
                      <a
                        className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                        href="https://console.cloud.google.com/apis/credentials"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Google Cloud Credentials page{" "}
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>{" "}
                      and select or create a project.
                    </li>
                    <li>Configure the OAuth consent screen with the M-Ploy app name, support email, and required contact information.</li>
                    <li>Choose <strong>Create credentials → OAuth client ID → Web application</strong>.</li>
                    <li>Add each live site to <strong>Authorized JavaScript origins</strong>, for example <code className="break-all rounded bg-muted px-1.5 py-0.5">https://go-mploy.com</code>.</li>
                    <li>
                      Add this exact <strong>Authorized redirect URI</strong>:
                      <code className="mt-1 block break-all rounded-lg bg-muted p-2">https://nlfokrpapmzgazcwfgcp.supabase.co/functions/v1/google-auth/callback</code>
                    </li>
                    <li>Copy the client ID and client secret into the fields below. Add every production, Vercel, or Netlify origin to Google sign-in origins.</li>
                    <li>Save all three settings. New Google sign-ins will then use the custom credentials automatically.</li>
                  </ol>
                </div>
              </DialogContent>
            </Dialog>

            {integrationSettingsQuery.isLoading ? (
              <LoadingState label="Loading integration settings…" />
            ) : integrationSettingsQuery.isError ? (
              <ErrorState
                title="Couldn't load integration settings"
                message={errorMessage(
                  integrationSettingsQuery.error,
                  "Integration settings failed to load.",
                )}
                retrying={integrationSettingsQuery.isFetching}
                onRetry={() => void integrationSettingsQuery.refetch()}
              />
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {INTEGRATION_FIELDS.map((field) => {
                  const current = integrationMap[field.key];
                  const value =
                    settingValues[field.key] ??
                    (field.secret
                      ? ""
                      : current?.value ??
                        (field.key === "ai_provider" ? "gemini" : ""));
                  const saving = savingSetting === field.key;
                  const fieldId = `integration-${field.key}`;
                  return (
                    <Card key={field.key} className="space-y-3 p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <Label htmlFor={fieldId} className="font-semibold">
                            {field.label}
                          </Label>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {field.description}
                          </p>
                        </div>
                        <StatusBadge
                          status={current?.configured ? "configured" : "pending"}
                          label={current?.configured ? "Configured" : "Not set"}
                          className="shrink-0"
                        />
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        {field.options ? (
                          <Select
                            value={value}
                            onValueChange={(selected) =>
                              setSettingValues((values) => ({
                                ...values,
                                [field.key]: selected,
                              }))
                            }
                          >
                            <SelectTrigger id={fieldId} aria-label={field.label}>
                              <SelectValue placeholder={field.placeholder} />
                            </SelectTrigger>
                            <SelectContent>
                              {field.options.map((option) => (
                                <SelectItem key={option.value} value={option.value}>
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <Input
                            id={fieldId}
                            type={field.secret ? "password" : "text"}
                            autoComplete="off"
                            value={value}
                            onChange={(event) =>
                              setSettingValues((values) => ({
                                ...values,
                                [field.key]: event.target.value,
                              }))
                            }
                            placeholder={
                              current?.configured && field.secret
                                ? "Enter a replacement to rotate"
                                : field.placeholder
                            }
                          />
                        )}
                        <Button
                          type="button"
                          size="sm"
                          aria-label={`Save ${field.label}`}
                          onClick={() =>
                            void saveIntegrationSetting(field.key, value)
                          }
                          disabled={savingSetting !== null}
                        >
                          {saving ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          ) : (
                            "Save"
                          )}
                        </Button>
                      </div>
                      {current?.updated_at && (
                        <p className="text-[11px] text-muted-foreground">
                          Last updated {formatAdminDateTime(current.updated_at)}
                        </p>
                      )}
                    </Card>
                  );
                })}
              </div>
            )}

            <Card className="space-y-3 p-6">
              <div className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-primary" aria-hidden="true" />
                <h2 className="font-display font-semibold">Test Resend delivery</h2>
              </div>
              <p className="text-sm text-muted-foreground">
                Sends a single test email using the saved Resend key and verified From
                address.
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="flex-1">
                  <Label htmlFor="resend-test-to" className="sr-only">
                    Test email recipient
                  </Label>
                  <Input
                    id="resend-test-to"
                    type="email"
                    value={resendTestTo}
                    onChange={(event) => setResendTestTo(event.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                  />
                </div>
                <Button
                  type="button"
                  onClick={() => void sendResendTest()}
                  disabled={anyTestRunning}
                  className="gap-2"
                >
                  {sendingResendTest ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="h-4 w-4" aria-hidden="true" />
                  )}
                  Send test
                </Button>
              </div>
            </Card>

            <Card className="space-y-3 p-6">
              <div className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-primary" aria-hidden="true" />
                <h2 className="font-display font-semibold">Test payment credentials</h2>
              </div>
              <p className="text-sm text-muted-foreground">
                Validates the saved Paystack key. Paystack is the checkout provider on
                M-Ploy.
              </p>
              <Button
                type="button"
                onClick={() => void testPayments()}
                disabled={anyTestRunning}
                className="gap-2"
              >
                {testingPayments ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Activity className="h-4 w-4" aria-hidden="true" />
                )}
                Test payment providers
              </Button>
              <p className="break-all text-xs text-muted-foreground">
                Paystack webhook URL:
                https://nlfokrpapmzgazcwfgcp.supabase.co/functions/v1/paystack-webhook
              </p>
            </Card>

            <Card className="space-y-3 p-6">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-primary" aria-hidden="true" />
                <h2 className="font-display font-semibold">
                  Test active Career Coach provider
                </h2>
              </div>
              <p className="text-sm text-muted-foreground">
                Verifies the selected OpenAI or Google Gemini key and model with a
                minimal provider request.
              </p>
              <Button
                type="button"
                onClick={() => void testActiveAI()}
                disabled={anyTestRunning}
                className="gap-2"
              >
                {testingAI ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Activity className="h-4 w-4" aria-hidden="true" />
                )}
                Test active provider
              </Button>
            </Card>
          </div>
        );
      }

      case "kids": {
        const stats = kidsStatsQuery.data;
        const masteryRate =
          stats && stats.progressTotal > 0
            ? Math.round((stats.progressMastered / stats.progressTotal) * 100)
            : 0;
        return (
          <div className="space-y-6">
            <p className="text-sm text-muted-foreground">
              Aggregate oversight only. Child profiles belong to parent accounts and
              are not listed here — no display names or other child PII by default.
            </p>
            <KidsPinReset />
            {kidsStatsQuery.isLoading ? (
              <LoadingState label="Loading Kids oversight…" />
            ) : kidsStatsQuery.isError || !stats ? (
              <ErrorState
                title="Kids Hub data isn't available yet"
                message={`${errorMessage(kidsStatsQuery.error, "Kids statistics failed to load.")} This usually means the Kids Hub migration hasn't been applied to this database.`}
                retrying={kidsStatsQuery.isFetching}
                onRetry={() => void kidsStatsQuery.refetch()}
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <KpiCard icon={Users} label="Kid Profiles" value={stats.kidProfiles} tone="bg-primary" />
                <KpiCard
                  icon={Sparkles}
                  label="Learning Modules"
                  value={stats.modules}
                  sub={`${stats.activeModules} active`}
                  tone="bg-secondary"
                />
                <KpiCard icon={FileText} label="Quiz Attempts" value={stats.attempts} tone="bg-primary" />
                <KpiCard
                  icon={TrendingUp}
                  label="Mastery Rate"
                  value={`${masteryRate}%`}
                  sub={`${stats.progressMastered} of ${stats.progressTotal} progress records mastered`}
                  tone="bg-secondary"
                />
              </div>
            )}

            <div>
              <h2 className="mb-3 font-display font-semibold">Learning modules</h2>
              {learningModulesQuery.isLoading ? (
                <LoadingState label="Loading learning modules…" />
              ) : learningModulesQuery.isError ? (
                <ErrorState
                  title="Couldn't load learning modules"
                  message={errorMessage(
                    learningModulesQuery.error,
                    "Learning modules failed to load.",
                  )}
                  retrying={learningModulesQuery.isFetching}
                  onRetry={() => void learningModulesQuery.refetch()}
                />
              ) : (
                listShell({
                  searchId: "admin-kids-modules-search",
                  searchLabel: "Search learning modules",
                  searchPlaceholder: "Search module title or subject…",
                  list: modulesList,
                  totalRows: learningModulesQuery.data?.length ?? 0,
                  emptyTitle: "No learning modules found.",
                  emptyHint: "Seeded Kids Learning Center modules will appear here.",
                  children: modulesList.paged.items.map((module) => {
                    const pending =
                      toggleModuleActive.isPending &&
                      toggleModuleActive.variables?.id === module.id;
                    return (
                      <Card
                        key={module.id}
                        className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{module.title}</p>
                          <p className="truncate text-sm text-muted-foreground">
                            {module.subject} · {ageTierLabel(module.age_tier)} · order{" "}
                            {module.sort_order}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <StatusBadge
                            status={module.is_active}
                            label={module.is_active ? "Active" : "Inactive"}
                          />
                          {pending && (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          )}
                          <Switch
                            checked={module.is_active}
                            disabled={pending}
                            onCheckedChange={(isActive) =>
                              toggleModuleActive.mutate({ id: module.id, isActive })
                            }
                            aria-label={`Toggle ${module.title}`}
                          />
                        </div>
                      </Card>
                    );
                  }),
                })
              )}
            </div>
          </div>
        );
      }

      case "events":
        return <AdminEvents />;

      case "sponsors":
        return <AdminSponsors />;

      case "success":
        return <AdminSuccess />;

      case "marketplace": {
        return (
          <div className="space-y-8">
            <div>
              <h2 className="mb-3 font-display font-semibold">
                Listings ({sortedListings.length}
                {pendingListings > 0 ? ` · ${pendingListings} pending approval` : ""})
              </h2>
              {marketplaceListingsQuery.isLoading ? (
                <LoadingState label="Loading marketplace listings…" />
              ) : marketplaceListingsQuery.isError ? (
                <ErrorState
                  title="Marketplace data isn't available yet"
                  message={`${errorMessage(marketplaceListingsQuery.error, "Listings failed to load.")} This usually means the marketplace migration hasn't been applied to this database.`}
                  retrying={marketplaceListingsQuery.isFetching}
                  onRetry={() => void marketplaceListingsQuery.refetch()}
                />
              ) : (
                listShell({
                  searchId: "admin-marketplace-search",
                  searchLabel: "Search marketplace listings and sellers",
                  searchPlaceholder: "Search listing title or seller…",
                  list: {
                    ...listingsList,
                    setQuery: (value: string) => {
                      listingsList.setQuery(value);
                      setSellerPage(1);
                    },
                  },
                  totalRows: sortedListings.length,
                  emptyTitle: "No listings yet.",
                  emptyHint: "Seller listings awaiting approval will appear here, pending first.",
                  children: listingsList.paged.items.map((listing) => {
                    const status = approvalStatus(listing);
                    const pending =
                      moderateListing.isPending &&
                      moderateListing.variables?.id === listing.id;
                    return (
                      <Card key={listing.id} className="space-y-3 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-semibold">
                              {listing.title}
                              {listing.author ? ` — ${listing.author}` : ""}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {listing.seller_accounts?.store_name ?? "Unknown seller"}
                              {listing.seller_accounts?.city
                                ? ` · ${listing.seller_accounts.city}`
                                : ""}
                              {" · "}
                              {formatKes(listing.price_kes)} ·{" "}
                              {ageTierLabel(listing.age_tier)} ·{" "}
                              {formatLabel(listing.format)} · stock {listing.stock}
                            </p>
                            {listing.description && (
                              <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                                {listing.description}
                              </p>
                            )}
                            <div className="mt-2 flex flex-wrap items-center gap-1">
                              <StatusBadge status={status} label={statusLabel(status)} />
                              {listing.is_kids_safe && (
                                <Badge className="gap-1 bg-emerald-600 text-xs text-white hover:bg-emerald-600">
                                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                                  Kid-Safe certified
                                </Badge>
                              )}
                              {!listing.is_kids_safe && listing.requested_kids_safe && (
                                <Badge variant="outline" className="text-xs">
                                  Kid-Safe verification requested
                                </Badge>
                              )}
                              {!listing.is_active && (
                                <StatusBadge status="hidden" label="Hidden by seller" />
                              )}
                              <span className="text-[10px] text-muted-foreground">
                                {formatAdminDate(listing.created_at)}
                              </span>
                            </div>
                          </div>
                          {listing.cover_url && (
                            <img
                              src={listing.cover_url}
                              alt=""
                              className="h-20 w-16 shrink-0 rounded-lg object-cover"
                            />
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {status !== "approved" && (
                            <Button
                              type="button"
                              size="sm"
                              className="rounded-xl"
                              disabled={pending}
                              aria-label={`Approve listing ${listing.title}`}
                              onClick={() =>
                                moderateListing.mutate({
                                  id: listing.id,
                                  patch: {
                                    approval_status: "approved",
                                    is_approved: true,
                                  },
                                })
                              }
                            >
                              {pending ? (
                                <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden="true" />
                              ) : (
                                <Check className="mr-1 h-4 w-4" aria-hidden="true" />
                              )}
                              Approve
                            </Button>
                          )}
                          {status !== "rejected" && (
                            <ConfirmActionButton
                              title="Reject this listing?"
                              description={`"${listing.title}" will be rejected, removed from the shop, and any Kid-Safe certification cleared. The seller can be re-approved later.`}
                              confirmLabel="Reject listing"
                              destructive
                              pending={pending}
                              triggerClassName="rounded-xl text-destructive"
                              ariaLabel={`Reject listing ${listing.title}`}
                              onConfirm={() =>
                                moderateListing.mutateAsync({
                                  id: listing.id,
                                  patch: {
                                    approval_status: "rejected",
                                    is_approved: false,
                                    is_kids_safe: false,
                                  },
                                })
                              }
                            >
                              <X className="mr-1 h-4 w-4" aria-hidden="true" />
                              Reject
                            </ConfirmActionButton>
                          )}
                          {status === "approved" && (
                            <ConfirmActionButton
                              title="Unpublish this listing?"
                              description={`"${listing.title}" will return to pending and disappear from the shop until it is approved again.`}
                              confirmLabel="Unpublish"
                              pending={pending}
                              triggerClassName="rounded-xl"
                              ariaLabel={`Unpublish listing ${listing.title}`}
                              onConfirm={() =>
                                moderateListing.mutateAsync({
                                  id: listing.id,
                                  patch: {
                                    approval_status: "pending",
                                    is_approved: false,
                                  },
                                })
                              }
                            >
                              Unpublish
                            </ConfirmActionButton>
                          )}
                          <div className="ml-auto flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">
                              Kid-Safe certified
                            </span>
                            {pending && (
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            )}
                            <Switch
                              checked={listing.is_kids_safe}
                              disabled={status !== "approved" || pending}
                              onCheckedChange={(certify) => {
                                if (certify) {
                                  // Certification is a safety claim — confirm it.
                                  setPendingKidSafe(listing);
                                } else {
                                  moderateListing.mutate({
                                    id: listing.id,
                                    patch: { is_kids_safe: false },
                                  });
                                }
                              }}
                              aria-label={`Kid-Safe certification for ${listing.title}`}
                            />
                          </div>
                        </div>
                      </Card>
                    );
                  }),
                })
              )}
            </div>

            <div>
              <h2 className="mb-3 font-display font-semibold">
                Sellers ({sellerAccountsQuery.data?.length ?? 0})
              </h2>
              {sellerAccountsQuery.isLoading ? (
                <LoadingState label="Loading sellers…" />
              ) : sellerAccountsQuery.isError ? (
                <ErrorState
                  title="Couldn't load sellers"
                  message={errorMessage(
                    sellerAccountsQuery.error,
                    "Sellers failed to load.",
                  )}
                  retrying={sellerAccountsQuery.isFetching}
                  onRetry={() => void sellerAccountsQuery.refetch()}
                />
              ) : (sellerAccountsQuery.data?.length ?? 0) === 0 ? (
                <EmptyState
                  title="No sellers registered yet."
                  hint="Approved seller accounts will appear here."
                />
              ) : filteredSellers.length === 0 ? (
                <EmptyState
                  title="No sellers match that search"
                  hint="The marketplace search above also filters sellers by store name or city."
                />
              ) : (
                <div className="space-y-3">
                  {pagedSellers.items.map((seller) => {
                    const pending =
                      updateSellerStatus.isPending &&
                      updateSellerStatus.variables?.id === seller.id;
                    return (
                      <Card
                        key={seller.id}
                        className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{seller.store_name}</p>
                          <p className="truncate text-sm text-muted-foreground">
                            {seller.city || "No city"} · {seller.launch_plan} · joined{" "}
                            {formatAdminDate(seller.created_at)}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <StatusBadge status={seller.status} />
                          <Select
                            value={seller.status}
                            disabled={pending}
                            onValueChange={(status) => {
                              if (status === seller.status) return;
                              if (status === "suspended") {
                                setPendingSellerChange({
                                  id: seller.id,
                                  storeName: seller.store_name,
                                  from: seller.status,
                                  to: status,
                                });
                              } else {
                                updateSellerStatus.mutate({ id: seller.id, status });
                              }
                            }}
                          >
                            <SelectTrigger
                              className="h-9 w-32 text-xs"
                              aria-label={`Status for ${seller.store_name}`}
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="active">Active</SelectItem>
                              <SelectItem value="paused">Paused</SelectItem>
                              <SelectItem value="suspended">Suspended</SelectItem>
                            </SelectContent>
                          </Select>
                          {pending && (
                            <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                          )}
                        </div>
                      </Card>
                    );
                  })}
                  <PaginationControls
                    page={pagedSellers.page}
                    totalPages={pagedSellers.totalPages}
                    total={pagedSellers.total}
                    start={pagedSellers.start}
                    end={pagedSellers.end}
                    onPageChange={setSellerPage}
                    label="Sellers pagination"
                  />
                </div>
              )}
            </div>
          </div>
        );
      }
    }
  };

  const currentNav = NAV.find((item) => item.key === view) ?? NAV[0];
  const CurrentIcon = currentNav.icon;

  return (
    <div className="flex min-h-screen bg-muted/30">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-border bg-card transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center gap-2 border-b border-border p-5">
          <img
            src={mployLogo}
            alt="M-Ploy"
            className="h-9 w-auto object-contain mix-blend-multiply"
          />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Admin
            </p>
            <p className="font-display text-sm font-bold leading-none">Console</p>
          </div>
        </div>
        <nav aria-label="Admin sections" className="flex-1 space-y-1 overflow-y-auto p-3">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = view === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  navigateView(item.key);
                  setSidebarOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
                {item.key === "reviews" && pendingReviews > 0 && (
                  <Badge variant="secondary" className="ml-auto text-[10px]">
                    {pendingReviews}
                  </Badge>
                )}
              </button>
            );
          })}
        </nav>
        <div className="space-y-2 border-t border-border p-3">
          <Link to="/" className="block">
            <Button
              type="button"
              variant="ghost"
              className="w-full justify-start gap-2 text-muted-foreground"
            >
              <Home className="h-4 w-4" aria-hidden="true" /> View Site
            </Button>
          </Link>
          <Button
            type="button"
            variant="ghost"
            className="w-full justify-start gap-2 text-destructive hover:text-destructive"
            onClick={() => void signOut()}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
          </Button>
        </div>
      </aside>

      {/* Backdrop for mobile */}
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close admin menu"
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col lg:ml-64">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-border bg-card/80 px-4 py-4 backdrop-blur sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Open admin menu"
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </Button>
            <div className="hidden rounded-lg bg-primary/10 p-2 sm:flex">
              <CurrentIcon className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Admin Console
              </p>
              <h1 className="truncate font-display text-xl font-bold">
                {currentNav.label}
              </h1>
            </div>
          </div>
          <div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
            <Shield className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span className="max-w-[160px] truncate">
              {profile?.full_name || "Admin"}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8">{renderView()}</main>
      </div>

      {/* Role-change confirmation (select-driven) */}
      {pendingRoleChange && (
        <ConfirmActionButton
          hideTrigger
          open
          onOpenChange={(open) => {
            if (!open) setPendingRoleChange(null);
          }}
          title={`Change ${pendingRoleChange.name}'s role?`}
          description={
            pendingRoleChange.to === "admin"
              ? `${pendingRoleChange.name} will gain full admin access to this console, including user management, broadcasts and integration secrets. Only grant this to people you fully trust.`
              : pendingRoleChange.from === "admin"
                ? `${pendingRoleChange.name} will lose admin access immediately and become a ${ROLE_LABELS[pendingRoleChange.to]}.`
                : `${pendingRoleChange.name} will change from ${ROLE_LABELS[pendingRoleChange.from]} to ${ROLE_LABELS[pendingRoleChange.to]}, effective immediately.`
          }
          confirmLabel={`Make ${ROLE_LABELS[pendingRoleChange.to]}`}
          destructive={
            pendingRoleChange.to === "admin" || pendingRoleChange.from === "admin"
          }
          pending={changeUserRole.isPending}
          onConfirm={() =>
            changeUserRole.mutateAsync({
              userId: pendingRoleChange.userId,
              role: pendingRoleChange.to,
            })
          }
        />
      )}

      {/* Seller-suspension confirmation (select-driven) */}
      {pendingSellerChange && (
        <ConfirmActionButton
          hideTrigger
          open
          onOpenChange={(open) => {
            if (!open) setPendingSellerChange(null);
          }}
          title={`Suspend ${pendingSellerChange.storeName}?`}
          description="The seller will be suspended and their listings hidden from the shop until they are set back to active."
          confirmLabel="Suspend seller"
          destructive
          pending={updateSellerStatus.isPending}
          onConfirm={() =>
            updateSellerStatus.mutateAsync({
              id: pendingSellerChange.id,
              status: pendingSellerChange.to,
            })
          }
        />
      )}

      {/* Kid-Safe certification confirmation (switch-driven) */}
      {pendingKidSafe && (
        <ConfirmActionButton
          hideTrigger
          open
          onOpenChange={(open) => {
            if (!open) setPendingKidSafe(null);
          }}
          title="Certify as Kid-Safe?"
          description={`"${pendingKidSafe.title}" will carry the admin Kid-Safe certification badge in the shop. Only certify listings you have actually reviewed for children.`}
          confirmLabel="Certify Kid-Safe"
          pending={moderateListing.isPending}
          onConfirm={() =>
            moderateListing.mutateAsync({
              id: pendingKidSafe.id,
              patch: { is_kids_safe: true },
            })
          }
        />
      )}

      {/* Edit Job Dialog */}
      <Dialog
        open={editingJob !== null}
        onOpenChange={(open) => {
          if (!open) setEditingJob(null);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Job</DialogTitle>
          </DialogHeader>
          {editingJob && (
            <div className="space-y-3">
              <div>
                <Label htmlFor="edit-job-title">Title</Label>
                <Input
                  id="edit-job-title"
                  value={editingJob.title}
                  onChange={(event) =>
                    setEditingJob({ ...editingJob, title: event.target.value })
                  }
                />
              </div>
              <div>
                <Label htmlFor="edit-job-company">Company</Label>
                <Input
                  id="edit-job-company"
                  value={editingJob.company}
                  onChange={(event) =>
                    setEditingJob({ ...editingJob, company: event.target.value })
                  }
                />
              </div>
              <div>
                <Label htmlFor="edit-job-location">Location</Label>
                <Input
                  id="edit-job-location"
                  value={editingJob.location}
                  onChange={(event) =>
                    setEditingJob({ ...editingJob, location: event.target.value })
                  }
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="edit-job-type">Type</Label>
                  <Input
                    id="edit-job-type"
                    value={editingJob.type}
                    onChange={(event) =>
                      setEditingJob({ ...editingJob, type: event.target.value })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="edit-job-category">Category</Label>
                  <Input
                    id="edit-job-category"
                    value={editingJob.category}
                    onChange={(event) =>
                      setEditingJob({ ...editingJob, category: event.target.value })
                    }
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="edit-job-salary">Salary range</Label>
                <Input
                  id="edit-job-salary"
                  value={editingJob.salary_range ?? ""}
                  onChange={(event) =>
                    setEditingJob({
                      ...editingJob,
                      salary_range: event.target.value || null,
                    })
                  }
                />
              </div>
              <div>
                <Label>Description</Label>
                <div id="edit-job-description">
                  <JobDescriptionEditor
                    value={editingJob.description}
                    onChange={(description) =>
                      setEditingJob((current) =>
                        current ? { ...current, description } : current,
                      )
                    }
                  />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="edit-job-active">Active</Label>
                <Switch
                  id="edit-job-active"
                  checked={editingJob.is_active}
                  onCheckedChange={(isActive) =>
                    setEditingJob({ ...editingJob, is_active: isActive })
                  }
                  aria-label="Job is active"
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="edit-job-verified">Verified</Label>
                <Switch
                  id="edit-job-verified"
                  checked={editingJob.is_verified}
                  onCheckedChange={(isVerified) =>
                    setEditingJob({ ...editingJob, is_verified: isVerified })
                  }
                  aria-label="Job is verified"
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={updateJob.isPending}
              onClick={() => setEditingJob(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!editingJob || updateJob.isPending}
              onClick={() => editingJob && updateJob.mutate(editingJob)}
            >
              {updateJob.isPending && (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Admin;
