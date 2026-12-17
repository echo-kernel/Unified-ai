import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET() {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    const { data, error } = await supabase.from("workspace_data").select("key,value").eq("user_id", user.id);
    if (error) throw error;
    return NextResponse.json({ data: Object.fromEntries((data ?? []).map(row => [row.key, row.value])) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not load saved workspace data." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    const body = await req.json();
    const key = typeof body.key === "string" ? body.key : "";
    if (!["gems", "canvas"].includes(key)) return NextResponse.json({ error: "Unsupported workspace item." }, { status: 400 });
    const value = body.value;
    if (JSON.stringify(value ?? null).length > 200000) return NextResponse.json({ error: "Saved content is too large." }, { status: 413 });
    const { error } = await supabase.from("workspace_data").upsert({
      user_id: user.id, key, value: value ?? null, updated_at: new Date().toISOString()
    }, { onConflict: "user_id,key" });
    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not save workspace data." }, { status: 500 });
  }
}
