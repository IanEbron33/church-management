# Church Management System (PWA
A mobile-first **Church Management System** delivered as a **Progressive Web App (PWA)**. Users can access it in any browser or install it directly on their phone or desktop for an app-like experience.

The system has **two primary portals**:
1. **Member Dashboard (Public Homepage)** — No login required. Ordinary members can immediately view total members and groups/ministries along with their members. Includes an **Admin Login** button to access the Admin Portal.
2. **Admin Portal (Authenticated)** — Protected by admin sign-in (admin account created manually later; no public signup). Full management of church operations: dashboard & reports, member attendance, giving/donations (with a multi-step wizard form), groups/ministries, and church settings.

---

## 2. Confirmed Tech Stack

| Layer | Choice | Why |
| :--- | :--- | :--- |
| **Framework** | Next.js (App Router) + TypeScript | Great routing for Public Homepage & Admin Portal, Server Actions/API routes, SSR, and strong ecosystem |
| **Styling & UI** | Tailwind CSS + shadcn/ui | Clean, accessible components (especially for the Giving wizard, tables, dialogs, and mobile nav) |
| **PWA Support** | Serwist / `next-pwa` + Web App Manifest | Installable app, offline shell caching, custom icons, mobile splash screen |
| **Database & Auth** | Supabase (PostgreSQL + Auth + Storage) | Relational DB for members/attendance/giving, admin-only auth with RLS, and private storage bucket for GCash/Bank Transfer screenshots |
| **Validation & Forms** | React Hook Form + Zod | Ideal for multi-step wizard validation and conditional fields (e.g., required screenshot when GCash/Bank Transfer is selected) |
| **Charts & Reports** | Recharts + CSV/PDF export (`papaparse` / `jspdf`) | Attendance trends, giving breakdowns by purpose/method, and downloadable reports |
| **Icons** | Lucide React | Crisp, consistent iconography |
| **Deployment** | Vercel + Supabase Cloud | Zero-config deployment with generous free tiers for starting out |

---

## 3. User Roles & Access Control

| Role | Access |
| :--- | :--- |
| **Admin** *(Login required)* | Signs in via the **Admin Login** button on the homepage (account created manually in Supabase Auth). Full access to Admin Portal: dashboard, all reports, member CRUD, attendance, giving management (only admins submit/manage giving), group/ministry management, and church settings. |
| **Member** *(Public / No login)* | Accesses the homepage (`/`) directly without signing in. Read-only view of church info, total members count, and groups/ministries with member lists. |

*Security note:* Because the Member Dashboard is public, no private contact details, giving records, or attendance records are exposed publicly. Only non-sensitive display data (church profile, active member count, group info, and member names/avatars) is readable without authentication.

*Future role expansion (optional):* Ministry Leader (attendance for own group only), Finance Officer (giving & reports only).

---

## 4. Feature Breakdown

### A. Admin Side

#### 1. Dashboard & All Reports
- **KPI Summary Cards**:
  - Total Members (Active / Inactive)
  - Total Giving (This Week / This Month / Year-to-Date)
  - Latest Service Attendance Count & Attendance Rate
  - Total Groups / Ministries
- **Visual Charts**:
  - Giving trend over time (bar/area chart)
  - Giving breakdown by **Purpose** (Offering, Love Gift, Missions, Fund, etc.)
  - Giving breakdown by **Payment Method** (Cash, GCash, Bank Transfer)
  - Attendance trend across recent services/events
- **Reports Module**:
  - Filterable by date range, payment method, giving purpose, group/ministry, and service type
  - **Attendance Report** (per service, per member, or absentee list)
  - **Giving / Financial Report** (summary & itemized list with proof-of-payment links)
  - **Group / Ministry Roster Report**
  - Export to **CSV** and **PDF / Print-friendly view**

#### 2. Attendance Management
- **Member Directory (prerequisite for attendance)**:
  - Add, edit, archive, and search members
  - **Fields**:
    - Full Name *(required)*
    - Birthday
    - Gender
    - Address
    - Status (`Active` | `Visitor` | `Inactive`)
    - Group / Ministry *(optional — can be assigned later)*
  - **Multi-Step Progress / Wizard Form** (reusing the shared Wizard component inside a custom modal/page):
    - **Step 1 — Personal Info**: Full Name, Birthday, Gender
    - **Step 2 — Address & Status**: Address, Status (`Active` / `Visitor` / `Inactive`)
    - **Step 3 — Group Assignment (Optional)**: Select one or more groups/ministries (or skip and assign later)
    - **Step 4 — Review & Save**: Summary of entered details before saving
  - All delete/archive actions, edits, and notices use custom reusable modals and toast notifications (never browser defaults).
