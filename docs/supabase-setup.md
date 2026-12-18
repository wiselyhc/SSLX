# Connect the archive to Supabase

The repository now has the application-side Supabase integration and the database migration. You still need to connect your Supabase project and supply its public project settings; no project API key has been committed.

## What the integration adds

- Supabase email/password sign-up, sign-in, sign-out, and password-reset flow.
- Cross-device profile display name and saved-article sync.
- `profiles` and `saved_articles` tables protected by row-level security (RLS).
- A GitHub Actions workflow that builds the site and deploys it to GitHub Pages on pushes to `main`.
- Browser-local saved articles/profile remain available when the app has no Supabase environment configured.

## 1. Connect this repository in Supabase

In **Supabase → Project Settings → Integrations → GitHub** (the screen in the supplied screenshot):

1. Choose `wiselyhc/SSLX`.
2. Set **Working directory** to `.`. The repository root now contains `supabase/config.toml` and `supabase/migrations/`.
3. Leave **Production branch name** as `main` if `main` is your production branch. The current Arena work branch is not the production branch.
4. Keep **Deploy to production** enabled only if you want migrations merged into `main` applied to the production database. Review the SQL and Supabase migration/deploy status before merging. Do not edit `main` directly.
5. Save the integration settings. Automatic preview branches are optional and require the Supabase plan noted by the dashboard; they are not needed for production migrations.

The included migration is:

```text
supabase/migrations/20261217000000_profiles_and_saved_articles.sql
```

It creates user-owned tables and RLS policies. It does not publish archive records to the database; the 5,000 public articles stay as static JSON in this repository.

## 2. Set the public client configuration

In the Supabase dashboard, copy the **Project URL** and the **anon/public** (or **publishable**) key from the API settings page. Do not use a `service_role` or secret key in browser code.

For local development, copy `.env.example` to `.env.local` and fill in:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY
```

For GitHub Pages, add the same names under **GitHub → repository → Settings → Secrets and variables → Actions → Variables**. These are public client values embedded in the built JavaScript; RLS—not secrecy of this key—protects user data. Never add a service-role key to Actions variables, repository files, or any `VITE_` variable.

## 3. Configure Supabase Auth URLs

In **Supabase → Authentication → URL Configuration**:

- Set **Site URL** to the deployed site URL, normally `https://wiselyhc.github.io/SSLX/` after GitHub Pages is enabled.
- Add redirect URLs for local development (`http://localhost:5173/**`) and the deployed site (`https://wiselyhc.github.io/SSLX/**`). Add a custom domain instead if you use one.
- Confirm the Email provider is enabled. If email confirmations are enabled, users must verify the signup email before signing in.

The redirect allow-list is needed for email verification and password reset links.

## 4. Deploy the site

In **GitHub → repository → Settings → Pages**, set the source to **GitHub Actions**. Then merge the reviewed work to `main` (or run the workflow manually from the Actions tab). The workflow builds with the two `VITE_SUPABASE_*` repository variables and publishes the static site.

For local development:

```bash
npm ci
cp .env.example .env.local
# edit .env.local with the Project URL and public key
npm run dev
```

If Supabase is not configured, the site falls back to local-only profile/bookmarks. To build locally, run `npm run build`; check the `dist/` folder and preview with `npm run preview`.

## Security notes

- The client uses only the Supabase public anon/publishable key. RLS policies restrict profile and saved-article rows to the signed-in user.
- Keep the `service_role` key private. It bypasses RLS and must never be sent to a browser or stored in a `VITE_` variable.
- Email/password auth and user-data sync are implemented, but this is not a full editorial CMS. It does not support user-submitted history, admin moderation, or public profile browsing.

## 5. Correction requests and editorial review

A signed-in reader can open an article, choose **More options → Suggest an edit**, and submit proposed wording plus an optional reason/source URL. Requests are private to their submitter, appear in Account Center → **Edit requests**, and are not published into the archive automatically. Approval records an editorial decision; an editor must separately make and verify any article change.

Apply the new migration after reviewing it:

```text
supabase/migrations/20261218010723_edit_requests.sql
```

It creates a private request queue with row-level security, per-user submission throttles (10 pending and 20 submissions per 24 hours), and no client-side permission to change review status. Only the server-side Edge Function can perform moderation; it checks the signed-in user's email against `ADMIN_EMAIL` before listing or reviewing requests. Do not add an admin/service-role key or `VITE_ADMIN_EMAIL` to the frontend.

Deploy the `edit-request-mail` Edge Function and configure its **server-side Supabase secrets** (Project Settings → Edge Functions → Secrets, or `supabase secrets set`):

- `ADMIN_EMAIL` — the exact administrator account email allowed to review.
- `RESEND_API_KEY` — Resend API key for server-to-server email.
- `EMAIL_FROM` — optional sender string, for example `South Sudan Archive <archive@your-verified-domain.example>`. Verify the sending domain with Resend first. If omitted, the function uses Resend's onboarding test sender, which is only suitable for test-mode recipients.

The function also needs Supabase's standard `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` Edge Function environment values. Supabase supplies these in deployed Edge Functions; never copy the service-role value into this repository, a `VITE_` variable, or the static website. Configure secrets before expecting email. The app reports when provider delivery cannot be confirmed; queued requests remain saved even if email is not configured or fails. Resend sending is external and cannot be verified from this repository alone.

Deploy from the repository root using the Supabase CLI connected to your project:

```bash
supabase db push
supabase functions deploy edit-request-mail
supabase functions deploy account-delete
supabase secrets set ADMIN_EMAIL=editor@example.org RESEND_API_KEY=re_your_key EMAIL_FROM='South Sudan Archive <archive@your-verified-domain.example>'
```

Use your actual project-linked CLI session and verified sender. The final secrets command sends values to your Supabase project; do not paste those values into chat or commit them. After deployment, sign in as the configured administrator and open Account Center → Edit requests. The admin queue only appears after the Edge Function confirms that account is authorized. The admin email receives a notice of new suggestions; submitters receive decision email after approval/rejection when the provider is configured.
