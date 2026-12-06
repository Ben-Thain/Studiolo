"use client";

import { useEffect, useId, useRef, useState } from "react";
import { StudioloCredit } from "@/components/ui/credit";
import { Field } from "@/components/ui/field";

type Props = {
  siteName: string;
  slug: string;
  nextPath: string;
  creditHref: string;
};

export function PasswordGate({ siteName, slug, nextPath, creditHref }: Props) {
  const passwordId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [limited, setLimited] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!limited) inputRef.current?.focus();
  }, [limited, wrong]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (limited || busy) return;
    const password = String(
      new FormData(event.currentTarget).get("password") ?? "",
    );
    if (!password) return;
    setBusy(true);
    setWrong(false);
    try {
      const response = await fetch("/api/gate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, password, next: nextPath }),
        redirect: "manual",
        credentials: "same-origin",
      });
      const redirected =
        response.type === "opaqueredirect" || response.status === 303;
      if (redirected) {
        const target = response.headers.get("Location") ?? nextPath;
        window.location.assign(target);
        return;
      }
      if (response.status === 429) {
        setLimited(true);
        setWrong(false);
        if (inputRef.current) inputRef.current.value = "";
        return;
      }
      setWrong(true);
      if (inputRef.current) inputRef.current.value = "";
      inputRef.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <main className="mx-auto flex w-full max-w-[360px] flex-1 flex-col px-6 pt-40 min-[900px]:pt-[240px]">
        <h1 className="text-2xl leading-8 font-medium tracking-[-0.01em] text-ink min-[900px]:text-xl min-[900px]:leading-7">
          {siteName}
        </h1>
        <p className="mt-2 text-base leading-6 text-ink-2 min-[900px]:text-sm min-[900px]:leading-5">
          This site is private. Enter the password to view it.
        </p>
        <form className="mt-8 flex flex-col gap-4" onSubmit={onSubmit}>
          <Field label="Password">
            <input
              ref={inputRef}
              id={passwordId}
              name="password"
              type="password"
              autoComplete="current-password"
              disabled={limited || busy}
              aria-invalid={wrong || undefined}
              className={`h-12 w-full rounded-control border bg-bg px-3 text-base text-ink outline-none min-[900px]:h-10 min-[900px]:text-sm ${
                wrong
                  ? "border-error focus-visible:ring-2 focus-visible:ring-[rgba(180,35,24,0.4)]"
                  : "border-line focus-visible:ring-2 focus-visible:ring-[rgba(10,10,10,0.4)]"
              } disabled:bg-surface-2 disabled:text-ink-4`}
            />
          </Field>
          {wrong ? (
            <p
              role="alert"
              aria-live="polite"
              className="-mt-2 flex items-center gap-2 text-sm leading-5 text-error"
            >
              <AlertIcon />
              That password isn&apos;t right. Try again.
            </p>
          ) : null}
          {limited ? (
            <p
              role="status"
              aria-live="polite"
              className="-mt-2 flex items-center gap-2 text-sm leading-5 text-ink-2"
            >
              <AlertIcon muted />
              Too many tries. Wait a minute and try again.
            </p>
          ) : null}
          <button
            type="submit"
            data-variant="primary"
            disabled={limited || busy}
            className="inline-flex h-12 w-full items-center justify-center rounded-control bg-ink text-base font-medium text-bg hover:bg-ink-hover disabled:bg-surface-2 disabled:text-ink-4 min-[900px]:h-10 min-[900px]:text-sm"
          >
            View site
          </button>
        </form>
      </main>
      <div className="pb-6 min-[900px]:pb-8">
        <StudioloCredit href={creditHref} />
      </div>
    </div>
  );
}

function AlertIcon({ muted = false }: { muted?: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      aria-hidden
      className={muted ? "text-ink-2" : "text-error"}
    >
      <circle cx="7" cy="7" r="6.25" fill="none" stroke="currentColor" />
      <path
        fill="currentColor"
        d="M7 4.25a.75.75 0 0 0-.75.75v3a.75.75 0 0 0 1.5 0V5a.75.75 0 0 0-.75-.75ZM7 10a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Z"
      />
    </svg>
  );
}
