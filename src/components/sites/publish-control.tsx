"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { publishSite } from "@/app/(app)/sites/[siteId]/actions/publish";
import {
  setSitePassword,
  setSitePasswordEnabled,
} from "@/app/(app)/sites/[siteId]/actions/settings";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CopyField } from "@/components/ui/copy-field";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { InlineError } from "@/components/ui/feedback";
import { Popover, PopoverRow, PopoverSection } from "@/components/ui/popover";
import { Sheet } from "@/components/ui/sheet";
import { Toggle } from "@/components/ui/toggle";
import { formatPublishAt } from "@/lib/dates";
import {
  AREA_COPY,
  CLIENT_COPY,
  PUBLISH_COPY,
  SITES_COPY,
} from "@/lib/sites/copy";
import type { SiteDomain } from "@/lib/addresses";
import { ClientLinksManager } from "./client-links-manager";
import { flushEditorSave } from "./editor-flush";

export type PublishSiteProps = {
  id: string;
  name: string;
  status: "live" | "draft";
  passwordOn: boolean;
  address: string;
  url: string;
  studioloAddress: string;
  domain: SiteDomain;
  lastPublishedAt: string | null;
  clientLinks: import("./client-links-manager").ClientLinkListRow[];
};

function domainLabel(domain: SiteDomain) {
  if (!domain) return AREA_COPY.noDomain;
  if (domain.status === "connected") {
    return (
      <span className="inline-flex items-center gap-1 text-ink">
        <Icon name="check" size={16} className="text-ink-2" />
        {AREA_COPY.status.connected}
      </span>
    );
  }
  if (domain.status === "pending") return AREA_COPY.status.pending;
  if (domain.status === "error") return AREA_COPY.status.error;
  return AREA_COPY.notConnected;
}

