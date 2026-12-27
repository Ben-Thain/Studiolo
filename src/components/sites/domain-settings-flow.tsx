"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  commitSavedDomainInput,
  handleDomainServerActionError,
  readSavedDomainInput,
} from "@/lib/domains/domain-action-client";
import {
  addDomain,
  cancelPendingDomain,
  checkDomain,
  changeDomain,
  removeDomain,
} from "@/app/(app)/sites/[siteId]/actions/domain";
import {
  formatExpiryDate,
  type WrongRecordRow,
} from "@/lib/domains/check-shared";
import { DomainDnsTable } from "@/components/sites/domain-dns-table";
import { DomainWrongRecordsTable } from "@/components/sites/domain-wrong-records-table";
import { useDomainCheckPolling } from "@/components/sites/use-domain-check-polling";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Pill } from "@/components/ui/pill";
import { Stepper } from "@/components/ui/stepper";
import { Dialog } from "@/components/ui/dialog";
import type { DnsRecordRow } from "@/lib/domains/dns-records";
import {
  DomainMobileAdd,
  DomainMobileCheck,
  DomainMobileDns,
  DomainMobileStepLine,
} from "@/components/sites/domain-mobile";
import { AREA_COPY } from "@/lib/sites/copy";

export type DomainFlowState = {
  hostname: string;
  status: "pending" | "connected" | "error";
  records: DnsRecordRow[];
  createdAt?: string;
  connectedAt?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
} | null;

type FlowStep = "add" | "dns" | "check";

