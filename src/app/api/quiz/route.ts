import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { requireServerSecret } from "@/lib/security";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const topic = typeof body.topic === "string" ? body.topic.trim() : "";
    const count = Math.min(15, Math.max(1, Number(body.count) || 5));
    if (!topic) return NextResponse.json({ error: "Enter a topic for the quiz." }, { status: 400 });
    if (topic.length > 4000) return NextResponse.json({ error: "The topic description is too long." }, { status: 413 });

    const key = requireServerSecret(process.env.GEMINI_API_KEY, "GEMINI_API_KEY");
    const ai = new GoogleGenAI({ apiKey: key });
    const prompt = `Create a multiple-choice practice quiz about: ${topic}
Return ONLY valid JSON, no markdown fences, with this exact shape:
{"title":"Quiz title","questions":[{"question":"Question text","options":["A","B","C","D"],"correctIndex":0,"explanation":"Clear explanation of why the answer is correct."}]}
Create exactly ${count} questions. Each question must have exactly four distinct options and correctIndex must be an integer from 0 to 3. Make questions accurate, unambiguous and appropriate to the requested topic. Do not claim generated questions are actual previous-year exam questions. Use LaTeX delimiters in strings for equations where needed.`;
    const result = await ai.interactions.create({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      input: prompt
    });
    const raw = (result.output_text || "").trim().replace(/^`{3}(?:json)?\s*/i, "").replace(/\s*`{3}$/i, "");
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start < 0 || end <= start) return NextResponse.json({ error: "The AI did not return quiz data. Please retry." }, { status: 502 });
    const quiz = JSON.parse(raw.slice(start, end + 1));
    if (!Array.isArray(quiz.questions) || quiz.questions.length === 0) throw new Error("The quiz contained no questions.");
    const questions = quiz.questions.slice(0, count).map((q: any) => ({
      question: String(q.question || ""),
      options: Array.isArray(q.options) ? q.options.slice(0, 4).map(String) : [],
      correctIndex: Number(q.correctIndex),
      explanation: String(q.explanation || "")
    }));
    if (questions.some((q: any) => !q.question || q.options.length !== 4 || !Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex > 3)) {
      return NextResponse.json({ error: "The AI returned an incomplete question. Please generate the quiz again." }, { status: 502 });
    }
    return NextResponse.json({ title: String(quiz.title || topic + " Quiz"), questions });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected quiz-generation error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
