import type { Metadata } from "next";
import AuthGate from "./components/AuthGate";
import BottomNav from "./components/BottomNav";
import ConsentGate from "./components/ConsentGate";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mealu",
  description: "식사와 증상을 기록하고 식후 생활을 돕는 서비스",
};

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