- **Service / Event Sessions**:
  - Create or select a service/event (e.g., Sunday Service, Prayer Meeting, Youth Night) with date and title
- **Mark Attendance for All Members**:
  - Fast checklist UI with search and filter by group/status
  - Toggle status: `Present` / `Absent` / `Excused`
  - Quick actions: *Mark All Present*, bulk save, live count badge
  - Mobile-friendly tap targets for checking people in on a tablet or phone
- **Attendance History**:
  - View past sessions and individual member attendance streaks/history

#### 3. Giving Management (Donations / Offerings)
- **Multi-Step Progress / Wizard Form** (with step indicator, validation per step, Back/Next navigation, and review screen):
  - **Auto-filled Date**: Automatically sets the current date/time when the form opens (editable if the admin needs to backdate a record).
  - **Step 1 — Donor & Date**: Date (auto-populated), Donor Name (select existing member, type guest name, or mark as Anonymous), optional notes.
  - **Step 2 — Giving Details**: Purpose selection (`Offering`, `Love Gift`, `Missions`, `Fund`, or custom categories managed in Settings) + Amount in **Philippine Pesos (PHP `₱`)**.
  - **Step 3 — Payment Method & Proof**:
    - Select method: `Cash`, `GCash`, or `Bank Transfer`
    - **Conditional Requirement**:
      - If `Cash`: No screenshot required.
      - If `GCash` or `Bank Transfer`: **Screenshot upload is required** (supports image drag-and-drop, mobile camera capture, preview before submit, optional reference number).
  - **Step 4 — Review & Submit**: Summary card of all entered details and thumbnail preview of the uploaded screenshot before saving.
- **Giving Records Table**:
  - Search and filter by date, purpose, payment method, donor, or verification status
  - Preview uploaded payment screenshots in a lightbox/modal
  - Optional status workflow: `Pending Verification` → `Verified` / `Rejected`
  - Edit/delete records (admin-only with confirmation)

```mermaid
flowchart LR
    A["Open Form<br/>(Date Auto-Filled)"] --> B["Step 1:<br/>Donor & Date"]
    B --> C["Step 2:<br/>Purpose & Amount"]
    C --> D["Step 3:<br/>Payment Method"]
    D -->|Cash| F["Step 4:<br/>Review & Submit"]
    D -->|GCash / Bank Transfer| E["Upload Proof<br/>Screenshot (Required)"]
    E --> F
    F --> G["Saved & Reflected<br/>in Reports"]
```

#### 4. Groups / Ministries Management
- Create, edit, and archive groups/ministries (e.g., **Youth**, **Music**, **Ushering**, **Media**, **Women's**, **Men's**, **Kids**)
- Fields: Group Name, Description, Ministry Leader, Meeting Schedule (optional), Color/Icon tag
- Assign or remove members to/from groups (members can belong to one or multiple groups)
- View member count per group

#### 5. Settings
- **Church Profile**:
  - Church Name
  - Senior Pastor Name
  - Church Address
  - *(Optional)* Logo upload, Contact Number, Email, Service Schedule
- **Giving Configuration** *(recommended enhancement)*:
  - Manage Giving Purposes (add/rename/deactivate: Offering, Love Gift, Missions, Fund, etc.)
  - Manage GCash / Bank Transfer account details shown as reference during entry

---

### B. Member Side (Public Homepage — No Login Required)

#### 1. Member Dashboard (`/`)
- **Top Navigation Bar with Admin Button**: Displays church name/logo and an **Admin Login** button that navigates to `/admin/login` so admins can sign in.
- **Church Header / Welcome Banner**: Displays Church Name, Senior Pastor, and Address from Settings
- **Total Members Card**: Clear count of total active church members (and optional count of total groups)
- **Groups / Ministries Directory**:
  - Card/accordion view of every group (e.g., Youth, Music, etc.) showing:
    - Group name, description, and leader
    - Member count badge
    - **List of members** in each group (name, photo/initials avatar — no private contact info)
  - Search bar to quickly find a member or filter by group
- **Responsive Mobile Navigation**: Clean mobile-first layout tailored for PWA installation on phones

---

## 5. PWA (Progressive Web App) Plan

- **Web App Manifest (`manifest.json`)**:
  - App name, short name, theme color, background color, `display: standalone`
  - App icons (`192x192`, `512x512`, maskable icon)
- **Service Worker**:
  - Cache static assets and app shell for fast repeat loads
  - Offline fallback page with clear "You're offline" message
- **Installability**:
  - Custom "Install App" prompt banner/button on supported browsers (Android/Desktop)
  - Short hint modal for iOS Safari ("Share → Add to Home Screen")
