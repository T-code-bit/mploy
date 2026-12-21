import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { escapeHtml } from "../_shared/security.ts";

// Job-alert fan-out. Previously unauthenticated: anyone could POST arbitrary
// title/company HTML and email every newsletter subscriber. Now the caller
// must present a user JWT, hold the employer (or admin) role, and own the
// job; the email is built exclusively from the database row, HTML-escaped,
// and sent at most once per job (dedupe via email_send_log metadata).

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

type JobRow = {
  id: string;
  employer_id: string;
  title: string;
  company: string;
  location: string | null;
  type: string | null;
  deadline: string | null;
  is_active: boolean;
  created_at: string;
};

const buildEmailHtml = (job: JobRow, unsubscribeUrl: string | null) => {
  const title = escapeHtml(job.title);
  const company = escapeHtml(job.company);
  const location = job.location ? escapeHtml(job.location) : "";
  const type = job.type ? escapeHtml(job.type) : "";
  const deadlineText = job.deadline
    ? `Application Deadline: ${escapeHtml(new Date(job.deadline).toLocaleDateString("en-KE", { dateStyle: "long" }))}`
    : "No specific deadline — apply soon!";
  const unsubscribe = unsubscribeUrl
    ? `<p style="color: #9ca3af; font-size: 11px; margin: 8px 0 0; text-align: center;"><a href="${escapeHtml(unsubscribeUrl)}" style="color: #9ca3af;">Unsubscribe from job alerts</a></p>`
    : "";

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="font-family: Arial, sans-serif; background-color: #f4f4f7; margin: 0; padding: 0;">
  <div style="max-width: 560px; margin: 40px auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.08);">
    <div style="background: linear-gradient(135deg, #1a365d, #2563eb); padding: 32px 24px; text-align: center;">
      <h1 style="color: #ffffff; margin: 0; font-size: 22px;">New Job Opportunity</h1>
    </div>
    <div style="padding: 32px 24px;">
      <h2 style="color: #1a365d; margin: 0 0 8px; font-size: 20px;">${title}</h2>
      <p style="color: #6b7280; margin: 0 0 20px; font-size: 15px;">${company}${location ? ` · ${location}` : ""}${type ? ` · ${type}` : ""}</p>
      <div style="background: #f0f7ff; border-left: 4px solid #2563eb; padding: 12px 16px; border-radius: 0 8px 8px 0; margin-bottom: 24px;">
        <p style="color: #1e40af; margin: 0; font-size: 14px; font-weight: 600;">${deadlineText}</p>
      </div>
      <div style="text-align: center;">
        <a href="https://go-mploy.com/jobs" style="display: inline-block; background: linear-gradient(135deg, #1a365d, #2563eb); color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 15px;">View &amp; Apply Now</a>
      </div>
    </div>
    <div style="padding: 20px 24px; background: #f9fafb;">
      <p style="color: #9ca3af; font-size: 12px; margin: 0; text-align: center;">You're receiving this because you subscribed to M-Ploy job alerts.</p>
      ${unsubscribe}
      <p style="color: #9ca3af; font-size: 11px; margin: 8px 0 0; text-align: center;">© ${new Date().getFullYear()} M-Ploy. Nairobi, Kenya</p>
    </div>
  </div>
</body>
</html>`;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Unauthorized" }, 401);

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userError } = await admin.auth.getUser(token);
    if (userError || !userData.user) return json({ error: "Unauthorized" }, 401);
    const userId = userData.user.id;

    const [{ data: isEmployer }, { data: isAdmin }] = await Promise.all([
      admin.rpc("has_role", { _user_id: userId, _role: "employer" }),
      admin.rpc("has_role", { _user_id: userId, _role: "admin" }),
    ]);
    if (!isEmployer && !isAdmin) return json({ error: "Forbidden" }, 403);

    const body = await req.json().catch(() => ({}));
    const jobId = typeof body?.job_id === "string"
      ? body.job_id
      : typeof body?.jobId === "string" ? body.jobId : null;

    // Preferred: explicit job_id. Legacy fallback (current EmployerPortal
    // sends title/company only): resolve the caller's own most recent
    // matching active job -- caller-supplied text is used only as a lookup
    // key, never rendered into the email.
    let job: JobRow | null = null;
    const columns = "id, employer_id, title, company, location, type, deadline, is_active, created_at";
    if (jobId) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(jobId)) {
        return json({ error: "Invalid job_id" }, 400);
      }
      const { data, error } = await admin.from("jobs").select(columns).eq("id", jobId).maybeSingle();
      if (error) throw error;
      job = data as JobRow | null;
    } else if (typeof body?.jobTitle === "string" && typeof body?.company === "string") {
      const { data, error } = await admin
        .from("jobs")
        .select(columns)
        .eq("employer_id", userId)
        .eq("title", body.jobTitle.slice(0, 300))
        .eq("company", body.company.slice(0, 300))
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      job = data as JobRow | null;
    } else {
      return json({ error: "job_id is required" }, 400);
    }

    if (!job) return json({ error: "Job not found" }, 404);
    if (!isAdmin && job.employer_id !== userId) return json({ error: "Forbidden" }, 403);
    if (!job.is_active) return json({ error: "Job is not active" }, 409);

    // Dedupe: one fan-out per job, ever. email_send_log rows written below
    // carry metadata.job_id; a prior row means subscribers were notified.
    const { data: prior, error: priorError } = await admin
      .from("email_send_log")
      .select("id")
      .eq("template_name", "job_alert")
      .eq("metadata->>job_id", job.id)
      .limit(1);
    if (priorError) throw priorError;
    if (prior && prior.length > 0) {
      return json({ message: "Subscribers already notified for this job", count: 0, duplicate: true });
    }

    const { data: subscribers, error } = await admin
      .from("newsletter_subscribers")
      .select("email, unsubscribe_token")
      .is("unsubscribed_at", null);
    if (error) throw error;
    if (!subscribers || subscribers.length === 0) {
      return json({ message: "No subscribers to notify", count: 0 });
    }

    const subject = `New Job Alert: ${job.title} at ${job.company}`.slice(0, 200);
    let enqueued = 0;
    for (const sub of subscribers) {
      try {
        const messageId = crypto.randomUUID();
        const unsubscribeUrl = sub.unsubscribe_token
          ? `${supabaseUrl}/functions/v1/newsletter-unsubscribe?token=${encodeURIComponent(sub.unsubscribe_token)}`
          : null;
        const { error: logError } = await admin.from("email_send_log").insert({
          message_id: messageId,
          template_name: "job_alert",
          recipient_email: sub.email,
          status: "pending",
          metadata: { job_id: job.id },
        });
        if (logError) throw logError;
        const { error: queueError } = await admin.rpc("enqueue_email", {
          queue_name: "transactional_emails",
          payload: {
            message_id: messageId,
            to: sub.email,
            subject,
            html: buildEmailHtml(job, unsubscribeUrl),
            purpose: "transactional",
            label: "job_alert",
            idempotency_key: `job-alert-${job.id}-${sub.email}`.toLowerCase(),
            queued_at: new Date().toISOString(),
          },
        });
        if (queueError) throw queueError;
        enqueued++;
      } catch (e) {
        console.error("Failed to enqueue job alert:", e instanceof Error ? e.message : e);
      }
    }

    return json({
      message: `Notification queued for ${enqueued} subscribers`,
      count: enqueued,
      job: { id: job.id, title: job.title, company: job.company },
    });
  } catch (err) {
    console.error("notify-new-job error:", err instanceof Error ? err.message : err);
    return json({ error: "Notification failed" }, 500);
  }
});
