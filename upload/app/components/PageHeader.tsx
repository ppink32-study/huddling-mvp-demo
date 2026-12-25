import Link from "next/link";
import { BackIcon } from "./icons";

/** 입력 화면의 위쪽: 왼쪽에 뒤로 가기, 가운데에 제목 */
export default function PageHeader({ title }: { title: string }) {
  return (
    <header className="relative flex min-h-11 items-center justify-center">
      <Link href="/" aria-label="홈으로 돌아가기" className="absolute -left-3 flex size-11 items-center justify-center">
        <BackIcon className="size-6" />
      </Link>
      <h1 className="text-t6 font-bold">{title}</h1>
    </header>
  );
}
