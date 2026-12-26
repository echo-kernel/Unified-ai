# MULTIBOT Engine (prototype)

A server-side, provider-pluggable 20-agent collaboration engine. This is an isolated module and does not replace or modify Unified AI's existing chat routes or UI.

## What it does
- Runs 20 specialised agent roles.
- Gives each agent an independent first-pass analysis.
- Provides a peer message bus: agents can address any other agent, broadcast, form working groups, critique proposals and share evidence.
- Iterates on a candidate architecture/design.
- Requires an external benchmark callback to accept a candidate; an LLM's self-reported score is never sufficient.
- Records cycle history and keeps the best benchmarked candidate.

## Honest limits
This is an execution engine, not a new foundation model. It only becomes a real 20-agent model system when configured with model API credentials. Twenty roles can share fewer than twenty underlying models; model diversity depends on provider configuration. It does not run continuously in the background by itself. A host application must invoke it, enforce budgets, and schedule future runs. API usage may cost money.

## Configuration
The module supports:
- Gemini REST API using `GEMINI_API_KEY` and a Gemini model name.
- OpenAI-compatible chat-completions endpoints using a base URL, API key and model name (for example, compatible providers).

Do not put keys in browser code or commit them. Supply secrets only in the server environment.

## Example
See `example.ts`. Import the engine from a server-only route or worker. Supply a benchmark function that tests the candidate on fixed tasks and returns measurable results. Do not deploy autonomous code changes directly; use isolated branches, review and explicit approval.

## Next integration step
Connect a server-side route and a UI panel in Unified AI after reviewing the existing app routing. This initial commit deliberately avoids guessing or overwriting existing route files.
