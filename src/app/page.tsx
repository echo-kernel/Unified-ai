"use client";
import { useState } from "react";
import { plugins } from "@/lib/plugins";
type Message = { role: "user" | "assistant"; content: string };
export default function Home() {
  const [provider, setProvider] = useState("gemini");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Welcome to Unified AI. Choose an engine and ask your first question. Connected tools will appear here as they are implemented." }
  ]);
  async function send() {
    const prompt = input.trim();
    if (!prompt || busy) return;
    setMessages(m => [...m, { role: "user", content: prompt }]);
    setInput(""); setBusy(true);
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ provider, message: prompt }) });
      const data = await res.json();
      setMessages(m => [...m, { role: "assistant", content: data.reply || data.error || "No response returned." }]);
    } catch { setMessages(m => [...m, { role: "assistant", content: "Could not reach the server. Check your connection and API configuration." }]); }
    finally { setBusy(false); }
  }
  return <main className="shell">
    <aside className="sidebar"><div className="brand"><span className="logo">✳</span><div><b>Unified AI</b><small>ONE WORKSPACE</small></div></div>
      <button className="newchat" onClick={() => setMessages([{role:"assistant",content:"New conversation started. What would you like to do?"}])}>＋ New chat</button>
      <div className="sideLabel">TOOL DIRECTORY</div>
      {plugins.map(p => <div className="plugin" key={p.id}><span>◇</span><div><b>{p.name}</b><small>{p.status}</small></div></div>)}
      <div className="sideFoot">Free-first • Open integrations</div>
    </aside>
    <section className="main"><header><div><span className="mobileBrand">✳ Unified AI</span><span className="statusDot"/> <span className="muted">AI workspace</span></div><select value={provider} onChange={e=>setProvider(e.target.value)}><option value="gemini">Gemini</option><option value="openai">OpenAI (optional)</option></select></header>
      <div className="conversation">{messages.map((m,i)=><div className={`message ${m.role}`} key={i}><div className="avatar">{m.role==="user"?"Y":"✳"}</div><div><b>{m.role==="user"?"You":"Unified AI"}</b><p>{m.content}</p></div></div>)}
        {busy && <div className="typing">Unified AI is thinking…</div>}
      </div>
      <div className="composer"><textarea value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();void send();}}} placeholder="Message Unified AI…" rows={2}/><button onClick={()=>void send()} disabled={busy||!input.trim()}>{busy?"…":"↑"}</button><small>AI can make mistakes. Review important information.</small></div>
    </section>
  </main>;
}
