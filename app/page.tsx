import Records from "./components/Records";
import TimerCard from "./components/TimerCard";

export default function Home() {
  return (
    <main className="mx-auto flex max-w-sm flex-col gap-4 p-6">
      <Records timer={<TimerCard />} />
    </main>
  );
}
