"use client";

let iosSwitch: HTMLInputElement | null = null;
let iosSwitchLabel: HTMLLabelElement | null = null;

function ensureIosSwitch() {
  if (typeof document === "undefined") return;
  if (iosSwitch) return;
  const id = "studiolo-ios-haptic-switch";
  iosSwitch = document.createElement("input");
  iosSwitch.type = "checkbox";
  iosSwitch.id = id;
  iosSwitch.setAttribute("switch", "");
  iosSwitch.className = "sr-only";
  iosSwitch.setAttribute("aria-hidden", "true");
  iosSwitch.tabIndex = -1;

  iosSwitchLabel = document.createElement("label");
  iosSwitchLabel.htmlFor = id;
  iosSwitchLabel.className = "sr-only";
  iosSwitchLabel.setAttribute("aria-hidden", "true");

  document.body.append(iosSwitch, iosSwitchLabel);
}

/** Genuine Taptic feedback on iOS Safari 17.4+ via switch label click. */
export function iosSelectionHaptic() {
  try {
    ensureIosSwitch();
    if (!iosSwitch || !iosSwitchLabel) return;
    iosSwitch.checked = !iosSwitch.checked;
    iosSwitchLabel.click();
    iosSwitch.checked = !iosSwitch.checked;
  } catch {
    // ignore
  }
}

let lastHapticAt = 0;

export function mobileHaptic(ms = 10) {
  const now = Date.now();
  if (now - lastHapticAt < 80) return;
  lastHapticAt = now;
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(ms);
    } catch {
      // ignore
    }
  }
  iosSelectionHaptic();
}

export function HapticSwitchHost() {
  return null;
}