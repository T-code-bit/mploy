# Architecture rules

- Temporary birthday visuals use one shared Nairobi-time activation window and client-side expiry timers, so open pages and future visits return to the normal site at the same deadline.
- Uploaded celebration photos are served through imported Lovable Assets pointers, keeping binary media out of the source repository.
- Job descriptions use a shared rich-text editor and sanitized HTML display with plain-text fallback, preserving formatting across posting, editing, and viewing without allowing executable markup.
- The Kids Center keeps child records parent-owned, grades quizzes through protected database functions, stores exit PINs only as server-side hashes, and unlocks its tutor only for submitted quiz attempts.- Roles come only from `user_roles`; signup always creates a job seeker, and employer/admin are granted only through server-verified flows. Never trust `user_metadata.role`.
- Supabase migrations in `supabase/migrations/` are the single schema source of truth (drizzle/ is legacy). Payments are M-Pesa Daraja STK Push to the Till by default for every product (subscriptions one month at a time, CV KES 10/10 builds, revamp download KES 5; activated only by mpesa-callback), with Paystack kept as the small card/international + auto-recurring option; there is no Clerk or Stripe integration. Daraja secrets live only as Edge Function secrets (DARAJA_SETUP.md).
- The Kids exit gate has no master/hardcoded PIN: parent PIN (server-hashed, lockout) or an authenticated server-verified admin account only.
- Marketplace listings are never self-approved or self-certified kid-safe; seller phone numbers are never exposed to anonymous or buyer clients.
