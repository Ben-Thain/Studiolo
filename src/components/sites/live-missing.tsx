import { Wordmark } from "@/components/auth/wordmark";
import { studioloCreditHref } from "@/lib/addresses";
import type { SiteSnapshot } from "@/lib/publish/types";

export function NoSiteMissing() {
  return (
    <>
      <header className="flex h-14 items-center border-b border-line px-6">
        <Wordmark />
      </header>
      <main className="mx-auto w-full max-w-[528px] px-6 pt-16 min-[900px]:pt-[200px]">
        <h1 className="text-xl leading-7 font-medium tracking-[-0.01em] text-ink">
          Page not found
        </h1>
        <p className="mt-2 text-sm leading-5 text-ink-2">
          There&apos;s no live site at this address.
        </p>
      </main>
    </>
  );
}

export function LiveMissing({
  snapshot,
  basePath,
}: {
  snapshot: SiteSnapshot;
  basePath: string;
}) {
  const pages = snapshot.pages.filter((page) => page.inNav);
  const home = basePath || "/";
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <header className="flex items-center justify-between gap-6 px-24 py-8">
        <p className="text-[13px] leading-5 font-medium text-ink">
          {snapshot.name}
        </p>
        <nav aria-label="Pages">
          <ul className="flex flex-wrap justify-end gap-x-6 gap-y-1 text-[13px] leading-5 text-ink-2">
            {pages.map((page) => {
              const href = page.path === "/" ? home : `${basePath}${page.path}`;
              return (
                <li key={page.id}>
                  <a href={href}>{page.title}</a>
                </li>
              );
            })}
          </ul>
        </nav>
      </header>
      <main className="px-24 pt-40">
        <p className="text-[13px] leading-5 text-ink-3">404</p>
        <h1 className="mt-3 text-[56px] leading-[60px] font-medium tracking-[-0.03em] text-ink">
          Page not found
        </h1>
        <p className="mt-6 max-w-[480px] text-base leading-[26px] text-ink-2">
          There&apos;s nothing at this address on {snapshot.name}. The page may
          have moved or been taken down.
        </p>
        <a
          href={home}
          className="mt-8 inline-flex h-10 items-center rounded-control bg-ink px-4 text-sm font-medium text-bg"
        >
          Go to the home page
        </a>
      </main>
      <footer className="mt-auto flex items-center justify-between border-t border-line px-24 py-6">
        <p className="text-[13px] leading-5 text-ink-3">{snapshot.name}</p>
        <a
          href={studioloCreditHref(snapshot.slug)}
          rel="noopener"
          className="text-[13px] leading-5 text-ink-3 hover:text-ink"
        >
          Made with Studiolo
        </a>
      </footer>
    </div>
  );
}
