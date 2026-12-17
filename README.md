# Unified AI

A free-first, mobile-friendly AI workspace combining supported Gemini and optional OpenAI models with a modular tool/plugin gateway.

## Current starter scope
- Next.js web application
- Server-side Gemini and optional OpenAI API adapters
- Model selector and chat UI
- Plugin capability registry and risk classification
- API keys stay on the server

## Run locally
1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Add your Gemini API key. OpenAI is optional.
5. Run `npm run dev` and open http://localhost:3000.

## Environment
- `GEMINI_API_KEY` — required for Gemini requests.
- `OPENAI_API_KEY` — optional; OpenAI requests require a separately billed API account.

## Important limitations
This is an initial scaffold, not a finished Android app or complete plugin platform. OAuth connections, real MCP execution, persistent accounts/memory, file processing, browser automation, Android packaging, and production deployment are not implemented yet. Free API tiers have quotas and can change.

Never put API keys in browser code or commit real secrets.
