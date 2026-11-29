"use client";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import { App, ConfigProvider } from "antd";
import thTH from "antd/locale/th_TH";
import dayjs from "dayjs";
import "dayjs/locale/th";
import buddhistEra from "dayjs/plugin/buddhistEra";
import type { ReactNode } from "react";
import { crcTheme } from "@/lib/antd-theme";

dayjs.extend(buddhistEra);
dayjs.locale("th");

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AntdRegistry layer>
      <ConfigProvider locale={thTH} theme={crcTheme}>
        <App>{children}</App>
      </ConfigProvider>
    </AntdRegistry>
  );
}
