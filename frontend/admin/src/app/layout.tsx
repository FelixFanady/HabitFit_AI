import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HabitFit AI — Admin Console",
  description:
    "Panel pengawasan Multi-Agent System, Failover Gemini/OpenRouter, dan Medical AI Guardrails",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
