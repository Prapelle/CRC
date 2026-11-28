"use client";
import { useState } from "react";

/** คัดลอกข้อความสำเร็จรูปไปวางในแชท LINE (CHOCO / LINE OA Manager) */
export function CopyButton({ text, label = "คัดลอกข้อความ LINE" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" title={text} onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 2000); } catch { window.prompt("คัดลอกข้อความนี้", text); } }}
      className="inline-flex h-11 items-center rounded-md border border-[#0B5A32] bg-white px-4 text-sm font-semibold text-[#0B5A32] hover:bg-[#D5F0E0]">
      <span aria-live="polite">{done ? "คัดลอกแล้ว" : label}</span>
    </button>
  );
}
