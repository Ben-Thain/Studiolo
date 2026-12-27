"use client";

import Link from "next/link";
import type { ReactNode, RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, LockedInput, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { Toggle } from "@/components/ui/toggle";
import { AREA_COPY, SITES_COPY } from "@/lib/sites/copy";
import { cn } from "@/lib/utils";

export type SettingsMobilePanel = null | "password" | "sharing";

function MobileBack({
  label,
  onBack,
}: {
  label: string;
  onBack: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onBack}
      className="mb-4 inline-flex min-h-11 items-center gap-0.5 text-base leading-6 text-ink"
    >
      <Icon name="chevron-left" size={20} aria-hidden />
      {label}
    </button>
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

function StickySave({
  dirty,
  busy,
  onSave,
}: {
  dirty: boolean;
  busy: boolean;
  onSave: () => void;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg px-6 py-4 min-[900px]:hidden">
      <Button
        type="button"
        variant="secondary"
        size="touch"
        className="w-full"
        disabled={!dirty || busy}
        loading={busy}
        onClick={onSave}
      >
        {AREA_COPY.saveChanges}
      </Button>
    </div>
  );
}

export function SettingsMobileHome({
  siteId,
  name,
  setName,
  nameError,
  slug,
  setSlug,
  slugLocked,
  addressParts,
  slugError,
  domainHostname,
  passwordOn,
  dirty,
  busy,
  live,
  setPanel,
  onSave,
  onUnpublish,
  onDelete,
}: {
  siteId: string;
  name: string;
  setName: (v: string) => void;
  nameError: string | null;
  slug: string;
  setSlug: (v: string) => void;
  slugLocked: boolean;
  addressParts: { before: string; after: string };
  slugError: string | null;
  domainHostname: string;
  passwordOn: boolean;
  dirty: boolean;
  busy: boolean;
  live: boolean;
  setPanel: (p: SettingsMobilePanel) => void;
  onSave: () => void;
  onUnpublish: () => void;
  onDelete: () => void;
}) {
  return (
    <>
      <div className="min-[900px]:hidden pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))]">
        <div className="flex flex-col gap-6">
          <Field label={AREA_COPY.siteName} error={nameError ?? undefined}>
            <Input recessed size="touch" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </Field>
          <div className="flex flex-col gap-1">
            <span className="text-[13px] leading-5 font-medium text-ink">
              {AREA_COPY.studioloAddress}
            </span>
            {slugLocked ? (
              <LockedInput
                label={AREA_COPY.studioloAddress}
                value={`${addressParts.before}${slug}${addressParts.after}`}
              />
            ) : (
              <Input
                recessed
                size="touch"
                aria-label={AREA_COPY.studioloAddress}
                value={slug}
                maxLength={40}
                autoCapitalize="none"
                spellCheck={false}
                onChange={(e) => setSlug(e.target.value)}
              />
            )}
            <p className="text-xs leading-4 text-ink-3">
              {slugLocked ? AREA_COPY.lockedAfterPublish : AREA_COPY.locksOnPublish}
            </p>
            {slugError ? (
              <p className="text-xs leading-4 text-error">{slugError}</p>
            ) : null}
          </div>
        </div>

        <div className="mt-6 border-t border-line">
          <DrillRow
            label={AREA_COPY.customDomain}
            value={domainHostname || undefined}
            href={`/sites/${siteId}/settings/domain`}
          />
          <DrillRow
            label={AREA_COPY.password}
            value={passwordOn ? "On" : "Off"}
            onClick={() => setPanel("password")}
          />
          <DrillRow
            label={AREA_COPY.sharing}
            onClick={() => setPanel("sharing")}
          />
          {live ? (
            <DrillRow label={AREA_COPY.unpublish} onClick={onUnpublish} />
          ) : null}
          <DrillRow
            label={SITES_COPY.deleteSite}
            destructive
            onClick={onDelete}
          />
        </div>
      </div>
      <StickySave dirty={dirty} busy={busy} onSave={onSave} />
    </>
  );
}

export function SettingsMobilePassword({
  passwordOn,
  hasPassword,
  password,
  setPassword,
  showPassword,
  passwordError,
  busy,
  onToggle,
  onChangePassword,
  onBack,
}: {
  passwordOn: boolean;
  hasPassword: boolean;
  password: string;
  setPassword: (v: string) => void;
  showPassword: boolean;
  passwordError: string | null;
  busy: boolean;
  onToggle: (on: boolean) => void;
  onChangePassword: () => void;
  onBack: () => void;
}) {
  return (
    <div className="min-[900px]:hidden pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))]">
      <MobileBack label={AREA_COPY.settingsTitle} onBack={onBack} />
      <h2 className="sr-only">{AREA_COPY.password}</h2>
      <div className="flex min-h-14 items-center justify-between gap-4 border-b border-line py-3">
        <span className="text-base leading-6 text-ink">{AREA_COPY.requirePassword}</span>
        <Toggle checked={passwordOn} label={AREA_COPY.requirePassword} onChange={onToggle} />
      </div>
      {passwordOn && hasPassword ? (
        <div className="mt-6 flex flex-col gap-3">
          <Field label={AREA_COPY.passwordField} error={passwordError ?? undefined}>
            <Input recessed size="touch" readOnly type="password" value="••••••••••" />
          </Field>
          <Button type="button" variant="secondary" size="touch" className="w-full" onClick={onChangePassword}>
            {AREA_COPY.change}
          </Button>
        </div>
      ) : null}
      {!hasPassword && passwordOn ? (
        <div className="mt-6 flex flex-col gap-3">
          <Field
            label={AREA_COPY.passwordField}
            hint={AREA_COPY.passwordLength}
            error={passwordError ?? undefined}
          >
            <Input
              recessed
              size="touch"
              type={showPassword ? "text" : "password"}
              value={password}
              autoComplete="new-password"
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <Button type="button" size="touch" className="w-full" loading={busy} onClick={onChangePassword}>
            {AREA_COPY.turnOn}
          </Button>
        </div>
      ) : null}
      <p className="mt-4 text-xs leading-4 text-ink-3">{AREA_COPY.passwordHint}</p>
    </div>
  );
}

export function SettingsMobileSharing({
  seoTitle,
  setSeoTitle,
  titleError,
  seoDescription,
  setSeoDescription,
  descriptionError,
  previewTitle,
  host,
  ogUrl,
  faviconUrl,
  letter,
  ogInput,
  faviconInput,
  dirty,
  busy,
  onSave,
  onBack,
  onClearOg,
  onClearFavicon,
}: {
  seoTitle: string;
  setSeoTitle: (v: string) => void;
  titleError: string | null;
  seoDescription: string;
  setSeoDescription: (v: string) => void;
  descriptionError: string | null;
  previewTitle: string;
  host: string;
  ogUrl: string | null;
  faviconUrl: string | null;
  letter: string;
  ogInput: RefObject<HTMLInputElement | null>;
  faviconInput: RefObject<HTMLInputElement | null>;
  dirty: boolean;
  busy: boolean;
  onSave: () => void;
  onBack: () => void;
  onClearOg: () => void;
  onClearFavicon: () => void;
}) {
  return (
    <>
      <div
        className="min-[900px]:hidden pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))]"
        data-settings-mobile-sharing=""
      >
        <MobileBack label={AREA_COPY.settingsTitle} onBack={onBack} />
        <div className="flex flex-col gap-4">
          <Field label={AREA_COPY.seoTitle} error={titleError ?? undefined}>
            <Input recessed size="touch" value={seoTitle} maxLength={70} onChange={(e) => setSeoTitle(e.target.value)} />
          </Field>
          <Field label={AREA_COPY.seoDescription} error={descriptionError ?? undefined}>
            <Textarea size="touch" value={seoDescription} maxLength={200} rows={3} onChange={(e) => setSeoDescription(e.target.value)} />
          </Field>
          <div>
            <span className="text-[13px] leading-5 font-medium text-ink">{AREA_COPY.socialImage}</span>
            <div className="mt-1.5 overflow-hidden rounded-control border border-[#E6E6E6]">
              <div className="h-[160px] w-full bg-fill-hover">
                {ogUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={ogUrl} alt="" className="h-[160px] w-full object-cover" />
                ) : null}
              </div>
              <div className="p-3">
                <p className="text-xs leading-4 text-ink-3">{host}</p>
                <p className="mt-1 text-sm leading-5 font-medium text-ink">{previewTitle}</p>
                {seoDescription.trim() ? (
                  <p className="text-sm leading-5 text-ink-2">{seoDescription}</p>
                ) : null}
              </div>
            </div>
            <div className="mt-2 flex gap-2">
              <Button type="button" variant="secondary" size="touch" onClick={() => ogInput.current?.click()}>
                {AREA_COPY.replace}
              </Button>
              {ogUrl ? (
                <Button type="button" variant="ghost" size="sm" onClick={onClearOg}>
                  {AREA_COPY.remove}
                </Button>
              ) : null}
            </div>
          </div>
          <div>
            <span className="text-[13px] leading-5 font-medium text-ink">{AREA_COPY.favicon}</span>
            <div className="mt-1.5 flex items-center gap-3">
              {faviconUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={faviconUrl} alt="" className="size-9 rounded-control object-cover" />
              ) : (
                <span className="flex size-9 items-center justify-center rounded-control bg-ink text-sm font-medium text-bg">
                  {letter}
                </span>
              )}
              <Button type="button" variant="secondary" size="touch" onClick={() => faviconInput.current?.click()}>
                {AREA_COPY.replace}
              </Button>
              {faviconUrl ? (
                <Button type="button" variant="ghost" size="sm" onClick={onClearFavicon}>
                  {AREA_COPY.remove}
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
      <StickySave dirty={dirty} busy={busy} onSave={onSave} />
    </>
  );
}