"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { type Account, accountError, endAccountSession, readAccount } from "./account-api";
import styles from "./account.module.css";

export function AccountScreen() {
  const router = useRouter();
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    readAccount(controller.signal).then(result => {
      if (!controller.signal.aborted) setAccount(result);
    }).catch(failure => {
      if (!controller.signal.aborted) setError(accountError(failure));
    });
    return () => controller.abort();
  }, [retry]);

  async function logout() {
    setSigningOut(true);
    setError("");
    try {
      await endAccountSession();
      router.replace("/kirish");
    } catch (failure) {
      setError(accountError(failure));
      setSigningOut(false);
    }
  }

  return (
    <section className={`${styles.panel} ${styles.profile}`} aria-labelledby="profile-title">
      <h1 id="profile-title" className={styles.title}>Hisobim</h1>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {account === undefined && (
        error
          ? <button type="button" className={styles.secondary} onClick={() => { setError(""); setRetry(value => value + 1); }}>Qayta urinish</button>
          : <p role="status">Hisob tekshirilmoqda…</p>
      )}
      {account === null && (
        <div className={styles.profileActions}>
          <Link className={styles.primary} href="/kirish">Hisobga kirish</Link>
          <Link className={styles.secondary} href="/royxatdan-otish">Hisob ochish</Link>
        </div>
      )}
      {account && (
        <>
          <dl className={styles.profileDetails}>
            <div><dt>Ism</dt><dd>{account.name}</dd></div>
            <div><dt>Email manzil</dt><dd>{account.email}</dd></div>
          </dl>
          <a className="button secondary" href="/laboratoriyalar/sinf/closed.html?history=1">O‘tgan darslar</a>
          <div className={styles.profileActions}>
            <Link className={styles.primary} href="/#laboratoriyalar">Laboratoriyani tanlash <ArrowUpRight size={17} aria-hidden="true" /></Link>
            <button type="button" className={styles.secondary} disabled={signingOut} onClick={logout}>
              {signingOut ? "Chiqilmoqda…" : "Hisobdan chiqish"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
