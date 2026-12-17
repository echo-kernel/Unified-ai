import "./globals.css";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Unified AI", description: "One workspace for AI models and connected tools." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
