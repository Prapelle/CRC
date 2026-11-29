"use client";
import type { ReactNode } from "react";
import { Alert, Card, Typography } from "antd";

export function LoginCard({ error, children }: { error?: string; children: ReactNode }) {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 16, background: "#F4F5F7" }}>
      <Card style={{ width: "100%", maxWidth: 400 }} styles={{ body: { padding: 32, display: "grid", gap: 20 } }}>
        <div style={{ textAlign: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="CRC เจริญไชย สตีล" style={{ width: 190, height: "auto" }} />
          <Typography.Title level={4} style={{ margin: "12px 0 0" }}>Marketing Dashboard</Typography.Title>
          <Typography.Text type="secondary">เฉพาะผู้ได้รับอนุญาต</Typography.Text>
        </div>
        {error && <Alert type="error" showIcon title={error} />}
        {children}
      </Card>
    </main>
  );
}
