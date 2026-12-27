import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default function DevMobileSitesPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return (
    <div className="flex min-h-dvh flex-col bg-white min-[900px]:hidden">
      <header className="bloub-frost flex h-14 items-center justify-between border-b border-black/[0.06] px-4 pt-[env(safe-area-inset-top,0px)]">
        <span className="text-[17px] font-semibold text-ink">studiolo</span>
        <span className="rounded-full bg-[#F2F2F5] px-3 py-1.5 text-[13px] text-ink">
          BT
        </span>
      </header>
      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-28 pt-6">
        <h1 className="text-[34px] font-bold leading-tight tracking-tight text-ink">
          Sites
        </h1>
        <p className="mt-1 text-[16px] text-ink-3">Two live, one draft.</p>
        <ul className="mt-8 space-y-3">
          {["Harbour Studio", "North Room"].map((name) => (
            <li
              key={name}
              className="flex items-center justify-between rounded-[20px] bg-[#F2F2F5] px-4 py-[14px]"
            >
              <div>
                <p className="text-[16px] font-medium text-[#111111]">{name}</p>
                <p className="text-[13px] text-ink-3">harbour.studiolo.app</p>
              </div>
            </li>
          ))}
        </ul>
      </main>
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(12px+env(safe-area-inset-bottom,0px))] flex gap-2.5 px-5">
        <div className="bloub-frost size-12 shrink-0 rounded-full" />
        <div className="bloub-frost h-12 min-w-0 flex-1 rounded-full" />
      </div>
    </div>
  );
}