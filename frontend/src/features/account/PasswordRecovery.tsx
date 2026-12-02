"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { accountCommand, accountError, readAccountSession } from "./account-api";
import styles from "./account.module.css";

export function PasswordRecovery() {
  const [pending,setPending]=useState(false);
  const [done,setDone]=useState(false);
  const [error,setError]=useState("");
  const [emailEnabled,setEmailEnabled]=useState(false);
  const [notice,setNotice]=useState("");
  const emailField=useRef<HTMLInputElement>(null);
  useEffect(()=>{
    const abort=new AbortController();
    readAccountSession(abort.signal).then(result=>setEmailEnabled(!!result.emailEnabled)).catch(()=>{});
    return ()=>abort.abort();
  },[]);
  async function sendEmail(){
    const email=emailField.current?.value.trim();
    if(!email){setError("Email manzilni kiriting.");emailField.current?.focus();return;}
    setPending(true);setError("");setNotice("");
    try{
      await accountCommand("email-recovery",{email});
      setNotice("Manzil hisobga bog‘langan bo‘lsa, 15 daqiqa amal qiladigan kod yuborildi.");
    }catch(err){setError(accountError(err));}
    finally{setPending(false);}
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    const email=String(data.get("email")||"").trim();
    const code=String(data.get("code")||"").trim();
    const password=String(data.get("password")||"");
    if(!email || code.length!==43 || Array.from(password).length<15 || Array.from(password).length>128){
      setError("Email, bir martalik kod va 15–128 belgili yangi parolni kiriting.");return;
    }
    setPending(true);setError("");
    try{await accountCommand("reset-password",{email,code,password});setDone(true);}
    catch(error){setError(accountError(error));}
    finally{setPending(false);}
  }
  return <section className={styles.panel}>
    <h1 className={styles.title}>Parolni tiklash</h1>
    {done ? <p role="status">Parol yangilandi. <Link href="/kirish">Hisobga kiring</Link>.</p> : <>
      <p>{emailEnabled?"Email orqali kod oling yoki avval saqlagan zaxira kodingizni kiriting.":"Hisobim sahifasida avval yaratilgan bir martalik koddan foydalaning."}</p>
      <form className={styles.form} noValidate onSubmit={submit}>
        <label className={styles.field}>Email manzil<input name="email" ref={emailField} type="email" autoComplete="username" required /></label>
        {emailEnabled && <button type="button" className={styles.secondary} disabled={pending} onClick={()=>void sendEmail()}>Emailga kod yuborish</button>}
        {notice && <p role="status">{notice}</p>}
        <label className={styles.field}>Tiklash kodi<input name="code" autoComplete="off" required /></label>
        <label className={styles.field}>Yangi parol<input name="password" type="password" autoComplete="new-password" minLength={15} maxLength={128} required /></label>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <button className={styles.primary} type="submit" disabled={pending}>{pending?"Yangilanmoqda…":"Parolni yangilash"}</button>
      </form>
    </>}
  </section>;
}
