"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { type Account, accountCommand, accountError, endAccountSession, readAccount } from "./account-api";
import styles from "./account.module.css";
import { AccountSettings } from "./AccountSettings";

export function AccountScreen() {
  const router = useRouter();
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [recovery,setRecovery]=useState("");
  const [copyStatus,setCopyStatus]=useState("");
  const recoveryOutput=useRef<HTMLOutputElement>(null);
  const [recovering,setRecovering]=useState(false);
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

  async function makeRecovery() {
    setRecovering(true);setError("");setCopyStatus("");
    try {setRecovery((await accountCommand<{code:string}>("recovery-code")).code);}
    catch(error){setError(accountError(error));}
    finally{setRecovering(false);}
  }

  async function copyRecovery() {
    try {
      await navigator.clipboard.writeText(recovery);
      setCopyStatus("Tiklash kodi nusxalandi.");
    } catch {
      const code=recoveryOutput.current;
      const selection=window.getSelection();
      if(code && selection){
        const range=document.createRange();
        range.selectNodeContents(code);selection.removeAllRanges();selection.addRange(range);
      }
      setCopyStatus("Kod belgilandi. Uni qo‘lda nusxalashingiz mumkin.");
    }
  }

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
            <div><dt>Email manzil</dt><dd className={styles.emailValue} dir="ltr"><span>{account.email.slice(0, account.email.lastIndexOf("@"))}</span><wbr /><span>{account.email.slice(account.email.lastIndexOf("@"))}</span></dd></div>
          </dl>
          <AccountSettings account={account} onAccount={setAccount} />
          <div className={styles.recoveryBlock}>
            <button className={styles.secondary} type="button" disabled={recovering} onClick={()=>void makeRecovery()}>
              {recovering?"Kod yaratilmoqda…":"Bir martalik tiklash kodi yaratish"}
            </button>
            {recovery && <>
              <p>Kodni xavfsiz joyga saqlang. Yangi kod avvalgisini almashtiradi.</p>
              <output className={styles.recoveryCode} aria-label="Bir martalik tiklash kodi" ref={recoveryOutput}>{recovery}</output>
              <button className={styles.secondary} type="button" onClick={()=>void copyRecovery()}>Nusxalash</button>
              {copyStatus && <p role="status">{copyStatus}</p>}
            </>}
          </div>
          <div className={styles.profileActions}>
            <a className={styles.secondary} href="/laboratoriyalar/sinf/closed.html?history=1">O‘tgan darslar</a>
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
