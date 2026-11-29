import type { ThemeConfig } from "antd";

/** ธีม Ant Design ตามโลโก้ CRC เจริญไชย สตีล: น้ำเงิน (หลัก) + ฟ้าสด (กราฟ) + เทาถ่าน (ตัวอักษร) */
export const BRAND = { primary: "#0A72AD", primaryDark: "#075A8A", sky: "#1EA7E1", ink: "#2B2D30", muted: "#5F6266", bg: "#F4F5F7", line: "#DDE1E6" };

export const crcTheme: ThemeConfig = {
  cssVar: { key: "crc" },
  token: {
    colorPrimary: BRAND.primary,
    colorInfo: BRAND.primary,
    colorLink: BRAND.primary,
    colorSuccess: "#1E8E4E",
    colorWarning: "#C98A00",
    colorError: "#B42318",
    colorText: BRAND.ink,
    colorTextSecondary: BRAND.muted,
    colorBgLayout: BRAND.bg,
    colorBorderSecondary: "#E6E9ED",
    fontFamily: `"IBM Plex Sans Thai", ui-sans-serif, system-ui, sans-serif`,
    fontSize: 15,
    borderRadius: 6,
    controlHeight: 40,
  },
  components: {
    Layout: { siderBg: "#FFFFFF", headerBg: "#FFFFFF", bodyBg: BRAND.bg, headerPadding: "0 20px", headerHeight: 60 },
    Menu: { itemBg: "#FFFFFF", itemSelectedBg: BRAND.primary, itemSelectedColor: "#FFFFFF", itemHoverBg: "#EAF5FB", itemHeight: 42, groupTitleColor: "#6D6E71", itemColor: "#3A3D41" },
    Card: { headerFontSize: 16 },
    Table: { headerBg: "#F8F9FA", headerColor: BRAND.muted, rowHoverBg: "#F3F8FC" },
    Statistic: { contentFontSize: 26, titleFontSize: 14 },
    Button: { fontWeight: 600, primaryShadow: "none" },
  },
};
