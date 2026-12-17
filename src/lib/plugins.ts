export type PluginRisk = "read" | "write" | "external";
export const plugins = [
  { id: "web-search", name: "Web search", description: "Search current public web information.", risk: "read" as PluginRisk, status: "planned" },
  { id: "github", name: "GitHub", description: "Inspect repositories, issues and pull requests.", risk: "read" as PluginRisk, status: "planned" },
  { id: "gmail", name: "Gmail", description: "Search messages and prepare drafts after OAuth.", risk: "write" as PluginRisk, status: "planned" },
  { id: "drive", name: "Google Drive", description: "Find and analyze files after OAuth.", risk: "read" as PluginRisk, status: "planned" },
  { id: "file-analysis", name: "File analysis", description: "Analyze uploaded documents and datasets.", risk: "read" as PluginRisk, status: "planned" },
  { id: "browser-agent", name: "Browser agent", description: "Perform approved browser workflows in a sandbox.", risk: "external" as PluginRisk, status: "planned" },
  { id: "scheduler", name: "Automation", description: "Schedule reminders and recurring tasks.", risk: "write" as PluginRisk, status: "planned" }
] as const;
