"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  createClientLink,
  fetchClientLinkProjects,
  updateClientLink,
} from "@/app/(app)/sites/[siteId]/actions/client-links";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/sheet";
import { Toggle } from "@/components/ui/toggle";
import { useToast } from "@/components/ui/toast";
import { clientLinkErrorMessage } from "@/lib/client-links/errors";
import { CLIENT_COPY, ROOM_COPY } from "@/lib/sites/copy";
import { cn } from "@/lib/utils";
import { ClientLinkTitleIcon } from "./client-link-title-icon";

export type ClientLinkProjectOption = { id: string; label: string };

export type ClientLinkFormInitial = {
  id: string;
  name: string;
  note: string | null;
  pinned_element_id: string | null;
  show_prices: boolean;
  hold_text: string | null;
  hold_until: string | null;
  services: { name: string; line?: string; price: number }[];
};

type ServiceRow = { name: string; line: string; price: string };

function collapseNote(note: string) {
  return note.trim().replace(/\s+/g, " ");
}

function emptyService(): ServiceRow {
  return { name: "", line: "", price: "" };
}

function servicesFromInitial(
  rows: ClientLinkFormInitial["services"],
): ServiceRow[] {
  if (!rows.length) return [emptyService()];
  return rows.map((row) => ({
    name: row.name,
    line: row.line ?? "",
    price: String(row.price),
  }));
}

function OptionalRow({
  title,
  open,
  onOpen,
  onClose,
  showOptionalHint,
  children,
  phone,
}: {
  title: string;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  showOptionalHint: boolean;
  children: React.ReactNode;
  phone: boolean;
}) {
  const rowH = phone ? "min-h-[52px]" : "h-12";
  if (!open) {
    return (
      <button
        type="button"
        className={cn(
          "flex w-full items-center justify-between border-t border-line text-left",
          rowH,
        )}
        onClick={onOpen}
      >
        <span className="text-sm leading-5 font-medium text-ink">{title}</span>
        <span className="inline-flex items-center gap-1 text-[13px] leading-5 text-ink-3">
          <Icon name="plus" size={16} />
          {CLIENT_COPY.add}
        </span>
      </button>
    );
  }
  return (
    <div className="border-t border-line py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm leading-5 font-medium text-ink">{title}</span>
        <button
          type="button"
          className="text-[13px] leading-5 text-ink-3 hover:text-ink-2"
          onClick={onClose}
        >
          {CLIENT_COPY.remove}
        </button>
      </div>
      {showOptionalHint ? (
        <p className="mt-1 text-xs leading-4 text-ink-3">
          {CLIENT_COPY.dialogOptionalHint}
        </p>
      ) : null}
      <div className="mt-3">{children}</div>
    </div>
  );
}

