# BrandLore

A premium creative collaboration platform connecting brands with vetted freelancers and influencers. BrandLore's core differentiator is its **Manager Interception Queue** — a moderation layer where assigned managers review, edit, and approve every message between creators and brands before it's delivered in real time.

---

## ✨ Features

- **Role-based dashboards** for freelancers, influencers, brands, and managers
- **Manager-moderated chat** — messages are held as `pending`, reviewed, optionally edited, then forwarded or rejected by a manager before the other party ever sees them
- **Real-time messaging** via Ably Chat channels
- **Campaign postings & applications** — brands post campaigns, freelancers/influencers apply
- **Influencer booking enquiries** — brands can directly book influencers with pricing, advance payments, and status tracking
- **Manager-to-talent visibility** — every approved manager has full visibility into all freelancers and influencers on the platform (by design, not scoped per-manager)
- **Row-Level Security (RLS)** enforced end-to-end at the database layer

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Framework | [Next.js](https://nextjs.org/) 16 (App Router, React Server Components) on React 19 |
| Language | TypeScript |
| Database & Auth | [Supabase](https://supabase.com/) (PostgreSQL, RLS, Auth) |
| Real-time messaging | [Ably Chat](https://ably.com/) (`@ably/chat`) |
| Styling & UI | [Tailwind CSS](https://tailwindcss.com/) v4, [shadcn/ui](https://ui.shadcn.com/), [Lucide React](https://lucide.dev/) |
| Animation | [GSAP](https://gsap.com/) |
| Testing | Jest, React Testing Library |

---

## 🏗️ Architecture Overview

### Core Roles
- **Brand / Business** — posts campaigns, browses talent, sends enquiries
- **Freelancer** — builds a profile, applies to campaigns, chats with brands (moderated)
- **Influencer** — builds a profile with social reach/niche data, receives booking enquiries
- **Manager** — reviews and moderates all chat traffic; has visibility into every freelancer and influencer

### Manager Interception Queue (chat flow)
1. A freelancer/brand sends a message → stored with `status: "pending"`, **not** delivered yet
2. An event is published to the manager queue in real time via Ably
3. A manager reviews the message, can edit it, then **forwards** or **rejects** it
4. Only on forward does the message reach the other party's real-time chat channel

### Database
Supabase/PostgreSQL with RLS policies on every table. Key tables:
- `users`, `profiles`, `influencer_profiles`, `brand_profiles`
- `managers`, `freelancer_managers`, `influencer_managers` (manager-to-talent assignments)
- `messages` (moderation state machine: `pending` → `forwarded` / `rejected`)
- `campaigns`, `campaign_applications`
- `influencer_enquiries`
- `notifications`

See [`supabase_setup.sql`](./supabase_setup.sql) for the full schema, RLS policies, triggers, and functions.

> **Note:** New freelancers/influencers are automatically assigned to *every* existing manager via the `auto_assign_to_managers()` trigger — this is intentional, not a bug. Managers do not have exclusive/scoped ownership of talent.

---

## 🚀 Getting Started

### Prerequisites
- Node.js (LTS recommended)
- A [Supabase](https://supabase.com/) project
- An [Ably](https://ably.com/) account/API key

### 1. Clone & install
```bash
git clone https://github.com/darshanuseOPUS/brandlore.git
cd brandlore
npm install
```

### 2. Environment variables
Create a `.env.local` file in the project root:
```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key   # server-side scripts only — never expose to the client
ABLY_API_KEY=your_ably_api_key
```
> **Never commit `.env.local`.** Confirm it's listed in `.gitignore` before your first commit.

### 3. Set up the database
Run [`supabase_setup.sql`](./supabase_setup.sql) against your Supabase project (via the SQL Editor or Supabase CLI) to create all tables, RLS policies, triggers, and storage buckets.
> This file does **not** run automatically — it must be executed manually. It does not run when you start the dev server.

### 4. Run the dev server
```bash
npm run dev
```
Visit [http://localhost:3000](http://localhost:3000).

### 5. Run tests
```bash
npm test
```

---

## 📂 Admin / Maintenance Scripts

A few standalone Node scripts exist at the repo root for administrative tasks (not part of the running app):

| Script | Purpose |
|---|---|
| `create_manager.js` | Seed a manager record in the database |
| `assign_freelancers.js` | Backfill manager-to-talent assignments for existing users (e.g. after adding a new manager, or fixing a signup gap) |
| `check_managers_auth.js` | Verify manager authorization |
| `print_users.js` | List current users in the database |

Run with `node <script_name>.js`. Some of these require a `SUPABASE_SERVICE_ROLE_KEY` to bypass RLS for admin writes — check the script before running and update any hardcoded IDs (e.g. a specific manager's UUID) for your environment.

---

## 📁 Project Structure

```
brandlore/
├── src/
│   ├── app/            # Next.js App Router routes (brand, influencer, manager, messages, api, etc.)
│   ├── components/     # Shared UI and structural components
│   ├── lib/             # Supabase client builders, utilities
│   └── middleware.ts    # Auth checks & role-based routing
├── public/              # Static assets
├── supabase_setup.sql   # Full database schema, RLS, triggers, functions
└── *.js                 # Admin/maintenance scripts (see above)
```

---

## 🔒 Security Notes

- Row Level Security (RLS) is enabled on every table — never disable it, even for debugging.
- The anon key is safe for client-side use; the **service role key bypasses RLS entirely** and must only be used in trusted server-side scripts, never in client code or anything prefixed `NEXT_PUBLIC_`.
- Keep `supabase_setup.sql` in sync with the live database. If you run schema changes directly in the Supabase SQL console, update this file in the same commit to prevent drift.

---

## 📄 License

MIT 