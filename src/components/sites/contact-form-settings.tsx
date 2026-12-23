"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { saveContactFormSettings } from "@/app/(app)/sites/[siteId]/actions/contact-form";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { Toggle } from "@/components/ui/toggle";
import { useToast } from "@/components/ui/toast";
import {
  newQuestionId,
  type CustomQuestion,
} from "@/lib/forms/custom-questions";
import { FORM_COPY, SITES_COPY } from "@/lib/sites/copy";
import { cn } from "@/lib/utils";

export function ContactFormSettings({
  siteId,
  initialQuestions,
}: {
  siteId: string;
  initialQuestions: CustomQuestion[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [questions, setQuestions] =
    useState<CustomQuestion[]>(initialQuestions);
  const [labelError, setLabelError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const dirty = useMemo(
    () => JSON.stringify(questions) !== JSON.stringify(initialQuestions),
    [questions, initialQuestions],
  );

  function updateQuestion(index: number, patch: Partial<CustomQuestion>) {
    setQuestions((rows) =>
      rows.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
    setLabelError(null);
  }

  function removeQuestion(index: number) {
    setQuestions((rows) => rows.filter((_, i) => i !== index));
  }

  function addQuestion() {
    if (questions.length >= 2) return;
    setQuestions((rows) => [
      ...rows,
      {
        id: newQuestionId(),
        label: "",
        kind: "short",
        required: false,
      },
    ]);
  }

  async function save() {
    setLabelError(null);
    const empty = questions.find((q) => !q.label.trim());
    if (empty) {
      setLabelError(FORM_COPY.labelRequired);
      return;
    }
    setBusy(true);
    const result = await saveContactFormSettings(siteId, questions).catch(
      () => ({
        ok: false as const,
        error: FORM_COPY.saveFailed,
      }),
    );
    setBusy(false);
    if (!result.ok) {
      if ("field" in result && result.field === "label") {
        setLabelError(result.error);
      } else {
        toast({ message: result.error, region: "site" });
      }
      return;
    }
    router.refresh();
  }

  return (
    <div className="max-w-[640px]">
      <Link
        href={`/sites/${siteId}/settings`}
        className="inline-flex items-center gap-1 text-[13px] leading-5 text-ink-2"
      >
        <Icon name="chevron-left" size={16} />
        {FORM_COPY.backToSettings}
      </Link>
      <h1 className="mt-4 text-2xl leading-8 font-medium tracking-[-0.02em] text-ink">
        {FORM_COPY.title}
      </h1>
      <p className="mt-1 text-sm leading-5 text-ink-3">{FORM_COPY.lead}</p>

      <div className="mt-8 flex flex-col gap-6">
        {questions.map((question, index) => (
          <div
            key={question.id}
            className="rounded-control border border-line p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <Field
                label={FORM_COPY.questionLabel}
                error={
                  labelError && !question.label.trim() ? labelError : undefined
                }
              >
                <Input
                  value={question.label}
                  maxLength={60}
                  onChange={(e) =>
                    updateQuestion(index, { label: e.target.value })
                  }
                />
              </Field>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="mt-6 shrink-0"
                onClick={() => removeQuestion(index)}
              >
                {FORM_COPY.remove}
              </Button>
            </div>

            <div className="mt-4">
              <span className="text-xs leading-4 font-medium text-ink-2">
                {FORM_COPY.answerType}
              </span>
              <div className="mt-2 flex gap-2">
                {(
                  [
                    ["short", FORM_COPY.short],
                    ["long", FORM_COPY.long],
                  ] as const
                ).map(([kind, label]) => (
                  <button
                    key={kind}
                    type="button"
                    className={cn(
                      "h-8 rounded-control border px-3 text-[13px] font-medium",
                      question.kind === kind
                        ? "border-ink bg-fill-selected text-ink"
                        : "border-line text-ink-2 hover:bg-fill-hover",
                    )}
                    onClick={() => updateQuestion(index, { kind })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-4">
              <span className="text-sm leading-5 text-ink">
                {FORM_COPY.required}
              </span>
              <Toggle
                checked={question.required}
                label={FORM_COPY.required}
                onChange={(checked) =>
                  updateQuestion(index, { required: checked })
                }
              />
            </div>
          </div>
        ))}
      </div>

      {questions.length < 2 ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="mt-4"
          onClick={addQuestion}
        >
          + {FORM_COPY.addQuestion}
        </Button>
      ) : (
        <p className="mt-4 text-xs leading-4 text-ink-3">
          {FORM_COPY.maxQuestions}
        </p>
      )}

      <div className="mt-8 flex gap-2 border-t border-line pt-4">
        <Button
          type="button"
          size="sm"
          disabled={!dirty || busy}
          loading={busy}
          onClick={() => void save()}
        >
          {FORM_COPY.saveChanges}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          href={`/sites/${siteId}/settings`}
        >
          {SITES_COPY.cancel}
        </Button>
      </div>
    </div>
  );
}
