import { AREA_COPY, SITES_COPY } from "@/lib/sites/copy";

export type SettingsInput = {
  name: string;
  seoTitle: string;
  seoDescription: string;
};

export type SettingsIssue = {
  field: "name" | "seoTitle" | "seoDescription";
  error: string;
};

/** Client and server limits for the Settings form. */
export function settingsIssue(input: SettingsInput): SettingsIssue | null {
  const name = input.name.trim();
  if (name.length < 1) {
    return { field: "name", error: SITES_COPY.nameRequired };
  }
  if (name.length > 60) {
    return { field: "name", error: SITES_COPY.nameTooLong };
  }
  if (input.seoTitle.length > 70) {
    return { field: "seoTitle", error: AREA_COPY.seoTitleTooLong };
  }
  if (input.seoDescription.length > 200) {
    return { field: "seoDescription", error: AREA_COPY.seoDescriptionTooLong };
  }
  return null;
}

/** 8 to 72 characters. Empty means the dialog should stay open. */
export function passwordIssue(password: string): string | null {
  if (password.length < 8 || password.length > 72) {
    return AREA_COPY.passwordLength;
  }
  return null;
}
