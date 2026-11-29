"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Avatar, Breadcrumb, Button, Drawer, Dropdown, Grid, Layout, Menu } from "antd";
import type { MenuProps } from "antd";
import {
  BarChartOutlined, BookOutlined, CheckSquareOutlined, FacebookOutlined, FileTextOutlined, GoogleOutlined, InboxOutlined, LogoutOutlined,
  MenuOutlined, MessageOutlined, ProjectOutlined, SendOutlined, SettingOutlined, TeamOutlined, UploadOutlined, UserOutlined, AppstoreOutlined,
} from "@ant-design/icons";
import { NAV, atLeast, ROLE_LABEL, type Role } from "@/lib/roles";
import { signOutAction } from "@/app/(app)/session-actions";

const ICON: Record<string, ReactNode> = {
  home: <BarChartOutlined />, search: <GoogleOutlined />, megaphone: <FacebookOutlined />, page: <FileTextOutlined />, chat: <MessageOutlined />,
  check: <CheckSquareOutlined />, users: <TeamOutlined />, inbox: <InboxOutlined />, board: <ProjectOutlined />, send: <SendOutlined />,
  upload: <UploadOutlined />, gear: <SettingOutlined />, book: <BookOutlined />,
};

function Logo() {
  return (
    <Link href="/" aria-label="CRC เจริญไชย สตีล หน้าแรก" className="flex flex-col items-center px-4 pb-3 pt-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="CRC เจริญไชย สตีล" style={{ width: 132, height: "auto" }} />
      <span style={{ fontSize: 12, fontWeight: 600, color: "#5F6266", letterSpacing: ".04em", marginTop: 4 }}>Marketing Dashboard</span>
    </Link>
  );
}

export function AppShell({ role, email, children }: { role: Role; email: string; children: ReactNode }) {
  const path = usePathname();
  const screens = Grid.useBreakpoint();
  const mobile = !screens.lg;
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);

  const items = NAV.filter((n) => !n.need || atLeast(role, n.need));
  const groups = [...new Set(items.map((n) => n.group))];
  const active = items.filter((n) => (n.href === "/" ? path === "/" : path === n.href || path.startsWith(n.href + "/"))).sort((a, b) => b.href.length - a.href.length)[0];
  const menuItems: MenuProps["items"] = groups.map((g) => ({
    type: "group", key: g, label: g,
    children: items.filter((n) => n.group === g).map((n) => ({ key: n.href, icon: ICON[n.icon] ?? <AppstoreOutlined />, label: <Link href={n.href}>{n.label}</Link> })),
  }));
  const menu = <Menu mode="inline" items={menuItems} selectedKeys={active ? [active.href] : []} style={{ borderInlineEnd: 0, paddingInline: 8 }} />;

  const userMenu: MenuProps["items"] = [
    { key: "who", label: <div style={{ lineHeight: 1.4 }}><div style={{ fontWeight: 600 }}>{email}</div><div style={{ color: "#5F6266", fontSize: 12 }}>{ROLE_LABEL[role]}</div></div>, disabled: true },
    { type: "divider" },
    { key: "out", icon: <LogoutOutlined />, label: "ออกจากระบบ", danger: true, onClick: () => signOutAction() },
  ];

  return (
    <Layout style={{ minHeight: "100vh" }}>
      {!mobile && (
        <Layout.Sider width={236} style={{ position: "sticky", top: 0, height: "100vh", overflowY: "auto", borderRight: "1px solid #E6E9ED" }}>
          <Logo />
          {menu}
        </Layout.Sider>
      )}
      <Drawer open={mobile && open} onClose={() => setOpen(false)} placement="left" size={268} styles={{ body: { padding: 0 } }} title={null} closable={false}>
        <Logo />{menu}
      </Drawer>
      <Layout>
        <Layout.Header style={{ position: "sticky", top: 0, zIndex: 10, display: "flex", alignItems: "center", gap: 12, borderBottom: "1px solid #E6E9ED" }}>
          {mobile && <Button icon={<MenuOutlined />} aria-label="เปิดเมนู" onClick={() => setOpen(true)} />}
          {mobile && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/logo.png" alt="CRC" style={{ height: 32 }} />
          )}
          <div style={{ flex: 1, minWidth: 0, overflow: "hidden" }}>
            {active && <Breadcrumb items={[{ title: active.group }, { title: path === active.href ? active.label : <Link href={active.href}>{active.label}</Link> }, ...(path !== active.href ? [{ title: "รายละเอียด" }] : [])]} />}
          </div>
          <Dropdown menu={{ items: userMenu }} trigger={["click"]} placement="bottomRight">
            <Button type="text" aria-label="บัญชีผู้ใช้" style={{ height: 44, paddingInline: 8 }}>
              <Avatar size={30} icon={<UserOutlined />} style={{ background: "#0A72AD" }} />
              {!mobile && <span style={{ maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis" }}>{email}</span>}
            </Button>
          </Dropdown>
        </Layout.Header>
        <Layout.Content style={{ padding: mobile ? 16 : 24 }}>
          <div style={{ maxWidth: 1360, margin: "0 auto" }}>{children}</div>
        </Layout.Content>
      </Layout>
    </Layout>
  );
}
