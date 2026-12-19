"use client";

import { useEffect } from "react";

/** Mirrors Radix's scroll lock on <body> to <html>, so the page can't scroll behind a dialog. */
export function ScrollLockSync() {
  useEffect(() => {
    const sync = () => {
      if (document.body.hasAttribute("data-scroll-locked")) document.documentElement.setAttribute("data-scroll-locked", "");
      else document.documentElement.removeAttribute("data-scroll-locked");
    };
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { attributes: true, attributeFilter: ["data-scroll-locked"] });
    sync();
    return () => observer.disconnect();
  }, []);
  return null;
}