- **Mobile UX**:
  - Touch-friendly buttons, responsive tables (card view on small screens), camera-friendly file upload input for GCash/Bank Transfer screenshots

---

## 6. Database Schema (Draft)

```mermaid
erDiagram
    CHURCH_SETTINGS {
        uuid id PK
        string church_name
        string senior_pastor
        text address
        string logo_url
        string contact_email
        string contact_phone
        timestamp updated_at
    }

    PROFILES {
        uuid id PK "Auth User ID"
        string full_name
        string email
        string role "admin | member"
        timestamp created_at
    }

    MEMBERS {
        uuid id PK
        string full_name
        date birthday
        string gender
        text address
        string status "active | visitor | inactive"
        string avatar_url "nullable"
        timestamp created_at
    }

    GROUPS {
        uuid id PK
        string name
        text description
        uuid leader_id FK "nullable -> MEMBERS"
        string schedule
        timestamp created_at
    }

    GROUP_MEMBERS {
        uuid group_id FK
        uuid member_id FK
        timestamp joined_at
    }

    SERVICES {
        uuid id PK
        string title
        date service_date
        string type "sunday | midweek | special"
        timestamp created_at
    }

    ATTENDANCE {
        uuid id PK
        uuid service_id FK
        uuid member_id FK
        string status "present | absent | excused"
        timestamp recorded_at
    }

    GIVING_PURPOSES {
        uuid id PK
        string name "Offering | Love Gift | Missions | Fund | etc."
        boolean is_active
    }

    GIVING_RECORDS {
        uuid id PK
        date giving_date
        uuid member_id FK "nullable for guest/anonymous"
        string donor_name
        uuid purpose_id FK
        decimal amount
        string payment_method "cash | gcash | bank_transfer"
        string reference_number "nullable"
        string proof_image_url "required if gcash/bank_transfer"
        string status "pending | verified | rejected"
        text notes
        uuid recorded_by FK "-> PROFILES"
        timestamp created_at
    }

    MEMBERS ||--o{ GROUP_MEMBERS : joins
    GROUPS ||--o{ GROUP_MEMBERS : contains
    SERVICES ||--o{ ATTENDANCE : tracks
    MEMBERS ||--o{ ATTENDANCE : marked_in
    GIVING_PURPOSES ||--o{ GIVING_RECORDS : categorizes
    MEMBERS ||--o{ GIVING_RECORDS : gives
```

### Security & Storage Notes
- **Row-Level Security (RLS)** on all tables (if using Supabase):
  - `admin` (authenticated) can read/write all tables.
  - `anon` (public homepage / unauthenticated members) can **only** read `church_settings`, `groups`, `group_members`, and limited public display fields of `members` (e.g., `full_name`, `avatar_url`, `status` via a safe view/RPC — **never** `birthday`, `address`, `attendance`, or `giving_records`).
  - No public user registration/signup route — the Admin account will be created manually later in Supabase Auth.
- **Private Storage Bucket** for `giving-proofs` screenshots so only authenticated admins can view payment receipts via signed URLs.

---

## 7. Suggested Route & Folder Structure

```text
src/
├── app/
│   ├── page.tsx                    # Public Member Dashboard (homepage) w/ Admin Login button
│   ├── admin/
│   │   ├── login/page.tsx          # Admin Sign-In page (no public signup)
│   │   └── (protected)/
│   │       ├── layout.tsx          # Admin sidebar + top bar + mobile nav (auth-guarded)
│   │       ├── page.tsx            # Admin Dashboard
│   │       ├── reports/page.tsx    # All Reports + CSV/PDF export
│   │       ├── members/page.tsx    # Member Directory CRUD
│   │       ├── attendance/page.tsx # Attendance sessions & marking
│   │       ├── giving/
│   │       │   ├── page.tsx        # Giving records table & proof viewer
│   │       │   └── new/page.tsx    # Multi-step Giving Wizard Form (admin-only, PHP ₱)
│   │       ├── groups/page.tsx     # Groups/Ministries CRUD & roster
│   │       └── settings/page.tsx   # Church profile & giving purposes
│   ├── manifest.ts                 # PWA manifest
│   └── offline/page.tsx            # Offline fallback page
├── components/
│   ├── ui/                         # Base primitives (button, input, select, badge, etc.)
│   ├── shared/                     # Reusable app-wide components (no browser defaults, DRY)
│   │   ├── modal.tsx               # Reusable modal / drawer dialog wrapper
│   │   ├── confirm-dialog.tsx      # Reusable confirmation dialog (replaces confirm())
│   │   ├── toast.tsx               # Custom toast notification system (replaces alert())
│   │   ├── wizard-form.tsx         # Generic multi-step progress/wizard shell (used by Members & Giving)
│   │   └── form-field.tsx          # Standardized labeled input/error wrapper
│   ├── members/                    # Member wizard steps & table components
│   ├── giving-wizard/              # Giving wizard step components
│   ├── charts/                     # Dashboard & report charts
│   └── pwa/                        # Install prompt banner
├── lib/
│   ├── supabase/                   # Client/server helpers
│   ├── validations/                # Zod schemas (giving, member, group, settings)
│   └── utils/                      # Formatting, CSV/PDF export helpers
└── types/
    └── database.ts
```

