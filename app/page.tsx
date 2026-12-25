import Records from "./components/Records";
import TimerSummary from "./components/TimerSummary";

export default function Home() {
  return (
    <main className="mx-auto flex max-w-sm flex-col gap-5 px-5 py-5">
      <Records timer={<TimerSummary />} />
    </main>
  );
}
