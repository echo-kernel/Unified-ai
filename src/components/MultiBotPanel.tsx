"use client";

import { useRef, useState } from "react";
import { MULTIBOT_AGENTS } from "@/lib/multibot/agents";
import { createBrowserModelAdapter } from "@/lib/multibot/browser-provider";
import { MultiBotEngine, type Message } from "@/lib/multibot/engine";

const MODEL_ID = "onnx-community/Qwen2.5-0.5B-Instruct";

export default function MultiBotPanel() {
  const [problem, setProblem] = useState("Design a reliable method to improve an AI assistant using measurable experiments, without pretending that prompts alone create a stronger model.");
  const [cycles, setCycles] = useState("1");
  const [status, setStatus] = useState("Not loaded");
  const [progress, setProgress] = useState(0);
  const [running, setRunning] = useState(false);
  const [log, setLog] = useState<Message[]>([]);
  const [error, setError] = useState("");
  const [proposal, setProposal] = useState("");
  const engineRef = useRef<MultiBotEngine | null>(null);

  async function runTeam() {
    if (!problem.trim() || running) return;
    setRunning(true);
    setError("");
    setProposal("");
    setLog([]);
    setProgress(0);
    setStatus("Downloading / loading local model…");
    try {
      const model = createBrowserModelAdapter({
        modelId: MODEL_ID,
        device: "wasm",
        onProgress: (p) => {
          if (typeof p.progress === "number") setProgress(Math.max(0, Math.min(100, Math.round(p.progress))));
          if (p.status) setStatus(p.status === "progress" ? "Downloading model files…" : p.status);
        }
      });
      const engine = new MultiBotEngine({
        model,
        concurrency: 1,
        maxCyclesPerRun: Number(cycles),
        minImprovement: 0,
        // No validated benchmark is connected yet. Fail closed: proposals are shown,
        // but no candidate can be promoted as an improvement.
        benchmark: async () => ({ score: 0, baselineScore: 0, notes: "Not evaluated: a reproducible held-out benchmark is not connected. No promotion." }),
        onMessage: (message) => {
          setLog((current) => [...current, message]);
          if (message.topic === "candidate-proposal") setProposal(message.body);
          if (message.from !== "benchmark") setStatus("Agents collaborating…");
        }
      });
      engineRef.current = engine;
      setStatus("Starting 20 specialist roles…");
      await engine.run(problem.trim());
      setStatus("Run finished. Proposal is unverified; no model was trained or upgraded.");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStatus("Run failed");
    } finally {
      engineRef.current = null;
      setRunning(false);
    }
  }

  function stopAfterCurrentCycle() {
    engineRef.current?.stop();
    setStatus("Stop requested. Current cycle will finish before stopping.");
  }

  return <div className="pageContent multibotPage">
    <div className="pageHeading"><div className="eyebrow">LOCAL COLLABORATIVE AI</div><h1>MULTIBOT</h1><p>20 specialist roles collaborate using one shared browser-local model. No Gemini/OpenAI API key is used in this mode.</p></div>
    <div className="multiStatus"><span className="multiDot"/> <b>{status}</b><span className="multiCount">{MULTIBOT_AGENTS.length} roles · 1 model · WASM CPU</span></div>
    {progress > 0 && progress < 100 && <div className="multiProgress"><span style={{width: progress + "%"}}/></div>}
    <div className="formCard multiForm">
      <label>What should the team work on?</label>
      <textarea rows={5} value={problem} onChange={e=>setProblem(e.target.value)} placeholder="Describe a concrete AI improvement problem…"/>
      <div className="multiControls"><label>Cycles <select value={cycles} onChange={e=>setCycles(e.target.value)} disabled={running}><option value="1">1 (recommended first test)</option><option value="2">2</option><option value="3">3</option></select></label>
        {!running ? <button className="primaryButton" disabled={!problem.trim()} onClick={()=>void runTeam()}>▶ Run 20-agent collaboration</button> : <button className="secondaryButton" onClick={stopAfterCurrentCycle}>Stop after current cycle</button>}
      </div>
      {error && <p className="errorText">{error}</p>}
    </div>
    <div className="notice"><b>Important limitations</b><span>First use downloads model files from Hugging Face; inference then runs in this browser where caching is supported. This uses one small 0.5B model sequentially for all 20 roles—not 20 independent models. Phone speed, RAM use and compatibility are not verified. No genuine benchmark is connected, so proposals are never auto-promoted and this does not train new model weights.</span></div>
    {proposal && <div className="formCard multiProposal"><h3>Team proposal (not verified)</h3><pre>{proposal}</pre></div>}
    <div className="sectionTitle">Collaboration transcript <span className="multiCount">{log.length} messages</span></div>
    {log.length===0 ? <div className="emptyState">The agents’ messages will appear here after you start a run.</div> : <div className="multiLog">{log.map((m)=><article className="multiMessage" key={m.id}><div><b>{m.from}</b><span>Cycle {m.cycle} · {m.topic}</span></div><p>{m.body}</p></article>)}</div>}
  </div>;
}
