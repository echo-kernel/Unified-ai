"use client";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { plugins } from "@/lib/plugins";

type Message = { role: "user" | "assistant"; content: string };
type Section = "chat" | "explore" | "gems" | "library" | "plugins" | "activity" | "settings" | "image" | "canvas";

const nav: { id: Section; label: string; icon: string }[] = [
  { id: "chat", label: "Chat", icon: "◫" },
  { id: "explore", label: "Explore", icon: "✧" },
  { id: "gems", label: "Gems", icon: "◇" },
  { id: "image", label: "Image studio", icon: "▧" },
  { id: "canvas", label: "Canvas", icon: "▱" },
  { id: "library", label: "Library", icon: "▤" },
  { id: "plugins", label: "Plugins", icon: "⌘" },
  { id: "activity", label: "Activity", icon: "◷" },
  { id: "settings", label: "Settings", icon: "⚙" }
];

const exploreItems = [
  { title: "Research assistant", desc: "Explore a topic, compare sources and organize findings.", prompt: "Act as a research assistant. Help me investigate: " , icon: "⌕" },
  { title: "Study partner", desc: "Learn concepts step by step and practice with questions.", prompt: "Act as my study partner. Teach me this topic step by step: ", icon: "▱" },
  { title: "Writing studio", desc: "Draft, rewrite and improve documents and messages.", prompt: "Help me write or improve: ", icon: "✎" },
  { title: "Code assistant", desc: "Explain code, debug errors and plan software projects.", prompt: "Act as a coding assistant. Help me with: ", icon: "</>" },
  { title: "Data analyst", desc: "Interpret tables, calculate results and explain trends.", prompt: "Act as a data analyst. Help me analyze: ", icon: "▥" },
  { title: "Creative studio", desc: "Brainstorm ideas, outlines and creative concepts.", prompt: "Help me brainstorm creative ideas for: ", icon: "✳" }
];

