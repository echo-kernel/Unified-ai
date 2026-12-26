import { pipeline } from "@huggingface/transformers";
import fs from "node:fs/promises";
import path from "node:path";

const args = Object.fromEntries(process.argv.slice(2).map((v) => {
  const i = v.indexOf("=");
  return [v.slice(0, i).replace(/^--/, ""), v.slice(i + 1)];
}));
const { id, name, role, model, phase } = args;
if (!id || !model || !phase) throw new Error("Required: --id --model --phase");
const task = process.env.MULTIBOT_TASK || "Design and propose a technically testable improvement to an AI assistant that can be evaluated objectively.";
const outDir = process.env.MULTIBOT_OUT || "multibot-output";
await fs.mkdir(outDir, { recursive: true });

console.log(`[${phase}] ${name || id} loading ${model}`);
const generator = await pipeline("text-generation", model, { dtype: "q4" });

async function generate(prompt) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const retryPrompt = attempt === 1
        ? prompt
        : `${prompt}\n\nRETRY ${attempt}: Your previous response was empty or unusable. Return a concise, substantive plain-text answer now. Start with the requested headings; do not return an empty response.`;
      const result = await generator(retryPrompt, {
        max_new_tokens: phase === "integrate" ? 900 : 550,
        do_sample: attempt === 1,
        temperature: attempt === 1 ? 0.55 : 0.25,
        repetition_penalty: 1.08,
        return_full_text: false
      });
      const first = Array.isArray(result) ? result[0] : result;
      const output = first?.generated_text ?? first?.text ?? "";
      if (String(output).trim().length >= 40) return String(output).trim();
      lastError = new Error(`Attempt ${attempt}: model returned empty or too-short output`);
      console.warn(lastError.message);
    } catch (error) {
      lastError = error;
      console.warn(`Generation attempt ${attempt} failed: ${error.message}`);
    }
  }
  throw new Error(`Generation failed after 3 attempts: ${lastError?.message || "empty output"}`);
}

let prompt;
if (phase === "contribute") {
  prompt = `You are ${name} (${id}), an independent AI research agent specializing in ${role}.
MISSION: ${task}
Produce a concrete research contribution for a successor AI model. Include:
1. Specific capability weakness to solve.
2. Proposed change to model architecture, data, training, inference, or evaluation.
3. A minimal reproducible experiment and measurable success criterion.
4. Risks, costs, and failure conditions.
Do not claim you trained a model or ran an experiment. Clearly label hypotheses. Keep it under 450 words.`;
} else if (phase === "review") {
  const files = (await fs.readdir(process.env.MULTIBOT_INPUT || "peer-input"))
    .filter((f) => f.endsWith(".json"));
  if (files.length !== 20) throw new Error(`Expected 20 contribution files, found ${files.length}`);
  const peers = [];
  for (const file of files) {
    const item = JSON.parse(await fs.readFile(path.join(process.env.MULTIBOT_INPUT || "peer-input", file), "utf8"));
    if (item.id !== id) peers.push(item);
  }
  if (peers.length !== 19) throw new Error(`Expected 19 peer contributions, found ${peers.length}`);
  prompt = `You are ${name} (${id}), specialist in ${role}. You have received proposals from your 19 peer agents.
MISSION: ${task}
Critically review the peer proposals below. Identify compatible ideas, contradictions, missing evidence, and the strongest experiment. Send at least two explicit peer-to-peer replies by naming the peer IDs you address. Do not pretend to have run tests.
PEER PROPOSALS:
${peers.map(p => `\n### ${p.name} [${p.id}]\n${p.output}`).join("\n").slice(0, 24000)}
Return a structured review with: replies, agreement, disagreements, ranked ideas, and one recommendation. Under 600 words.`;
} else if (phase === "integrate") {
  const inputDir = process.env.MULTIBOT_INPUT || "peer-input";
  const files = (await fs.readdir(inputDir)).filter(f => f.endsWith(".json"));
  if (files.length !== 20) throw new Error(`Expected 20 peer-review files, found ${files.length}`);
  const reviews = [];
  for (const file of files) reviews.push(JSON.parse(await fs.readFile(path.join(inputDir, file), "utf8")));
  prompt = `You are the integration agent. Combine the 20-agent collaboration into a candidate successor-AI research plan.
MISSION: ${task}
REVIEWS:
${reviews.map(p => `\n### ${p.name} [${p.id}]\n${p.output}`).join("\n").slice(0, 30000)}
Output:
- candidate model/system design
- prioritized implementation steps
- training-data requirements and data quality controls
- actual training method and compute estimate (state unknowns)
- independent held-out benchmark plan
- safety/privacy checks
- measurable acceptance/rejection criteria
- unresolved disagreements
Do not claim any model weights were trained. This workflow creates a research candidate, not a trained successor model.`;
} else {
  throw new Error(`Unknown phase: ${phase}`);
}

const output = await generate(prompt);
const record = { id, name: name || id, role: role || "integration", model, phase, output, created_at: new Date().toISOString() };
const filename = path.join(outDir, `${id}.json`);
await fs.writeFile(filename, JSON.stringify(record, null, 2));
console.log(`[${phase}] ${id} completed; wrote ${filename}`);
