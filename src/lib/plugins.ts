export type PluginRisk = "read" | "write" | "external";
export type PluginStatus = "active" | "planned";
export const plugins = [
  { id: "calculator", name: "Calculator", description: "Safe arithmetic tool available to Gemini.", risk: "read" as PluginRisk, status: "active" as PluginStatus },
  { id: "current-time", name: "Current time", description: "Returns the current server time in UTC.", risk: "read" as PluginRisk, status: "active" as PluginStatus },
  { id: "image-generation", name: "Gemini Image Studio", description: "Generate images with Gemini image models.", risk: "external" as PluginRisk, status: "active" as PluginStatus },
  { id: "web-search", name: "Web search", description: "Ground answers in current public web information with Google Search or OpenAI web search, including source citations.", risk: "read" as PluginRisk, status: "active" as PluginStatus },
  { id: "url-context", name: "URL reader", description: "Retrieve and analyze public webpages supplied in chat.", risk: "read" as PluginRisk, status: "active" as PluginStatus },
  { id: "code-execution", name: "Code execution", description: "Run supported sandboxed code for calculations and data analysis through Gemini.", risk: "read" as PluginRisk, status: "active" as PluginStatus },
  { id: "github", name: "GitHub", description: "Read repositories, README files and issues; create issues and create, update or delete files with explicit confirmation and a write-enabled GITHUB_TOKEN.", risk: "read" as PluginRisk, status: "active" as PluginStatus },
  { id: "gmail", name: "Gmail", description: "Read, search, draft, send, reply, forward, archive and label messages after Google OAuth setup.", risk: "write" as PluginRisk, status: "planned" as PluginStatus },
  { id: "drive", name: "Google Drive", description: "Read, upload, create, edit, move and delete files after Google OAuth setup.", risk: "write" as PluginRisk, status: "planned" as PluginStatus },
  { id: "calendar", name: "Google Calendar", description: "Read calendars and create, edit, reschedule, cancel events and RSVP after Google OAuth setup.", risk: "write" as PluginRisk, status: "planned" as PluginStatus },
  { id: "file-analysis", name: "File analysis", description: "Analyze uploaded documents and datasets.", risk: "read" as PluginRisk, status: "planned" as PluginStatus },
  { id: "browser-agent", name: "Browser agent", description: "Perform approved browser workflows in a sandbox.", risk: "external" as PluginRisk, status: "planned" as PluginStatus },
  { id: "scheduler", name: "Automation", description: "Schedule reminders and recurring tasks.", risk: "write" as PluginRisk, status: "planned" as PluginStatus }
] as const;
