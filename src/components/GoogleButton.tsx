"use client";
import { useState } from "react";
import { Button } from "antd";
import { GoogleOutlined } from "@ant-design/icons";

// ส่งฟอร์ม POST ไปที่ /api/auth/signin/google พร้อม CSRF token (วิธีมาตรฐานของ Auth.js)
export function GoogleButton() {
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    const res = await fetch("/api/auth/csrf");
    const { csrfToken } = (await res.json()) as { csrfToken: string };
    const form = document.createElement("form");
    form.method = "POST";
    form.action = "/api/auth/signin/google";
    for (const [name, value] of Object.entries({ csrfToken, callbackUrl: "/" })) {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = name;
      input.value = value;
      form.appendChild(input);
    }
    document.body.appendChild(form);
    form.submit();
  }

  return (
    <Button type="primary" size="large" block icon={<GoogleOutlined />} loading={busy} onClick={go}>
      เข้าสู่ระบบด้วย Google
    </Button>
  );
}
