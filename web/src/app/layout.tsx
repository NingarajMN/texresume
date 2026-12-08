import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  title: {
    default: "TeXResume — Modern LaTeX Resume Studio",
    template: "%s · TeXResume",
  },
  description:
    "Build pixel-perfect, ATS-safe LaTeX resumes in your browser. Dual-mode Form + Code editor, instant PDF preview, SyncTeX click-to-jump, one-page auto-fit, ATS parse inspector, and PDF-to-LaTeX import.",
  keywords: [
    "latex resume builder",
    "online latex resume editor",
    "ats friendly latex resume",
    "latex cv online",
    "pdf to latex resume",
  ],
  openGraph: {
    title: "TeXResume — LaTeX resumes without fighting LaTeX",
    description: "Dual-mode Form + LaTeX IDE built specifically for resumes. Free, instant, ATS-safe.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#07090f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
