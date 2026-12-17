import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { requireServerSecret } from "@/lib/security";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const kind = body.kind === "website" ? "website" : "document";
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt) return NextResponse.json({ error: "Describe what you want to create." }, { status: 400 });
    if (prompt.length > 10000) return NextResponse.json({ error: "Your request is too long (maximum 10,000 characters)." }, { status: 413 });

    const key = requireServerSecret(process.env.GEMINI_API_KEY, "GEMINI_API_KEY");
    const ai = new GoogleGenAI({ apiKey: key });
    const questionDocument = /\\b(question|questions|worksheet|practice|mock test|test paper|pyq|previous year)\\b/i.test(prompt);
    const instruction = kind === "website"
      ? "Create a complete, polished, responsive website from the user's requirements. Return ONLY a complete standalone HTML document starting with <!doctype html>. Put all CSS in a style element and JavaScript in a script element. Do not use external libraries, external fonts, remote assets, network requests, or API keys. Make it mobile-first, accessible, and functional. Use tasteful CSS and realistic placeholder content where details are missing."
      : questionDocument
        ? "Create a print-ready educational question-paper document. Return clean text with clear section headings, numbered questions, readable spacing, a separate answer key, and step-by-step solutions. Include the exact number and subjects/topics requested. If no count is specified, create 20 varied questions. For JEE, use appropriate Main/Advanced difficulty and include equations in readable plain-text notation. Never invent or falsely label questions as actual PYQs: if the user requests verified previous-year questions and no source material is provided, clearly state that the questions cannot be verified and label any newly written practice questions as ORIGINAL PRACTICE, not PYQs. Do not omit answers or solutions when requested. Do not return a short outline."
        : "Create a complete, useful, well-structured document from the user's requirements. Return ONLY the document body as clean plain text with clear headings, paragraphs, numbered steps and tables represented in readable text. Include all requested sections. Do not claim facts you cannot verify; clearly mark assumptions. Make it substantial enough to be useful, not a short summary.";

    const interaction = await ai.interactions.create({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      input: instruction + "\\n\\nUser request:\\n" + prompt
    });
    let output = interaction.output_text?.trim() || "";
    if (kind === "website") {
      output = output.replace(/^`{3}(?:html)?\\s*/i, "").replace(/\\s*`{3}$/i, "");
      if (!/<!doctype html|<html[\\s>]/i.test(output)) {
        return NextResponse.json({ error: "The model did not return a complete HTML website. Please retry or describe the pages and features more clearly." }, { status: 502 });
      }
    }
    if (!output) return NextResponse.json({ error: "The AI returned an empty result. Check your Gemini API key, model access and quota, then retry." }, { status: 502 });
    return NextResponse.json({ kind, content: output });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected artifact-generation error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