function ClientLinkFormBody({
  phone,
  name,
  nameError,
  onName,
  nameInputRef,
  noteOpen,
  setNoteOpen,
  note,
  onNote,
  noteCount,
  projectOpen,
  setProjectOpen,
  projects,
  pinnedId,
  onPinned,
  showPrices,
  onShowPrices,
  services,
  onServices,
  holdOpen,
  setHoldOpen,
  holdText,
  onHoldText,
  holdUntil,
  onHoldUntil,
  anyOptionalOpen,
  dialogVariant = "link",
  roomExtrasOpen = false,
  setRoomExtrasOpen,
  projectLabel = "",
  onProjectLabel,
  clientEmail = "",
  onClientEmail,
}: {
  phone: boolean;
  name: string;
  nameError: string | null;
  onName: (v: string) => void;
  nameInputRef?: React.RefObject<HTMLInputElement | null>;
  noteOpen: boolean;
  setNoteOpen: (v: boolean) => void;
  note: string;
  onNote: (v: string) => void;
  noteCount: number;
  projectOpen: boolean;
  setProjectOpen: (v: boolean) => void;
  projects: ClientLinkProjectOption[];
  pinnedId: string;
  onPinned: (v: string) => void;
  showPrices: boolean;
  onShowPrices: (v: boolean) => void;
  services: ServiceRow[];
  onServices: (rows: ServiceRow[]) => void;
  holdOpen: boolean;
  setHoldOpen: (v: boolean) => void;
  holdText: string;
  onHoldText: (v: string) => void;
  holdUntil: string;
  onHoldUntil: (v: string) => void;
  anyOptionalOpen: boolean;
  dialogVariant?: "link" | "room";
  roomExtrasOpen?: boolean;
  setRoomExtrasOpen?: (v: boolean) => void;
  projectLabel?: string;
  onProjectLabel?: (v: string) => void;
  clientEmail?: string;
  onClientEmail?: (v: string) => void;
}) {
  const controlSize = phone ? ("touch" as const) : ("desktop" as const);
  function updateService(index: number, patch: Partial<ServiceRow>) {
    const next = services.map((row, i) =>
      i === index ? { ...row, ...patch } : row,
    );
    onServices(next);
  }

  return (
    <>
      <Field label={CLIENT_COPY.whoLabel} error={nameError ?? undefined}>
        <Input
          ref={nameInputRef}
          recessed
          size={controlSize}
          value={name}
          onChange={(e) => onName(e.target.value)}
          autoFocus={!phone}
        />
      </Field>
      <p className="mt-2 text-xs leading-4 text-ink-3">{CLIENT_COPY.whoHint}</p>

      {dialogVariant === "room" && setRoomExtrasOpen && onProjectLabel && onClientEmail ? (
        <div className="mt-4 border-t border-line pt-4">
          <OptionalRow
            title="Project and email"
            open={roomExtrasOpen}
            onOpen={() => setRoomExtrasOpen(true)}
            onClose={() => {
              setRoomExtrasOpen(false);
              onProjectLabel("");
              onClientEmail("");
            }}
            showOptionalHint
            phone={phone}
          >
            <Field label={ROOM_COPY.columnProject}>
              <Input
                value={projectLabel}
                onChange={(e) => onProjectLabel(e.target.value)}
                    recessed
                    size={controlSize}
              />
            </Field>
            <div className="mt-3">
            <Field label="Email">
              <Input
                type="email"
                value={clientEmail}
                onChange={(e) => onClientEmail(e.target.value)}
                    recessed
                    size={controlSize}
              />
            </Field>
            </div>
          </OptionalRow>
        </div>
      ) : null}

      <div className="mt-6">
        <p className="text-xs leading-4 text-ink-3">
          {CLIENT_COPY.dialogOptional}
          {anyOptionalOpen ? (
            <span className="float-right">
              {CLIENT_COPY.dialogOptionalHint}
            </span>
          ) : null}
        </p>
        <OptionalRow
          title={CLIENT_COPY.noteRow}
          open={noteOpen}
          onOpen={() => setNoteOpen(true)}
          onClose={() => {
            setNoteOpen(false);
            onNote("");
          }}
          showOptionalHint={false}
          phone={phone}
        >
          <Textarea
            recessed
            value={note}
            onChange={(e) => {
              const next = collapseNote(e.target.value);
              if (next.length <= 140) onNote(e.target.value);
            }}
            rows={3}
            className="min-h-[68px] text-sm"
          />
          <p className="mt-2 text-right text-xs leading-4 text-ink-3 tabular-nums">
            {noteCount} / 140
          </p>
        </OptionalRow>

        {projects.length > 0 ? (
          <OptionalRow
            title={CLIENT_COPY.projectRow}
            open={projectOpen}
            onOpen={() => setProjectOpen(true)}
            onClose={() => {
              setProjectOpen(false);
              onPinned("");
            }}
            showOptionalHint={false}
            phone={phone}
          >
            <label className="sr-only" htmlFor="client-link-project">
              {CLIENT_COPY.projectRow}
            </label>
            <Select
              id="client-link-project"
              size={controlSize}
              value={pinnedId}
              onChange={(e) => onPinned(e.target.value)}
            >
              <option value="">Choose a project</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </Select>
          </OptionalRow>
        ) : null}

        <div className={cn("border-t border-line py-3", phone && "py-4")}>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm leading-5 font-medium text-ink">
              {CLIENT_COPY.pricesRow}
            </span>
            <Toggle
              checked={showPrices}
              onChange={(checked) => {
                onShowPrices(checked);
                if (checked && !services.some((s) => s.name.trim())) {
                  onServices([emptyService()]);
                }
              }}
              label={CLIENT_COPY.pricesRow}
              size={phone ? "touch" : "desktop"}
            />
          </div>
          {showPrices ? (
            <div className="mt-3 space-y-3">
              {services.map((row, index) => (
                <div
                  key={index}
                  className={cn(
                    "grid gap-2",
                    phone
                      ? "grid-cols-1"
                      : "grid-cols-[1fr_1fr_1fr_32px] items-center",
                  )}
                >
                  <Input
                    placeholder={CLIENT_COPY.serviceName}
                    value={row.name}
                    recessed
                    size={controlSize}
                    onChange={(e) =>
                      updateService(index, { name: e.target.value })
                    }
                  />
                  <Input
                    placeholder={CLIENT_COPY.serviceLine}
                    value={row.line}
                    recessed
                    size={controlSize}
                    onChange={(e) =>
                      updateService(index, { line: e.target.value })
                    }
                  />
                  <div className="relative min-w-0">
                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-ink-3">
                      from £
                    </span>
                    <Input
                    recessed
                    size={controlSize}
                      inputMode="numeric"
                      value={row.price}
                      className="tabular-nums pl-[4.25rem]"
                      onChange={(e) =>
                        updateService(index, {
                          price: e.target.value.replace(/[^\d]/g, ""),
                        })
                      }
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label="Remove service"
                    className={phone ? "justify-self-end" : ""}
                    onClick={() =>
                      onServices(services.filter((_, i) => i !== index))
                    }
                  >
                    <Icon name="trash" size={16} />
                  </Button>
                </div>
              ))}
              {services.length < 5 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-ink-2"
                  onClick={() => onServices([...services, emptyService()])}
                >
                  <Icon name="plus" size={16} />
                  {CLIENT_COPY.addService}
                </Button>
              ) : null}
              <p className="text-xs leading-4 text-ink-3">
                {CLIENT_COPY.pricesHint}
              </p>
            </div>
          ) : null}
        </div>

        <OptionalRow
          title={CLIENT_COPY.holdRow}
          open={holdOpen}
          onOpen={() => setHoldOpen(true)}
          onClose={() => {
            setHoldOpen(false);
            onHoldText("");
            onHoldUntil("");
          }}
          showOptionalHint={false}
          phone={phone}
        >
          <Input
                    recessed
                    size={controlSize}
            placeholder={CLIENT_COPY.holdPlaceholder}
            value={holdText}
            onChange={(e) => onHoldText(e.target.value)}
          />
          <div className="mt-3">
            <Field label={CLIENT_COPY.holdUntil}>
              <Input
                    recessed
                    size={controlSize}
                type="date"
                value={holdUntil}
                className={cn(!phone && "max-w-[176px]")}
                onChange={(e) => onHoldUntil(e.target.value)}
              />
            </Field>
            <p className="mt-2 text-xs leading-4 text-ink-3">
              {CLIENT_COPY.holdHint}
            </p>
          </div>
        </OptionalRow>
        <div className="border-b border-line" />
      </div>

      <p className="mt-5 text-xs leading-4 text-ink-3 max-[899px]:text-[13px] max-[899px]:leading-[18px]">
        {CLIENT_COPY.privacy}
      </p>
    </>
  );
}

