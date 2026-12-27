"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { saveContactFormSettings } from "@/app/(app)/sites/[siteId]/actions/contact-form";
import { ContactFormIsland } from "@/components/sites/contact-form-island";
import { Button } from "@/components/ui/button";
import { RowAction } from "@/components/ui/row-action";
import { Input } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/sheet";
import { Toggle } from "@/components/ui/toggle";
import { useToast } from "@/components/ui/toast";
import {
  newQuestionId,
  type CustomQuestion,
} from "@/lib/forms/custom-questions";
import { PageHead, SaveDirtyNote } from "@/components/ui/page-head";
import { PageColumn } from "@/components/ui/page-column";
import { FORM_COPY } from "@/lib/sites/copy";
import { cn } from "@/lib/utils";

export function ContactFormSettings({
  siteId,
  initialQuestions,
  backTo,
}: {
  siteId: string;
  initialQuestions: CustomQuestion[];
  backTo?: { href: string; label: string };
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [questions, setQuestions] =
    useState<CustomQuestion[]>(initialQuestions);
  const [savedQuestions, setSavedQuestions] =
    useState<CustomQuestion[]>(initialQuestions);
  const [labelError, setLabelError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const dirty = useMemo(
    () => JSON.stringify(questions) !== JSON.stringify(savedQuestions),
    [questions, savedQuestions],
  );

  const previewQuestions = questions.filter((q) => q.label.trim());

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
    setSavedQuestions(questions);
    router.refresh();
  }

  const previewForm = (
    <ContactFormIsland
      siteId={siteId}
      pageId="00000000-0000-4000-8000-000000000000"
      buttonLabel="Send"
      questions={previewQuestions}
      mobile={false}
      returnUrl="/"
      quietSend
      preview
    />
  );

  return (
    <PageColumn>
      {backTo ? (
        <Link
          href={backTo.href}
          className="mb-2 inline-flex min-h-11 items-center gap-0.5 text-base leading-6 text-ink min-[900px]:hidden"
        >
          <Icon name="chevron-left" size={20} aria-hidden />
          {backTo.label}
        </Link>
      ) : null}
      <PageHead
        title={FORM_COPY.title}
        lead={FORM_COPY.lead}
        action={
          <div className="flex items-center">
            <SaveDirtyNote show={dirty} />
            <Button
              type="button"
              size="form"
              variant="primary"
              disabled={!dirty}
              loading={busy}
              onClick={() => void save()}
            >
              {FORM_COPY.saveChanges}
            </Button>
          </div>
        }
      />

      {questions.length === 0 ? (
        <>
          <div className="border-b border-black/[0.06] py-8 min-[900px]:max-w-[448px]">
            <p className="text-base leading-6 font-medium text-ink">
              {FORM_COPY.emptyTitle}
            </p>
            <p className="mt-2 text-sm leading-5 text-ink-3">
              {FORM_COPY.emptyLead}
            </p>
            <Button
              type="button"
              size="sm"
              className="mt-6"
              onClick={addQuestion}
            >
              {FORM_COPY.addQuestion}
            </Button>
          </div>
          <PreviewPanel className="mt-8 hidden min-[900px]:block min-[900px]:max-w-[448px]">
            <ContactFormIsland
              siteId={siteId}
              pageId="00000000-0000-4000-8000-000000000000"
              buttonLabel="Send"
              questions={[]}
              mobile={false}
              returnUrl="/"
              quietSend
              preview
            />
          </PreviewPanel>
        </>
      ) : (
        <div className="mt-8 grid gap-8 min-[900px]:grid-cols-2 min-[900px]:gap-12">
          {questionsEditor()}
          <PreviewPanel className="hidden min-[900px]:block min-[900px]:max-w-[448px]">
            {previewForm}
          </PreviewPanel>
        </div>
      )}

      <div className="mt-8 border-t border-black/[0.06] pt-4 min-[900px]:hidden">
        <button
          type="button"
          className="flex min-h-11 w-full items-center justify-between text-base leading-6 text-ink"
          onClick={() => setPreviewOpen(true)}
        >
          {FORM_COPY.previewLabel}
          <Icon name="chevron-right" size={16} className="text-ink-3" />
        </button>
      </div>

      <Sheet
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={FORM_COPY.previewLabel}
      >
        <div className="mt-4 px-2">{previewForm}</div>
      </Sheet>
    </PageColumn>
  );

  function questionsEditor() {
    return (
      <div className="min-w-0 min-[900px]:max-w-[448px]">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm leading-5 font-medium text-ink">
            {FORM_COPY.yourQuestions}
          </h2>
          <span className="text-[13px] leading-5 text-ink-3 tabular-nums">
            {FORM_COPY.questionsCount(questions.length)}
          </span>
        </div>

        <div className="mt-4 flex flex-col">
          {questions.map((question, index) => (
            <div
              key={question.id}
              className={cn("py-8", index > 0 && "border-t border-black/[0.06]")}
            >
              <div className="flex items-start justify-between gap-4">
                <p className="text-sm leading-5 font-medium text-ink">
                  {FORM_COPY.questionTitle(index + 1)}
                </p>
                <RowAction
                  type="button"
                  variant="secondary"
                  onClick={() => removeQuestion(index)}
                >
                  {FORM_COPY.remove}
                </RowAction>
              </div>

              <div className="mt-4 flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-2">
                  <label className="text-xs leading-4 font-medium text-ink-2">
                    {FORM_COPY.questionLabel}
                  </label>
                  <span className="text-[13px] leading-5 text-ink-3 tabular-nums">
                    {FORM_COPY.labelCounter(question.label.length)}
                  </span>
                </div>
                <Input
                  recessed
                  value={question.label}
                  maxLength={60}
                  aria-invalid={
                    labelError && !question.label.trim() ? true : undefined
                  }
                  onChange={(e) =>
                    updateQuestion(index, { label: e.target.value })
                  }
                />
                {labelError && !question.label.trim() ? (
                  <p className="text-sm leading-5 text-error">{labelError}</p>
                ) : null}
              </div>

              <AnswerTypeControl
                value={question.kind}
                onChange={(kind) => updateQuestion(index, { kind })}
              />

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
          <button
            type="button"
            className="mt-2 flex min-h-10 w-full items-center text-sm leading-5 font-medium text-ink hover:bg-fill-hover"
            onClick={addQuestion}
          >
            + {FORM_COPY.addQuestion}
          </button>
        ) : null}

        <div className="mt-6 border-t border-black/[0.06] pt-4">
          <p className="text-xs leading-[18px] text-ink-3">
            {FORM_COPY.publishHint}
          </p>
        </div>
      </div>
    );
  }
}

function PreviewPanel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="text-xs leading-4 font-medium text-ink-2">
        {FORM_COPY.previewLabel}
      </p>
      <p className="mt-1 text-xs leading-4 text-ink-3">
        {FORM_COPY.previewHint}
      </p>
      <div className="mt-4 rounded-[12px] border border-black/[0.06] bg-white px-6 py-5">
        {children}
      </div>
    </div>
  );
}

function AnswerTypeControl({
  value,
  onChange,
}: {
  value: "short" | "long";
  onChange: (kind: "short" | "long") => void;
}) {
  return (
    <div className="mt-4">
      <span className="text-xs leading-4 font-medium text-ink-2">
        {FORM_COPY.answerType}
      </span>
      <div className="mt-2 inline-flex w-full rounded-full bg-[#F3F3F5] p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]">
        {(
          [
            ["short", FORM_COPY.short],
            ["long", FORM_COPY.long],
          ] as const
        ).map(([kind, text]) => (
          <button
            key={kind}
            type="button"
            className={cn(
              "h-8 flex-1 rounded-full text-[13px] font-medium",
              value === kind
                ? "bg-[#111111] text-white shadow-[0_1px_2px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.14)]"
                : "text-[#525252] hover:text-[#0A0A0A]",
            )}
            onClick={() => onChange(kind)}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}
