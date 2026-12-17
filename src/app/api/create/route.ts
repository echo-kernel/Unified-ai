import { NextResponse } from "next/server";
import { requireServerSecret } from "@/lib/security";

export const runtime = "nodejs";

function extractText(data: any): string {
  return (data.candidates?.[0]?.content?.parts || [])
    .map((part: any) => typeof part.text === "string" ? part.text : "")
    .join("\n")
    .trim();
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const kind = body.kind === "website" ? "website" : "document";
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt) return NextResponse.json({ error: "Describe what you want to create." }, { status: 400 });
    if (prompt.length > 10000) return NextResponse.json({ error: "Your request is too long (maximum 10,000 characters)." }, { status: 413 });

    const key = requireServerSecret(process.env.GEMINI_API_KEY, "GEMINI_API_KEY");
    const questionDocument = /\b(question|questions|worksheet|practice|mock test|test paper|pyq|previous year)\b/i.test(prompt);
    const instruction = kind === "website"
      ? "Create a complete, polished, responsive website from the user's requirements. Return ONLY a complete standalone HTML document starting with <!doctype html>. Put all CSS in a style element and JavaScript in a script element. Do not use external libraries, external fonts, remote assets, network requests, or API keys. Make it mobile-first, accessible, and functional. Use tasteful CSS and realistic placeholder content where details are missing."
      : questionDocument
        ? "Create a print-ready educational question-paper document. Return clean text with clear section headings, numbered questions, readable spacing, a separate answer key, and step-by-step solutions. Include the exact number and subjects/topics requested. If no count is specified, create 20 varied questions. For JEE, use appropriate Main/Advanced difficulty and include equations in readable plain-text notation. Never invent or falsely label questions as actual PYQs: if the user requests verified previous-year questions and no source material is provided, clearly state that the questions cannot be verified and label any newly written practice questions as ORIGINAL PRACTICE, not PYQs. Do not omit answers or solutions when requested. Do not return a short outline."
        : "Create a complete, useful, well-structured document from the user's requirements. Return ONLY the document body as clean plain text with clear headings, paragraphs, numbered steps and tables represented in readable aligned text. Include all requested sections. Do not claim facts you cannot verify; clearly mark assumptions. Make it substantial enough to be useful, not a short summary.";

    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(key), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instruction }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: kind === "website" ? 12000 : 14000 }
      })
    });
    const data = await response.json();
    if (!response.ok) return NextResponse.json({ error: data.error?.message || "Gemini could not create the requested artifact." }, { status: response.status });
    let output = extractText(data);
    if (kind === "website") {
      output = output.replace(/^\`\`\`(?:html)?\s*/i, "").replace(/\s*\`\`\`$/i, "");
      if (!/<!doctype html|<html[\s>]/i.test(output)) {
        return NextResponse.json({ error: "The model did not return a complete HTML website. Try a more specific request." }, { status: 502 });
      }
    }
    if (!output) return NextResponse.json({ error: "The model returned an empty result. Please try again." }, { status: 502 });
    return NextResponse.json({ kind, content: output });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected artifact-generation error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
