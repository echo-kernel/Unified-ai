export type ToolCall = { name: string; args?: Record<string, unknown> };

export const geminiToolDeclarations = [
  {
    name: "calculator",
    description: "Safely evaluate a basic arithmetic expression. Supports +, -, *, /, parentheses, decimals and exponentiation.",
    parameters: {
      type: "object",
      properties: {
        expression: {
          type: "string",
          description: "Arithmetic expression, e.g. (12+8)*3"
        }
      },
      required: ["expression"]
    }
  },
  {
    name: "get_current_time",
    description: "Get the current server date and time in ISO format.",
    parameters: {
      type: "object",
      properties: {}
    }
  }
];

function calculate(expression: string): number {
  if (expression.length > 160 || !/^[0-9+\-*/().\s%^]+$/.test(expression)) throw new Error("Only arithmetic characters are allowed.");
  const tokens = expression.match(/\d+(?:\.\d+)?|[()+\-*/%^]/g) || [];
  if (tokens.join("") !== expression.replace(/\s/g, "")) throw new Error("Invalid expression.");
  let i = 0;
  const peek = () => tokens[i];
  const take = () => tokens[i++];
  function primary(): number {
    if (peek() === "+") { take(); return primary(); }
    if (peek() === "-") { take(); return -primary(); }
    if (peek() === "(") { take(); const v = add(); if (take() !== ")") throw new Error("Missing closing parenthesis."); return v; }
    const t = take(); if (!t || !/^\d+(?:\.\d+)?$/.test(t)) throw new Error("Expected a number.");
    return Number(t);
  }
  function power(): number { let v = primary(); if (peek() === "^") { take(); v = v ** power(); } return v; }
  function multiply(): number { let v = power(); while (["*","/","%"].includes(peek() || "")) { const op = take(); const b = power(); if ((op === "/" || op === "%") && b === 0) throw new Error("Division by zero."); v = op === "*" ? v*b : op === "/" ? v/b : v%b; } return v; }
  function add(): number { let v = multiply(); while (peek() === "+" || peek() === "-") { const op = take(); const b = multiply(); v = op === "+" ? v+b : v-b; } return v; }
  const result = add(); if (i !== tokens.length || !Number.isFinite(result)) throw new Error("Invalid or non-finite result."); return result;
}

export async function executeTool(call: ToolCall): Promise<Record<string, unknown>> {
  if (call.name === "calculator") {
    const expression = call.args?.expression;
    if (typeof expression !== "string") return { error: "expression must be a string" };
    try { return { expression, result: calculate(expression) }; }
    catch (e) { return { error: e instanceof Error ? e.message : "Calculation failed" }; }
  }
  if (call.name === "get_current_time") return { iso: new Date().toISOString(), timezone: "UTC" };
  return { error: "Tool is not enabled on this server." };
}
