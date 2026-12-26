# MULTIBOT AI Lab

MULTIBOT is a 20-agent collaborative research engine intended to investigate and test improvements to AI systems.

## Agents

The 20 role definitions live in `lib/multibot/agents.ts`: ATLAS, LOGIC, QUANTUM, SCIENTIST, MEMORY, NOVA, INVENTOR, CODER, OPTIMIZER, VISION, CRITIC, VERIFY, AUDITOR, REDTEAM, BENCHMARK, EVOLVE, STRATEGIST, INTEGRATOR, ARCHITECT, and OVERSEER.

Roles are instructions, not claims of 20 distinct foundation models. Configure independent providers/models in a server-side `ModelAdapter` to obtain genuinely separate model calls.

## Collaboration model

- Agents publish messages to a shared bus and can address any peer or broadcast.
- Each cycle gives agents the shared transcript and their inbox.
- The integrator proposes a candidate from the agents' contributions.
- A caller-supplied benchmark evaluates the candidate.
- A candidate replaces the best-known candidate only when it beats the previous score by the configured margin.
- Rejected candidates remain out of the active version.

The initial engine uses bounded parallelism to avoid launching 20 expensive calls at once. Increase concurrency only after measuring provider rate limits and cost.

## Safety and honest limits

- The engine is a library foundation, not yet a connected user interface or a deployed autonomous service.
- No provider API keys belong in client code or Git history.
- Set explicit per-run cycle, token, time, and spend budgets in the application layer.
- Benchmark data must be held out from agent prompts to reduce benchmark overfitting.
- Keep human approval before deploying code, changing production prompts, publishing, or spending money.
- Run generated code in isolated sandboxes with restricted network and filesystem access.
- Store experiment provenance, model IDs, prompt versions, benchmark versions, and results.
- Improvement is not guaranteed. A candidate is accepted only when reproducible evaluation shows a meaningful gain without unacceptable regressions.

## Integration status

This first commit adds role definitions and a provider-agnostic engine. The Next.js API route, provider adapters, durable database, UI, real benchmark suite, and deployment workflow still need implementation and testing.