type FormSeed = {
  name: string;
  note: string;
  noteOpen: boolean;
  pinnedId: string;
  projectOpen: boolean;
  showPrices: boolean;
  services: ServiceRow[];
  holdText: string;
  holdUntil: string;
  holdOpen: boolean;
};

function seedCreate(
  initialName?: string,
  initialNote?: string,
): FormSeed {
  const note = initialNote?.trim() ?? "";
  return {
    name: initialName?.trim().slice(0, 60) ?? "",
    note,
    noteOpen: note.length > 0,
    pinnedId: "",
    projectOpen: false,
    showPrices: false,
    services: [emptyService()],
    holdText: "",
    holdUntil: "",
    holdOpen: false,
  };
}

function seedFromInitial(initial: ClientLinkFormInitial): FormSeed {
  return {
    name: initial.name,
    note: initial.note ?? "",
    noteOpen: !!initial.note,
    pinnedId: initial.pinned_element_id ?? "",
    projectOpen: !!initial.pinned_element_id,
    showPrices: initial.show_prices,
    services: servicesFromInitial(initial.services),
    holdText: initial.hold_text ?? "",
    holdUntil: initial.hold_until ?? "",
    holdOpen: !!(initial.hold_text && initial.hold_until),
  };
}

export function ClientLinkFormDialog({
  open,
  onClose,
  siteId,
  siteName,
  mode,
  initial,
  initialName,
  initialEmail,
  initialNote,
  projects: projectsProp,
  dialogVariant = "link",
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  siteId: string;
  siteName: string;
  mode: "create" | "edit";
  initial?: ClientLinkFormInitial;
  /** Prefill "Who's it for?" on create; caret at end. */
  initialName?: string;
  initialEmail?: string;
  initialNote?: string;
  projects?: ClientLinkProjectOption[];
  /** Clients hub uses room copy and optional email / project fields. */
  dialogVariant?: "link" | "room";
  onSaved?: () => void;
}) {
  if (!open) return null;
  const seed =
    mode === "edit" && initial
      ? seedFromInitial(initial)
      : seedCreate(initialName, initialNote);
  return (
    <ClientLinkFormDialogMounted
      key={
        mode === "edit"
          ? initial!.id
          : `create:${initialName?.trim() ?? ""}:${initialEmail?.trim() ?? ""}`
      }
      seed={seed}
      initialEmailPrefill={initialEmail?.trim() ?? ""}
      onClose={onClose}
      siteId={siteId}
      siteName={siteName}
      mode={mode}
      initial={initial}
      projectsProp={projectsProp}
      dialogVariant={dialogVariant}
      onSaved={onSaved}
    />
  );
}

