# NoteSpace

A collaborative, real-time note-taking app built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS**, and **Supabase**.

## Features

- **Authentication:** Email/password Sign Up, Log In, Sign Out, email confirmation callback, and route protection via Next.js 16 `proxy.ts` + `@supabase/ssr`.
- **Workspaces:** Create, switch, rename, and delete multiple workspaces.
- **Folders & Files (Full CRUD):** Nested folders, notes, rename/move modals, safe delete confirmations, and a note editor with debounced autosave.
- **Workspace Sharing & Permissions:** Invite registered users by email with 3 permission levels enforced in both the UI and Postgres Row Level Security (RLS):
  - `r` (`read`) — View folders and read notes only.
  - `r_w` (`read_write`) — View, create, rename/move, and edit folders & notes.
  - `r_w_d` (`read_write_delete`) — Full CRUD on folders & notes.
- **Realtime Sync & Presence:** Live updates for workspaces, folders, files, permissions, note content, and online collaborators via Supabase Realtime.

## Tech Stack

- **Framework:** Next.js 16 (App Router, Server Actions, Proxy, Cache Components)
- **UI:** React 19, Tailwind CSS v4
- **Backend & Database:** Supabase (PostgreSQL, Auth, Row Level Security, Realtime & Presence)
- **Language:** TypeScript

## Project Structure

```text
├── app/
│   ├── api/health/route.ts      # Supabase connection health check
│   ├── auth/
│   │   ├── actions.ts           # Login, signup, and signout Server Actions
│   │   └── confirm/route.ts     # Email confirmation callback handler
│   ├── login/page.tsx           # Login page
│   ├── signup/page.tsx          # Sign up page
│   ├── workspace/actions.ts     # Workspace, folder, file & sharing Server Actions
│   ├── icon.jpg                 # App icon & automatic favicon
│   └── page.tsx                 # Main workspace app
├── components/
│   ├── auth/                    # Auth card, login & signup forms
│   ├── workspace/               # Switcher, file tree, editor, modals, shell
│   └── brand-logo.tsx           # Reusable NoteSpace logo
├── hooks/
│   └── use-workspace-realtime.ts # Supabase Realtime & Presence hook
├── lib/
│   ├── supabase/                # Browser, server, proxy clients & generated DB types
│   └── workspace-permissions.ts # Role labels & permission helpers
├── supabase/
│   └── init.sql                 # Full Supabase database initialization script
└── proxy.ts                     # Next.js 16 session refresh & route protection
```

## Getting Started

### 1. Clone & install dependencies

```bash
git clone https://github.com/farouqsallam/NoteSpace.git
cd NoteSpace
npm install
```

### 2. Initialize Supabase

1. Create a new project at [supabase.com](https://supabase.com/dashboard).
2. Open the **SQL Editor** in your Supabase dashboard.
3. Paste and run the full contents of [`supabase/init.sql`](./supabase/init.sql).
   - Creates the `workspace_role` enum, all 5 tables (`profiles`, `workspaces`, `workspace_members`, `folders`, `files`), indexes, auth/workspace triggers, RLS policies, the `invite_workspace_member` RPC, and Realtime publication settings.
4. *(Optional for local development)* In **Authentication → Providers → Email**, toggle **Confirm email** off if you want instant signups with test emails.

### 3. Configure environment variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Fill in your Supabase **Project URL** and **Publishable key** (or legacy **anon** key) from **Supabase Dashboard → Connect** (or **Project Settings → API**):

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key
```

### 4. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to sign up and start using NoteSpace. You can also visit [http://localhost:3000/api/health](http://localhost:3000/api/health) to verify your Supabase connection.

## Available Scripts

- `npm run dev` — Start the local development server
- `npm run build` — Create an optimized production build
- `npm run start` — Run the production server
- `npm run lint` — Run ESLint checks