export function DomainSettingsFlow({
  siteId,
  domainsAvailable,
  domain,
  siteName,
  siteStatus,
  studioloUrl,
  passwordOn,
  expiredHostname,
  wrongRecords: initialWrongRecords = [],
}: {
  siteId: string;
  domainsAvailable: boolean;
  domain: DomainFlowState;
  siteName: string;
  siteStatus: "live" | "draft";
  studioloUrl: string;
  passwordOn: boolean;
  expiredHostname?: string | null;
  wrongRecords?: WrongRecordRow[];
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
  const [flowStep, setFlowStep] = useState<FlowStep>(
    domain?.hostname ? "check" : "add",
  );
  const [viewDns, setViewDns] = useState(false);
  const [checkMessage, setCheckMessage] = useState<string | null>(null);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [changeOpen, setChangeOpen] = useState(false);
  const [pendingDns, setPendingDns] = useState<{
    hostname: string;
    records: DnsRecordRow[];
  } | null>(null);
  const [clientWrongRecords, setClientWrongRecords] = useState<
    WrongRecordRow[] | null
  >(null);
  const wrongRecords = clientWrongRecords ?? initialWrongRecords;
  const [pollGeneration, setPollGeneration] = useState(0);

  const showDns = flowStep === "dns" || (flowStep === "check" && viewDns);
  const checkDomainState =
    domain ??
    (pendingDns
      ? {
          hostname: pendingDns.hostname,
          status: "pending" as const,
          records: pendingDns.records,
        }
      : null);
  const showCheck = flowStep === "check" && !viewDns && checkDomainState;

  useDomainCheckPolling({
    enabled: Boolean(showCheck && checkDomainState?.status === "pending"),
    resetKey: pollGeneration,
    onPoll: () => runCheck(),
  });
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
  const showAdd = flowStep === "add" && !domain?.hostname;

  useEffect(() => {
    const restored = readSavedDomainInput(siteId);
    if (!restored) return;
    const id = window.requestAnimationFrame(() => {
      setInput(restored);
      commitSavedDomainInput(siteId);
    });
    return () => window.cancelAnimationFrame(id);
  }, [siteId]);

  const steps = [
    {
      label: AREA_COPY.domainStepDomain,
      state: flowStep === "add" ? ("current" as const) : ("done" as const),
    },
    {
      label: AREA_COPY.domainStepDns,
      state:
        flowStep === "dns"
          ? ("current" as const)
          : flowStep === "check"
            ? ("done" as const)
            : ("upcoming" as const),
    },
    {
      label: AREA_COPY.domainStepCheck,
      state:
        domain?.status === "connected"
          ? ("done" as const)
          : flowStep === "check"
            ? ("current" as const)
            : ("upcoming" as const),
    },
  ];

  async function runCheck() {
    try {
      const result = await checkDomain(siteId);
      if (!result.ok) {
        if (result.code === "rate_limited") {
          setCheckMessage(AREA_COPY.domainCheckRateLimited);
        }
        return;
      }
      setCheckMessage(result.message ?? null);
      if (result.wrongRecords?.length) {
        setClientWrongRecords(result.wrongRecords);
      } else if (result.status !== "error") {
        setClientWrongRecords(null);
      }
      router.refresh();
    } catch (error) {
      handleDomainServerActionError(
        siteId,
        error,
        input,
        () => setReloadNotice(true),
        () => setClientError("failed"),
      );
    }
  }

  function onDnsAdded() {
    setFlowStep("check");
    setViewDns(false);
    setPollGeneration((value) => value + 1);
    startTransition(() => {
      void runCheck();
    });
  }

  function onCheckAgain() {
    setPollGeneration((value) => value + 1);
    startTransition(() => {
      void runCheck();
    });
  }

  function onContinue() {
    setClientError(null);
    setReloadNotice(false);
    startTransition(async () => {
      try {
        const result = await addDomain(siteId, input);
        if (result.ok) {
          setPendingDns({ hostname: result.hostname, records: result.records });
          setFlowStep("dns");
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
      try {
        await cancelPendingDomain(siteId);
        setPendingDns(null);
        setInput("");
        router.refresh();
        router.push(`/sites/${siteId}/settings`);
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

  const activeHostname = pendingDns?.hostname ?? domain?.hostname ?? "";
  const pageLead = showDns
    ? AREA_COPY.domainDnsLead(activeHostname)
    : showCheck && activeHostname
      ? activeHostname
      : showAdd
        ? AREA_COPY.domainLead
        : null;

  const mobileStep =
    showAdd && !showDns
      ? { n: 1, label: AREA_COPY.domainStepDomain }
      : showDns
        ? { n: 2, label: AREA_COPY.domainStepDns }
        : showCheck && checkDomainState?.status !== "connected"
          ? { n: 3, label: AREA_COPY.domainStepCheck }
          : null;

  return (
    <>
      <div className="min-[900px]:hidden">
        <h1 className="text-[28px] leading-9 font-medium text-ink">
          {AREA_COPY.domainTitle}
        </h1>
        {pageLead ? (
          <p className="mt-2 text-base leading-6 text-ink-3">{pageLead}</p>
        ) : null}
        <DomainMobileStepLine
          step={mobileStep?.n ?? 1}
          label={mobileStep?.label ?? ""}
          hidden={!mobileStep}
        />
        {showAdd ? (
          <DomainMobileAdd
            input={input}
            onInput={setInput}
            domainsAvailable={domainsAvailable}
            pending={pending}
            reloadNotice={reloadNotice}
            expiredHostname={expiredHostname}
            fieldErrorMessage={fieldErrorMessage}
            showInUse={showInUse}
            onContinue={() => void onContinue()}
            onCancel={onCancelAdd}
          />
        ) : null}
        {showDns && (pendingDns || domain) ? (
          <DomainMobileDns
            records={pendingDns?.records ?? domain?.records ?? []}
            pending={pending}
            settingsHref={`/sites/${siteId}/settings`}
            onDnsAdded={onDnsAdded}
          />
        ) : null}
        {showCheck && checkDomainState ? (
          <DomainMobileCheck
            siteId={siteId}
            checkDomainState={checkDomainState}
            siteName={siteName}
            siteStatus={siteStatus}
            studioloUrl={studioloUrl}
            passwordOn={passwordOn}
            checkMessage={checkMessage}
            wrongRecords={wrongRecords}
            createdAt={checkDomainState.createdAt}
            pending={pending}
            onCheckAgain={onCheckAgain}
            onViewDns={() => setViewDns(true)}
            onRemove={() => setRemoveOpen(true)}
            onChange={() => setChangeOpen(true)}
          />
        ) : null}
      </div>

      <div className="hidden min-[900px]:block">
      {pageLead ? (
        <p className="text-sm leading-5 text-ink-3">{pageLead}</p>
      ) : null}
      <div className={pageLead ? "mt-6" : undefined}>
        <Stepper steps={steps} />
      </div>

      {showAdd ? (
        <div className="mt-8">
          {expiredHostname ? (
            <p className="mb-4 text-sm leading-5 text-ink-2">
              {AREA_COPY.domainExpiredNotice(expiredHostname)}
            </p>
          ) : null}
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
                recessed
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="example.com"
                disabled={!domainsAvailable || pending || reloadNotice}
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
              disabled={
                !domainsAvailable || pending || reloadNotice || !input.trim()
              }
            >
              Continue
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={onCancelAdd}
              disabled={pending || reloadNotice}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {showDns && (pendingDns || domain) ? (
        <div className="mt-8">
          <DomainDnsTable
            records={pendingDns?.records ?? domain?.records ?? []}
          />
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Button type="button" onClick={onDnsAdded} disabled={pending}>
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

      {showCheck && checkDomainState ? (
        <div className="mt-8">
          <div className="flex flex-wrap items-center gap-2">
            <Pill
              icon={
                checkDomainState.status === "connected"
                  ? "check-circle"
                  : checkDomainState.status === "error"
                    ? "alert"
                    : "spinner"
              }
              tone={checkDomainState.status === "error" ? "error" : "default"}
            >
              {AREA_COPY.status[checkDomainState.status]}
            </Pill>
            <span className="text-sm leading-5 text-ink">
              {checkDomainState.status === "connected"
                ? AREA_COPY.domainConnectedHttps
                : checkDomainState.status === "error"
                  ? (checkDomainState.errorMessage ??
                    AREA_COPY.domainNotConnectedLead)
                  : (checkMessage ?? AREA_COPY.domainPendingLooking)}
            </span>
          </div>
          <p className="mt-4 text-sm leading-5 text-ink-2">
            {checkDomainState.status === "connected"
              ? AREA_COPY.domainConnectedBody(
                  siteName,
                  checkDomainState.hostname,
                  passwordOn,
                  siteStatus,
                )
              : checkDomainState.status === "error"
                ? AREA_COPY.domainErrorBody(
                    checkDomainState.hostname,
                    studioloUrl,
                    siteStatus,
                  )
                : AREA_COPY.domainPendingBody(studioloUrl, siteStatus)}
          </p>
          {checkDomainState.createdAt && !checkDomainState.connectedAt ? (
            <p className="mt-2 text-xs leading-4 text-ink-3">
              {AREA_COPY.domainExpiryLine(
                formatExpiryDate(checkDomainState.createdAt),
              )}
            </p>
          ) : null}
          {checkMessage && checkDomainState.status !== "pending" ? (
            <p className="mt-2 text-sm leading-5 text-ink-2">{checkMessage}</p>
          ) : null}
          {checkDomainState.status === "error" &&
          checkDomainState.errorCode === "wrong_records" &&
          wrongRecords.length ? (
            <DomainWrongRecordsTable rows={wrongRecords} />
          ) : null}
          <div className="mt-8 flex flex-wrap gap-3">
            {checkDomainState.status === "connected" ? (
              <>
                <Button type="button" href={`/sites/${siteId}/settings`}>
                  {AREA_COPY.domainBackToSettings}
                </Button>
                {siteStatus === "live" ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      window.open(
                        `https://${checkDomainState.hostname}`,
                        "_blank",
                        "noopener,noreferrer",
                      )
                    }
                  >
                    {AREA_COPY.domainViewLive}
                  </Button>
                ) : null}
              </>
            ) : (
              <>
                <Button type="button" onClick={onCheckAgain} disabled={pending}>
                  {AREA_COPY.domainCheckAgain}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setViewDns(true)}
                >
                  {AREA_COPY.domainViewDns}
                </Button>
              </>
            )}
          </div>
          <hr className="my-8 border-line" />
          <div className="flex flex-wrap gap-4">
            {checkDomainState.status === "connected" ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setChangeOpen(true)}
              >
                {AREA_COPY.domainChange}
              </Button>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              className="text-error"
              onClick={() => setRemoveOpen(true)}
            >
              {AREA_COPY.domainRemove}
            </Button>
          </div>
        </div>
      ) : null}
      </div>

      <Dialog
        open={removeOpen}
        onClose={() => setRemoveOpen(false)}
        title={`Remove ${activeHostname}?`}
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setRemoveOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                startTransition(async () => {
                  try {
                    await removeDomain(siteId);
                    setRemoveOpen(false);
                    router.push(`/sites/${siteId}/settings`);
                    router.refresh();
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
              }}
            >
              {AREA_COPY.domainRemove}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-5 text-ink-2">
          {AREA_COPY.domainRemoveBody(studioloUrl)}
        </p>
      </Dialog>

      <Dialog
        open={changeOpen}
        onClose={() => setChangeOpen(false)}
        title="Change domain?"
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setChangeOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                startTransition(async () => {
                  try {
                    await changeDomain(siteId);
                    setChangeOpen(false);
                    setFlowStep("add");
                    router.refresh();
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
              }}
            >
              {AREA_COPY.domainChange}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-5 text-ink-2">
          {AREA_COPY.domainChangeBody(activeHostname, studioloUrl)}
        </p>
      </Dialog>
    </>
  );
}
