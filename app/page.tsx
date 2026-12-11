import Link from "next/link";
import Records from "./components/Records";
import TimerCard from "./components/TimerCard";

const recordButton = "rounded-lg border border-black px-4 py-3 text-center font-semibold";

export default function Home() {
  return (
    <main className="mx-auto flex max-w-sm flex-col gap-4 p-6">
      <h1 className="text-xl font-bold">Mealu</h1>

      <TimerCard />

      <div className="grid grid-cols-2 gap-3">
        <Link href="/meal" className={recordButton}>
          식사 기록
        </Link>
        <Link href="/symptom" className={recordButton}>
          증상 기록
        </Link>
      </div>

      <Records />
    </main>
  );
}
