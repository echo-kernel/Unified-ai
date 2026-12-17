export type PluginRisk = "read" | "write" | "external";
export type PluginStatus = "active" | "planned";
export const plugins = [
  { id: "calculator", name: "Calculator", description: "Safe arithmetic tool available to Gemini.", risk: "read" as PluginRisk, status: "active" as PluginStatus },
  { id: "current-time", name: "Current time", description: "Returns the current server time in UTC.", risk: "read" as PluginRisk, status: "active" as PluginStatus },
  { id: "image-generation", name: "Gemini Image Studio", description: "Generate images with Gemini image models.", risk: "external" as PluginRisk, status: "active" as PluginStatus },\n  { id: "web-search", name: "Web search", description: "Search current public web information.", risk: "read" as PluginRisk, status: "planned" as PluginStatus },
  { id: "github", name: "GitHub", description: "Browse public repositories, README files and open issues. Private repos need GITHUB_TOKEN.", risk: "read" as PluginRisk, status: "active" as PluginStatus },
  { id: "gmail", name: "Gmail", description: "Search messages and prepare drafts after OAuth.", risk: "write" as PluginRisk, status: "planned" as PluginStatus },
  { id: "drive", name: "Google Drive", description: "Find and analyze files after OAuth.", risk: "read" as PluginRisk, status: "planned" as PluginStatus },
  { id: "file-analysis", name: "File analysis", description: "Analyze uploaded documents and datasets.", risk: "read" as PluginRisk, status: "planned" as PluginStatus },
  { id: "browser-agent", name: "Browser agent", description: "Perform approved browser workflows in a sandbox.", risk: "external" as PluginRisk, status: "planned" as PluginStatus },
  { id: "scheduler", name: "Automation", description: "Schedule reminders and recurring tasks.", risk: "write" as PluginRisk, status: "planned" as PluginStatus }
] as const;
