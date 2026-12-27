"use client";

import { useState } from "react";
import { deleteAccount } from "@/lib/home/delete-account-action";
import { deleteAccountDialogLead } from "@/lib/home/delete-account-copy";
import type { AccountDomainSummary } from "@/lib/home/delete-account-copy";
import { ACCOUNT_COPY } from "@/lib/home/copy";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";

function isRedirectError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest: string }).digest === "string" &&
    (error as { digest: string }).digest.startsWith("NEXT_REDIRECT")
  );
}

export function DeleteAccountDialog({
  open,
  onClose,
  loginEmail,
  siteCount,
  domains,
}: {
  open: boolean;
  onClose: () => void;
  loginEmail: string;
  siteCount: number;
  domains: AccountDomainSummary;
}) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const normalisedLogin = loginEmail.trim().toLowerCase();
  const matches =
    typed.trim().toLowerCase() === normalisedLogin && normalisedLogin.length > 0;

  function dismiss() {
    if (busy) return;
    setTyped("");
    setError(null);
    onClose();
  }

  async function confirm() {
    if (busy || !matches) return;
    setBusy(true);
    setError(null);
    try {
      const result = await deleteAccount();
      setBusy(false);
      if (result && !result.ok) setError(result.message);
    } catch (error) {
      if (isRedirectError(error)) throw error;
      setBusy(false);
      setError(
        "Something went wrong. Nothing else was deleted. Try again.",
      );
    }
  }

  return (
    <Dialog
      open={open}
      onClose={dismiss}
      title={ACCOUNT_COPY.deleteDialogTitle}
      lead={deleteAccountDialogLead(siteCount, domains)}
      actions={
        <>
          <Button
            variant="secondary"
            size="touch-sm"
            onClick={dismiss}
            disabled={busy}
          >
            {ACCOUNT_COPY.cancel}
          </Button>
          <Button
            variant="destructive"
            size="touch-sm"
            disabled={!matches || busy}
            loading={busy}
            onClick={() => void confirm()}
          >
            {ACCOUNT_COPY.deleteButton}
          </Button>
        </>
      }
    >
      <div className="mt-6">
        <Field label={ACCOUNT_COPY.deleteConfirmEmail}>
          <Input
            recessed
            type="email"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="email"
            spellCheck={false}
          />
        </Field>
        {error ? (
          <p role="alert" className="mt-2 text-xs leading-4 text-error">
            {error}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}