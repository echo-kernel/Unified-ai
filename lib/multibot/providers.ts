import type { ModelAdapter } from "./engine";

export type OllamaConfig = {
  /** URL of the machine running Ollama, e.g. http://127.0.0.1:11434 */
  baseUrl?: string;
  /** A model already downloaded with `ollama pull`. */
  model: string;
  /** Optional request timeout. */
  timeoutMs?: number;
};

/**
 * Local, API-key-free adapter for Ollama.
 *
 * Important: this runs wherever the Next.js server runs. If the website is
 * deployed on Vercel, 127.0.0.1 refers to Vercel's machine, not the user's
 * Android phone. For a phone-only setup, a browser-local model runtime is a
 * separate integration and device support/performance must be tested.
 */
export function createOllamaAdapter(config: OllamaConfig): ModelAdapter {
  const baseUrl = (config.baseUrl || "http://127.0.0.1:11434").replace(/\/$/, "");
  if (!config.model.trim()) throw new Error("Choose an Ollama model name.");

  return {
    async generate({ agent, task, sharedContext, inbox, cycle }) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), config.timeoutMs ?? 120_000);
      try {
        const response = await fetch(`${baseUrl}/api/chat`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            model: config.model,
            stream: false,
            messages: [
              {
                role: "system",
                content: `You are ${agent.name}, a specialist in ${agent.role}. ${agent.instruction}\nCollaborate honestly. Never invent benchmark results or claim that an untested change works.`
              },
              {
                role: "user",
                content: `Cycle: ${cycle}\n\nTask:\n${task}\n\nShared peer context:\n${sharedContext || "No peer messages yet."}\n\nYour inbox:\n${inbox.map(m => `[${m.from} -> ${m.to}] ${m.topic}: ${m.body}`).join("\n\n") || "Empty"}`
              }
            ],
            options: { temperature: 0.4 }
          })
        });
        if (!response.ok) {
          throw new Error(`Ollama request failed (${response.status}): ${(await response.text()).slice(0, 500)}`);
        }
        const data = await response.json() as { message?: { content?: string }; error?: string };
        const content = data.message?.content?.trim();
        if (!content) throw new Error(data.error || "Ollama returned an empty response.");
        return content;
      } finally {
        clearTimeout(timeout);
      }
    }
  };
}
