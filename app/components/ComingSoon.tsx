/** 아직 만들지 않은 화면 */
export default function ComingSoon({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <main className="mx-auto flex max-w-sm flex-col gap-4 p-6">
      <h1 className="text-t10 font-bold">{title}</h1>
      <p>준비 중</p>
      {children}
    </main>
  );
}
