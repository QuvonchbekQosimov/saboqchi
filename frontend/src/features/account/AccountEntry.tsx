"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { accountReturn } from "@/shared/account-return";
import { ArrowUpRight } from "lucide-react";
import { type AccountAction } from "./account-api";
import { AccountForm } from "./AccountForm";
import styles from "./account.module.css";

export function AccountEntry({ action }: { action: AccountAction }) {
  const registering = action === "register";
  const [destination,setDestination]=useState<string>();
  useEffect(()=>{
    const query=new URLSearchParams(location.search);
    setDestination(accountReturn(query.get("next") || query.get("keyingi"),location.hash));
  },[]);
  const other=registering?"/login":"/royxatdan-otish";
  return (
    <div className={styles.entry}>
      <section className={styles.panel} aria-labelledby="account-title">
        <h1 id="account-title" className={styles.title}>{registering ? "Ro‘yxatdan o‘tish" : "Saboqchiga kirish"}</h1>
        <AccountForm action={action} />
        {!registering && <p className={styles.switch}><Link href="/parolni-tiklash">Parolni unutdingizmi?</Link></p>}
        <p className={styles.switch}>
          {registering ? "Hisobingiz bormi?" : "Saboqchida yangimisiz?"}{" "}
          <Link href={destination ? other + "?" + new URLSearchParams({next:destination}) : other}>
            {registering ? "Kirish" : "Hisob ochish"}
          </Link>
        </p>
      </section>
      <aside className={styles.preview}>
        <img
          src="/dizayn/oquvchi-ustoz-kobalt.webp"
          alt="O‘quvchi → Ustoz. Ikkalasi ham siz."
          width={1659}
          height={948}
        />
        <Link href="/namuna">
          Hisobsiz namuna mashqi <ArrowUpRight size={17} aria-hidden="true" />
        </Link>
      </aside>
    </div>
  );
}
