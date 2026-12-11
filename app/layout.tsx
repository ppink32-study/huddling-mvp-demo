import type { Metadata, Viewport } from "next";
import AuthGate from "./components/AuthGate";
import BottomNav from "./components/BottomNav";
import ConsentGate from "./components/ConsentGate";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mealu",
  description: "식사와 증상을 기록하고 식후 생활을 돕는 서비스",
};

// 아이폰의 아래쪽 안전 영역을 계산할 수 있게 합니다.
export const viewport: Viewport = { viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <body>
        <AuthGate>
          <ConsentGate>
            {children}
            <BottomNav />
          </ConsentGate>
        </AuthGate>
      </body>
    </html>
  );
}
