import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CRC Marketing Dashboard",
  description: "แดชบอร์ดการตลาด CRC เจริญไชย สตีล",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body className="font-sans text-[15px] leading-relaxed antialiased">{children}</body>
    </html>
  );
}
