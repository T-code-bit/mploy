# Security Policy for go-mploy.com

The **mploy** team takes system security, data privacy, and vulnerability disclosure seriously. We appreciate the efforts of security researchers, customers, and developers in keeping our platform and user data secure.

---

## Supported Versions

We actively issue security patches and updates for the following software versions:

| Component / Version | Supported          | Security Maintenance Status |
| :------------------ | :----------------: | :-------------------------- |
| `main` / Production | :white_check_mark: | Active Security Patches     |
| Staging / Preview   | :white_check_mark: | Active Security Patches     |
| Deprecated Branches | :x:                | End of Life (EOL)           |

---

## Reporting a Vulnerability

**Please do NOT report security vulnerabilities through public GitHub issues, discussions, or social media.**

If you discover a potential security flaw, credential leak, or vulnerability within `go-mploy.com` or any associated codebase, report it directly to our security team using any of the following channels:

### Primary Contact Channels
* **Security Email:** [info@go-mploy.com](mailto:info@go-mploy.com) or [tribaltechnexus@gmail.com](mailto:tribaltechnexus@gmail.com)
* **Support Phone:** [+254 793 264 418](tel:+254793264418)
* **Encrypted Reporting:** If sending sensitive code or credentials, request our PGP public key via email before sending details.

---

## Submission Guidelines

To help us evaluate and patch vulnerabilities efficiently, include as much of the following detail as possible in your report:

* **Type of Vulnerability:** (e.g., SQL Injection, XSS, Authentication Bypass, CSRF, Exposure of Sensitive Data).
* **Target Location:** URL, endpoint, or specific code file/component affected.
* **Steps to Reproduce:** Concise step-by-step instructions or a minimal Proof of Concept (PoC) script.
* **Potential Impact:** Explanation of how an attacker could exploit the vulnerability.
* **Suggested Fix:** (Optional) Code modifications or configuration updates that mitigate the issue.

---

## Response & Patch Timelines

We commit to handling security submissions promptly:

1. **Acknowledgment:** Within 24–48 hours of report receipt.
2. **Initial Assessment & Triage:** Within 3 to 5 business days.
3. **Resolution & Patching:** Timeline varies based on severity, but critical issues are prioritized for immediate deployment.
4. **Public Disclosure:** Coordinated with the reporter after a patch has been fully deployed to production.

---

## Safe Harbor & Responsible Disclosure

When conducting research on `go-mploy.com`:

* **Do not** attempt to access, modify, or delete data belonging to other users.
* **Do not** execute Distributed Denial of Service (DDoS) attacks or spam service infrastructure.
* **Do not** use automated scanner tools without prior written permission, as they may disrupt production operations.
* **Do** act in good faith to avoid privacy violations and destruction of data.

If you abide by these guidelines during your research, we will not pursue legal action against you regarding your submission.

---

Copyright © 2026 Tribal Tech Nexus / go-mploy.com. All rights reserved.



---

## Operator security notes

### Secrets and access codes

- Only public values may be `VITE_`-prefixed (they ship in the browser
  bundle). Access codes, service-role keys, and provider secrets belong in
  Supabase Edge Function secrets or the encrypted Admin → Integrations
  store -- never in Vercel, never in git. `.env.example` and
  `.env.secrets.example` contain placeholders only.
- **Rotate now:** an employer access code was previously committed in
  `.env.example`. Treat all existing `ADMIN_ACCESS_CODE` /
  `EMPLOYER_ACCESS_CODE` values as compromised:
  1. Generate new long random codes (password manager or
     `openssl rand -base64 24`).
  2. `supabase secrets set ADMIN_ACCESS_CODE="..." EMPLOYER_ACCESS_CODE="..."`
     and redeploy functions (`bun deploy-edge-functions.js`).
  3. Audit who holds `admin`/`employer` roles and revoke rogues -- queries
     are in the header of
     `supabase/migrations/20261221180000_security_hardening.sql`.
  4. Purge the old values from git history (e.g. `git filter-repo`) and
     force-push, then have collaborators re-clone. History rewriting does
     not un-leak a code; rotation in step 2 is the actual fix.
  5. If `ADMIN_PASSWORD` was ever shared the same way, rotate it too.
- Access-code endpoints compare codes in constant time and lock out after
  repeated failures, but the lockout is per Edge Function isolate. Long
  random codes are the primary defence; do not use short or memorable codes.

### Roles and data access

- Signup always creates a `job_seeker`. `employer` is granted only via the
  server-side employer access code (or by an admin); `admin` only via the
  admin access code (or by an existing admin). Signup metadata roles are
  ignored, and `user_metadata.role` is never trusted.
- `supabase/migrations/` is the single canonical migration chain.
  `drizzle/migrations/` is legacy and must not be applied on top of it.
- Payments are Paystack-only (KES 999 Basic / KES 1,999 Premium). The
  webhook verifies the HMAC signature and asserts amount/currency before
  activating a tier. There is no Stripe or Clerk integration.
- Premium AI features are enforced server-side: AI CV review requires an
  active Premium subscription; Career Coach quotas scale by tier.
- Newsletter mail carries a per-subscriber unsubscribe token
  (`newsletter-unsubscribe` Edge Function); unsubscribed addresses are
  excluded from job-alert fan-out.

### Deploying security fixes

```bash
supabase link --project-ref <project-ref>
supabase db push                 # applies supabase/migrations/*
bun deploy-edge-functions.js     # deploys functions (skips removed ones)
```

Then run the privileged-role audit query from the security-hardening
migration header before considering the incident closed.
