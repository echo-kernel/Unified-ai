export interface ModelConfig {
  kind: "gemini" | "openai-compatible";
  model: string;
  apiKey: string;
  baseUrl?: string;
}

export interface ModelMessage { role: "system" | "user" | "assistant"; content: string; }

export async function generate(config: ModelConfig, messages: ModelMessage[], signal?: AbortSignal): Promise<string> {
  if (!config.apiKey) throw new Error("Missing API key for configured model provider.");
  if (config.kind === "gemini") return generateGemini(config, messages, signal);
  return generateOpenAICompatible(config, messages, signal);
}

async function generateGemini(config: ModelConfig, messages: ModelMessage[], signal?: AbortSignal): Promise<string> {
  const system = messages.filter(m => m.role === "system").map(m => m.content).join("\n\n");
  const contents = messages.filter(m => m.role !== "system").map(m => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }]
  }));
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;
  const response = await fetch(url, {
    method: "POST", signal,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}), contents, generationConfig: { temperature: 0.4 } })
  });
  if (!response.ok) throw new Error(`Gemini request failed (${response.status}): ${(await response.text()).slice(0, 1000)}`);
  const data = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  const text = data.candidates?.[0]?.content?.parts?.map(p => p.text ?? "").join("") ?? "";
  if (!text) throw new Error("Gemini returned no text.");
  return text;
}

async function generateOpenAICompatible(config: ModelConfig, messages: ModelMessage[], signal?: AbortSignal): Promise<string> {
  const base = (config.baseUrl || "https://api.openai.com/v1").replace(/\/$/, "");
  const response = await fetch(`${base}/chat/completions`, {
    method: "POST", signal,
    headers: { "content-type": "application/json", authorization: `Bearer ${config.apiKey}` },
    body: JSON.stringify({ model: config.model, messages, temperature: 0.4 })
  });
  if (!response.ok) throw new Error(`Model request failed (${response.status}): ${(await response.text()).slice(0, 1000)}`);
  const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error("Provider returned no text.");
  return text;
}