async function copyUrl(url: string) {
  const write = navigator.clipboard.writeText(url);
  try {
    await Promise.race([
      write,
      new Promise((_, reject) => {
        window.setTimeout(() => reject(new Error("clipboard timeout")), 300);
      }),
    ]);
  } catch {
    const area = document.createElement("textarea");
    area.value = url;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
}

function LiveActions({ url, tall }: { url: string; tall: boolean }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const size = tall ? "touch" : "desktop";
  return (
    <div className="grid grid-cols-2 gap-2 p-4">
      <Button
        type="button"
        size={size}
        className="w-full"
        onClick={() => {
          setCopied(true);
          void copyUrl(url);
        }}
      >
        <Icon name={copied ? "check" : "copy"} size={16} />
        {copied ? "Copied" : SITES_COPY.copyLink}
      </Button>
      <a
        href={url}
        target="_blank"
        rel="noopener"
        data-variant="secondary"
        className={cn(
          "inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-control border border-line bg-bg font-medium whitespace-nowrap text-ink hover:bg-fill-hover active:bg-fill-selected",
          tall ? "h-12 px-4 text-base" : "h-8 px-3 text-sm",
        )}
      >
        <Icon name="external" size={16} />
        {SITES_COPY.viewLive}
      </a>
    </div>
  );
}

function PublishBody({
  site,
  passwordOn,
  onPasswordOn,
  busy,
  error,
  liveFlash,
  onPublish,
  placement,
}: {
  site: PublishSiteProps;
  passwordOn: boolean;
  onPasswordOn: (enabled: boolean) => void;
  busy: boolean;
  error: string | null;
  liveFlash: boolean;
  onPublish: () => void;
  placement: "popover" | "sheet";
}) {
  const sub = site.lastPublishedAt
    ? PUBLISH_COPY.lastPublished(
        formatPublishAt(new Date(site.lastPublishedAt)),
      )
    : PUBLISH_COPY.neverPublished(site.studioloAddress);
  const host = site.address;
  const sheet = placement === "sheet";

  if (liveFlash) {
    return (
      <>
        <PopoverSection>
          <p className="inline-flex items-center gap-2 text-sm leading-5 font-medium text-ink">
            <Icon
              name="check-circle"
              size={16}
              className="shrink-0 text-ink-2"
            />
            {PUBLISH_COPY.siteIsLive(site.name)}
          </p>
          <p className="mt-1 text-xs leading-4 text-ink-3">
            {PUBLISH_COPY.publishedJustNow}
            {passwordOn ? PUBLISH_COPY.passwordOnSuffix : ""}
          </p>
          <p className="mt-2 inline-flex items-center gap-2 text-xs leading-4 text-ink-3">
            <Icon name="globe" size={16} className="shrink-0 text-ink-2" />
            {PUBLISH_COPY.liveAt(host)}
          </p>
        </PopoverSection>
        <LiveActions url={site.url} tall={sheet} />
        <ClientLinksManager
          siteId={site.id}
          siteName={site.name}
          siteLive
          links={site.clientLinks}
          trigger="publish"
          makeLinkHint={sheet ? CLIENT_COPY.makeLinkHintPhone : undefined}
        />
      </>
    );
  }

  return (
    <>
      {sheet ? null : (
        <PopoverSection>
          <p className="text-sm leading-5 font-medium text-ink">
            {PUBLISH_COPY.title(site.name)}
          </p>
          <p className="mt-1 text-xs leading-4 text-ink-3">{sub}</p>
        </PopoverSection>
      )}
      <PopoverSection>
        <Field label="Live at">
          <CopyField
            value={host}
            size={sheet ? "touch" : "desktop"}
            label="Live at"
          />
        </Field>
        <PopoverRow
          label={PUBLISH_COPY.domain}
          className={sheet ? "h-14" : undefined}
          labelClassName={sheet ? "text-base leading-6 text-ink" : undefined}
        >
          <Link
            href={`/sites/${site.id}/settings/domain`}
            data-publish-row="domain"
            className="text-ink hover:text-ink-hover"
          >
            {domainLabel(site.domain)}
          </Link>
        </PopoverRow>
        {sheet ? null : (
          <PopoverRow label={AREA_COPY.studioloAddress}>
            <span className="tabular whitespace-nowrap">
              {site.studioloAddress}
            </span>
          </PopoverRow>
        )}
      </PopoverSection>
      <PopoverSection>
        <div
          data-publish-row="password"
          className={cn(
            "flex items-center justify-between",
            sheet ? "h-14" : "h-10",
          )}
        >
          <span
            className={
              sheet
                ? "text-base leading-6 font-medium text-ink"
                : "text-xs leading-4 font-medium text-ink-2"
            }
          >
            {AREA_COPY.password}
          </span>
          <span className="inline-flex items-center gap-2 text-sm text-ink">
            {passwordOn ? AREA_COPY.passwordOn : AREA_COPY.passwordOff}
            <Toggle
              checked={passwordOn}
              onChange={onPasswordOn}
              label={AREA_COPY.password}
              size={sheet ? "touch" : "desktop"}
            />
          </span>
        </div>
        <p className="mt-1 text-xs leading-4 text-ink-3">
          {PUBLISH_COPY.passwordHint}
        </p>
      </PopoverSection>
      {site.status === "live" ? (
        <ClientLinksManager
          siteId={site.id}
          siteName={site.name}
          siteLive
          links={site.clientLinks}
          trigger="publish"
          makeLinkHint={sheet ? CLIENT_COPY.makeLinkHintPhone : undefined}
        />
      ) : null}
      {error ? (
        <div className="px-4 pb-2">
          <InlineError onRetry={() => void onPublish()}>{error}</InlineError>
        </div>
      ) : null}
      <div className="p-4">
        <Button
          size={sheet ? "touch" : "lg"}
          className="w-full"
          loading={busy}
          onClick={onPublish}
        >
          {SITES_COPY.publish}
        </Button>
      </div>
    </>
  );
}

export function PublishControl({
  site,
  size,
  placement,
  tone = "primary",
}: {
  site: PublishSiteProps;
  size: "sm" | "nav";
  placement: "popover" | "sheet";
  /** Editor: solid black. Other site pages: outlined (12b). */
  tone?: "primary" | "outlined";
}) {
  const triggerVariant = tone === "outlined" ? "secondary" : "primary";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [passwordOverride, setPasswordOverride] = useState<boolean | null>(
    null,
  );
  const passwordOn = passwordOverride ?? site.passwordOn;
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwordDraft, setPasswordDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveFlash, setLiveFlash] = useState(false);
  const desktopTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);
  const passwordId = useId();

  const runPublish = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      await flushEditorSave();
    } catch {
      setError(PUBLISH_COPY.saveFailed);
      setBusy(false);
      return;
    }
    const result = await publishSite(site.id);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setLiveFlash(true);
    router.refresh();
  }, [router, site.id]);

  const togglePassword = useCallback(
    async (enabled: boolean) => {
      if (enabled) {
        setPasswordOpen(true);
        return;
      }
      setBusy(true);
      const result = await setSitePasswordEnabled(site.id, false);
      setBusy(false);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setPasswordOverride(false);
      router.refresh();
    },
    [router, site.id],
  );

  async function confirmPassword() {
    setBusy(true);
    const result = await setSitePassword(site.id, passwordDraft);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setPasswordOpen(false);
    setPasswordDraft("");
    setPasswordOverride(true);
    router.refresh();
  }

  useEffect(() => {
    const onOpen = (event: Event) => {
      const mode = (event as CustomEvent<"popover" | "sheet">).detail;
      if (mode !== placement) return;
      setLiveFlash(false);
      if (mode === "popover") setOpen(true);
      else setSheetOpen(true);
    };
    window.addEventListener("studiolo-open-publish", onOpen);
    return () => window.removeEventListener("studiolo-open-publish", onOpen);
  }, [placement]);

  const panel = (
    <PublishBody
      site={site}
      passwordOn={passwordOn}
      onPasswordOn={(enabled) => void togglePassword(enabled)}
      busy={busy}
      error={error}
      liveFlash={liveFlash}
      onPublish={() => void runPublish()}
      placement={placement}
    />
  );

  return (
    <>
      {placement === "sheet" ? (
        <>
          <Button
            ref={mobileTriggerRef}
            variant={triggerVariant}
            size={size}
            chevron
            onClick={() => {
              setLiveFlash(false);
              setSheetOpen(true);
            }}
          >
            {SITES_COPY.publish}
          </Button>
          <Sheet
            open={sheetOpen}
            initialFocus="title"
            onClose={() => {
              setSheetOpen(false);
              setLiveFlash(false);
              mobileTriggerRef.current?.focus();
            }}
            title={PUBLISH_COPY.title(site.name)}
            meta={
              site.lastPublishedAt
                ? `Last published ${formatPublishAt(new Date(site.lastPublishedAt))}`
                : PUBLISH_COPY.neverPublished(site.studioloAddress)
            }
          >
            {panel}
          </Sheet>
        </>
      ) : (
        <Popover
          open={open}
          onClose={() => {
            setOpen(false);
            setLiveFlash(false);
            desktopTriggerRef.current?.focus();
          }}
          align="end"
          label={PUBLISH_COPY.title(site.name)}
          trigger={
            <Button
              ref={desktopTriggerRef}
              variant={triggerVariant}
              size={size}
              chevron
              onClick={() => {
                setLiveFlash(false);
                setOpen((value) => !value);
              }}
              aria-expanded={open}
            >
              {SITES_COPY.publish}
            </Button>
          }
        >
          {panel}
        </Popover>
      )}
      <Dialog
        open={passwordOpen}
        onClose={() => setPasswordOpen(false)}
        title={AREA_COPY.setPassword}
        lead={AREA_COPY.setPasswordLead}
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setPasswordOpen(false)}
            >
              {SITES_COPY.cancel}
            </Button>
            <Button
              type="button"
              size="sm"
              loading={busy}
              onClick={() => void confirmPassword()}
            >
              {AREA_COPY.turnOn}
            </Button>
          </>
        }
      >
        <div className="mt-6">
          <Field label={AREA_COPY.passwordField}>
            <Input
              id={passwordId}
              type="password"
              value={passwordDraft}
              onChange={(event) => setPasswordDraft(event.target.value)}
            />
          </Field>
        </div>
      </Dialog>
    </>
  );
}
