# Unified AI

Unified AI is a mobile-friendly AI workspace that combines a Gemini-powered assistant with creative tools and connected integrations.

## Current implementation
- Responsive workspace: Chat, Explore, Gems, Library, Plugins, Activity, Settings, Image Studio and Canvas.
- Gemini Interactions API with an allow-listed calculator and current-time tool loop.
- Optional OpenAI Responses API provider.
- Gemini image generation API route (availability and billing depend on the Google API account).
- Read-only public GitHub repository explorer.
- Supabase email/password account registration and sign-in.
- Private cloud-synced chat history, Gems and Canvas documents, protected by Supabase Row Level Security.
- Installable PWA foundation.

## Set up account login and cloud saving

1. Create a free project at [Supabase](https://supabase.com/dashboard).
2. In Supabase, open **Project Settings → API** and copy the Project URL and **anon/public** key. Do not use or expose the service-role key.
3. In Supabase **SQL Editor**, run the complete script in `supabase/schema.sql`. This creates the storage tables and Row Level Security policies that isolate each user's data.
4. In Vercel, open the Unified AI project → **Settings → Environment Variables** and add:
   - `NEXT_PUBLIC_SUPABASE_URL` = your Supabase Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = your Supabase anon/public key
5. Keep your existing `GEMINI_API_KEY` server-side in Vercel. Never put it in a `NEXT_PUBLIC_` variable.
6. Redeploy the project. Open the app, choose **Create an account**, register with email and password, and confirm the email if Supabase email confirmation is enabled.

The app stores conversations, Gems and Canvas content in the signed-in user's account. Row Level Security policies ensure users can access only their own records. Do not share your Supabase project secrets.

## Run locally
1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Set `GEMINI_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. OpenAI is optional.
5. Run `npm run dev` and open http://localhost:3000.

## Environment variables
- `GEMINI_API_KEY` — required for Gemini requests; server-side only.
- `OPENAI_API_KEY` — optional; OpenAI requests require a separately billed API account.
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon/public key; safe to expose when Row Level Security is correctly enabled.
- `GITHUB_TOKEN` — optional server-side token for private-repository read access.

## Not yet implemented
Full Gemini consumer-app parity, persistent file uploads, document understanding, live web search, voice/live conversation, full GitHub OAuth and write actions, Gmail/Drive/Calendar OAuth, browser automation and scheduled automations are not yet connected. The current Canvas is a basic markdown editor, and the GitHub explorer is read-only.

Google/Gemini API feature availability and free quotas depend on the account, model and region. Some API usage may incur charges. Never put API secrets in browser code or commit real secrets.