---

## 8. Development Phases

### Phase 1 — Foundation & Setup
- Initialize project (Next.js + TypeScript + Tailwind CSS + UI library)
- Set up database, admin-only auth (no public signup), private storage bucket, and RLS policies (public read for non-sensitive dashboard fields only)
- Configure protected `/admin` routes and `/admin/login` page
- Configure PWA manifest, icons, service worker, and offline page

### Phase 2 — Reusable UI System, Settings, Members & Groups (Core Data)
- Build **reusable shared components** (custom `Modal`, `ConfirmDialog`, `Toast`, `WizardForm`, `FormField`) — **no default browser `alert()` / `confirm()` / `prompt()` or unstyled default forms**
- Build **Church Settings** (Church name, Senior pastor, Address, logo) and align Tailwind CSS theme tokens/colors to the church logo
- Build **Members CRUD** using the shared **4-step Wizard Form** (`Full Name`, `Birthday`, `Gender`, `Address`, `Status`: Active/Visitor/Inactive, and optional `Group`)
- Build **Groups / Ministries** (Youth, Music, etc.) and member assignment (including assigning members added without a group)

### Phase 3 — Attendance Module
- Create/manage service or event sessions
- Build fast attendance marking screen for all members
- Add attendance history view per service and per member

### Phase 4 — Giving Module (Wizard Form & Records)
- Seed default giving purposes (`Offering`, `Love Gift`, `Missions`, `Fund`)
- Build the **4-step Progress / Wizard Form** with:
  - Auto-populated current date on open
  - Conditional required screenshot upload for GCash & Bank Transfer
  - Image preview and validation
- Build Giving Records table with filters, screenshot lightbox viewer, and verification status

### Phase 5 — Admin Dashboard & Reports
- Build KPI cards and charts on the Admin Dashboard
- Build Reports page (attendance, giving, groups) with date/category filters
- Add CSV and PDF/print export

### Phase 6 — Public Member Dashboard (Homepage)
- Build public homepage (`/`) displaying Church info, Total Members count, and Groups with their member lists (no login required)
- Add **Admin Login** button in the header/nav linking to `/admin/login`
- Add search/filter for groups and members
- Confirm only public non-sensitive fields (names/avatars, not private contact/giving/attendance data) are exposed

### Phase 7 — Polish, Testing & Deployment
- Test mobile responsiveness and PWA install flow (Android, iOS, Desktop)
- Verify role permissions and private storage access
- Test form edge cases (missing screenshot on GCash/Bank Transfer, large image upload, empty states)
- Deploy to production (Vercel + Supabase)

---

## 9. Confirmed & Remaining Decisions

### Confirmed
- **Tech stack**: **Next.js (App Router) + TypeScript + Tailwind CSS + Supabase**.
- **Color theme / Branding**: UI and PWA theme colors will align with the **church logo**.
- **Giving submission**: **Admin-only** (only authenticated admins access and submit the Giving wizard form).
- **Member access**: **No login required** — ordinary members land directly on the public homepage (`/`) to view total members and groups with their members.
) — Project Plan

## 1. Project Overview
- **Admin access**: Accessible via an **Admin Login** button on the homepage linking to `/admin/login`; admin account will be created manually later (no public signup).
- **Member form & fields**: Multi-step **wizard/progress form** with `Full name`, `Birthday`, `Gender`, `Address`, `Status` (`Active`, `Visitor`, `Inactive`), and `Group` *(optional)*.
- **UI/UX standard**: **No default browser alerts, confirms, prompts, or default forms** — build reusable shared `Modal`, `ConfirmDialog`, `Toast`, and `WizardForm` components to avoid duplicating code.
- **Currency**: **Philippine Pesos (`₱` / PHP)**.

### Remaining to Confirm Before Implementation
1. **Church logo**: Share the logo image file when ready so we can extract its exact color palette and generate the PWA icons (`192x192`, `512x512`).
2. **Member public display**: Confirm that the public homepage should show only member names (and optional initials/avatars) — hiding `birthday` and `address` for privacy.
