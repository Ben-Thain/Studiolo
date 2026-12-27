"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { unpublishSite } from "@/app/(app)/sites/[siteId]/actions/publish";
import {
  saveSiteSettings,
  setSitePassword,
  setSitePasswordEnabled,
} from "@/app/(app)/sites/[siteId]/actions/settings";
import {
  confirmAssetUpload,
  createAssetUpload,
} from "@/app/(app)/sites/[siteId]/actions/assets";
import { DeleteSiteDialog } from "@/components/sites/delete-site-dialog";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { InlineError } from "@/components/ui/feedback";
import {
  Field,
  Input,
  InputWithSuffix,
  LockedInput,
  Textarea,
} from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { PageColumn } from "@/components/ui/page-column";
import { PageHead, SaveDirtyNote } from "@/components/ui/page-head";
import { Toggle } from "@/components/ui/toggle";
import { useToast } from "@/components/ui/toast";
import { prepareFavicon, prepareImage } from "@/lib/images/prepare";
import type { AddressParts } from "@/lib/addresses";
import { AREA_COPY, SITES_COPY } from "@/lib/sites/copy";
import { passwordIssue, settingsIssue } from "@/lib/sites/settings";
import { checkSlug } from "@/app/(app)/sites/actions";
import {
  SettingsMobileHome,
  SettingsMobilePassword,
  SettingsMobileSharing,
  type SettingsMobilePanel,
} from "@/components/sites/settings-mobile";
export type SettingsFormProps = {
  siteId: string;
  name: string;
  slug: string;
  slugLocked: boolean;
  addressParts: AddressParts;
  host: string;
  live: boolean;
  domain: { hostname: string; status: string } | null;
  passwordOn: boolean;
  hasPassword: boolean;
  gateVersion: number;
  seoTitle: string;
  seoDescription: string;
  ogAssetId: string | null;
  ogUrl: string | null;
  faviconAssetId: string | null;
  faviconUrl: string | null;
};

function uploadBlob(url: string, blob: Blob): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("content-type", blob.type || "image/webp");
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error("Could not upload the photo."));
    };
    xhr.onerror = () => reject(new Error("Could not upload the photo."));
    xhr.send(blob);
  });
}

