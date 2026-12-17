import { NextResponse } from "next/server";
import { requireServerSecret } from "@/lib/security";
export const runtime = "nodejs";
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt) return NextResponse.json({ error: "Describe the image you want." }, { status: 400 });
    if (prompt.length > 4000) return NextResponse.json({ error: "Prompt is too long." }, { status: 413 });
    const key = requireServerSecret(process.env.GEMINI_API_KEY, "GEMINI_API_KEY");
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image:generateContent?key=" + encodeURIComponent(key), {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ["TEXT","IMAGE"] } })
    });
    const data = await response.json();
    if (!response.ok) return NextResponse.json({ error: data.error?.message || "Gemini image generation failed." }, { status: response.status });
    const parts = data.candidates?.[0]?.content?.parts || [];
    const image = parts.find((p:any)=>p.inlineData?.data);
    const text = parts.find((p:any)=>p.text)?.text || "";
    if (!image) return NextResponse.json({ error: text || "The model returned no image. Try a different prompt." }, { status: 502 });
    return NextResponse.json({ image: "data:" + (image.inlineData.mimeType || "image/png") + ";base64," + image.inlineData.data, text });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected image generation error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
