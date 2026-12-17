import type { PluginRisk } from "./plugins";
export function canRunPlugin(risk: PluginRisk, confirmed: boolean) {
  if (risk === "read") return true;
  return confirmed;
}
export function requireServerSecret(value: string | undefined, name: string) {
  if (!value) throw new Error(`${name} is not configured on the server.`);
  return value;
}
