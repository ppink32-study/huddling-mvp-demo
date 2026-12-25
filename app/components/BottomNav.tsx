"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartIcon, HomeIcon, SettingsIcon } from "./icons";

const MENU = [
  { href: "/", label: "홈", Icon: HomeIcon },
  { href: "/report", label: "리포트", Icon: ChartIcon },
  { href: "/settings", label: "설정", Icon: SettingsIcon },
];

export default function BottomNav() {
  const pathname = usePathname();
  // 동의 화면과 타이머 화면에서는 메뉴를 숨깁니다.
  if (pathname === "/consent" || pathname === "/timer") return null;

  return (
    <>
      {/* 메뉴에 내용이 가려지지 않게 비워 두는 자리 */}
      <div className="h-20" />
      <nav aria-label="하단 메뉴" className="fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 rounded-full border border-gray-100 bg-white p-1 shadow-[0_4px_20px_rgb(0_0_0/0.08)]">
        <ul className="flex gap-1">
          {MENU.map(({ href, label, Icon }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                className={`flex w-20 flex-col items-center gap-0.5 rounded-full py-1.5 text-t1 font-medium ${pathname === href ? "bg-gray-100 text-gray-900" : "text-gray-500"}`}
              >
                <Icon className="size-5" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
