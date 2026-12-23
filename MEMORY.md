# MEMORY.md — Family Christian Fellowship (Church Management System PWA)

Last updated: 2026-12-22

## 1. User Preferences & Working Rules
- **Do NOT run automatic builds or checks** unless explicitly asked — the user tests manually in the browser (`npm run dev`).
- **Mobile-first design:** Primary target is mobile/PWA users; desktop is secondary.
- **No default browser UI:** Never use native `alert()`, `confirm()`, `prompt()`, `<input type="date">`, or `<select>`. Always use the reusable components in `src/components/shared/`.
- **Clean, minimalist UI** aligned with `public/images/church-logo.jpg`.
- **Smooth animations** across the app (respecting `prefers-reduced-motion`).
- **Currency:** Philippine Pesos (`₱` / PHP).
- **Confirmations:** Every delete action must use `ConfirmDialog`.

## 2. Branding & Color Palette
- **Church Name:** Family Christian Fellowship
- **Location:** Brgy. Payao, Catbalogan City
- **Tagline / Motto:** *"Whatever your need is, God can meet that need."*
- **Senior Pastor:** Left blank by default (edited by admin in Settings).
- **Assets:**
  - `public/images/church-logo.jpg` (also copied from root `church-logo.jpg`)
  - `public/images/image-1.jpg` (full-width hero sanctuary photo, copied from root `image-1.jpg`)
- **Theme Tokens (`src/app/globals.css`):**
  - Deep Navy: `#0f2744` (`--color-church-navy`)
  - Deep Navy Dark: `#0a1b30` (`--color-church-navy-dark`)
  - Sky Blue: `#3b9ad9` (`--color-church-sky`)
  - Sky Blue Dark: `#2580bd` (`--color-church-sky-dark`)
  - Ice Blue: `#f0f7fd` (`--color-church-ice`)
  - Ice Border: `#d5e8f7` (`--color-church-ice-border`)

## 3. Tech Stack & Setup
- **Framework:** Next.js 15 (App Router) + TypeScript
- **Styling:** Tailwind CSS v4
- **Icons:** Lucide React
- **Database / Auth / Storage:** Supabase (`@supabase/supabase-js`, `@supabase/ssr`)
- **Excel Export:** `exceljs`
- **Validation:** `zod`
- **Env file:** `.env.local` (gitignored; template in `.env.example`)
  - Uses `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_ADMIN_LOGIN_EMAIL` (`admin@fcf.church`).
  - Admin login accepts `Username: Admin` (maps to `admin@fcf.church`). Admin user is created manually in Supabase Auth (Auto Confirm enabled).
- **SQL Schema:** `supabase/schema.sql` (already executed by user in Supabase SQL Editor).
  - Tables: `church_settings`, `members`, `groups`, `group_members` (with `parent_member_id` for 2-level hierarchy via `supabase/add-group-hierarchy.sql`), `services`, `attendance`, `giving_purposes`, `giving_records`, `admin_accounts` (plus `resolve_admin_login_email` RPC via `supabase/add-admin-account.sql`).
  - Safe view for public homepage: `public_members` (exposes `id`, `full_name`, `avatar_url`, `status` — hides `birthday` and `address`).
  - Private storage bucket: `giving-proofs` (GCash / Bank Transfer screenshots viewed via signed URLs).

## 4. App Architecture & Key Decisions

### Public Homepage (`/`)
- No login required for ordinary members.
- Full-width Hero section with `image-1.jpg` + deep navy gradient overlay + logo + location + name + motto + **Explore Groups** CTA.
- Sticky navbar with **Admin** button linking to `/admin/login`.
- Two KPI cards: **Active Members** & **Groups & Ministries** (live from Supabase).
- Expandable **Groups & Ministries** directory with search, empty state, and the reusable `GroupHierarchy` visualizer (**Tree** / **Diagram** toggle showing `Leader → Member → Sub-member`).
- **Location & Map** section (`src/components/landing/location-section.tsx`): lazy-loaded Google Maps embed (key-free, `h-[280px] sm:h-[320px] md:h-[340px]`) + address card + **Open in Google Maps** button (synced to `church_settings.address`), plus desktop **Location** link in `navbar.tsx`.
  - *Known DevTools quirk:* In Chrome DevTools mobile emulation with `DPR > 1` (e.g. `412 × 892` Android preset), Google Maps' cross-origin `<iframe>` can render at `1/DPR` scale in the top-left corner due to a Chromium OOPIF bug — works normally on real phones and non-emulated browser windows. `gen_204?csp_test=true ERR_BLOCKED_BY_CLIENT` in console is just an ad blocker blocking Google's telemetry ping.
