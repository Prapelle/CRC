"use client";
import Link from "next/link";
import { Button } from "antd";
import { DownloadOutlined, PlusOutlined, SendOutlined } from "@ant-design/icons";
import type { ReactNode } from "react";

const ICONS = { plus: <PlusOutlined />, send: <SendOutlined />, download: <DownloadOutlined /> };

/** ปุ่มลิงก์ (ใช้จาก Server Component ได้) */
export function HeaderButton({ href, children, primary, icon, download }: { href: string; children: ReactNode; primary?: boolean; icon?: keyof typeof ICONS; download?: boolean }) {
  const b = <Button type={primary ? "primary" : "default"} icon={icon ? ICONS[icon] : undefined}>{children}</Button>;
  return download ? <a href={href} download>{b}</a> : <Link href={href}>{b}</Link>;
}
