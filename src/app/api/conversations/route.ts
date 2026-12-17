import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET() {
  try {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    const { data, error } = await supabase.from("conversations")
      .select("id,title,messages,updated_at")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(50);
    if (error) throw error;
    return NextResponse.json({ conversations: data ?? [] });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not load conversations." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    const body = await req.json();
    const id = typeof body.id === "string" ? body.id : "";
    const messages = Array.isArray(body.messages) ? body.messages : [];
    if (!id || messages.length > 500) return NextResponse.json({ error: "Invalid conversation." }, { status: 400 });
    const safeMessages = messages.filter((m: any) =>
      m && (m.role === "user" || m.role === "assistant") &&
      typeof m.content === "string" && m.content.length <= 20000
    ).slice(-500);
    const firstUser = safeMessages.find((m: any) => m.role === "user");
    const title = (typeof body.title === "string" && body.title.trim())
      ? body.title.trim().slice(0, 120)
      : (firstUser?.content || "New conversation").slice(0, 80);
    const { data, error } = await supabase.from("conversations").upsert({
      id, user_id: user.id, title, messages: safeMessages, updated_at: new Date().toISOString()
    }, { onConflict: "id" }).select("id,title,updated_at").single();
    if (error) throw error;
    return NextResponse.json({ conversation: data });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not save conversation." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    const { id } = await req.json();
    if (typeof id !== "string" || !id) return NextResponse.json({ error: "Conversation ID is required." }, { status: 400 });
    const { error } = await supabase.from("conversations").delete().eq("id", id).eq("user_id", user.id);
    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not delete conversation." }, { status: 500 });
  }
}
