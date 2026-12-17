import { NextResponse } from "next/server";
import { requireServerSecret } from "@/lib/security";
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
      const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(key), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: message }] }] })
      });
      const data = await response.json();
      if (!response.ok) return NextResponse.json({ error: data.error?.message || "Gemini request failed." }, { status: response.status });
      const reply = data.candidates?.[0]?.content?.parts?.map((p: {text?:string})=>p.text||"").join("") || "No text response.";
      return NextResponse.json({ reply });
    }
    const key = requireServerSecret(process.env.OPENAI_API_KEY, "OPENAI_API_KEY");
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
      body: JSON.stringify({ model: "gpt-4.1-mini", input: message })
    });
    const data = await response.json();
    if (!response.ok) return NextResponse.json({ error: data.error?.message || "OpenAI request failed." }, { status: response.status });
    return NextResponse.json({ reply: data.output_text || "No text response." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
