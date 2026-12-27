"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { WrongRecordRow } from "@/lib/domains/check-shared";
import type { DnsRecordRow } from "@/lib/domains/dns-records";
import { DomainDnsCards } from "@/components/sites/domain-dns-cards";
import { DomainWrongRecordsCards } from "@/components/sites/domain-wrong-records-cards";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { Pill } from "@/components/ui/pill";
import { formatExpiryDate } from "@/lib/domains/check-shared";
import { AREA_COPY } from "@/lib/sites/copy";
import { cn } from "@/lib/utils";

export function DomainMobileStepLine({
  step,
  label,
  hidden,
}: {
  step: number;
  label: string;
  hidden?: boolean;
}) {
  if (hidden) return null;
  return (
    <p className="mt-4 text-[13px] leading-5 text-ink-3">
      Step {step} of 3 ·{" "}
      <span className="font-medium text-ink">{label}</span>
    </p>
  );
}

export function DomainMobileStickyBar({
  primary,
  secondary,
}: {
  primary: ReactNode;
  secondary?: ReactNode;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg px-6 py-4 min-[900px]:hidden">
      <div className="mx-auto flex max-w-[880px] flex-col gap-2">
        {primary}
        {secondary}
      </div>
    </div>
  );
}

function DrillRow({
  label,
  value,
  href,
  destructive,
  onClick,
}: {
  label: string;
  value?: ReactNode;
  href?: string;
  destructive?: boolean;
  onClick?: () => void;
}) {
  const className = cn(
    "flex min-h-14 w-full items-center justify-between gap-3 border-b border-line py-3 text-left text-base leading-6",
    destructive ? "text-destructive" : "text-ink",
  );
  const chevron = href || onClick ? (
    <Icon name="chevron-right" size={16} className="shrink-0 text-ink-3" />
  ) : null;
  const inner = (
    <>
      <span
        className={cn(
          "shrink-0 whitespace-nowrap",
          destructive ? "" : "font-normal",
        )}
      >
        {label}
      </span>
      <span className="flex min-w-0 items-center gap-2 text-[15px] text-ink-3">
        {value ? <span className="truncate">{value}</span> : null}
        {chevron}
      </span>
    </>
  );
  if (href) {
    return (
      <Link href={href} className={className}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" className={className} onClick={onClick}>
      {inner}
    </button>
  );
}

export function DomainMobileAdd({
  input,
  onInput,
  domainsAvailable,
  pending,
  reloadNotice,
  expiredHostname,
  fieldErrorMessage,
  showInUse,
  onContinue,
  onCancel,
}: {
  input: string;
  onInput: (value: string) => void;
  domainsAvailable: boolean;
  pending: boolean;
  reloadNotice: boolean;
  expiredHostname?: string | null;
  fieldErrorMessage?: string;
  showInUse: boolean;
  onContinue: () => void;
  onCancel: () => void;
}) {
  return (
  <>
      <div className="pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] min-[900px]:hidden">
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
        {!domainsAvailable ? (
          <p className="text-sm leading-5 text-ink-2">
            {AREA_COPY.domainNotConfigured}
          </p>
        ) : null}
        <div className="mt-6">
          <Field
            label={AREA_COPY.domainFieldLabel}
            hint={!fieldErrorMessage ? AREA_COPY.domainFieldHint : undefined}
            error={fieldErrorMessage}
          >
            <Input
              recessed
              size="touch"
              value={input}
              onChange={(event) => onInput(event.target.value)}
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
      </div>
      <DomainMobileStickyBar
        primary={
          <Button
            type="button"
            size="touch"
            className="w-full"
            onClick={onContinue}
            disabled={
              !domainsAvailable || pending || reloadNotice || !input.trim()
            }
            loading={pending}
          >
            Continue
          </Button>
        }
        secondary={
          <Button
            type="button"
            variant="secondary"
            size="touch"
            className="w-full"
            onClick={onCancel}
            disabled={pending || reloadNotice}
          >
            Cancel
          </Button>
        }
      />
    </>
  );
}

export function DomainMobileDns({
  records,
  pending,
  settingsHref,
  onDnsAdded,
}: {
  records: DnsRecordRow[];
  pending: boolean;
  settingsHref: string;
  onDnsAdded: () => void;
}) {
  return (
    <>
      <div className="pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] min-[900px]:hidden">
        <DomainDnsCards records={records} />
      </div>
      <DomainMobileStickyBar
        primary={
          <Button
            type="button"
            size="touch"
            className="w-full"
            onClick={onDnsAdded}
            disabled={pending}
            loading={pending}
          >
            {AREA_COPY.domainDnsAdded}
          </Button>
        }
        secondary={
          <Button
            type="button"
            variant="secondary"
            size="touch"
            className="w-full"
            href={settingsHref}
          >
            {AREA_COPY.domainDnsLater}
          </Button>
        }
      />
    </>
  );
}

export function DomainMobileCheck({
  siteId,
  checkDomainState,
  siteName,
  siteStatus,
  studioloUrl,
  passwordOn,
  checkMessage,
  wrongRecords,
  createdAt,
  pending,
  onCheckAgain,
  onViewDns,
  onRemove,
  onChange,
}: {
  siteId: string;
  checkDomainState: {
    hostname: string;
    status: "pending" | "connected" | "error";
    createdAt?: string;
    errorCode?: string | null;
    errorMessage?: string | null;
  };
  siteName: string;
  siteStatus: "live" | "draft";
  studioloUrl: string;
  passwordOn: boolean;
  checkMessage: string | null;
  wrongRecords: WrongRecordRow[];
  createdAt?: string;
  pending: boolean;
  onCheckAgain: () => void;
  onViewDns: () => void;
  onRemove: () => void;
  onChange: () => void;
}) {
  const connected = checkDomainState.status === "connected";
  const error = checkDomainState.status === "error";
  const pendingStatus = checkDomainState.status === "pending";

  const pillLine =
    connected
      ? AREA_COPY.domainConnectedHttps
      : error
        ? AREA_COPY.domainNotConnectedLead
        : checkMessage ?? AREA_COPY.domainPendingLooking;

  const body =
    connected
      ? AREA_COPY.domainConnectedBody(
          siteName,
          checkDomainState.hostname,
          passwordOn,
          siteStatus,
        )
      : error
        ? AREA_COPY.domainErrorBody(
            checkDomainState.hostname,
            studioloUrl,
            siteStatus,
          )
        : AREA_COPY.domainPendingBody(studioloUrl, siteStatus);

  return (
    <>
      <div className="pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] min-[900px]:hidden">
        <div className="flex flex-col gap-2">
          <Pill
            icon={
              connected
                ? "check-circle"
                : error
                  ? "alert"
                  : "spinner"
            }
            tone={error ? "error" : "default"}
          >
            {AREA_COPY.status[checkDomainState.status]}
          </Pill>
          <p className="text-base leading-6 text-ink">{pillLine}</p>
        </div>
        <p className="mt-4 text-sm leading-5 text-ink-2">{body}</p>
        {createdAt && !connected ? (
          <p className="mt-2 text-xs leading-4 text-ink-3">
            {AREA_COPY.domainExpiryLine(formatExpiryDate(createdAt))}
          </p>
        ) : null}
        {error &&
        checkDomainState.errorCode === "wrong_records" &&
        wrongRecords.length ? (
          <DomainWrongRecordsCards rows={wrongRecords} />
        ) : null}
        {connected ? (
          <div className="mt-8 border-t border-line">
            <DrillRow
              label={AREA_COPY.domainChange}
              onClick={onChange}
            />
            <DrillRow
              label={AREA_COPY.domainRemove}
              destructive
              onClick={onRemove}
            />
          </div>
        ) : pendingStatus ? (
          <button
            type="button"
            className="mt-8 flex min-h-14 w-full items-center text-left text-base leading-6 text-destructive"
            onClick={onRemove}
          >
            {AREA_COPY.domainRemove}
          </button>
        ) : (
          <div className="mt-8 border-t border-line">
            <button
              type="button"
              className="flex min-h-14 w-full items-center text-left text-base leading-6 text-destructive"
              onClick={onRemove}
            >
              {AREA_COPY.domainRemove}
            </button>
          </div>
        )}
      </div>
      {!connected ? (
        <DomainMobileStickyBar
          primary={
            <Button
              type="button"
              size="touch"
              className="w-full"
              onClick={onCheckAgain}
              disabled={pending}
              loading={pending}
            >
              {AREA_COPY.domainCheckAgain}
            </Button>
          }
          secondary={
            <Button
              type="button"
              variant="secondary"
              size="touch"
              className="w-full"
              onClick={onViewDns}
            >
              {AREA_COPY.domainViewDns}
            </Button>
          }
        />
      ) : (
        <DomainMobileStickyBar
          primary={
            <Button
              type="button"
              size="touch"
              className="w-full"
              href={`/sites/${siteId}/settings`}
            >
              {AREA_COPY.domainBackToSettings}
            </Button>
          }
          secondary={
            siteStatus === "live" ? (
              <Button
                type="button"
                variant="secondary"
                size="touch"
                className="w-full"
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
            ) : undefined
          }
        />
      )}
    </>
  );
}