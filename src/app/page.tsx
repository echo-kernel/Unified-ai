"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { jsPDF } from "jspdf";
import { plugins } from "@/lib/plugins";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import MultiBotPanel from "@/components/MultiBotPanel";

type QuizQuestion = { question: string; options: string[]; correctIndex: number; explanation: string };
type QuizData = { title: string; questions: QuizQuestion[]; currentIndex: number; selectedIndex: number | null; submitted: boolean; score: number };
type Message = { role: "user" | "assistant"; content: string; artifact?: { kind: "document" | "website"; content: string }; quiz?: QuizData };

function normalizeMathDelimiters(value: string) {
  return value
    .replace(/\\\[([\s\S]*?)\\\]/g, (_match, formula) => "$$" + formula + "$$")
    .replace(/\\\(([\s\S]*?)\\\)/g, (_match, formula) => "$" + formula + "$");
}
type Section = "chat" | "explore" | "gems" | "library" | "plugins" | "activity" | "settings" | "image" | "canvas" | "multibot";

const nav: { id: Section; label: string; icon: string }[] = [
  { id: "chat", label: "Chat", icon: "◫" },
  { id: "explore", label: "Explore", icon: "✧" },
  { id: "multibot", label: "MULTIBOT", icon: "◎" },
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
  const [localReady, setLocalReady] = useState(false);
  const [conversationId, setConversationId] = useState("");
  const [history, setHistory] = useState<any[]>([]);
  const [saveStatus, setSaveStatus] = useState("Saved on this device");
  const [section, setSection] = useState<Section>("chat");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [calcA, setCalcA] = useState("12");
  const [calcB, setCalcB] = useState("4");
  const [calcOp, setCalcOp] = useState("+");
  const [provider, setProvider] = useState("gemini");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const requestController = useRef<AbortController | null>(null);
  const [busySince, setBusySince] = useState<number | null>(null);
  const [busyElapsed, setBusyElapsed] = useState(0);
  const [filter, setFilter] = useState("");
  const [gemName, setGemName] = useState("");
  const [gemInstruction, setGemInstruction] = useState("");
  const [gems, setGems] = useState<{name:string; instruction:string}[]>([]);
  const [imagePrompt,setImagePrompt]=useState(""); const [generatedImage,setGeneratedImage]=useState(""); const [imageBusy,setImageBusy]=useState(false); const [imageError,setImageError]=useState("");
  const [canvasText,setCanvasText]=useState("# Untitled\n\nStart writing, planning, or drafting here.");
  const [ghOwner,setGhOwner]=useState("echo-kernel"); const [ghRepo,setGhRepo]=useState("Unified-ai"); const [ghData,setGhData]=useState<any>(null); const [ghBusy,setGhBusy]=useState(false); const [ghError,setGhError]=useState(""); const [ghAction,setGhAction]=useState("create_issue"); const [ghTitle,setGhTitle]=useState(""); const [ghBody,setGhBody]=useState(""); const [ghPath,setGhPath]=useState(""); const [ghContent,setGhContent]=useState(""); const [ghCommit,setGhCommit]=useState("Update via Unified AI"); const [ghConfirm,setGhConfirm]=useState(false); const [ghWriteBusy,setGhWriteBusy]=useState(false); const [ghNumber,setGhNumber]=useState("1"); const [ghBranch,setGhBranch]=useState("feature/unified-ai"); const [ghBase,setGhBase]=useState("main"); const [ghWriteResult,setGhWriteResult]=useState("");
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Welcome to Unified AI. Your AI workspace is ready. Ask a question, choose a workspace from the sidebar, or explore available tools." }
  ]);

  const filteredPlugins = useMemo(() => plugins.filter(p => (p.name + " " + p.description).toLowerCase().includes(filter.toLowerCase())), [filter]);
  useEffect(() => {
    try {
      const savedMessages = localStorage.getItem("unified-ai-messages");
      const savedHistory = localStorage.getItem("unified-ai-history");
      const savedGems = localStorage.getItem("unified-ai-gems");
      const savedCanvas = localStorage.getItem("unified-ai-canvas");
      if (savedMessages) setMessages(JSON.parse(savedMessages));
      if (savedHistory) setHistory(JSON.parse(savedHistory));
      if (savedGems) setGems(JSON.parse(savedGems));
      if (savedCanvas) setCanvasText(savedCanvas);
    } catch {
      setSaveStatus("Could not restore local data");
    }
    setLocalReady(true);
  }, []);

  useEffect(() => {
    if (!busy || busySince === null) { setBusyElapsed(0); return; }
    const updateElapsed = () => setBusyElapsed(Math.max(0, Math.floor((Date.now() - busySince) / 1000)));
    updateElapsed();
    const timer = window.setInterval(updateElapsed, 1000);
    return () => window.clearInterval(timer);
  }, [busy, busySince]);

  useEffect(() => {
    if (!localReady) return;
    try {
      localStorage.setItem("unified-ai-messages", JSON.stringify(messages));
      localStorage.setItem("unified-ai-history", JSON.stringify(history));
      localStorage.setItem("unified-ai-gems", JSON.stringify(gems));
      localStorage.setItem("unified-ai-canvas", canvasText);
    } catch {
      setSaveStatus("Device storage is full");
    }
  }, [localReady, messages, history, gems, canvasText]);

  function saveWorkspaceData(key: "gems" | "canvas", value: unknown) {
    try {
      localStorage.setItem("unified-ai-" + key, JSON.stringify(value));
      setSaveStatus("Saved on this device");
    } catch {
      setSaveStatus("Could not save — device storage may be full");
    }
  }

  function saveConversation(nextMessages: Message[]) {
    const id = conversationId || crypto.randomUUID();
    if (!conversationId) setConversationId(id);
    const title = (nextMessages.find(m => m.role === "user")?.content || "New chat").slice(0, 70);
    const item = { id, title, updated_at: new Date().toISOString(), messages: nextMessages };
    setHistory(items => [item, ...items.filter(existing => existing.id !== id)].slice(0, 50));
    setSaveStatus("Saved on this device");
  }

  function downloadPdf(content: string, title = "Unified AI document") {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const margin = 16;
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const lines = doc.splitTextToSize(content, pageWidth - margin * 2);
    let y = 20;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text(title.slice(0, 90), margin, y);
    y += 10;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    for (const line of lines) {
      if (y > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
      doc.text(line, margin, y);
      y += 5.2;
    }
    const filename = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "unified-ai-document";
    const blob = doc.output("blob");
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename + ".pdf";
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    const nextMessages: Message[] = [...messages, { role: "user", content: text }];
    setMessages(nextMessages);
    setInput("");
    setBusy(true);
    setBusySince(Date.now());
    const controller = new AbortController();
    requestController.current = controller;
    try {
      const quizIntent = /\b(quiz|mcq|multiple.choice questions|test me on)\b/i.test(text);
      const pdfSubject = /\b(pdf|pdf file|pdf document|question paper|worksheet|question set|document)\b/i.test(text);
      const pdfAction = /\b(create|make|generate|export|prepare|produce|turn into|convert|give me|send me|download|i need|i want|please|can you)\b/i.test(text);
      const pdfIntent = pdfSubject && (pdfAction || /\b(pdf of|question pdf|pyq pdf|questions in pdf)\b/i.test(text));
      const websiteIntent = /\b(website|web site|html site|webpage|web page)\b/i.test(text) && /\b(create|make|generate|build|develop|design|code|produce)\b/i.test(text);
      if (quizIntent) {
        const response = await fetch("/api/quiz", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ topic: text, count: 5 }),
          signal: controller.signal
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Quiz generation failed.");
        const quiz: QuizData = { title: data.title, questions: data.questions, currentIndex: 0, selectedIndex: null, submitted: false, score: 0 };
        const completed: Message[] = [...nextMessages, { role: "assistant", content: "Your interactive quiz is ready. Select one answer and submit it to see the explanation.", quiz }];
        setMessages(completed);
        saveConversation(completed);
      } else if (pdfIntent || websiteIntent) {
        const kind = websiteIntent ? "website" : "document";
        const response = await fetch("/api/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind, prompt: text }),
          signal: controller.signal
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Creation failed.");
        const artifact = { kind, content: data.content || "" } as const;
        const answer = kind === "website"
          ? "Your HTML website is ready. Preview it below and download the standalone HTML file."
          : "Your PDF document is ready. Preview the content below and download the PDF.";
        const completed: Message[] = [...nextMessages, { role: "assistant", content: answer, artifact }];
        setMessages(completed);
        saveConversation(completed);
      } else {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: text, provider, messages: nextMessages.filter(m => !m.artifact).slice(-20).map(m => ({ role: m.role, content: m.content })) }),
          signal: controller.signal
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "The AI request failed.");
        const answer = typeof data.reply === "string" ? data.reply : "No text response was returned.";
        const completed: Message[] = [...nextMessages, { role: "assistant", content: answer }];
        setMessages(completed);
        saveConversation(completed);
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        const completed: Message[] = [...nextMessages, { role: "assistant", content: "Response stopped." }];
        setMessages(completed);
        saveConversation(completed);
      } else {
        const reason = error instanceof Error ? error.message : "Unexpected request error.";
        const completed: Message[] = [...nextMessages, { role: "assistant", content: "I couldn't complete that request: " + reason }];
        setMessages(completed);
        saveConversation(completed);
      }
    } finally {
      if (requestController.current === controller) requestController.current = null;
      setBusy(false);
      setBusySince(null);
    }
  }

  function stopResponse() {
    requestController.current?.abort();
  }

  function downloadHtml(content: string) {
    if (!content) return;
    const url = URL.createObjectURL(new Blob([content], { type: "text/html;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "unified-ai-website.html";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  async function generateImage(){ if(!imagePrompt.trim()||imageBusy)return; setImageBusy(true);setImageError("");setGeneratedImage("");try{const r=await fetch("/api/image",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt:imagePrompt})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Image generation failed");setGeneratedImage(d.image);}catch(e){setImageError(e instanceof Error?e.message:"Image generation failed");}finally{setImageBusy(false);}}
  async function inspectGithub(){if(!ghOwner.trim()||!ghRepo.trim()||ghBusy)return;setGhBusy(true);setGhError("");setGhData(null);try{const r=await fetch("/api/github?owner="+encodeURIComponent(ghOwner)+"&repo="+encodeURIComponent(ghRepo));const d=await r.json();if(!r.ok)throw new Error(d.error||"GitHub request failed");setGhData(d);}catch(e){setGhError(e instanceof Error?e.message:"GitHub request failed");}finally{setGhBusy(false);}}
  async function runGithubWrite(){if(!ghConfirm||ghWriteBusy)return;setGhWriteBusy(true);setGhWriteResult("");try{const payload:any={owner:ghOwner,repo:ghRepo,action:ghAction,confirmed:true};if(["create_issue","create_pull_request"].includes(ghAction)){payload.title=ghTitle;payload.body=ghBody;}if(["put_file","delete_file"].includes(ghAction)){payload.path=ghPath;payload.message=ghCommit;if(ghAction==="put_file")payload.content=ghContent;}if(ghAction==="create_branch"){payload.branch=ghBranch;payload.base=ghBase;}if(ghAction==="create_pull_request"){payload.head=ghBranch;payload.base=ghBase;}if(["update_issue","comment_issue","merge_pull_request"].includes(ghAction))payload.number=Number(ghNumber);if(ghAction==="update_issue"){if(ghTitle.trim())payload.title=ghTitle;if(ghBody.trim())payload.body=ghBody;payload.state=ghBase==="open"||ghBase==="closed"?ghBase:undefined;}if(ghAction==="comment_issue")payload.comment=ghBody;if(ghAction==="merge_pull_request")payload.merge_method=ghBase;const r=await fetch("/api/github/write",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const d=await r.json();if(!r.ok)throw new Error(d.error||"GitHub write failed");setGhWriteResult(d.url?"Completed: "+d.url:"GitHub change committed successfully.");setGhConfirm(false);if(ghAction==="create_issue")setGhTitle("");}catch(e){setGhWriteResult(e instanceof Error?e.message:"GitHub write failed");}finally{setGhWriteBusy(false);}}

  function updateQuiz(messageIndex: number, updater: (quiz: QuizData) => QuizData) {
    const updated = messages.map((message, index) => index === messageIndex && message.quiz
      ? { ...message, quiz: updater(message.quiz) }
      : message);
    setMessages(updated);
    saveConversation(updated);
  }

  function chooseQuizOption(messageIndex: number, optionIndex: number) {
    updateQuiz(messageIndex, quiz => quiz.submitted ? quiz : { ...quiz, selectedIndex: optionIndex });
  }

  function submitQuizAnswer(messageIndex: number) {
    updateQuiz(messageIndex, quiz => {
      if (quiz.submitted || quiz.selectedIndex === null) return quiz;
      const question = quiz.questions[quiz.currentIndex];
      return { ...quiz, submitted: true, score: quiz.score + (quiz.selectedIndex === question.correctIndex ? 1 : 0) };
    });
  }

  function nextQuizQuestion(messageIndex: number) {
    updateQuiz(messageIndex, quiz => ({ ...quiz, currentIndex: quiz.currentIndex + 1, selectedIndex: null, submitted: false }));
  }

  function newChat() {
    setConversationId("");
    setMessages([{ role: "assistant", content: "New conversation started. What would you like to work on?" }]);
    setSection("chat");
    setSidebarOpen(false);
  }

  if (!localReady) return <main className="authShell"><div className="authCard">Loading Unified AI…</div></main>;

  return <main className="appShell">
    {sidebarOpen && <button className="drawerScrim" aria-label="Close navigation" onClick={()=>setSidebarOpen(false)} />}
    <aside id="unified-ai-navigation" className={sidebarOpen?"sidebar sidebarOpen":"sidebar"}>
      <div className="drawerTop"><button className="drawerBrand" onClick={()=>{setSection("chat");setSidebarOpen(false);}}><span className="brandMark">✳</span> Unified AI</button><button className="iconButton drawerClose" aria-label="Close menu" onClick={()=>setSidebarOpen(false)}>×</button></div>
      <button className="newChat" onClick={newChat}><span>＋</span> New chat</button>
      <button className="drawerSearch" onClick={()=>{setSection("activity");setSidebarOpen(false);}}>⌕ <span>Search chats</span></button>
      <div className="navCaption">YOUR LIBRARY</div>
      <nav className="sideNav">{nav.filter(item=>item.id!=="chat").map(item => <button key={item.id} className={section===item.id?"navItem active":"navItem"} onClick={()=>{setSection(item.id);setSidebarOpen(false);}}><span className="navIcon">{item.icon}</span>{item.label}{item.id==="plugins" && <span className="navCount">{plugins.filter(p=>p.status==="active").length}</span>}</button>)}</nav>
      <div className="drawerRecent"><div className="navCaption">RECENT</div>{history.slice(0,7).map(item=><button key={item.id} onClick={()=>{setConversationId(item.id);setMessages(item.messages||[]);setSection("chat");setSidebarOpen(false);}}>{item.title}</button>)}</div>
      <div className="sidebarBottom"><button className="drawerSettings" onClick={()=>{setSection("settings");setSidebarOpen(false);}}>⚙ <span>Settings</span></button><div className="drawerAccount"><span className="profileDot">U</span><span><b>Local workspace</b><small>Saved on this device</small></span></div></div>
    </aside>

    <section className="workspace">
      <header className="topbar">
        <div className="topLeft"><button className="iconButton menuButton" type="button" aria-label={sidebarOpen?"Close menu":"Open menu"} aria-expanded={sidebarOpen} aria-controls="unified-ai-navigation" onClick={()=>setSidebarOpen(v=>!v)}>☰</button><select className="modelPicker" aria-label="Choose AI engine" value={provider} onChange={e=>setProvider(e.target.value)}><option value="gemini">Gemini</option><option value="openai">OpenAI</option></select></div>
        <div className="topActions"><button className="iconButton" title="New chat" onClick={newChat}>✎</button><span className="topPlan">Unified AI</span></div>
      </header>

      {section==="chat" && <div className="chatView">
        <div className="chatMessages">{messages.length===1 && <div className="welcomeBlock"><div className="welcomeGem">✳</div><h1>Hi there,</h1><h2>What would you like to explore?</h2><p>Ask anything, or make something amazing.</p><div className="homeSuggestions">{[{icon:"✧",label:"Create an image",prompt:"Create an image of "},{icon:"▤",label:"Generate a PDF",prompt:"Generate a detailed PDF about "},{icon:"⌘",label:"Build a website",prompt:"Build a responsive HTML website for "},{icon:"◉",label:"Help me learn",prompt:"Teach me step by step: "}].map(x=><button key={x.label} onClick={()=>setInput(x.prompt)}><span>{x.icon}</span>{x.label}</button>)}</div></div>}
          {messages.map((m,i)=><div className={"messageRow "+m.role} key={i}><div className="messageAvatar">{m.role==="user"?"U":"✳"}</div><div className="messageBody"><b>{m.role==="user"?"You":"Unified AI"}</b><div className="messageText"><ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>{normalizeMathDelimiters(m.content)}</ReactMarkdown></div>{m.artifact&&m.artifact.kind==="document"&&<><pre className="artifactPreview">{m.artifact.content}</pre><button className="primaryButton" onClick={()=>downloadPdf(m.artifact!.content,"Unified AI generated document")}>↓ Download PDF</button></>}{m.artifact&&m.artifact.kind==="website"&&<><iframe title="Generated website preview" sandbox="allow-scripts" srcDoc={m.artifact.content} style={{width:"100%",height:"560px",border:"1px solid #777",borderRadius:"12px",background:"#fff"}}/><button className="primaryButton" onClick={()=>downloadHtml(m.artifact!.content)}>↓ Download HTML website</button></>}{m.quiz && (() => { const quiz=m.quiz!; const question=quiz.questions[quiz.currentIndex]; const finished=quiz.currentIndex>=quiz.questions.length; return <div className="quizCard"><div className="quizHeader"><b>{quiz.title}</b><span>{finished ? "Completed" : "Question "+(quiz.currentIndex+1)+" of "+quiz.questions.length}</span></div>{finished ? <><h3>Quiz completed</h3><p className="quizScore">Your score: {quiz.score} / {quiz.questions.length}</p><p>Review the explanations above, then try another quiz.</p><button className="primaryButton" onClick={()=>setInput("Generate another multiple-choice quiz on: ")}>Create another quiz</button></> : <><div className="quizQuestion"><ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{question.question}</ReactMarkdown></div><div className="quizOptions">{question.options.map((option,optionIndex)=><button key={optionIndex} className={"quizOption"+(quiz.selectedIndex===optionIndex?" selected":"")+(quiz.submitted&&optionIndex===question.correctIndex?" correct":"")+(quiz.submitted&&quiz.selectedIndex===optionIndex&&optionIndex!==question.correctIndex?" incorrect":"")} disabled={quiz.submitted} onClick={()=>chooseQuizOption(i,optionIndex)}><span>{String.fromCharCode(65+optionIndex)}</span><ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{option}</ReactMarkdown></button>)}</div>{quiz.submitted&&<div className={"quizFeedback "+(quiz.selectedIndex===question.correctIndex?"right":"wrong")}><b>{quiz.selectedIndex===question.correctIndex?"Correct!":"Not quite."}</b><ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{question.explanation}</ReactMarkdown></div>}{!quiz.submitted?<button className="primaryButton" disabled={quiz.selectedIndex===null} onClick={()=>submitQuizAnswer(i)}>Submit answer</button>:<button className="primaryButton" onClick={()=>nextQuizQuestion(i)}>{quiz.currentIndex===quiz.questions.length-1?"See final score":"Next question →"}</button>}</>}</div>; })()}{m.role === "assistant" && !m.artifact && <button className="secondaryButton pdfButton" onClick={() => downloadPdf(m.content, "Unified AI response")}>↓ Download response as PDF</button>}</div></div>)}
          {calculatorOpen && <div className="inlineCalculator"><div className="calculatorHeader"><b>Quick calculator</b><button className="secondaryButton" onClick={()=>setCalculatorOpen(false)}>Close</button></div><div className="calculatorInputs"><input aria-label="First number" inputMode="decimal" value={calcA} onChange={e=>setCalcA(e.target.value)} /><select aria-label="Operation" value={calcOp} onChange={e=>setCalcOp(e.target.value)}><option value="+">+</option><option value="-">−</option><option value="*">×</option><option value="/">÷</option></select><input aria-label="Second number" inputMode="decimal" value={calcB} onChange={e=>setCalcB(e.target.value)} /></div><div className="calculatorResult">Result: {(()=>{const a=Number(calcA),b=Number(calcB);if(!calcA.trim()||!calcB.trim()||!Number.isFinite(a)||!Number.isFinite(b))return "Enter valid numbers";if(calcOp==="/"&&b===0)return "Cannot divide by zero";const n=calcOp==="+"?a+b:calcOp==="-"?a-b:calcOp==="*"?a*b:a/b;return Number.isFinite(n)?String(Number(n.toPrecision(12))):"Invalid result";})()}</div><small>Use this while solving questions; your chat stays open.</small></div>}{busy && <div className="workingStatus" role="status" aria-live="polite"><div className="workingTop"><span className="workingPulse"><i/><i/><i/></span><strong>{busyElapsed < 8 ? "Sending your message…" : busyElapsed < 25 ? "Waiting for the AI response…" : busyElapsed < 60 ? "Still waiting for a response…" : "This is taking longer than expected…"}</strong><span className="workingTimer">{busyElapsed}s</span></div><div className="workingTrack"><span/></div><p>{busyElapsed < 25 ? "Your request has been sent. The response will appear here when the server replies." : busyElapsed < 60 ? "The request is still pending. This may be a slow model response or a temporary network delay." : "If this continues, check your internet connection and the API key, quota or provider status in your deployment settings."}</p></div>}
        </div>
        <div className="composerWrap"><div className="composer"><textarea value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();void send();}}} placeholder="Ask Unified AI" rows={2}/><div className="composerTools"><div className="composerLeft"><button className="composerIcon" aria-label="Open tools and uploads" onClick={()=>setToolsOpen(v=>!v)}>＋</button>{toolsOpen&&<div className="toolsPopover"><b>Tools</b><button onClick={()=>{setCalculatorOpen(true);setToolsOpen(false);}}>🧮 Open calculator</button><button onClick={()=>{setInput("Create an interactive-style quiz for me on this topic. Ask one question at a time, wait for my answer, then score it and explain the solution. Topic: ");setToolsOpen(false);}}>☑ Start a quiz</button><button onClick={()=>{setInput("Generate a polished PDF about ");setToolsOpen(false);}}>▤ Generate PDF</button><button onClick={()=>{setInput("Build a responsive HTML website for ");setToolsOpen(false);}}>▱ Create website</button><button onClick={()=>{setSection("image");setToolsOpen(false);}}>✧ Create image</button><button onClick={()=>{setSection("canvas");setToolsOpen(false);}}>▧ Open Canvas</button><button onClick={()=>{setSection("plugins");setToolsOpen(false);}}>⌘ Plugins</button></div>}<button className="composerTextTool" onClick={()=>setCalculatorOpen(v=>!v)}>🧮 Calculator</button><button className="composerTextTool" onClick={()=>{setInput("Start a one-question-at-a-time quiz on: ");}}>Quiz</button><button className="composerTextTool" onClick={()=>setSection("explore")}>Tools</button></div><div className="composerRight"><button className="composerIcon micIcon" title="Voice input is not connected yet" onClick={()=>setInput(v=>v)}>♩</button><button className={busy?"sendButton stopButton":"sendButton"} onClick={()=>busy?stopResponse():void send()} disabled={!busy&&!input.trim()} aria-label={busy?"Stop generating":"Send message"} title={busy?"Stop generating":"Send message"}>{busy?"■":"↑"}</button></div></div></div><small>{saveStatus} · AI can make mistakes. Verify important information.</small></div>
      </div>}

      {section==="multibot" && <MultiBotPanel />}

      {section==="explore" && <div className="pageContent"><div className="pageHeading"><div className="eyebrow">DISCOVER</div><h1>Explore</h1><p>Choose a workspace to get started with a focused assistant.</p></div><div className="featureGrid">{exploreItems.map(item=><button className="featureCard" key={item.title} onClick={()=>{setInput(item.prompt);setSection("chat");}}><span className="featureIcon">{item.icon}</span><h3>{item.title}</h3><p>{item.desc}</p><span className="cardArrow">Start a chat ↗</span></button>)}</div><div className="notice"><b>More capabilities are being added.</b><span>Image generation, live web research, voice and additional media tools require their own supported integrations.</span></div></div>}

      {section==="gems" && <div className="pageContent"><div className="pageHeading"><div className="eyebrow">CUSTOM ASSISTANTS</div><h1>Gems</h1><p>Create reusable assistants with instructions tailored to a task.</p></div><div className="formCard"><h3>Create a Gem</h3><label>Assistant name</label><input value={gemName} onChange={e=>setGemName(e.target.value)} placeholder="e.g. JEE Physics tutor"/><label>Instructions</label><textarea value={gemInstruction} onChange={e=>setGemInstruction(e.target.value)} placeholder="Describe how this assistant should behave…" rows={4}/><button className="primaryButton" disabled={!gemName.trim()||!gemInstruction.trim()} onClick={()=>{const updated=[...gems,{name:gemName.trim(),instruction:gemInstruction.trim()}];setGems(updated);saveWorkspaceData("gems",updated);setGemName("");setGemInstruction("");}}>＋ Create Gem</button></div><div className="sectionTitle">Your Gems</div>{gems.length===0?<div className="emptyState">Your custom assistants will appear here.</div>:<div className="featureGrid">{gems.map((g,i)=><button className="featureCard" key={i} onClick={()=>{setInput("Follow these instructions for our conversation: "+g.instruction);setSection("chat");}}><span className="featureIcon">◇</span><h3>{g.name}</h3><p>{g.instruction}</p><span className="cardArrow">Use Gem ↗</span></button>)}</div>}</div>}

      {section==="library" && <div className="pageContent"><div className="pageHeading"><div className="eyebrow">YOUR CONTENT</div><h1>Library</h1><p>A home for your conversations, files and saved work.</p></div><div className="emptyPanel"><div className="largeLineIcon">▤</div><h2>Your library is getting ready</h2><p>Persistent chat history, cloud file storage and document uploads are not connected yet. We will add these with secure storage and file-processing support.</p><button className="secondaryButton" onClick={()=>setSection("plugins")}>View integrations</button></div></div>}

      {section==="plugins" && <div className="pageContent"><div className="pageHeading"><div className="eyebrow">EXTEND YOUR WORKSPACE</div><h1>Plugin directory</h1><p>See which tools are working now and which integrations are still being built.</p></div><div className="formCard githubExplorer"><h3>GitHub repository explorer</h3><p>Inspect public repositories, README files and open issues. Private repositories require a server-side GITHUB_TOKEN.</p><div className="githubInputs"><input value={ghOwner} onChange={e=>setGhOwner(e.target.value)} placeholder="Owner"/><input value={ghRepo} onChange={e=>setGhRepo(e.target.value)} placeholder="Repository"/><button className="primaryButton" disabled={ghBusy} onClick={()=>void inspectGithub()}>{ghBusy?"Loading…":"Inspect repository"}</button></div><div className="notice"><b>GitHub write actions</b><span>Requires a server-side GITHUB_TOKEN with repository Contents and Issues write permissions. Review every change before confirming.</span></div><label>Action</label><select value={ghAction} onChange={e=>{setGhAction(e.target.value);setGhConfirm(false);setGhWriteResult("");}}>
<option value="create_issue">Create issue</option><option value="update_issue">Edit / close / reopen issue</option><option value="comment_issue">Comment on issue / PR</option><option value="put_file">Create or update file</option><option value="delete_file">Delete file</option><option value="create_branch">Create branch</option><option value="create_pull_request">Open pull request</option><option value="merge_pull_request">Merge pull request</option></select>
{["create_issue","create_pull_request"].includes(ghAction)&&<><label>{ghAction==="create_issue"?"Issue title":"Pull request title"}</label><input value={ghTitle} onChange={e=>setGhTitle(e.target.value)} placeholder="Title"/><label>Description</label><textarea rows={3} value={ghBody} onChange={e=>setGhBody(e.target.value)} placeholder="Describe the change…"/></>}
{["update_issue","comment_issue","merge_pull_request"].includes(ghAction)&&<><label>Issue / PR number</label><input type="number" min="1" value={ghNumber} onChange={e=>setGhNumber(e.target.value)}/></>}
{ghAction==="update_issue"&&<><label>New title (optional)</label><input value={ghTitle} onChange={e=>setGhTitle(e.target.value)} placeholder="Leave blank to keep current"/><label>New body (optional)</label><textarea rows={3} value={ghBody} onChange={e=>setGhBody(e.target.value)} placeholder="Leave blank to keep current"/><label>State</label><select value={ghBase} onChange={e=>setGhBase(e.target.value)}><option value="">Keep current</option><option value="open">Reopen</option><option value="closed">Close</option></select></>}
{ghAction==="comment_issue"&&<><label>Comment</label><textarea rows={3} value={ghBody} onChange={e=>setGhBody(e.target.value)} placeholder="Write a comment…"/></>}
{["put_file","delete_file"].includes(ghAction)&&<><label>Repository file path</label><input value={ghPath} onChange={e=>setGhPath(e.target.value)} placeholder="docs/notes.md"/>{ghAction==="put_file"&&<><label>Complete file content</label><textarea rows={5} value={ghContent} onChange={e=>setGhContent(e.target.value)} placeholder="File content…"/></>}<label>Commit message</label><input value={ghCommit} onChange={e=>setGhCommit(e.target.value)}/></>}
{["create_branch","create_pull_request"].includes(ghAction)&&<><label>{ghAction==="create_branch"?"New branch name":"Head branch"}</label><input value={ghBranch} onChange={e=>setGhBranch(e.target.value)}/><label>{ghAction==="create_branch"?"Base branch/ref":"Target base branch"}</label><input value={ghBase} onChange={e=>setGhBase(e.target.value)}/></>}
{ghAction==="merge_pull_request"&&<><label>Merge method</label><select value={ghBase} onChange={e=>setGhBase(e.target.value)}><option value="squash">Squash</option><option value="merge">Merge commit</option><option value="rebase">Rebase</option></select></>}
<label><input type="checkbox" checked={ghConfirm} onChange={e=>setGhConfirm(e.target.checked)}/> I reviewed this action and authorize Unified AI to modify GitHub.</label>
<button className="primaryButton" disabled={!ghConfirm||ghWriteBusy||(["create_issue","create_pull_request"].includes(ghAction)&&!ghTitle.trim())||(["put_file","delete_file"].includes(ghAction)&&!ghPath.trim())||(["update_issue","comment_issue","merge_pull_request"].includes(ghAction)&&Number(ghNumber)<1)|| (ghAction==="put_file"&&!ghContent.trim()) || (ghAction==="comment_issue"&&!ghBody.trim())} onClick={()=>void runGithubWrite()}>{ghWriteBusy?"Applying…":({create_issue:"Create issue",update_issue:"Update issue",comment_issue:"Post comment",put_file:"Commit file",delete_file:"Delete file",create_branch:"Create branch",create_pull_request:"Open pull request",merge_pull_request:"Merge pull request"} as any)[ghAction]}</button>{ghWriteResult&&<p className="errorText">{ghWriteResult}</p>}{ghError&&<p className="errorText">{ghError}</p>}{ghData&&<div className="githubResult"><h3><a href={ghData.repository.html_url} target="_blank" rel="noreferrer">{ghData.repository.full_name} ↗</a></h3><p>{ghData.repository.description||"No description"}</p><p>★ {ghData.repository.stars} · Forks {ghData.repository.forks} · {ghData.repository.language||"Unknown language"} · {ghData.repository.private?"Private":"Public"}</p><h4>README</h4><pre>{ghData.readme||"No README available."}</pre><h4>Open issues</h4>{ghData.issues.length?ghData.issues.map((i:any)=><p key={i.number}><a href={i.url} target="_blank" rel="noreferrer">#{i.number} {i.title}</a></p>):<p>No open issues found.</p>}<h4>Open pull requests</h4>{ghData.pull_requests?.map((p:any)=><p key={p.number}><a href={p.url} target="_blank" rel="noreferrer">#{p.number} {p.title}</a> · {p.head} → {p.base}</p>)}<h4>Branches</h4>{ghData.branches?.map((b:any)=><p key={b.name}>{b.name}</p>)}<h4>Recent commits</h4>{ghData.commits?.map((c:any)=><p key={c.sha}><a href={c.url} target="_blank" rel="noreferrer">{c.sha.slice(0,7)} · {c.message}</a></p>)}<h4>Repository files (root)</h4>{ghData.files?.map((x:any)=><p key={x.path}>{x.type==="file"?"📄":"📁"} {x.path}</p>)}</div>}</div><div className="pluginToolbar"><input value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Search integrations…"/><span>{plugins.filter(p=>p.status==="active").length} active · {plugins.filter(p=>p.status==="planned").length} planned</span></div><div className="pluginGrid">{filteredPlugins.map(p=><article className="pluginCard" key={p.id}><div className="pluginCardTop"><span className="pluginGlyph">{p.name==="GitHub"?"⌘":p.name==="Gmail"?"✉":p.name==="Google Drive"?"▤":"◇"}</span><span className={p.status==="active"?"state activeState":"state plannedState"}>{p.status==="active"?"Available":"Coming soon"}</span></div><h3>{p.name}</h3><p>{p.description}</p><div className="pluginCardBottom"><span>{p.risk==="read"?"Read access":p.risk==="write"?"Action access":"External workflow"}</span>{p.status==="active"?<b>Ready ✓</b>:<b className="mutedText">Not connected</b>}</div></article>)}</div><div className="notice"><b>Why can't I connect them yet?</b><span>Gmail, Drive, GitHub and other services need secure OAuth/API adapters. This directory does not pretend a planned integration is already connected.</span></div></div>}


      {section==="image" && <div className="pageContent"><div className="pageHeading"><div className="eyebrow">GEMINI CREATIVE TOOLS</div><h1>Image studio</h1><p>Generate images from text prompts using Gemini's image-generation model. Usage and availability depend on your Google API quota.</p></div><div className="formCard"><h3>Describe your image</h3><textarea rows={4} value={imagePrompt} onChange={e=>setImagePrompt(e.target.value)} placeholder="A cinematic, realistic view of an ancient Indian hill fort at sunrise…"/><button className="primaryButton" disabled={imageBusy||!imagePrompt.trim()} onClick={()=>void generateImage()}>{imageBusy?"Generating…":"✧ Generate image"}</button>{imageError&&<p className="errorText">{imageError}</p>}</div>{generatedImage&&<div className="generatedImage"><img src={generatedImage} alt="Generated by Gemini"/><a href={generatedImage} download="unified-ai-image.png">Open / save image ↗</a></div>}</div>}
      {section==="canvas" && <div className="pageContent canvasPage"><div className="pageHeading"><div className="eyebrow">CREATION WORKSPACE</div><h1>Canvas</h1><p>A writing and planning workspace. Edit your content, then copy it or download it as a text file.</p></div><div className="canvasToolbar"><span>Untitled document</span><button className="secondaryButton" onClick={()=>saveWorkspaceData("canvas",canvasText)}>Save locally</button><button className="secondaryButton" onClick={()=>downloadPdf(canvasText, "Unified AI canvas")}>↓ Download PDF</button><button className="secondaryButton" onClick={()=>navigator.clipboard?.writeText(canvasText)}>Copy</button><button className="secondaryButton" onClick={()=>{const a=document.createElement("a");const url=URL.createObjectURL(new Blob([canvasText],{type:"text/markdown"}));a.href=url;a.download="unified-ai-canvas.md";a.click();URL.revokeObjectURL(url);}}>Download .md</button></div><textarea className="canvasEditor" value={canvasText} onChange={e=>setCanvasText(e.target.value)} spellCheck/></div>}
      
      {section==="activity" && <div className="pageContent"><div className="pageHeading"><div className="eyebrow">RECENT WORK</div><h1>Activity</h1><p>Your conversations saved on this device.</p></div>{history.length ? <div className="historyList">{history.map(item=><button key={item.id} className="historyItem" onClick={()=>{setConversationId(item.id);setMessages(item.messages||[]);setSection("chat");}}><span>◷</span><b>{item.title}</b><small>{new Date(item.updated_at).toLocaleString()}</small></button>)}</div> : <div className="emptyPanel"><div className="largeLineIcon">◷</div><h2>No saved conversations yet</h2><p>Start a chat and it will be saved on this device.</p><button className="secondaryButton" onClick={()=>setSection("chat")}>Back to chat</button></div>}</div>}

      {section==="settings" && <div className="pageContent"><div className="pageHeading"><div className="eyebrow">PREFERENCES</div><h1>Settings</h1><p>Configure your AI workspace.</p></div><div className="settingsCard"><div><h3>AI engine</h3><p>Choose which configured provider handles new messages.</p></div><select value={provider} onChange={e=>setProvider(e.target.value)}><option value="gemini">Gemini</option><option value="openai">OpenAI (optional)</option></select></div><div className="settingsCard"><div><h3>API configuration</h3><p>API keys are read on the server and should be stored as private Vercel environment variables.</p></div><span className="state plannedState">Server-side</span></div><div className="settingsCard"><div><h3>Integrations</h3><p>Manage available tools and see planned connectors.</p></div><button className="secondaryButton" onClick={()=>setSection("plugins")}>Open directory</button></div></div>}
    </section>

  </main>;
}
