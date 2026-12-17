import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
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
      const ai = new GoogleGenAI({ apiKey: key });
      const tools = geminiToolDeclarations.map((tool) => ({ type: "function" as const, ...tool }));

      let interaction = await ai.interactions.create({
        model: "gemini-3.5-flash-lite",
        input: message,
        tools: tools as any
      });

      const toolsUsed: string[] = [];
      for (let round = 0; round < 4; round++) {
        const functionCalls = (interaction.steps ?? []).filter((step: any) => step.type === "function_call");
        if (functionCalls.length === 0) {
          return NextResponse.json({
            reply: interaction.output_text || "No text response.",
            toolsUsed
          });
        }

        const functionResults = [];
        for (const step of functionCalls as any[]) {
          const args = step.arguments && typeof step.arguments === "object" ? step.arguments : {};
          const result = await executeTool({ name: step.name, args });
          toolsUsed.push(step.name);
          functionResults.push({
            type: "function_result" as const,
            name: step.name,
            call_id: step.id,
            result
          });
        }

        interaction = await ai.interactions.create({
          model: "gemini-3.5-flash-lite",
          previous_interaction_id: interaction.id,
          tools: tools as any,
          input: functionResults as any
        });
      }

      return NextResponse.json({
        reply: interaction.output_text || "I reached the tool-call limit for this turn. Please ask me to continue.",
        toolsUsed
      });
    }

    const key = requireServerSecret(process.env.OPENAI_API_KEY, "OPENAI_API_KEY");
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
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
