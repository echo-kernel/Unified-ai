# Unified AI

Unified AI is a mobile-friendly AI workspace that combines a Gemini-powered assistant with creative tools and connected integrations.

## Current implementation
- Responsive workspace: Chat, Explore, Gems, Library, Plugins, Activity, Settings, Image Studio and Canvas.
- Gemini Interactions API with an allow-listed calculator and current-time tool loop.
- Optional OpenAI Responses API provider.
- Gemini image generation API route (availability and billing depend on the Google API account).
- Read-only public GitHub repository explorer.
- Supabase email/password account registration and sign-in.
- Private locally saved chat history, Gems and Canvas documents, protected by Supabase Row Level Security.
- Installable PWA foundation.

## Local data and PDF downloads

- No account or Supabase setup is required for this version.
- Chats, Gems and Canvas drafts are stored in this browser on this device using local storage. They do not automatically sync to another device. Clearing browser/app data may erase them, so export important content as a PDF.
- Each assistant response has a **Download PDF** action. Canvas also has a **Download PDF** action. PDF files are generated in the browser and downloaded directly to the device.

## Run locally
1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Set `GEMINI_API_KEY`. OpenAI is optional.
5. Run `npm run dev` and open http://localhost:3000.

## Environment variables
- `GEMINI_API_KEY` — required for Gemini requests; server-side only.
- `OPENAI_API_KEY` — optional; OpenAI requests require a separately billed API account.
- `GITHUB_TOKEN` — optional server-side token for private-repository read access.

## Not yet implemented
Full Gemini consumer-app parity, persistent file uploads, document understanding, live web search, voice/live conversation, full GitHub OAuth and write actions, Gmail/Drive/Calendar OAuth, browser automation and scheduled automations are not yet connected. The current Canvas is a basic markdown editor, and the GitHub explorer is read-only.

Google/Gemini API feature availability and free quotas depend on the account, model and region. Some API usage may incur charges. Never put API secrets in browser code or commit real secrets.
