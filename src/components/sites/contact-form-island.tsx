"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { CustomQuestion } from "@/lib/forms/custom-questions";
import { clientLinkTokenFromPathname } from "@/lib/forms/client-link-token";
import { cn } from "@/lib/utils";

type Props = {
  siteId: string;
  pageId: string;
  buttonLabel: string;
  questions: CustomQuestion[];
  mobile: boolean;
  returnUrl: string;
  quietSend?: boolean;
  preview?: boolean;
};

type FieldErrors = Record<string, string>;

export function ContactFormIsland({
  siteId,
  pageId,
  buttonLabel,
  questions,
  mobile,
  returnUrl,
  quietSend,
  preview,
}: Props) {
  const mountedAt = useRef(0);
  const [sent, setSent] = useState(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("sent") === "1";
  });
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [rateLimited, setRateLimited] = useState(false);

  useEffect(() => {
    mountedAt.current = Date.now();
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || sent) return;
    setSubmitting(true);
    setErrors({});
    setRateLimited(false);
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload: Record<string, unknown> = {
      siteId,
      pageId,
      name: String(data.get("name") ?? ""),
      email: String(data.get("email") ?? ""),
      message: String(data.get("message") ?? ""),
      company: String(data.get("company") ?? ""),
      elapsed: Date.now() - (mountedAt.current || Date.now()),
      _redirect: returnUrl,
    };
    const link = clientLinkTokenFromPathname(window.location.pathname);
    if (link) payload.link = link;
    const answers: Record<string, string> = {};
    for (const q of questions) {
      answers[q.id] = String(data.get(`answers[${q.id}]`) ?? "");
    }
    payload.answers = answers;

    const res = await fetch("/api/forms/submit", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      credentials: "same-origin",
    });
    setSubmitting(false);
    if (res.status === 429) {
      setRateLimited(true);
      return;
    }
    if (!res.ok) {
      try {
        const body = (await res.json()) as {
          field?: string;
          message?: string;
        };
        if (body.field && body.message) {
          setErrors({ [body.field]: body.message });
        }
      } catch {
        /* ignore */
      }
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <p className="text-base leading-6 text-ink" role="status">
        Sent. Thank you.
      </p>
    );
  }

  const inputH = mobile ? "h-12 text-base" : "h-11 text-sm";

  return (
    <form
      action="/api/forms/submit"
      method="POST"
      className="flex w-full max-w-[440px] flex-col gap-4"
      onSubmit={preview ? (e) => e.preventDefault() : (e) => void onSubmit(e)}
      noValidate
      inert={preview ? true : undefined}
    >
      <input type="hidden" name="siteId" value={siteId} />
      <input type="hidden" name="pageId" value={pageId} />
      <input type="hidden" name="_redirect" value={returnUrl} />
      <div className="sr-only">
        <label>
          Company
          <input name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <Field label="Name" htmlFor="contact-name" error={errors.name}>
        <input
          id="contact-name"
          name="name"
          required
          className={cn(
            "w-full rounded-control border border-line bg-bg px-3 tabular-nums text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink/40",
            inputH,
          )}
        />
      </Field>

      <Field label="Email" htmlFor="contact-email" error={errors.email}>
        <input
          id="contact-email"
          name="email"
          type="email"
          required
          className={cn(
            "w-full rounded-control border border-line bg-bg px-3 tabular-nums text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink/40",
            inputH,
          )}
        />
      </Field>

      {questions.map((q) => (
        <Field
          key={q.id}
          label={q.label}
          htmlFor={`contact-q-${q.id}`}
          optional={!q.required}
          error={errors[q.id]}
        >
          {q.kind === "long" ? (
            <textarea
              id={`contact-q-${q.id}`}
              name={`answers[${q.id}]`}
              rows={4}
              className={cn(
                "min-h-24 w-full resize-y rounded-control border border-line bg-bg px-3 py-2 text-base leading-6 text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink/40",
                mobile ? "text-base" : "text-sm",
              )}
            />
          ) : (
            <input
              id={`contact-q-${q.id}`}
              name={`answers[${q.id}]`}
              className={cn(
                "w-full rounded-control border border-line bg-bg px-3 text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink/40",
                inputH,
              )}
            />
          )}
        </Field>
      ))}

      <Field label="Message" htmlFor="contact-message" error={errors.message}>
        <textarea
          id="contact-message"
          name="message"
          required
          rows={4}
          className={cn(
            "min-h-24 w-full resize-y rounded-control border border-line bg-bg px-3 py-2 text-base leading-6 text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink/40",
            mobile ? "text-base" : "text-sm",
          )}
        />
      </Field>

      {rateLimited ? (
        <p className="text-sm leading-5 text-error" role="alert">
          Too many messages. Try again later.
        </p>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        className={cn(
          "inline-flex items-center justify-center rounded-control bg-ink font-medium text-bg",
          quietSend
            ? "h-9 border border-line bg-bg px-4 text-sm text-ink"
            : mobile
              ? "h-12 w-full text-base"
              : "h-9 w-fit px-4 text-sm",
        )}
      >
        {buttonLabel || "Send"}
      </button>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  optional,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  optional?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2">
        <label
          htmlFor={htmlFor}
          className="text-sm font-medium leading-5 text-ink-2"
        >
          {label}
        </label>
        {optional ? (
          <span className="text-[13px] leading-5 text-ink-3">Optional</span>
        ) : null}
      </div>
      {children}
      {error ? (
        <p className="text-sm leading-5 text-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
