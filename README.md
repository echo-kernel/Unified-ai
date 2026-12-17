# Unified AI

Unified AI is a mobile-friendly AI workspace designed to bring a Gemini-like assistant experience together with an extensible plugin directory.

## Current implementation
- Responsive workspace navigation: Chat, Explore, Gems, Library, Plugins, Activity and Settings.
- Gemini API integration using the Google Gen AI SDK and Interactions API.
- Optional OpenAI Responses API provider.
- Gemini tool-calling loop with allow-listed calculator and current-time tools.
- Custom Gem instructions (currently held in the browser session).
- Plugin directory with honest active/planned status labels.
- Server-side API key handling.
- Installable PWA foundation.

## Run locally
1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Set `GEMINI_API_KEY`. OpenAI is optional.
5. Run `npm run dev` and open http://localhost:3000.

## Environment
- `GEMINI_API_KEY` — required for Gemini requests.
- `OPENAI_API_KEY` — optional; OpenAI requests require a separately billed API account.

## Important feature status
The workspace navigation and starter screens are implemented. The following require additional backend work and are **not yet connected**: persistent chat history/accounts, file uploads and document analysis, live web search, voice, image/media generation, Gmail/Drive/Calendar/GitHub OAuth, browser automation, and scheduled automations. The Gems screen currently stores custom instructions only for the active browser session; it is not yet persistent and does not yet apply a separate system instruction server-side.

Google/Gemini API feature availability and free quotas depend on the account, model and region. Do not assume every Gemini consumer-app feature is exposed through the API.

Never put API keys in browser code or commit real secrets.
