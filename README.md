# Recruitment Tracker

An AI-powered recruitment kanban board. Drag candidates across hiring stages, analyze resumes with AI, and auto-draft emails.

---

## Deploy in 4 steps (no coding needed)

### Step 1 — Set up Supabase (free database)

1. Go to [supabase.com](https://supabase.com) and click **Start your project**
2. Sign up with GitHub (free)
3. Click **New project**, give it a name like `recruitment-tracker`, choose a region close to you
4. Wait ~2 minutes for it to set up
5. Go to **SQL Editor** (left sidebar) and paste this, then click **Run**:

```sql
create table candidates (
  id bigint primary key generated always as identity,
  name text not null,
  role text not null,
  stage text not null default 'applied',
  resume text default '',
  notes text default '',
  resume_url text,
  source text default '',
  skills text default '',
  education text default '',
  experience_years text default '',
  created_at timestamptz default now()
);

alter table candidates enable row level security;
create policy "Allow all" on candidates for all using (true);
```

6. Go to **Settings → API** and copy:
   - **Project URL** (looks like `https://abc123.supabase.co`)
   - **anon public** key (long string starting with `eyJ...`)

---

### Step 2 — Upload to GitHub

1. Go to [github.com](https://github.com) and sign up (free)
2. Click **+** → **New repository**, name it `recruitment-tracker`, click **Create repository**
3. Download [GitHub Desktop](https://desktop.github.com) and sign in
4. Click **File → Add Local Repository**, select this folder
5. Click **Publish repository** → make it **Private** → **Publish**

---

### Step 3 — Deploy on Vercel (free hosting)

1. Go to [vercel.com](https://vercel.com) and sign up with GitHub
2. Click **Add New → Project**
3. Find `recruitment-tracker` and click **Import**
4. Before clicking Deploy, open **Environment Variables** and add:
   - `VITE_SUPABASE_URL` → paste your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` → paste your Supabase anon key
5. Click **Deploy** — wait ~1 minute
6. You'll get a live URL like `https://recruitment-tracker-abc.vercel.app` 🎉

---

### Step 4 — Share with your team

Just send them the Vercel URL. Everyone who opens it shares the same candidate database.

---

## Features

- **Kanban board** — drag & drop candidates across 6 stages
- **AI auto-fill from resume** — paste a resume and AI extracts name, role, skills, education, experience
- **Candidate source tracking** — manually tag where each candidate came from (LinkedIn, referral, job board, etc.)
- **AI resume analysis** — summarize, score fit, generate interview questions
- **Email drafting** — one-click drafts for invites, offers, rejections
- **Persistent database** — all data saved to Supabase, survives page refresh
- **Dark mode** — automatically follows your system preference

## Tech stack

- React + Vite (frontend)
- Supabase (database)
- Claude API (AI features — uses Anthropic's API, no key needed in the app)
- Vercel (hosting)
