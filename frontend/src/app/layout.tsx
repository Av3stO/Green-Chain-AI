import type { Metadata } from "next";
import "./globals.css";
import { I18nProvider } from "@/lib/i18n";
import { ThemeProvider } from "@/lib/theme";
import { ChatWidget } from "@/components/ChatWidget";
import { MagneticCursor } from "@/components/ui/magnetic-cursor";

export const metadata: Metadata = {
  title: "GreenChain AI — Verifiable SME ESG Certification & Green Finance",
  description:
    "AI-assisted ESG assessment, human-verified sustainability credentials, and transparent green finance matching for SMEs and impact investors.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <I18nProvider>
            <MagneticCursor cursorSize={20} magneticFactor={0.25} blendMode="exclusion">
              {children}
            </MagneticCursor>
            <ChatWidget />
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
