import "./globals.css";
import type { Metadata } from "next";
import { ServiceWorkerRegistration } from "./ServiceWorkerRegistration";
export const metadata: Metadata = {
  title: "Unified AI",
  description: "One workspace for AI models and connected tools.",
  applicationName: "Unified AI",
  appleWebApp: { capable: true, title: "Unified AI", statusBarStyle: "black-translucent" },
  themeColor: "#0b0d12"
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><ServiceWorkerRegistration />{children}</body></html>;
}