- Minimal footer (Senior Pastor shown only when set by admin).
- **Public Homepage (`/`):** Uses ISR (`revalidate = 60`) with a cookie-free Supabase public client so visitors get fast cached responses.

### Reusable Shared Components (`src/components/shared/`)
- `modal.tsx` — Portal-based modal (`createPortal` to `document.body`, `z-[100]`); bottom sheet on mobile, centered dialog on desktop.
- `confirm-dialog.tsx` — Confirmation dialog for all deletes/sign-out.
- `toast.tsx` — Toast notification provider & `useToast()` hook (`z-[150]`).
- `wizard-form.tsx` — Reusable multi-step progress/wizard form (used by Members & Giving).
- `form-field.tsx` — Standardized label/error wrapper and shared input/textarea classes.
- `date-picker.tsx` — Portal-based (`z-[120]`) custom calendar picker with month/year selectors (`yearMode="birthday"` covers 1920–present) and smart upward flipping.
- `custom-select.tsx` — Portal-based (`z-[120]`) custom dropdown with optional search, sublabels, and smart upward flipping.
- `accordion.tsx` — Smooth CSS `grid-rows` expandable category card.
- `group-hierarchy.tsx` — Reusable 2-level group visualizer (`Group → Leader → Member → Sub-member`) with **Tree View** (mobile-first) and **Diagram View** (scrollable org-chart with CSS connectors). Used in both Admin Groups (interactive via optional `onSelectMember` prop) and Public Homepage (read-only).

### Important CSS Gotchas Solved
- `animate-fade-up` and other animations in `globals.css` use `animation-fill-mode: backwards` (NOT `both`) so `<main>` does not keep a `transform` stacking context that traps modals/dropdowns behind the bottom nav.
- `.no-scrollbar` utility hides native scrollbars on horizontal filter chip rows while keeping touch swipe.

### Admin Portal (`/admin/*`, auth-guarded by `src/middleware.ts` & `src/app/admin/(protected)/layout.tsx`)
- **Shell (`src/components/admin/admin-shell.tsx`):**
  - Desktop: left sidebar.
  - Mobile: sticky top bar (hamburger opens slide-over drawer) + bottom nav with **Dashboard**, **Members**, **Attendance**, **Giving** (the "More" tab was removed).
- **Admin Login (`/admin/login`):**
  - Accepts `Username: Admin` (maps to `admin@fcf.church`, or looks up custom username via `resolve_admin_login_email` RPC).
  - Full-screen frosted loading overlay with the church logo inside an animated sky-blue/navy spinner ring (*"Signing you in..."* → *"Entering Admin Portal..."*) while verifying/redirecting.
- **Dashboard (`/admin`):** KPI summary cards, quick action links, recent giving list.
- **Members (`/admin/members`):** CRUD with **4-step Wizard Form**:
  1. Personal Info (`Full Name` required, `Birthday` custom DatePicker, `Gender` custom Select)
  2. Address & Status (`Address`, `Status`: Active / Visitor / Inactive)
  3. Group Assignment (optional — can assign later)
  4. Review & Save
