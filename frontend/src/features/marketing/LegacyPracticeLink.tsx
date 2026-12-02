"use client";

import { useEffect } from "react";

export function LegacyPracticeLink() {
  useEffect(() => {
    function restoreLink() {
      const source = new URLSearchParams(location.search).get("manba");
      if (source || location.hash === "#manbali-mashq") {
        const destination = new URL("/ozlashtirish", location.origin);
        if (source) destination.searchParams.set("manba", source);
        location.replace(destination.href);
      }
    }
    restoreLink();
    window.addEventListener("hashchange", restoreLink);
    return () => window.removeEventListener("hashchange", restoreLink);
  }, []);
  return null;
}
