# MULTIBOT: free-first model setup

MULTIBOT must not require a paid API. The first no-API-key provider adapter uses
[Ollama](https://ollama.com/) to run an open model on a machine you control.

## Local Ollama setup

1. Install Ollama on a supported computer/server: https://ollama.com/
2. Download a model, for example: `ollama pull qwen2.5:3b`
3. Start Ollama and make sure its local API is reachable at
   `http://127.0.0.1:11434`.
4. In a server-side integration, create the adapter:

```ts
import { MultiBotEngine } from "@/lib/multibot/engine";
import { createOllamaAdapter } from "@/lib/multibot/providers";

const engine = new MultiBotEngine({
  model: createOllamaAdapter({
    baseUrl: process.env.OLLAMA_BASE_URL,
    model: process.env.OLLAMA_MODEL || "qwen2.5:3b"
  }),
  concurrency: 2,
  maxCyclesPerRun: 1,
  benchmark: async candidate => {
    // Replace with a real, repeatable benchmark before accepting improvements.
    return { score: 0, baselineScore: 0, notes: "Benchmark not configured; no promotion." };
  }
});
```

Add these server environment variables if needed:

- `OLLAMA_BASE_URL=http://127.0.0.1:11434`
- `OLLAMA_MODEL=qwen2.5:3b`

No Gemini or OpenAI key is needed for this adapter. Local inference has no per-request
API charge, but uses the host machine's RAM, CPU/GPU, electricity and storage.

## Critical hosting limitation

The Next.js server makes the Ollama request. If Unified-AI is deployed on Vercel,
`127.0.0.1` points to the Vercel server, not the user's phone. Ollama running on a
different device must be reachable from the server over a secure network tunnel or
private network; do not expose Ollama's unauthenticated port publicly.

This adapter is therefore a local/server-hosted option, not yet a phone-only solution.
For Android-only use, a separate browser-local inference adapter (WebGPU/WebAssembly)
must be built and tested on the actual phone. Model download size, memory use, speed,
and browser support vary. Do not assume 20 agents means 20 separate model downloads:
the same local model can serve all 20 specialist roles, sequentially or with low
concurrency.

## Cost and quality truth

- This avoids paid model APIs when run on hardware you control.
- It is not unlimited free cloud compute: your device supplies the compute.
- Small local models can be substantially weaker than leading hosted models.
- A free hosted inference tier may be added as an optional provider, but quotas,
  availability and terms can change. It must never silently fall back to paid usage.
- No candidate should be called an improvement until a genuine benchmark shows it.