- **Groups (`/admin/groups`):** Create/edit/delete ministries, optional leader (`CustomSelect` with search; leader excluded from Add Member dropdown), **2-level hierarchy roster** (`Leader → Direct Member → Sub-member`, unlimited count), shared **Member Actions** bottom sheet (1-step move between Leader/any Direct Member, **+ Add Sub-member** shortcut for Direct Members, remove with `ConfirmDialog` auto-promoting sub-members), and interactive **Diagram** modal using `GroupHierarchy`. All mutations call `revalidatePublicHomepage()` (`src/app/actions/revalidate.ts`) so `/` syncs immediately. Attendance stays a flat A–Z list.
- **Attendance (`/admin/attendance`):**
  - Alphabetical member list (no initials avatars — user noted duplicates could be confusing).
  - Service selector shows `Title — Date` + delete session button with `ConfirmDialog`.
  - Live summary strip (`Present`, `Absent`, `Excused`, `Unmarked`) + progress bar.
  - Filter chips (`All`, `Unmarked`, `Present`, `Absent`, `Excused`) with `.no-scrollbar`.
  - Bulk actions: **Mark All Present** & **Remaining Absent**.
  - **Both** auto-save on tap (with `Saving...` / `Auto-saved` badge) **and** a manual **Save Attendance** button at the top.
- **Giving (`/admin/giving`):**
  - Admin-only **4-step Wizard Form** with auto-filled current date on open:
    1. Donor & Date (Member / Guest / Anonymous)
    2. Purpose (`Offering`, `Love Gift`, `Missions`, `Fund`, custom) & Amount (PHP `₱`)
    3. Payment Method (`Cash`, `GCash`, `Bank Transfer`) — **screenshot proof required** for GCash & Bank Transfer (auto-compressed client-side via `src/lib/utils/compress-image.ts` before upload)
    4. Review & Submit
  - Records list with method filters, signed-URL proof viewer modal, delete with confirmation.
- **Reports (`/admin/reports`):**
  - Date range filters (`DatePicker`).
  - **Export CSV** & styled **Export Excel** (`.xlsx`, via `src/lib/utils/export-excel.ts` using `exceljs`). Print button was removed.
  - Excel workbook has 3 styled sheets: `Summary`, `Giving Records` (frozen headers, auto-filter, PHP format, totals row), and `Members`.
- **Settings (`/admin/settings`):**
  - Collapsible categories using `AccordionItem` (**all collapsed by default**): **Church Profile**, **Giving Purposes**, & **Admin Account** (change login username via `admin_accounts` + `user_metadata`, and change password with current-password verification).

## 5. PWA & Latency Optimizations (Completed)
- **Icons (`public/icons/`):** Generated `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, and `apple-touch-icon.png` (180x180) from `church-logo.jpg`; wired into `src/app/manifest.ts` and `src/app/layout.tsx`.
- **Service Worker (`public/sw.js`, cache `fcf-pwa-v2`):** Pre-caches offline page & static assets, cache-first for static assets/images/icons, network-first for `/` with offline fallback; skips caching `/_next/` on `localhost` so live dev edits always show; never caches `/admin` data or cross-origin Supabase requests.
- **Offline Page (`src/app/offline/page.tsx`):** Clean branded offline fallback with retry & home links.
- **Install Prompt (`src/components/pwa/pwa-provider.tsx`):** Registers `/sw.js` and shows a dismissible **Install FCF App** prompt on Android/Desktop (plus iOS Safari "Share → Add to Home Screen" hint).
- **Safe-Area Insets:** `viewportFit: "cover"` in `src/app/layout.tsx` + `.pb-safe` utility in `src/app/globals.css`.
- **Admin Route Skeleton (`src/app/admin/(protected)/loading.tsx`):** Smooth skeleton state during tab transitions.
- **Proof Image Compression (`src/lib/utils/compress-image.ts`):** Resizes/compresses GCash & Bank Transfer screenshots client-side (max 1280px JPEG @ 0.82) before upload.
- **Note:** `suppressHydrationWarning` on `<body>` in `src/app/layout.tsx` avoids hydration warnings from browser extensions.

## 6. Planned / Future Enhancements (Not Built Yet)
- Charts/visual graphs on Admin Dashboard & Reports if requested later.
- Attendance export sheet inside the Excel report if requested later.
- Moving initial `/admin/*` reads to Server Components if even faster initial loads are needed.
- Offline-queued attendance check-in for sanctuaries with weak signal.
