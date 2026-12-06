"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  handleDomainServerActionError,
  readSavedDomainInput,
} from "@/lib/domains/domain-action-client";
import {
  addDomain,
  cancelPendingDomain,
} from "@/app/(app)/sites/[siteId]/actions/domain";
import { DomainDnsTable } from "@/components/sites/domain-dns-table";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Stepper } from "@/components/ui/stepper";
import type { DnsRecordRow } from "@/lib/domains/dns-records";
import { AREA_COPY } from "@/lib/sites/copy";

export type DomainFlowState = {
  hostname: string;
  status: "pending" | "connected" | "error";
  records: DnsRecordRow[];
} | null;

export function DomainSettingsFlow({
  siteId,
  domainsAvailable,
  domain,
}: {
  siteId: string;
  domainsAvailable: boolean;
  domain: DomainFlowState;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [input, setInput] = useState("");
  const [reloadNotice, setReloadNotice] = useState(false);
  const [clientError, setClientError] = useState<
    | "invalid"
    | "in_use"
    | "not_configured"
    | "rate_limited"
    | "failed"
    | "already_has_domain"
    | null
  >(null);
  const [pendingDns, setPendingDns] = useState<{
    hostname: string;
    records: DnsRecordRow[];
  } | null>(
    domain?.status === "pending"
      ? { hostname: domain.hostname, records: domain.records }
      : null,
  );

  const showDns = pendingDns !== null;
  const fieldErrorMessage =
    clientError === "invalid"
      ? AREA_COPY.domainInvalid
      : clientError === "in_use"
        ? AREA_COPY.domainInUse
        : clientError === "rate_limited"
          ? AREA_COPY.domainRateLimited
          : clientError === "failed"
            ? AREA_COPY.domainAddFailed
            : clientError === "already_has_domain"
              ? AREA_COPY.domainAlreadyHas
              : undefined;
  const showInUse = clientError === "in_use";
  const showAdd = !showDns && !domain?.hostname;

  useEffect(() => {
    const restored = readSavedDomainInput(siteId);
    if (restored) setInput(restored);
  }, [siteId]);

  const steps = [
    {
      label: AREA_COPY.domainStepDomain,
      state: showDns ? ("done" as const) : ("current" as const),
    },
    {
      label: AREA_COPY.domainStepDns,
      state: showDns ? ("current" as const) : ("upcoming" as const),
    },
    {
      label: AREA_COPY.domainStepCheck,
      state: "upcoming" as const,
    },
  ];

  function onContinue() {
    setClientError(null);
    setReloadNotice(false);
    startTransition(async () => {
      try {
        const result = await addDomain(siteId, input);
        if (result.ok) {
          setPendingDns({ hostname: result.hostname, records: result.records });
          router.refresh();
          return;
        }
        if (result.code === "invalid") setClientError("invalid");
        else if (result.code === "in_use") setClientError("in_use");
        else if (result.code === "not_configured")
          setClientError("not_configured");
        else if (result.code === "rate_limited") setClientError("rate_limited");
        else if (result.code === "already_has_domain") {
          setClientError("already_has_domain");
        } else if (result.code === "failed") setClientError("failed");
      } catch (error) {
        handleDomainServerActionError(
          siteId,
          error,
          input,
          () => setReloadNotice(true),
          () => setClientError("failed"),
        );
      }
    });
  }

  function onCancelAdd() {
    router.push(`/sites/${siteId}/settings`);
  }

  function onCancelPending() {
    startTransition(async () => {
      await cancelPendingDomain(siteId);
      setPendingDns(null);
      setInput("");
      router.refresh();
      router.push(`/sites/${siteId}/settings`);
    });
  }

  const connectedLine =
    domain && domain.status !== "pending"
      ? `${domain.hostname} · ${
          AREA_COPY.status[domain.status as keyof typeof AREA_COPY.status] ??
          domain.status
        }`
      : null;

  const pageLead =
    showDns && pendingDns
      ? AREA_COPY.domainDnsLead(pendingDns.hostname)
      : showAdd
        ? AREA_COPY.domainLead
        : null;

  return (
    <div>
      {pageLead ? (
        <p className="text-sm leading-5 text-ink-3">{pageLead}</p>
      ) : null}
      <div className={pageLead ? "mt-6" : undefined}>
        <Stepper steps={steps} />
      </div>
      {connectedLine && !showDns ? (
        <p className="mt-6 text-sm leading-5 text-ink">{connectedLine}</p>
      ) : null}

      {showAdd ? (
        <div className="mt-8">
          {reloadNotice ? (
            <p className="text-sm leading-5 text-ink-2">
              {AREA_COPY.domainReloading}
            </p>
          ) : null}
          {!domainsAvailable || clientError === "not_configured" ? (
            <p className="text-sm leading-5 text-ink-2">
              {AREA_COPY.domainNotConfigured}
            </p>
          ) : null}
          <div className="mt-6 w-full max-w-[480px]">
            <Field
              label={AREA_COPY.domainFieldLabel}
              hint={!fieldErrorMessage ? AREA_COPY.domainFieldHint : undefined}
              error={fieldErrorMessage}
            >
              <Input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="example.com"
                disabled={!domainsAvailable || pending}
              />
            </Field>
            {showInUse ? (
              <p className="mt-1 text-xs leading-4 text-ink-3">
                {AREA_COPY.domainInUseHint}
              </p>
            ) : null}
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button
              type="button"
              onClick={onContinue}
              disabled={!domainsAvailable || pending || !input.trim()}
            >
              Continue
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={onCancelAdd}
              disabled={pending}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {showDns && pendingDns ? (
        <div className="mt-8">
          <DomainDnsTable records={pendingDns.records} />
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Button
              type="button"
              onClick={() => router.refresh()}
              disabled={pending}
            >
              {AREA_COPY.domainDnsAdded}
            </Button>
            <Button
              type="button"
              variant="secondary"
              href={`/sites/${siteId}/settings`}
            >
              {AREA_COPY.domainDnsLater}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={onCancelPending}
              disabled={pending}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
