import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "냉동야채 수입 자동 발주 관리 시스템 | Frozen Vegetable Auto Order Planner",
  description:
    "유럽·베트남 냉동야채 수입 구매 담당자를 위한 재고 기반 자동 발주 및 리드타임 시뮬레이션 시스템 (PRD v3.0)",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
