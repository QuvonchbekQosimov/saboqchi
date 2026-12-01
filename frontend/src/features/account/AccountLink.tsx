"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readAccount } from "./account-api";

export function AccountLink({ current, className }: { current: string; className?: string }) {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    readAccount(controller.signal).then(account => {
      if (!controller.signal.aborted) setSignedIn(Boolean(account));
    }).catch(() => {
      if (!controller.signal.aborted) setSignedIn(false);
    });
    return () => controller.abort();
  }, [current]);

  const href = signedIn ? "/hisob" : "/kirish";
  return (
    <Link className={className} href={href} aria-current={current === href ? "page" : undefined}>
      {signedIn ? "Hisobim" : "Kirish"}
    </Link>
  );
}
