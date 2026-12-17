# Unified AI

A free-first, mobile-friendly AI workspace combining supported Gemini and optional OpenAI models with a modular tool gateway.

## Implemented in this starter
- Responsive Next.js chat interface.
- Server-side Gemini API integration (Gemini 2.5 Flash).
- Optional server-side OpenAI Responses API integration.
- Gemini function-calling loop with an allow-listed tool executor.
- Built-in safe calculator and current-time tools.
- Plugin directory showing active versus planned integrations.
- API keys remain server-side.

## Run locally
1. Install Node.js 20 or newer.
2. Run \`npm install\`.
3. Copy \`.env.example\` to \`.env.local\`.
4. Set \`GEMINI_API_KEY\`. OpenAI is optional.
5. Run \`npm run dev\` and open http://localhost:3000.

## Environment
- \`GEMINI_API_KEY\` — required for Gemini requests.
- \`OPENAI_API_KEY\` — optional; OpenAI requests require a separately billed API account.

## Roadmap / not implemented yet
Google/GitHub OAuth, live web search, real MCP server connections, persistent user accounts and memory, document upload/analysis, browser automation, write-action approval UI, Android packaging, deployment and automated tests. Free API tiers have quotas and can change.

Never put API keys in browser code or commit real secrets.