export function SettingsForm(props: SettingsFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [name, setName] = useState(props.name);
  const [slug, setSlug] = useState(props.slug);
  const [seoTitle, setSeoTitle] = useState(props.seoTitle);
  const [seoDescription, setSeoDescription] = useState(props.seoDescription);
  const [ogAssetId, setOgAssetId] = useState<string | null>(props.ogAssetId);
  const [ogUrl, setOgUrl] = useState(props.ogUrl);
  const [faviconAssetId, setFaviconAssetId] = useState<string | null>(
    props.faviconAssetId,
  );
  const [faviconUrl, setFaviconUrl] = useState(props.faviconUrl);
  const [passwordOn, setPasswordOn] = useState(props.passwordOn);
  const [hasPassword, setHasPassword] = useState(props.hasPassword);
  const [gateVersion, setGateVersion] = useState(props.gateVersion);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [slugError, setSlugError] = useState<string | null>(null);
  const [slugSuggestion, setSlugSuggestion] = useState<string | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [descriptionError, setDescriptionError] = useState<string | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [unpublishOpen, setUnpublishOpen] = useState(false);
  const [discardHref, setDiscardHref] = useState<string | null>(null);
  const [mobilePanel, setMobilePanel] = useState<SettingsMobilePanel>(null);
  const ogInput = useRef<HTMLInputElement>(null);
  const faviconInput = useRef<HTMLInputElement>(null);
  const [saved, setSaved] = useState({
    name: props.name,
    slug: props.slug,
    seoTitle: props.seoTitle,
    seoDescription: props.seoDescription,
    ogUrl: props.ogUrl,
    faviconUrl: props.faviconUrl,
  });

  const dirty =
    name !== saved.name ||
    slug !== saved.slug ||
    seoTitle !== saved.seoTitle ||
    seoDescription !== saved.seoDescription ||
    ogUrl !== saved.ogUrl ||
    faviconUrl !== saved.faviconUrl;

  useEffect(() => {
    if (!dirty) return;
    const onBefore = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onBefore);
    return () => window.removeEventListener("beforeunload", onBefore);
  }, [dirty]);

  useEffect(() => {
    if (!dirty) return;
    const onClick = (event: MouseEvent) => {
      const link = (event.target as HTMLElement | null)?.closest("a");
      if (!link) return;
      const href = link.getAttribute("href");
      if (!href || href.startsWith("#") || link.target === "_blank") return;
      const url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname) return;
      event.preventDefault();
      setDiscardHref(url.pathname + url.search);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [dirty]);

  async function unpublish() {
    setBusy(true);
    const result = await unpublishSite(props.siteId);
    setBusy(false);
    if (!result.ok) {
      setFormError(result.error);
      return;
    }
    setUnpublishOpen(false);
    router.refresh();
  }

  async function save() {
    setFormError(null);
    setNameError(null);
    setSlugError(null);
    setTitleError(null);
    setDescriptionError(null);
    const issue = settingsIssue({ name, seoTitle, seoDescription });
    if (issue) {
      if (issue.field === "name") setNameError(issue.error);
      if (issue.field === "seoTitle") setTitleError(issue.error);
      if (issue.field === "seoDescription") setDescriptionError(issue.error);
      return;
    }
    setBusy(true);
    const result = await saveSiteSettings({
      siteId: props.siteId,
      name,
      slug,
      seoTitle,
      seoDescription,
      ogAssetId,
      faviconAssetId,
    }).catch(() => ({
      ok: false as const,
      field: "form" as const,
      error: AREA_COPY.saveFailed,
    }));
    setBusy(false);
    if (!result.ok) {
      if (result.field === "name") setNameError(result.error);
      else if (result.field === "slug") {
        setSlugError(result.error);
        setSlugSuggestion(result.suggestion ?? null);
      } else if (result.field === "seoTitle") setTitleError(result.error);
      else if (result.field === "seoDescription")
        setDescriptionError(result.error);
      else setFormError(result.error);
      return;
    }
    setSaved({
      name: result.name,
      slug,
      seoTitle,
      seoDescription,
      ogUrl,
      faviconUrl,
    });
    setName(result.name);
    router.refresh();
  }

  async function onToggle(next: boolean) {
    if (next && !hasPassword) {
      setPassword("");
      setPasswordError(null);
      setShowPassword(false);
      setPasswordOpen(true);
      return;
    }
    const result = await setSitePasswordEnabled(props.siteId, next).catch(
      () => ({
        ok: false as const,
        error: AREA_COPY.passwordFailed,
      }),
    );
    if (!result.ok) {
      toast({ message: result.error, region: "site" });
      return;
    }
    setPasswordOn(next);
    setGateVersion(result.gateVersion);
    toast({
      message: next ? AREA_COPY.passwordOnToast : AREA_COPY.passwordOffToast,
      region: "site",
    });
    router.refresh();
  }

  async function turnOn() {
    const issue = passwordIssue(password);
    if (issue) {
      setPasswordError(issue);
      return;
    }
    setBusy(true);
    const result = await setSitePassword(props.siteId, password).catch(() => ({
      ok: false as const,
      error: AREA_COPY.passwordFailed,
    }));
    setBusy(false);
    if (!result.ok) {
      setPasswordError(result.error);
      return;
    }
    setPassword("");
    setPasswordOpen(false);
    setPasswordOn(true);
    setHasPassword(true);
    setGateVersion(result.gateVersion);
    toast({ message: AREA_COPY.passwordOnToast, region: "site" });
    router.refresh();
  }

  async function upload(file: File, kind: "og" | "favicon") {
    setFormError(null);
    try {
      const prepared =
        kind === "favicon"
          ? await prepareFavicon(file, AREA_COPY.faviconTooSmall)
          : await prepareImage(file);
      const ticket = await createAssetUpload(props.siteId);
      if (!ticket.ok) throw new Error(ticket.error);
      await uploadBlob(ticket.signedUrl, prepared.blob);
      const confirmed = await confirmAssetUpload({
        siteId: props.siteId,
        assetId: ticket.assetId,
        bytes: prepared.bytes,
      });
      if (!confirmed.ok) throw new Error(confirmed.error);
      const preview = URL.createObjectURL(prepared.blob);
      if (kind === "og") {
        setOgAssetId(ticket.assetId);
        setOgUrl(preview);
      } else {
        setFaviconAssetId(ticket.assetId);
        setFaviconUrl(preview);
      }
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : AREA_COPY.saveFailed,
      );
    }
  }

  const previewTitle = seoTitle.trim() || name.trim();
  const letter = (name.trim() || props.name).slice(0, 1).toUpperCase();
  const domainLabel = props.domain
    ? props.domain.status === "connected"
      ? AREA_COPY.status.connected
      : props.domain.status === "pending"
        ? AREA_COPY.status.pending
        : AREA_COPY.notConnected
    : null;

  return (
    <PageColumn className="max-w-[640px] pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] min-[900px]:pb-40">
      <form
        className="min-w-0 w-full max-w-full"
        data-gate-version={gateVersion}
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <PageHead
          size="responsive"
          iosLargeTitle
          iosCompactTop="top-14"
          title={AREA_COPY.settingsTitle}
          lead={AREA_COPY.settingsLead}
          className={mobilePanel ? "hidden min-[900px]:flex" : undefined}
          action={
            <div className="hidden items-center min-[900px]:flex">
              <SaveDirtyNote show={dirty} />
              <Button
                type="submit"
                variant="primary"
                size="form"
                disabled={!dirty || busy}
                loading={busy}
              >
                {AREA_COPY.saveChanges}
              </Button>
            </div>
          }
        />
        {mobilePanel === "password" ? (
          <SettingsMobilePassword
            passwordOn={passwordOn}
            hasPassword={hasPassword}
            password={password}
            setPassword={setPassword}
            showPassword={showPassword}
            passwordError={passwordError}
            busy={busy}
            onToggle={(checked) => void onToggle(checked)}
            onChangePassword={() => {
              if (hasPassword) {
                setPassword("");
                setPasswordError(null);
                setPasswordOpen(true);
                return;
              }
              void turnOn();
            }}
            onBack={() => setMobilePanel(null)}
          />
        ) : null}
        {mobilePanel === "sharing" ? (
          <SettingsMobileSharing
            seoTitle={seoTitle}
            setSeoTitle={setSeoTitle}
            titleError={titleError}
            seoDescription={seoDescription}
            setSeoDescription={setSeoDescription}
            descriptionError={descriptionError}
            previewTitle={previewTitle}
            host={props.host}
            ogUrl={ogUrl}
            faviconUrl={faviconUrl}
            letter={letter}
            ogInput={ogInput}
            faviconInput={faviconInput}
            dirty={dirty}
            busy={busy}
            onSave={() => void save()}
            onBack={() => setMobilePanel(null)}
            onClearOg={() => {
              setOgUrl(null);
              setOgAssetId(null);
            }}
            onClearFavicon={() => {
              setFaviconUrl(null);
              setFaviconAssetId(null);
            }}
          />
        ) : null}
        {!mobilePanel ? (
          <SettingsMobileHome
            siteId={props.siteId}
            name={name}
            setName={setName}
            nameError={nameError}
            slug={slug}
            setSlug={setSlug}
            slugLocked={props.slugLocked}
            addressParts={props.addressParts}
            slugError={slugError}
            domainHostname={props.domain?.hostname ?? ""}
            passwordOn={passwordOn}
            dirty={dirty}
            busy={busy}
            live={props.live}
            setPanel={setMobilePanel}
            onSave={() => void save()}
            onUnpublish={() => setUnpublishOpen(true)}
            onDelete={() => setDeleteOpen(true)}
          />
        ) : null}
        <div
          className="hidden min-w-0 w-full max-w-full gap-x-14 gap-y-6 min-[900px]:grid min-[900px]:grid-cols-2"
          data-settings-desktop=""
          aria-hidden={mobilePanel ? true : undefined}
        >
          <div className="min-w-0 max-w-full">
            <section aria-labelledby="settings-general">
              <h2
                id="settings-general"
                className="text-xs leading-4 font-medium text-ink-3"
              >
                {AREA_COPY.general}
              </h2>
              <div className="mt-4 flex flex-col gap-4">
                <Field
                  label={AREA_COPY.siteName}
                  error={nameError ?? undefined}
                >
                  <Input
                    recessed
                    value={name}
                    maxLength={60}
                    onChange={(event) => setName(event.target.value)}
                  />
                </Field>
                <div className="flex flex-col gap-1">
                  <span className="text-[13px] leading-5 font-medium text-ink">
                    {AREA_COPY.studioloAddress}
                  </span>
                  {props.slugLocked ? (
                    <LockedInput
                      label={AREA_COPY.studioloAddress}
                      value={`${props.addressParts.before}${slug}${props.addressParts.after}`}
                    />
                  ) : (
                    <InputWithSuffix
                      recessed
                      aria-label={AREA_COPY.studioloAddress}
                      value={slug}
                      prefix={props.addressParts.before || undefined}
                      suffix={props.addressParts.after || undefined}
                      maxLength={40}
                      autoCapitalize="none"
                      spellCheck={false}
                      onChange={(event) => {
                        setSlug(event.target.value);
                        setSlugError(null);
                      }}
                      onBlur={() => {
                        if (slug === saved.slug) return;
                        void checkSlug(slug).then((check) => {
                          if (check.status === "invalid")
                            setSlugError(SITES_COPY.slugInvalid);
                          else if (check.status === "reserved")
                            setSlugError(SITES_COPY.slugReserved);
                          else if (check.status === "taken") {
                            setSlugError(SITES_COPY.slugTaken);
                            setSlugSuggestion(check.suggestion);
                          } else if (check.status === "rate_limited") {
                            setSlugError(SITES_COPY.slugRateLimited);
                          } else setSlugError(null);
                        });
                      }}
                    />
                  )}
                  <p className="text-xs leading-4 text-ink-3">
                    {props.slugLocked
                      ? AREA_COPY.lockedAfterPublish
                      : AREA_COPY.locksOnPublish}
                  </p>
                  {slugError ? (
                    <p className="text-xs leading-4 text-error">{slugError}</p>
                  ) : null}
                  {slugSuggestion ? (
                    <button
                      type="button"
                      className="self-start text-xs leading-4 font-medium text-ink underline"
                      onClick={() => {
                        setSlug(slugSuggestion);
                        setSlugSuggestion(null);
                        setSlugError(null);
                      }}
                    >
                      {SITES_COPY.suggestionLabel(slugSuggestion)}
                    </button>
                  ) : null}
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[13px] leading-5 font-medium text-ink">
                    {AREA_COPY.customDomain}
                  </span>
                  <div className="flex min-w-0 w-full max-w-full flex-col gap-2 min-[900px]:flex-row min-[900px]:items-center">
                    <div className="min-w-0 w-full flex-1">
                      <InputWithSuffix
                        recessed
                        aria-label={AREA_COPY.customDomain}
                        readOnly
                        value={props.domain?.hostname ?? ""}
                        placeholder={AREA_COPY.noDomain}
                        suffix={
                          domainLabel ? (
                            <span className="inline-flex items-center gap-1 text-xs text-ink-2">
                              {props.domain?.status === "connected" ? (
                                <Icon name="check" size={14} />
                              ) : null}
                              {domainLabel}
                            </span>
                          ) : (
                            <span />
                          )
                        }
                      />
                    </div>
                    <Button
                      variant="secondary"
                      size="form"
                      className="w-full shrink-0 min-[900px]:w-auto"
                      href={`/sites/${props.siteId}/settings/domain`}
                    >
                      {props.domain ? AREA_COPY.manage : AREA_COPY.addDomain}
                    </Button>
                  </div>
                </div>
              </div>
            </section>

            <section aria-labelledby="settings-password" className="mt-9">
              <h2
                id="settings-password"
                className="text-xs leading-4 font-medium text-ink-3"
              >
                {AREA_COPY.password}
              </h2>
              <div className="mt-4 flex items-center justify-between gap-4">
                <span className="text-sm leading-5 text-ink">
                  {AREA_COPY.requirePassword}
                </span>
                <Toggle
                  checked={passwordOn}
                  label={AREA_COPY.requirePassword}
                  onChange={(checked) => void onToggle(checked)}
                />
              </div>
              {passwordOn && hasPassword ? (
                <div className="mt-3 flex min-w-0 w-full max-w-full flex-col gap-2 min-[900px]:flex-row min-[900px]:items-center">
                  <div className="min-w-0 w-full flex-1">
                    <Input
                      recessed
                      readOnly
                      type="password"
                      value="••••••••••"
                      aria-label={AREA_COPY.passwordField}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="form"
                    className="w-full shrink-0 min-[900px]:w-auto"
                    onClick={() => {
                      setPassword("");
                      setPasswordError(null);
                      setPasswordOpen(true);
                    }}
                  >
                    {AREA_COPY.change}
                  </Button>
                </div>
              ) : null}
              <p className="mt-2 text-xs leading-4 text-ink-3">
                {AREA_COPY.passwordHint}
              </p>
            </section>
          </div>

          <section aria-labelledby="settings-sharing">
            <h2
              id="settings-sharing"
              className="text-xs leading-4 font-medium text-ink-3"
            >
              {AREA_COPY.sharing}
            </h2>
            <div className="mt-4 flex flex-col gap-4">
              <Field
                label={AREA_COPY.seoTitle}
                error={titleError ?? undefined}
                hint={
                  seoTitle.length > 60 ? `${seoTitle.length}/70` : undefined
                }
              >
                <Input
                  recessed
                  value={seoTitle}
                  maxLength={70}
                  onChange={(event) => setSeoTitle(event.target.value)}
                />
              </Field>
              <Field
                label={AREA_COPY.seoDescription}
                error={descriptionError ?? undefined}
                hint={
                  seoDescription.length > 160
                    ? `${seoDescription.length}/200`
                    : undefined
                }
              >
                <Textarea
                  recessed
                  value={seoDescription}
                  maxLength={200}
                  rows={3}
                  onChange={(event) => setSeoDescription(event.target.value)}
                />
              </Field>
              <div>
                <span className="text-[13px] leading-5 font-medium text-ink">
                  {AREA_COPY.socialImage}
                </span>
                <div
                  className="mt-1.5 overflow-hidden rounded-control border border-[#E6E6E6]"
                  data-og-preview=""
                >
                  <div className="h-[160px] w-full bg-fill-hover">
                    {ogUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={ogUrl}
                        alt=""
                        className="h-[160px] w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="p-3">
                    <p className="text-xs leading-4 text-ink-3">{props.host}</p>
                    <p className="mt-1 text-sm leading-5 font-medium text-ink">
                      {previewTitle}
                    </p>
                    {seoDescription.trim() ? (
                      <p className="text-sm leading-5 text-ink-2">
                        {seoDescription}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="mt-2 flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="form"
                    onClick={() => ogInput.current?.click()}
                  >
                    {AREA_COPY.replace}
                  </Button>
                  {ogUrl ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setOgUrl(null);
                        setOgAssetId(null);
                      }}
                    >
                      {AREA_COPY.remove}
                    </Button>
                  ) : null}
                </div>
                <input
                  ref={ogInput}
                  type="file"
                  accept="image/*"
                  aria-label={AREA_COPY.socialImage}
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void upload(file, "og");
                  }}
                />
              </div>
              <div>
                <span className="text-[13px] leading-5 font-medium text-ink">
                  {AREA_COPY.favicon}
                </span>
                <div className="mt-1.5 flex items-center gap-3">
                  {faviconUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={faviconUrl}
                      alt=""
                      className="size-9 rounded-control object-cover"
                    />
                  ) : (
                    <span className="flex size-9 items-center justify-center rounded-control bg-ink text-sm font-medium text-bg">
                      {letter}
                    </span>
                  )}
                  <Button
                    type="button"
                    variant="secondary"
                    size="form"
                    onClick={() => faviconInput.current?.click()}
                  >
                    {AREA_COPY.replace}
                  </Button>
                  {faviconUrl ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setFaviconUrl(null);
                        setFaviconAssetId(null);
                      }}
                    >
                      {AREA_COPY.remove}
                    </Button>
                  ) : null}
                </div>
                <input
                  ref={faviconInput}
                  type="file"
                  accept="image/*"
                  aria-label={AREA_COPY.favicon}
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void upload(file, "favicon");
                  }}
                />
              </div>
            </div>
          </section>
        </div>

        {formError ? (
          <div className="mt-4 max-w-[944px]">
            <InlineError onRetry={() => void save()}>{formError}</InlineError>
          </div>
        ) : null}

        <div className="mt-[34px] flex w-full items-center gap-4 border-t border-line pt-5">
          {props.live ? (
            <Button
              type="button"
              variant="secondary"
              size="form"
              onClick={() => setUnpublishOpen(true)}
            >
              {AREA_COPY.unpublish}
            </Button>
          ) : null}
          <button
            type="button"
            className="row-action ml-auto text-[13.5px] leading-5 font-medium text-destructive hover:bg-fill-hover"
            onClick={() => setDeleteOpen(true)}
          >
            {SITES_COPY.deleteSite}
          </button>
        </div>

        <Dialog
          open={passwordOpen}
          onClose={() => setPasswordOpen(false)}
          title={hasPassword ? AREA_COPY.changePassword : AREA_COPY.setPassword}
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
                onClick={() => void turnOn()}
              >
                {AREA_COPY.turnOn}
              </Button>
            </>
          }
        >
          <div className="relative mt-6">
            <Field
              label={AREA_COPY.passwordField}
              hint={AREA_COPY.passwordLength}
              error={passwordError ?? undefined}
            >
              <Input
                recessed
                type={showPassword ? "text" : "password"}
                value={password}
                autoComplete="new-password"
                className="pr-9"
                onChange={(event) => setPassword(event.target.value)}
              />
            </Field>
            <button
              type="button"
              className="absolute top-7 right-2 text-ink-2"
              aria-label={
                showPassword ? AREA_COPY.hidePassword : AREA_COPY.showPassword
              }
              onClick={() => setShowPassword((value) => !value)}
            >
              <Icon name="eye" size={16} />
            </button>
          </div>
        </Dialog>

        <Dialog
          open={unpublishOpen}
          onClose={() => setUnpublishOpen(false)}
          title={AREA_COPY.unpublishTitle(saved.name)}
          lead={AREA_COPY.unpublishLead(props.host)}
          actions={
            <>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setUnpublishOpen(false)}
              >
                {SITES_COPY.cancel}
              </Button>
              <Button
                type="button"
                size="sm"
                loading={busy}
                onClick={() => void unpublish()}
              >
                {AREA_COPY.unpublish}
              </Button>
            </>
          }
        />

        <DeleteSiteDialog
          siteId={props.siteId}
          name={saved.name}
          hasDomain={props.domain !== null}
          open={deleteOpen}
          onClose={() => setDeleteOpen(false)}
        />

        <Dialog
          open={discardHref !== null}
          onClose={() => setDiscardHref(null)}
          title={AREA_COPY.discardTitle}
          actions={
            <>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setDiscardHref(null)}
              >
                {SITES_COPY.cancel}
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  const href = discardHref;
                  setDiscardHref(null);
                  setSaved({
                    name,
                    slug,
                    seoTitle,
                    seoDescription,
                    ogUrl,
                    faviconUrl,
                  });
                  if (href) router.push(href);
                }}
              >
                {AREA_COPY.discard}
              </Button>
            </>
          }
        />
      </form>
    </PageColumn>
  );
}
