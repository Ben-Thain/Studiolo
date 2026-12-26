"use client";

import { useEffect, useState } from "react";

/** True when viewport width is below 900px (mobile shell breakpoint). */
export function usePhoneViewport(): boolean {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 899px)");
    const sync = () => setPhone(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  return phone;
}