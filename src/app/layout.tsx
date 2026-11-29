import type { Metadata } from "next";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "CRC Marketing Dashboard",
  description: "แดชบอร์ดการตลาด CRC เจริญไชย สตีล",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body className="font-sans antialiased"><Providers>{children}</Providers></body>
    </html>
  );
}
