export type ShareOrCopyResult = "shared" | "copied" | "aborted";

export async function shareOrCopyUrl({
  title,
  url,
}: {
  title: string;
  url: string;
}): Promise<ShareOrCopyResult> {
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function"
  ) {
    try {
      await navigator.share({ title, url });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return "aborted";
      }
    }
  }
  await copyTextToClipboard(url);
  return "copied";
}

export async function copyTextToClipboard(text: string): Promise<void> {
  if (typeof navigator === "undefined") return;
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    // Fall through to execCommand.
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.left = "-9999px";
  document.body.appendChild(area);
  area.select();
  document.execCommand("copy");
  area.remove();
}