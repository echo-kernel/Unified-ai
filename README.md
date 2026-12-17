# Unified AI

Unified AI is a mobile-friendly AI workspace built around Gemini, with optional OpenAI support, local workspace storage and creative generation tools.

## Current implementation
- Responsive workspace: Chat, Explore, Gems, Library, Plugins, Activity, Settings, Image Studio, Canvas and Create Files.
- Gemini Interactions API with calculator, current-time, grounded Google Search, public URL context and sandboxed code execution.
- Optional OpenAI Responses API provider with native web search and shared function tools.
- Gemini image generation route (availability and billing depend on the Google API account).
- Public GitHub repository explorer (read-only).
- Local device storage for chats, Gems and Canvas drafts.
- Browser-generated PDF export for assistant responses and Canvas content.
- AI document generation endpoint that creates a requested document and exports it as a PDF.
- AI website generation endpoint that creates a standalone HTML page, previews it in a sandboxed frame and downloads the HTML file.
- Installable PWA foundation.

## Create files
Open **Create Files** in the workspace navigation:
- Choose **PDF document**, describe the document you need, generate it, then download the PDF.
- Choose **HTML website**, describe the website, generate it, preview it, and download the standalone HTML file.
- Generated documents can also be opened in Canvas. Generated websites can have their HTML source opened in Canvas.

Generated PDFs and websites use the Gemini API. Output length and availability depend on model limits and API quota. Very large books, complex multi-file websites, image-heavy PDFs and multi-page web applications may need to be generated in sections or expanded in later versions.

## Local data and privacy
- No account or Supabase setup is required.
- Chats, Gems and Canvas drafts are stored in this browser on this device using local storage. They do not automatically sync to another device.
- Clearing browser/app data may erase local content. Download important work regularly.
- API keys must remain server-side and must never be committed to the repository or placed in browser code.

## Run locally
1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Set `GEMINI_API_KEY`. OpenAI is optional.
5. Run `npm run dev` and open http://localhost:3000.

## Environment variables
- `GEMINI_API_KEY` — required for Gemini chat, image generation and Create Files; server-side only.
- `OPENAI_API_KEY` — optional; OpenAI requests require a separately billed API account.
- `GITHUB_TOKEN` — optional server-side token; current GitHub explorer remains read-only.

## Tool and integration status
Working chat capabilities include grounded web search (provider-dependent), public URL context and sandboxed Gemini code execution, alongside calculator, current-time and GitHub tools. Search results can include source citations. Gemini's native tools require a Gemini model/API account that supports the selected tools; OpenAI web search requires an eligible Responses API model and separately billed API access.

The plugin directory also lists planned integrations. Full read/write access requires provider-specific OAuth/API authorization and implementation. Gmail, Drive, Calendar, file upload/analysis, browser automation and scheduled tasks are not yet fully connected. GitHub repository operations available in chat depend on the configured server-side token and its permissions. Do not treat a planned connector as active. Future write actions must use least-privilege scopes and explicit confirmation before consequential actions such as sending, publishing or deleting.

## Limits
Gemini API availability, model access, output limits, rate limits and free quotas depend on Google's account, region and model policies. Some usage may incur charges. The current website generator creates a single self-contained HTML file, not a complete multi-file framework project. The current PDF generator produces text-based PDFs; advanced layouts, embedded images and complex tables need further development.
