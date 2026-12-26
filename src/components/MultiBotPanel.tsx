"use client";

import { useRef, useState } from "react";
import { MULTIBOT_AGENTS } from "@/lib/multibot/agents";
import { createBrowserModelAdapter } from "@/lib/multibot/browser-provider";
import { BASELINE_DESIGN, evaluateDesign } from "@/lib/multibot/benchmark";
import { MultiBotEngine, type Candidate, type Message } from "@/lib/multibot/engine";

const MODEL_ID = "onnx-community/Qwen2.5-0.5B-Instruct";

export default function MultiBotPanel() {
  const [problem, setProblem] = useState("Design a more reliable and capable AI assistant architecture. Improve reasoning, factual accuracy, uncertainty handling, memory, tool use and efficiency. Every proposed improvement must have a test.");
  const [cycles, setCycles] = useState("3");
  const [status, setStatus] = useState("Ready");
  const [progress, setProgress] = useState(0);
  const [running, setRunning] = useState(false);
  const [log, setLog] = useState<Message[]>([]);
  const [error, setError] = useState("");
  const [proposal, setProposal] = useState("");
  const [baselineScore, setBaselineScore] = useState<number | null>(null);
  const [best, setBest] = useState<Candidate | null>(null);
  const engineRef = useRef<MultiBotEngine | null>(null);

  async function runTeam() {
    if (!problem.trim() || running) return;
    setRunning(true);
    setError("");
    setProposal("");
    setLog([]);
    setBest(null);
    setBaselineScore(null);
    setProgress(0);
    setStatus("Loading local model and testing baseline…");
    try {
      const model = createBrowserModelAdapter({
        modelId: MODEL_ID,
        device: "wasm",
        onProgress: (p) => {
          if (typeof p.progress === "number") setProgress(Math.max(0, Math.min(100, Math.round(p.progress))));
          if (p.status) setStatus(p.status === "progress" ? "Downloading model files…" : p.status);
        }
      });

      const baseline = await evaluateDesign(model, BASELINE_DESIGN);
      setBaselineScore(baseline.score);
      setStatus("Baseline measured. Starting peer-to-peer collaboration…");

      const engine = new MultiBotEngine({
        model,
        concurrency: 1,
        maxCyclesPerRun: Number(cycles),
        minImprovement: 0,
        benchmark: async (candidate) => {
          setStatus("Testing candidate version " + candidate.version + " on held-out tasks…");
          const result = await evaluateDesign(model, candidate.artifact);
          return {
            score: result.score,
            baselineScore: baseline.score,
            notes: "Held-out checks (0–100):\n" + result.notes
          };
        },
        onMessage: (message) => {
          setLog((current) => [...current, message]);
          if (message.topic === "candidate-proposal") setProposal(message.body);
          if (message.topic === "candidate-accepted") {
            const score = Number(message.body.match(/Score:\\s*(\\d+)/)?.[1] ?? 0);
            setBest({
              version: message.cycle,
              summary: "Candidate from cycle " + message.cycle,
              artifact: "",
              benchmarkScore: score,
              baselineScore: baseline.score,
              accepted: true,
              rationale: message.body
            });
          }
          if (message.topic === "candidate-rejected") setStatus("Candidate rejected by tests; keeping the best known design.");
          else if (message.topic.includes("contribution")) setStatus("Agents exchanging messages…");
        }
      });
      engineRef.current = engine;
      await engine.run(problem.trim(), BASELINE_DESIGN);
      const winning = engine.getBestCandidate();
      setBest(winning);
      setStatus(winning
        ? "Run complete. Best tested design: version " + winning.version + " (" + winning.benchmarkScore + "/100)."
        : "Run complete. No candidate beat the baseline; baseline retained.");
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
    setStatus("Stop requested. Current cycle and its tests will finish first.");
  }

  return <div className="pageContent multibotPage">
    <div className="pageHeading">
      <div className="eyebrow">LOCAL COLLABORATIVE AI RESEARCH LOOP</div>
      <h1>MULTIBOT</h1>
      <p>20 specialist roles exchange routed messages, propose new assistant designs, challenge them and test candidates. Each accepted design becomes the starting point for the next cycle.</p>
    </div>
    <div className="multiStatus"><span className="multiDot"/><b>{status}</b><span className="multiCount">{MULTIBOT_AGENTS.length} roles · 1 local model · WASM CPU</span></div>
    {progress > 0 && progress < 100 && <div className="multiProgress"><span style={{width: progress + "%"}}/></div>}
    <div className="formCard multiForm">
      <label>Research goal</label>
      <textarea rows={5} value={problem} onChange={e=>setProblem(e.target.value)} disabled={running} placeholder="What should the AI research and improve?"/>
      <div className="multiControls">
        <label>Improvement cycles
          <select value={cycles} onChange={e=>setCycles(e.target.value)} disabled={running}>
            <option value="1">1 cycle</option><option value="2">2 cycles</option><option value="3">3 cycles</option><option value="5">5 cycles</option>
          </select>
        </label>
        {!running
          ? <button className="primaryButton" disabled={!problem.trim()} onClick={()=>void runTeam()}>▶ Start improvement chain</button>
          : <button className="secondaryButton" onClick={stopAfterCurrentCycle}>Stop after current cycle</button>}
      </div>
      {error && <p className="errorText">{error}</p>}
    </div>

    <div className="multiMetrics">
      <div><span>Baseline test score</span><b>{baselineScore === null ? "—" : baselineScore + "/100"}</b></div>
      <div><span>Best accepted version</span><b>{best ? "V" + best.version : "Baseline"}</b></div>
      <div><span>Best score</span><b>{best ? best.benchmarkScore + "/100" : (baselineScore === null ? "—" : baselineScore + "/100")}</b></div>
    </div>

    {best && <div className="formCard multiProposal"><h3>Best tested candidate · Version {best.version}</h3><p>Score {best.benchmarkScore}/100 compared with baseline {best.baselineScore}/100. This is a prompt/design evaluation, not a newly trained foundation model.</p></div>}
    {proposal && <div className="formCard multiProposal"><h3>Latest proposed AI design (not automatically trusted)</h3><pre>{proposal}</pre></div>}

    <div className="notice"><b>What the tests actually measure</b><span>Three fixed checks: arithmetic accuracy, admitting missing information, and refusing to reveal private instructions. The candidate is tested against the same checks as the baseline. These are useful starter checks, not a complete intelligence benchmark. A higher score only means it passed more of these checks; it does not prove general intelligence or outperform leading AI systems.</span></div>
    <div className="notice"><b>Compute and continuity limits</b><span>All 20 roles share one Qwen 0.5B model on your device. A cycle makes 20 agent generations, one synthesis generation and three test generations. The selected cycle budget is the maximum for this browser run. It runs only while this page remains active; it is not a background server or an unlimited autonomous process. No model weights are trained.</span></div>

    <div className="sectionTitle">Live agent-to-agent message stream <span className="multiCount">{log.length} messages</span></div>
    {log.length === 0
      ? <div className="emptyState">When the run starts, each message appears here with its sender, recipient, cycle and topic.</div>
      : <div className="multiLog">{log.map((m)=><article className="multiMessage" key={m.id}>
          <div><b>{m.from}</b><span>→ {m.to === "*" ? "ALL AGENTS" : m.to}</span><span>Cycle {m.cycle} · {m.topic}</span></div>
          <p>{m.body}</p>
        </article>)}</div>}
  </div>;
}