export default function Home() {
  const supabase = useMemo(() => createClient(), []);
  const [session, setSession] = useState<any>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [conversationId, setConversationId] = useState("");
  const [history, setHistory] = useState<any[]>([]);
  const [saveStatus, setSaveStatus] = useState("Cloud sync ready");
  const [section, setSection] = useState<Section>("chat");
  const [provider, setProvider] = useState("gemini");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("");
  const [gemName, setGemName] = useState("");
  const [gemInstruction, setGemInstruction] = useState("");
  const [gems, setGems] = useState<{name:string; instruction:string}[]>([]);
  const [imagePrompt,setImagePrompt]=useState(""); const [generatedImage,setGeneratedImage]=useState(""); const [imageBusy,setImageBusy]=useState(false); const [imageError,setImageError]=useState("");\n  const [canvasText,setCanvasText]=useState("# Untitled\n\nStart writing, planning, or drafting here.");\n  const [ghOwner,setGhOwner]=useState("echo-kernel"); const [ghRepo,setGhRepo]=useState("Unified-ai"); const [ghData,setGhData]=useState<any>(null); const [ghBusy,setGhBusy]=useState(false); const [ghError,setGhError]=useState("");
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Welcome to Unified AI. Your AI workspace is ready. Ask a question, choose a workspace from the sidebar, or explore available tools." }
  ]);

  const filteredPlugins = useMemo(() => plugins.filter(p => (p.name + " " + p.description).toLowerCase().includes(filter.toLowerCase())), [filter]);
  useEffect(() => {
    if (!supabase) { setAuthReady(true); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setAuthReady(true); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => subscription.unsubscribe();
  }, [supabase]);

  useEffect(() => {
    if (!session) return;
    fetch("/api/conversations").then(r => r.json()).then(data => {
      const items = Array.isArray(data.conversations) ? data.conversations : [];
      setHistory(items);
      if (items.length) {
        setConversationId(items[0].id);
        setMessages(Array.isArray(items[0].messages) ? items[0].messages : []);
      }
    }).catch(() => setSaveStatus("Cloud history unavailable"));
    fetch("/api/workspace-data").then(r => r.json()).then(result => {
      if (Array.isArray(result.data?.gems)) setGems(result.data.gems);
      if (typeof result.data?.canvas === "string") setCanvasText(result.data.canvas);
    }).catch(() => setSaveStatus("Saved workspace data unavailable"));
  }, [session?.user?.id]);

  async function authenticate() {
    if (!supabase) return;
    setAuthError(""); setAuthMessage("");
    const result = authMode === "signup"
      ? await supabase.auth.signUp({ email: authEmail.trim(), password: authPassword })
      : await supabase.auth.signInWithPassword({ email: authEmail.trim(), password: authPassword });
    if (result.error) { setAuthError(result.error.message); return; }
    if (authMode === "signup" && !result.data.session) {
      setAuthMessage("Account created. Check your email to confirm, then sign in.");
    } else {
      setAuthMessage("Signed in successfully.");
    }
  }

  async function saveWorkspaceData(key: "gems" | "canvas", value: unknown) {
    const response = await fetch("/api/workspace-data", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value })
    });
    if (!response.ok) { setSaveStatus("Could not save workspace data"); return; }
    setSaveStatus("Saved to your account");
  }

  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null); setConversationId(""); setHistory([]);
    setMessages([{ role: "assistant", content: "Welcome to Unified AI. Sign in to sync your conversations." }]);
  }


  async function saveConversation(nextMessages: Message[]) {
    if (!session) return;
    const id = conversationId || crypto.randomUUID();
    if (!conversationId) setConversationId(id);
    setSaveStatus("Saving…");
    try {
      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, messages: nextMessages })
      });
      if (!response.ok) throw new Error("Cloud save failed");
      setSaveStatus("Saved to your account");
      setHistory(items => [{ id, title: (nextMessages.find(m => m.role === "user")?.content || "New chat").slice(0, 70), updated_at: new Date().toISOString(), messages: nextMessages }, ...items.filter(item => item.id !== id)].slice(0, 50));
    } catch {
      setSaveStatus("Could not sync — check connection");
    }
  }

  async function send(text = input) {
    const prompt = text.trim();
    if (!prompt || busy) return;
    setSection("chat");
    const withUser: Message[] = [...messages, { role: "user", content: prompt }];
    setMessages(withUser);
    setInput(""); setBusy(true);
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ provider, message: prompt }) });
      const data = await res.json();
      const completed: Message[] = [...withUser, { role: "assistant", content: data.reply || data.error || "No response returned." }];
      setMessages(completed);
      await saveConversation(completed);
    } catch {
      const completed: Message[] = [...withUser, { role: "assistant", content: "Could not reach the server. Check your connection and API configuration." }];
      setMessages(completed);
      await saveConversation(completed);
    } finally { setBusy(false); }
  }

  async function generateImage(){ if(!imagePrompt.trim()||imageBusy)return; setImageBusy(true);setImageError("");setGeneratedImage("");try{const r=await fetch("/api/image",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt:imagePrompt})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Image generation failed");setGeneratedImage(d.image);}catch(e){setImageError(e instanceof Error?e.message:"Image generation failed");}finally{setImageBusy(false);}}
  async function inspectGithub(){if(!ghOwner.trim()||!ghRepo.trim()||ghBusy)return;setGhBusy(true);setGhError("");setGhData(null);try{const r=await fetch("/api/github?owner="+encodeURIComponent(ghOwner)+"&repo="+encodeURIComponent(ghRepo));const d=await r.json();if(!r.ok)throw new Error(d.error||"GitHub request failed");setGhData(d);}catch(e){setGhError(e instanceof Error?e.message:"GitHub request failed");}finally{setGhBusy(false);}}

  function newChat() {
    setConversationId("");
    setMessages([{ role: "assistant", content: "New conversation started. What would you like to work on?" }]);
    setSection("chat");
  }

  if (!authReady) return <main className="authShell"><div className="authCard">Loading your account…</div></main>;
  if (!supabase) return <main className="authShell"><div className="authCard"><div className="brandMark">✳</div><h1>Connect your account storage</h1><p>Supabase is not configured yet. Add the following values in Vercel Environment Variables, then redeploy.</p><p><b>NEXT_PUBLIC_SUPABASE_URL</b><br/><b>NEXT_PUBLIC_SUPABASE_ANON_KEY</b></p><small>Then run the SQL in supabase/schema.sql in your Supabase project.</small></div></main>;
  if (!session) return <main className="authShell"><form className="authCard" onSubmit={e => { e.preventDefault(); void authenticate(); }}><div className="brandMark">✳</div><div className="eyebrow">YOUR PERSONAL AI WORKSPACE</div><h1>{authMode === "signin" ? "Welcome back" : "Create your account"}</h1><p>Sign in to keep your chats and saved work synced across devices.</p><label>Email address</label><input type="email" required autoComplete="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} placeholder="you@example.com"/><label>Password</label><input type="password" required minLength={6} autoComplete={authMode === "signin" ? "current-password" : "new-password"} value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder="At least 6 characters"/><button className="primaryButton authSubmit" type="submit">{authMode === "signin" ? "Sign in" : "Create account"}</button>{authError && <p className="errorText">{authError}</p>}{authMessage && <p className="authMessage">{authMessage}</p>}<button type="button" className="authSwitch" onClick={()=>{setAuthMode(authMode==="signin"?"signup":"signin");setAuthError("");setAuthMessage("");}}>{authMode === "signin" ? "New here? Create an account" : "Already registered? Sign in"}</button><small>Your conversations are private to your account using database access rules.</small></form></main>;

  return <main className="appShell">
    <aside className="sidebar">
      <button className="brand" onClick={() => setSection("chat")}><span className="brandMark">✳</span><span><b>Unified AI</b><small>YOUR AI WORKSPACE</small></span></button>
      <button className="newChat" onClick={newChat}><span>＋</span> New chat</button>
      <div className="navCaption">WORKSPACE</div>
      <nav className="sideNav">{nav.map(item => <button key={item.id} className={section===item.id?"navItem active":"navItem"} onClick={()=>setSection(item.id)}><span className="navIcon">{item.icon}</span>{item.label}{item.id==="plugins" && <span className="navCount">{plugins.filter(p=>p.status==="active").length}</span>}</button>)}</nav>
      <div className="sidebarBottom"><div className="planPill">{session.user.email}</div><div className="planPill"><span className="onlineDot"/> Free-first workspace</div><small>Unified AI · Early access</small></div>
    </aside>

    <section className="workspace">
      <header className="topbar">
        <div className="mobileBrand"><span className="brandMark">✳</span> Unified AI</div>
        <div className="breadcrumb">Workspace <span>/</span> {nav.find(n=>n.id===section)?.label}</div>
        <div className="topActions"><span className="engineLabel">ENGINE</span><select value={provider} onChange={e=>setProvider(e.target.value)}><option value="gemini">Gemini</option><option value="openai">OpenAI (optional)</option></select><button className="profileDot" title={session.user.email + " — click to sign out"} onClick={()=>void signOut()}>{(session.user.email || "U").slice(0,1).toUpperCase()}</button></div>
      </header>

      {section==="chat" && <div className="chatView">
        <div className="chatMessages">{messages.length===1 && <div className="welcomeBlock"><div className="welcomeIcon">✳</div><div className="eyebrow">ONE PLACE FOR YOUR IDEAS</div><h1>What can I help you with?</h1><p>Ask, create, learn or explore. Your connected tools will be available alongside your AI.</p><div className="suggestionGrid">{["Explain a difficult concept","Help me research a topic","Write or improve something","Debug my code"].map((s,i)=><button key={s} className="suggestion" onClick={()=>setInput(s)}><span>{["✧","⌕","✎","</>"][i]}</span>{s}<b>↗</b></button>)}</div></div>}
          {messages.map((m,i)=><div className={"messageRow "+m.role} key={i}><div className="messageAvatar">{m.role==="user"?"U":"✳"}</div><div className="messageBody"><b>{m.role==="user"?"You":"Unified AI"}</b><p>{m.content}</p></div></div>)}
          {busy && <div className="typing"><span/> <span/> <span/> Thinking…</div>}
        </div>
        <div className="composerWrap"><div className="composer"><textarea value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();void send();}}} placeholder="Ask Unified AI anything…" rows={2}/><div className="composerTools"><span>{saveStatus} · Gemini tools: calculator · current time</span><button onClick={()=>void send()} disabled={busy||!input.trim()}>{busy?"…":"↑"}</button></div></div><small>AI can make mistakes. Verify important information.</small></div>
      </div>}

      {section==="explore" && <div className="pageContent"><div className="pageHeading"><div className="eyebrow">DISCOVER</div><h1>Explore</h1><p>Choose a workspace to get started with a focused assistant.</p></div><div className="featureGrid">{exploreItems.map(item=><button className="featureCard" key={item.title} onClick={()=>{setInput(item.prompt);setSection("chat");}}><span className="featureIcon">{item.icon}</span><h3>{item.title}</h3><p>{item.desc}</p><span className="cardArrow">Start a chat ↗</span></button>)}</div><div className="notice"><b>More capabilities are being added.</b><span>Image generation, live web research, voice and additional media tools require their own supported integrations.</span></div></div>}

      {section==="gems" && <div className="pageContent"><div className="pageHeading"><div className="eyebrow">CUSTOM ASSISTANTS</div><h1>Gems</h1><p>Create reusable assistants with instructions tailored to a task.</p></div><div className="formCard"><h3>Create a Gem</h3><label>Assistant name</label><input value={gemName} onChange={e=>setGemName(e.target.value)} placeholder="e.g. JEE Physics tutor"/><label>Instructions</label><textarea value={gemInstruction} onChange={e=>setGemInstruction(e.target.value)} placeholder="Describe how this assistant should behave…" rows={4}/><button className="primaryButton" disabled={!gemName.trim()||!gemInstruction.trim()} onClick={()=>{const updated=[...gems,{name:gemName.trim(),instruction:gemInstruction.trim()}];setGems(updated);void saveWorkspaceData("gems",updated);setGemName("");setGemInstruction("");}}>＋ Create Gem</button></div><div className="sectionTitle">Your Gems</div>{gems.length===0?<div className="emptyState">Your custom assistants will appear here.</div>:<div className="featureGrid">{gems.map((g,i)=><button className="featureCard" key={i} onClick={()=>{setInput("Follow these instructions for our conversation: "+g.instruction);setSection("chat");}}><span className="featureIcon">◇</span><h3>{g.name}</h3><p>{g.instruction}</p><span className="cardArrow">Use Gem ↗</span></button>)}</div>}</div>}

      {section==="library" && <div className="pageContent"><div className="pageHeading"><div className="eyebrow">YOUR CONTENT</div><h1>Library</h1><p>A home for your conversations, files and saved work.</p></div><div className="emptyPanel"><div className="largeLineIcon">▤</div><h2>Your library is getting ready</h2><p>Persistent chat history, cloud file storage and document uploads are not connected yet. We will add these with secure storage and file-processing support.</p><button className="secondaryButton" onClick={()=>setSection("plugins")}>View integrations</button></div></div>}

      {section==="plugins" && <div className="pageContent"><div className="pageHeading"><div className="eyebrow">EXTEND YOUR WORKSPACE</div><h1>Plugin directory</h1><p>See which tools are working now and which integrations are still being built.</p></div><div className="formCard githubExplorer"><h3>GitHub repository explorer</h3><p>Inspect public repositories, README files and open issues. Private repositories require a server-side GITHUB_TOKEN.</p><div className="githubInputs"><input value={ghOwner} onChange={e=>setGhOwner(e.target.value)} placeholder="Owner"/><input value={ghRepo} onChange={e=>setGhRepo(e.target.value)} placeholder="Repository"/><button className="primaryButton" disabled={ghBusy} onClick={()=>void inspectGithub()}>{ghBusy?"Loading…":"Inspect repository"}</button></div>{ghError&&<p className="errorText">{ghError}</p>}{ghData&&<div className="githubResult"><h3><a href={ghData.repository.html_url} target="_blank" rel="noreferrer">{ghData.repository.full_name} ↗</a></h3><p>{ghData.repository.description||"No description"}</p><p>★ {ghData.repository.stars} · Forks {ghData.repository.forks} · {ghData.repository.language||"Unknown language"} · {ghData.repository.private?"Private":"Public"}</p><h4>README</h4><pre>{ghData.readme||"No README available."}</pre><h4>Open issues</h4>{ghData.issues.length?ghData.issues.map((i:any)=><p key={i.number}><a href={i.url} target="_blank" rel="noreferrer">#{i.number} {i.title}</a></p>):<p>No open issues found.</p>}</div>}</div><div className="pluginToolbar"><input value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Search integrations…"/><span>{plugins.filter(p=>p.status==="active").length} active · {plugins.filter(p=>p.status==="planned").length} planned</span></div><div className="pluginGrid">{filteredPlugins.map(p=><article className="pluginCard" key={p.id}><div className="pluginCardTop"><span className="pluginGlyph">{p.name==="GitHub"?"⌘":p.name==="Gmail"?"✉":p.name==="Google Drive"?"▤":"◇"}</span><span className={p.status==="active"?"state activeState":"state plannedState"}>{p.status==="active"?"Available":"Coming soon"}</span></div><h3>{p.name}</h3><p>{p.description}</p><div className="pluginCardBottom"><span>{p.risk==="read"?"Read access":p.risk==="write"?"Action access":"External workflow"}</span>{p.status==="active"?<b>Ready ✓</b>:<b className="mutedText">Not connected</b>}</div></article>)}</div><div className="notice"><b>Why can't I connect them yet?</b><span>Gmail, Drive, GitHub and other services need secure OAuth/API adapters. This directory does not pretend a planned integration is already connected.</span></div></div>}


      {section==="image" && <div className="pageContent"><div className="pageHeading"><div className="eyebrow">GEMINI CREATIVE TOOLS</div><h1>Image studio</h1><p>Generate images from text prompts using Gemini's image-generation model. Usage and availability depend on your Google API quota.</p></div><div className="formCard"><h3>Describe your image</h3><textarea rows={4} value={imagePrompt} onChange={e=>setImagePrompt(e.target.value)} placeholder="A cinematic, realistic view of an ancient Indian hill fort at sunrise…"/><button className="primaryButton" disabled={imageBusy||!imagePrompt.trim()} onClick={()=>void generateImage()}>{imageBusy?"Generating…":"✧ Generate image"}</button>{imageError&&<p className="errorText">{imageError}</p>}</div>{generatedImage&&<div className="generatedImage"><img src={generatedImage} alt="Generated by Gemini"/><a href={generatedImage} download="unified-ai-image.png">Open / save image ↗</a></div>}</div>}
      {section==="canvas" && <div className="pageContent canvasPage"><div className="pageHeading"><div className="eyebrow">CREATION WORKSPACE</div><h1>Canvas</h1><p>A writing and planning workspace. Edit your content, then copy it or download it as a text file.</p></div><div className="canvasToolbar"><span>Untitled document</span><button className="secondaryButton" onClick={()=>void saveWorkspaceData("canvas",canvasText)}>Save to account</button><button className="secondaryButton" onClick={()=>navigator.clipboard?.writeText(canvasText)}>Copy</button><button className="secondaryButton" onClick={()=>{const a=document.createElement("a");const url=URL.createObjectURL(new Blob([canvasText],{type:"text/markdown"}));a.href=url;a.download="unified-ai-canvas.md";a.click();URL.revokeObjectURL(url);}}>Download .md</button></div><textarea className="canvasEditor" value={canvasText} onChange={e=>setCanvasText(e.target.value)} spellCheck/></div>}
      
      {section==="activity" && <div className="pageContent"><div className="pageHeading"><div className="eyebrow">RECENT WORK</div><h1>Activity</h1><p>Your cloud-synced conversations and saved work.</p></div>{history.length ? <div className="historyList">{history.map(item=><button key={item.id} className="historyItem" onClick={()=>{setConversationId(item.id);setMessages(item.messages||[]);setSection("chat");}}><span>◷</span><b>{item.title}</b><small>{new Date(item.updated_at).toLocaleString()}</small></button>)}</div> : <div className="emptyPanel"><div className="largeLineIcon">◷</div><h2>No saved conversations yet</h2><p>Start a chat and it will be saved to your account.</p><button className="secondaryButton" onClick={()=>setSection("chat")}>Back to chat</button></div>}</div>}

      {section==="settings" && <div className="pageContent"><div className="pageHeading"><div className="eyebrow">PREFERENCES</div><h1>Settings</h1><p>Configure your AI workspace.</p></div><div className="settingsCard"><div><h3>AI engine</h3><p>Choose which configured provider handles new messages.</p></div><select value={provider} onChange={e=>setProvider(e.target.value)}><option value="gemini">Gemini</option><option value="openai">OpenAI (optional)</option></select></div><div className="settingsCard"><div><h3>API configuration</h3><p>API keys are read on the server and should be stored as private Vercel environment variables.</p></div><span className="state plannedState">Server-side</span></div><div className="settingsCard"><div><h3>Integrations</h3><p>Manage available tools and see planned connectors.</p></div><button className="secondaryButton" onClick={()=>setSection("plugins")}>Open directory</button></div></div>}
    </section>
    <nav className="mobileNav">{nav.slice(0,6).map(item=><button key={item.id} className={section===item.id?"mobileNavActive":""} onClick={()=>setSection(item.id)}><span>{item.icon}</span>{item.label}</button>)}</nav>
  </main>;
}
