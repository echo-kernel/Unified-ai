import { NextResponse } from "next/server";
import { requireServerSecret } from "@/lib/security";
import { executeTool, geminiToolDeclarations } from "@/lib/tool-runtime";
export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const provider = body.provider === "openai" ? "openai" : "gemini";
    if (!message) return NextResponse.json({ error: "Message is required." }, { status: 400 });
    if (message.length > 12000) return NextResponse.json({ error: "Message is too long." }, { status: 413 });

    if (provider === "gemini") {
      const key = requireServerSecret(process.env.GEMINI_API_KEY, "GEMINI_API_KEY");
      const endpoint = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(key);
      const contents: Array<Record<string, unknown>> = [{ role: "user", parts: [{ text: message }] }];
      const toolsUsed: string[] = [];
      for (let round = 0; round < 4; round++) {
        const response = await fetch(endpoint, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents, tools: [{ functionDeclarations: geminiToolDeclarations }], toolConfig: { functionCallingConfig: { mode: "AUTO" } } })
        });
        const data = await response.json();
        if (!response.ok) return NextResponse.json({ error: data.error?.message || "Gemini request failed." }, { status: response.status });
        const candidate = data.candidates?.[0];
        const parts = candidate?.content?.parts || [];
        const calls = parts.filter((p: any) => p.functionCall?.name);
        if (!calls.length) {
          const reply = parts.map((p: any) => p.text || "").filter(Boolean).join("\n") || "No text response.";
          return NextResponse.json({ reply, toolsUsed });
        }
        contents.push(candidate.content);
        const responses = [];
        for (const part of calls) {
          const call = part.functionCall;
          const result = await executeTool({ name: call.name, args: call.args || {} });
          toolsUsed.push(call.name);
          responses.push({ functionResponse: { name: call.name, response: result } });
        }
        contents.push({ role: "user", parts: responses });
      }
      return NextResponse.json({ reply: "I reached the tool-call limit for this turn. Please ask me to continue.", toolsUsed });
    }

    const key = requireServerSecret(process.env.OPENAI_API_KEY, "OPENAI_API_KEY");
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
      body: JSON.stringify({ model: "gpt-4.1-mini", input: message })
    });
    const data = await response.json();
    if (!response.ok) return NextResponse.json({ error: data.error?.message || "OpenAI request failed." }, { status: response.status });
    return NextResponse.json({ reply: data.output_text || "No text response.", toolsUsed: [] });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
