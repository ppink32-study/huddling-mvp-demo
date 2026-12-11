"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const MENU = [
  { href: "/", label: "홈" },
  { href: "/report", label: "리포트" },
  { href: "/settings", label: "설정" },
];

export default function BottomNav() {
  const pathname = usePathname();
  // 동의 화면에서는 메뉴를 숨깁니다.
  if (pathname === "/consent") return null;

  return (
    <>
      {/* 메뉴에 내용이 가려지지 않게 비워 두는 자리 */}
      <div className="h-20" />
      <nav aria-label="하단 메뉴" className="fixed inset-x-0 bottom-0 border-t border-gray-300 bg-white pb-[env(safe-area-inset-bottom)]">
        <ul className="mx-auto flex max-w-sm">
          {MENU.map(({ href, label }) => (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                className={`block py-4 text-center ${pathname === href ? "font-bold" : "text-gray-500"}`}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
