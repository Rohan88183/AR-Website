# AR Website Creators

White-Label B2B SaaS, No-Code Mini Website Builder, 25 Dynamic QR Business Tools & Multi-Tenant Reseller Ecosystem.

## Structure
- `client/` — React + TypeScript + Vite + Tailwind CSS + Framer Motion + Lucide Icons
- `server/` — Node.js + Express + TypeScript API, Dynamic QR Router (`/q/:shortCode`), RBAC & Billing Engine
- `supabase/migrations/` — Production PostgreSQL schema & Row-Level Security (RLS) policies

## Local Development
```bash
npm install
npm --prefix server install
npm --prefix client install
npm run dev
```

## Production Build & Start
```bash
npm run build
npm run start
```

## Netlify Deployment Notes
`netlify.toml` configures Netlify to build and publish the `client/` React SPA (`dist/`). Because the Express API (`server/`) handles authentication, SQLite/PostgreSQL persistence, Razorpay webhooks, and `/q/:shortCode` dynamic QR redirects, deploy `server/` on a Node host (Render, Railway, Fly.io, or VPS) and point API/QR rewrites or `VITE_API_BASE` accordingly.
