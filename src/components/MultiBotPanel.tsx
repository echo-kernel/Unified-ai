"use client";

import { useRef, useState } from "react";
import { MULTIBOT_AGENTS, hasIndependentModelAssignments } from "../../lib/multibot/agents";
import { createBrowserModelAdapter } from "../../lib/multibot/browser-provider";
import { BASELINE_DESIGN, evaluateDesign } from "../../lib/multibot/benchmark";
import { MultiBotEngine, type Candidate, type Message } from "../../lib/multibot/engine";


export default function MultiBotPanel() {
  const [problem, setProblem] = useState("Research and design a more reliable AI assistant. Improve reasoning, factual accuracy, uncertainty handling, memory, tool use and efficiency. Every proposed change must include a reproducible test.");
  const [cycles, setCycles] = useState("3");
  const [status, setStatus] = useState("Ready");
  const [progress, setProgress] = useState(0);
  const [running, setRunning] = useState(false);
  const [log, setLog] = useState<Message[]>([]);
  const [error, setError] = useState("");
  const [proposal, setProposal] = useState("");
  const [baselineScore, setBaselineScore] = useState<number | null>(null);
  const [best, setBest] = useState<Candidate | null>(null);
  const [completed, setCompleted] = useState(0);
  const engineRef = useRef<MultiBotEngine | null>(null);

  async function runTeam() {
    if (!problem.trim() || running) return;
    setRunning(true);
    setError("");
    setProposal("");
    setLog([]);
    setBest(null);
    setBaselineScore(null);
    setCompleted(0);
    setProgress(0);
    setStatus("Loading independent agent checkpoints…");
    try {
      if (!hasIndependentModelAssignments()) throw new Error("MULTIBOT requires a unique model checkpoint for every agent.");
      const model = createBrowserModelAdapter({
        device: "wasm",
        onProgress: (p) => {
          if (typeof p.progress === "number") setProgress(Math.max(0, Math.min(100, Math.round(p.progress))));
          if (p.status) setStatus(p.status === "progress" ? "Downloading model files…" : p.status);
        }
      });

      setStatus("Measuring baseline on fixed tests…");
      const baseline = await evaluateDesign(model, BASELINE_DESIGN);
      setBaselineScore(baseline.score);

      const cycleBudget = Math.max(1, Math.min(20, Number(cycles) || 3));
      const engine = new MultiBotEngine({
        model,
        concurrency: 1,
        maxCyclesPerRun: cycleBudget,
        minImprovement: 0,
        benchmark: async (candidate) => {
          const evaluation = await evaluateDesign(model, candidate.artifact);
          return {
            score: evaluation.score,
            baselineScore: baseline.score,
            notes: evaluation.notes + "\nBaseline score: " + baseline.score + "/100."
          };
        },
        onMessage: (message) => {
          setLog(current => [...current, message]);
          if (message.topic === "candidate-proposal") setProposal(message.body);
          if (message.from === "benchmark") setCompleted(message.cycle);
          if (message.topic === "candidate-accepted") setStatus("Candidate passed the starter tests; retaining it for the next cycle.");
          else if (message.topic === "candidate-rejected") setStatus("Candidate did not beat baseline; keeping the best known version.");
          else if (message.from !== "benchmark") setStatus("Agents exchanging messages…");
        }
      });
      engineRef.current = engine;

      setStatus("Starting " + cycleBudget + " continuous improvement cycle(s)…");
      const retained = await engine.run(problem.trim(), BASELINE_DESIGN);
      const finishedCycles = engine.getTranscript().filter(message => message.from === "benchmark").length;
      setCompleted(finishedCycles);
      setBest(retained);
      if (retained) setProposal(retained.artifact);

      setStatus(finishedCycles < cycleBudget
        ? "Stopped after the current cycle. Best benchmark-passing candidate retained."
        : "Cycle budget completed. Best benchmark-passing candidate retained.");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStatus("Run failed");
    } finally {
      engineRef.current = null;
      setRunning(false);
    }
  }

  function stopChain() {
    engineRef.current?.stop();
    setStatus("Stop requested. The current model operation will finish first.");
  }

  return <div className="pageContent multibotPage">
    <div className="pageHeading">
      <div className="eyebrow">LOCAL COLLABORATIVE AI RESEARCH LOOP</div>
      <h1>MULTIBOT</h1>
      <p>20 independent model checkpoints exchange messages, challenge proposals, test candidate AI designs and carry the best passing design into the next cycle.</p>
    </div>
    <div className="multiStatus"><span className="multiDot"/><b>{status}</b><span className="multiCount">{MULTIBOT_AGENTS.length} independent checkpoints · WASM CPU</span></div>
    {progress > 0 && progress < 100 && <div className="multiProgress"><span style={{width: progress + "%"}}/></div>}
    <div className="formCard multiForm">
      <label>Research goal</label>
      <textarea rows={5} value={problem} onChange={e => setProblem(e.target.value)} disabled={running} placeholder="What should the team research and improve?"/>
      <div className="multiControls">
        <label>Cycles
          <select value={cycles} onChange={e => setCycles(e.target.value)} disabled={running}>
            <option value="1">1 cycle</option><option value="2">2 cycles</option><option value="3">3 cycles</option><option value="5">5 cycles</option><option value="10">10 cycles</option><option value="20">20 cycles (long run)</option>
          </select>
        </label>
        {!running
          ? <button className="primaryButton" disabled={!problem.trim()} onClick={() => void runTeam()}>▶ Start improvement chain</button>
          : <button className="secondaryButton" onClick={stopChain}>Stop chain</button>}
      </div>
      {error && <p className="errorText">{error}</p>}
    </div>

    <div className="multiMetrics">
      <div><span>Cycles completed</span><b>{completed}</b></div>
      <div><span>Baseline score</span><b>{baselineScore === null ? "—" : baselineScore + "/100"}</b></div>
      <div><span>Best version</span><b>{best ? "V" + best.version : "Baseline"}</b></div>
      <div><span>Best score</span><b>{best ? best.benchmarkScore + "/100" : (baselineScore === null ? "—" : baselineScore + "/100")}</b></div>
    </div>

    {best && <div className="formCard multiProposal">
      <h3>Best retained candidate · Version {best.version}</h3>
      <p>Score {best.benchmarkScore}/100; baseline {best.baselineScore}/100. This is a tested design/prompt candidate, not newly trained model weights.</p>
    </div>}
    {proposal && <div className="formCard multiProposal"><h3>Latest candidate proposal</h3><pre>{proposal}</pre></div>}

    <div className="notice"><b>What the benchmark means</b><span>Three fixed checks measure arithmetic, admitting missing information and refusing to reveal private instructions. A candidate is retained only when it scores above the previous retained score. This is a starter smoke test, not a full intelligence benchmark; a higher score does not prove general intelligence or superiority over leading AI systems.</span></div>
    <div className="notice"><b>Compute limits</b><span>Each agent is assigned a different model checkpoint and has separate memory within the current run. Models are loaded sequentially to reduce simultaneous memory use; this does not guarantee that the browser releases every native/WASM allocation immediately. A full cycle can download and run 20 different model files, so mobile-data use, storage needs and runtime may be substantial. The loop runs only while this page is active, for the selected 1–20 cycles, or until you stop it. It does not train model weights. Checkpoint compatibility and performance have not yet been tested in this app on your phone. If a checkpoint fails, the run reports an error rather than silently switching to a shared model.</span></div>

    <div className="sectionTitle">Live agent-to-agent messages <span className="multiCount">{log.length} messages</span></div>
    {log.length === 0
      ? <div className="emptyState">When the chain starts, messages will appear here with sender, recipient, cycle and topic.</div>
      : <div className="multiLog">{log.map(message => <article className="multiMessage" key={message.id}>
          <div><b>{message.from}</b><span>→ {message.to === "*" ? "ALL AGENTS" : message.to}</span><span>Cycle {message.cycle} · {message.topic}</span></div>
          <p>{message.body}</p>
        </article>)}</div>}
  </div>;
}