function ClientLinkFormDialogMounted({
  seed,
  initialEmailPrefill = "",
  onClose,
  siteId,
  siteName,
  mode,
  initial,
  projectsProp,
  dialogVariant,
  onSaved,
}: {
  seed: FormSeed;
  initialEmailPrefill?: string;
  onClose: () => void;
  siteId: string;
  siteName: string;
  mode: "create" | "edit";
  initial?: ClientLinkFormInitial;
  projectsProp?: ClientLinkProjectOption[];
  dialogVariant: "link" | "room";
  onSaved?: () => void;
}) {
  const { toast } = useToast();
  const [narrow, setNarrow] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 899px)").matches,
  );
  const [projects, setProjects] = useState(projectsProp ?? []);
  const [name, setName] = useState(seed.name);
  const [nameError, setNameError] = useState<string | null>(null);
  const [noteOpen, setNoteOpen] = useState(seed.noteOpen);
  const [note, setNote] = useState(seed.note);
  const [projectOpen, setProjectOpen] = useState(seed.projectOpen);
  const [pinnedId, setPinnedId] = useState(seed.pinnedId);
  const [showPrices, setShowPrices] = useState(seed.showPrices);
  const [services, setServices] = useState(seed.services);
  const [holdOpen, setHoldOpen] = useState(seed.holdOpen);
  const [holdText, setHoldText] = useState(seed.holdText);
  const [holdUntil, setHoldUntil] = useState(seed.holdUntil);
  const [projectLabel, setProjectLabel] = useState("");
  const [clientEmail, setClientEmail] = useState(initialEmailPrefill);
  const [roomExtrasOpen, setRoomExtrasOpen] = useState(
    Boolean(initialEmailPrefill.trim()),
  );
  const [readyUrl, setReadyUrl] = useState<string | null>(null);
  const [readyName, setReadyName] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mode !== "create" || !seed.name) return;
    const el = nameInputRef.current;
    if (!el) return;
    el.focus();
    const end = el.value.length;
    el.setSelectionRange(end, end);
  }, [mode, seed.name]);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 899px)");
    const onChange = () => setNarrow(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (projectsProp?.length) return;
    void fetchClientLinkProjects(siteId).then(setProjects);
  }, [siteId, projectsProp]);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  const noteCount = useMemo(() => collapseNote(note).length, [note]);
  const anyOptionalOpen = noteOpen || projectOpen || showPrices || holdOpen;

  function buildPayload() {
    const serviceRows = showPrices
      ? services
          .filter((s) => s.name.trim())
          .map((s) => ({
            name: s.name.trim(),
            line: s.line.trim() || undefined,
            price: Number.parseInt(s.price || "0", 10) || 0,
          }))
      : [];
    return {
      name,
      note: noteOpen && note.trim() ? note : undefined,
      projectLabel:
        dialogVariant === "room" && roomExtrasOpen && projectLabel.trim()
          ? projectLabel
          : undefined,
      clientEmail:
        dialogVariant === "room" && roomExtrasOpen && clientEmail.trim()
          ? clientEmail
          : undefined,
      pinnedElementId: projectOpen && pinnedId ? pinnedId : null,
      showPrices,
      services: serviceRows,
      holdText: holdOpen && holdText.trim() ? holdText : undefined,
      holdUntil: holdOpen && holdUntil ? holdUntil : undefined,
    };
  }

  async function onCreate() {
    if (!name.trim()) {
      setNameError(CLIENT_COPY.nameRequired);
      return;
    }
    setBusy(true);
    const result = await createClientLink(siteId, buildPayload());
    setBusy(false);
    if (!result.ok) {
      toast({
        message: clientLinkErrorMessage(result.code),
        region: "site",
      });
      if (result.code === "name_required")
        setNameError(CLIENT_COPY.nameRequired);
      return;
    }
    setReadyUrl(result.data.url);
    setReadyName(name.trim());
  }

  async function onSaveEdit() {
    if (!initial || !name.trim()) {
      setNameError(CLIENT_COPY.nameRequired);
      return;
    }
    setBusy(true);
    const result = await updateClientLink(siteId, initial.id, buildPayload());
    setBusy(false);
    if (!result.ok) {
      toast({ message: CLIENT_COPY.saveFailed, region: "site" });
      return;
    }
    toast({ message: CLIENT_COPY.saved, region: "site" });
    onClose();
    onSaved?.();
  }

  function closeAll() {
    const refresh = readyUrl !== null;
    setReadyUrl(null);
    onClose();
    if (refresh) onSaved?.();
  }

  const title = readyUrl ? (
    <ClientLinkTitleIcon>
      {CLIENT_COPY.readyTitle(readyName)}
    </ClientLinkTitleIcon>
  ) : mode === "edit" ? (
    CLIENT_COPY.dialogTitleEdit
  ) : dialogVariant === "room" ? (
    ROOM_COPY.newRoom
  ) : (
    CLIENT_COPY.dialogTitleNew
  );
  const lead = readyUrl
    ? CLIENT_COPY.readySub
    : CLIENT_COPY.dialogSub(siteName);

  const readyBody = readyUrl ? (
    <>
      <Field label={CLIENT_COPY.privateLink}>
        {narrow ? (
          <p
            data-testid="client-link-ready-url"
            className="break-all text-base leading-6 tabular-nums text-ink"
          >
            {readyUrl}
          </p>
        ) : (
          <Input
            recessed
            readOnly
            value={readyUrl}
            data-testid="client-link-ready-url"
            className="tabular-nums"
          />
        )}
      </Field>
      <p className="mt-4 text-xs leading-4 text-ink-3">
        {CLIENT_COPY.readyHint}
      </p>
    </>
  ) : (
    <ClientLinkFormBody
      phone={narrow}
      name={name}
      nameError={nameError}
      nameInputRef={nameInputRef}
      onName={(v) => {
        setName(v);
        if (v.trim()) setNameError(null);
      }}
      noteOpen={noteOpen}
      setNoteOpen={setNoteOpen}
      note={note}
      onNote={setNote}
      noteCount={noteCount}
      projectOpen={projectOpen}
      setProjectOpen={setProjectOpen}
      projects={projects}
      pinnedId={pinnedId}
      onPinned={setPinnedId}
      showPrices={showPrices}
      onShowPrices={setShowPrices}
      services={services}
      onServices={setServices}
      holdOpen={holdOpen}
      setHoldOpen={setHoldOpen}
      holdText={holdText}
      onHoldText={setHoldText}
      holdUntil={holdUntil}
      onHoldUntil={setHoldUntil}
      anyOptionalOpen={anyOptionalOpen}
      dialogVariant={dialogVariant}
      roomExtrasOpen={roomExtrasOpen}
      setRoomExtrasOpen={setRoomExtrasOpen}
      projectLabel={projectLabel}
      onProjectLabel={setProjectLabel}
      clientEmail={clientEmail}
      onClientEmail={setClientEmail}
    />
  );

  const readyActions = readyUrl ? (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={closeAll}>
        {CLIENT_COPY.done}
      </Button>
      <Button
        type="button"
        size="sm"
        onClick={async () => {
          await navigator.clipboard.writeText(readyUrl);
          setCopied(true);
          toast({ message: CLIENT_COPY.linkCopied, region: "site" });
        }}
      >
        <Icon name={copied ? "check" : "copy"} size={16} />
        {copied ? CLIENT_COPY.copied : CLIENT_COPY.copyLink}
      </Button>
    </>
  ) : mode === "edit" ? (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={onClose}>
        {CLIENT_COPY.cancel}
      </Button>
      <Button
        type="button"
        size="sm"
        loading={busy}
        onClick={() => void onSaveEdit()}
      >
        {CLIENT_COPY.save}
      </Button>
    </>
  ) : (
    <>
      {!narrow ? (
        <Button type="button" variant="secondary" size="sm" onClick={onClose}>
          {CLIENT_COPY.cancel}
        </Button>
      ) : null}
      <Button
        type="button"
        size={narrow ? "touch" : "sm"}
        className={narrow ? "w-full" : undefined}
        loading={busy}
        onClick={() => void onCreate()}
      >
        {CLIENT_COPY.create}
      </Button>
    </>
  );

  if (narrow) {
    return (
      <Sheet
        open
        onClose={closeAll}
        title={title}
        meta={lead}
        initialFocus="title"
      >
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-6 pb-6">
          <div className="min-h-0 flex-1 overflow-y-auto pt-4">{readyBody}</div>
          <div className="mt-4 flex shrink-0 flex-col gap-2">
            {readyActions}
          </div>
        </div>
      </Sheet>
    );
  }

  return (
    <Dialog
      open
      onClose={closeAll}
      title={title}
      lead={lead}
      panelClassName="flex max-h-[calc(100dvh-48px)] w-[440px] max-w-[calc(100vw-32px)] flex-col overflow-hidden"
      actions={
        <div className="flex w-full justify-end gap-2 max-[479px]:flex-col">
          {readyActions}
        </div>
      }
    >
      <div
        className={cn(
          "mt-6 min-h-0 overflow-y-auto",
          readyUrl ? "" : "max-h-[min(56dvh,520px)] pr-1",
        )}
      >
        {readyBody}
      </div>
    </Dialog>
  );
}
