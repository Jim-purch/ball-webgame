import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "台球大师 - 在线桌球游戏",
  description: "一款支持8球、9球和斯诺克的在线台球游戏，支持本地双人、AI对战和在线联机",
  keywords: ["台球", "桌球", "8球", "9球", "斯诺克", "在线游戏", "双人游戏"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
