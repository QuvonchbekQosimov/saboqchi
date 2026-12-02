"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { type Account, type Dashboard, accountCommand, accountError, readAccountSession, readDashboard } from "./account-api";
import { callApi } from "@/shared/api/http-client";
import styles from "./account.module.css";

const plans: Record<string,string> = {"personal-1":"Shaxsiy · 1 oy","personal-3":"Shaxsiy · 3 oy","personal-12":"Shaxsiy · 1 yil",group:"Tashkilot piloti"};
type Defense = {id:string;title:string;date:string;passed:boolean;participant:string};

export function AccountSettings({account, onAccount}: {account:Account;onAccount:(value:Account)=>void}) {
  const [emailEnabled,setEmailEnabled]=useState(false);
  const [dashboard,setDashboard]=useState<Dashboard>();
  const [defenses,setDefenses]=useState<Defense[]>();
  const [historyFailed,setHistoryFailed]=useState(false);
  const [sending,setSending]=useState(false);
  const [sentCode,setSentCode]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");

  useEffect(()=>{
    const abort=new AbortController();
    readDashboard(abort.signal).then(setDashboard).catch(err=>{if(!abort.signal.aborted)setError(accountError(err));});
    readAccountSession(abort.signal).then(info=>setEmailEnabled(!!info.emailEnabled)).catch(()=>{});
    callApi<{rooms:Defense[]}>("/laboratoriyalar/himoya/api/history",{signal:abort.signal,cache:"no-store"})
      .then(data=>setDefenses(data.rooms)).catch(()=>{if(!abort.signal.aborted)setHistoryFailed(true);});
    return ()=>abort.abort();
  },[account.id]);

  async function run(action:()=>Promise<void>) {
    if(sending)return;
    setMessage("");setError("");setSending(true);
    try{await action();}catch(err){setError(accountError(err));}
    finally{setSending(false);}
  }

  function submitName(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const name=String(new FormData(event.currentTarget).get("name")||"").trim();
    void run(async()=>{
      await accountCommand("profile",{name});
      onAccount({...account,name});setMessage("Ism yangilandi.");
    });
  }
  function submitPassword(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const values=new FormData(event.currentTarget);
    const current=String(values.get("current")||""),password=String(values.get("password")||"");
    if(password!==values.get("confirmation")){setError("Yangi parollar bir xil bo‘lishi kerak.");return;}
    void run(async()=>{
      await accountCommand("change-password",{current,password});
      location.assign("/kirish");
    });
  }
  function submitDeletion(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const password=String(new FormData(event.currentTarget).get("password")||"");
    if(!window.confirm("Hisobingiz va ulashilgan materiallaringizni butunlay o‘chirasizmi?"))return;
    void run(async()=>{
      await accountCommand("delete-account",{password});
      location.assign("/kirish");
    });
  }

  return <div className={styles.accountSettings}>
    <h2>Hisob sozlamalari</h2>
    <form className={styles.form} onSubmit={submitName}>
      <label className={styles.field}>Ko‘rinadigan ism<input name="name" defaultValue={account.name} autoComplete="name" required maxLength={64}/></label>
      <button className={styles.secondary} disabled={sending}>Ismni saqlash</button>
    </form>
    <details>
      <summary>Parolni o‘zgartirish</summary>
      <form className={styles.form} noValidate onSubmit={submitPassword}>
        <label className={styles.field}>Hozirgi parol<input name="current" type="password" autoComplete="current-password" required/></label>
        <label className={styles.field}>Yangi parol<input name="password" type="password" autoComplete="new-password" minLength={15} required/></label>
        <label className={styles.field}>Yangi parolni takrorlang<input name="confirmation" type="password" autoComplete="new-password" required/></label>
        <button className={styles.secondary} disabled={sending}>Parolni yangilash</button>
      </form>
    </details>
    {emailEnabled && (account.email_verified ? <p>Email tasdiqlangan.</p> : <div>
      <button type="button" className={styles.secondary} disabled={sending} onClick={()=>void run(async()=>{
        await accountCommand("email-verification");setSentCode(true);setMessage("Emailni tekshiring. Kod 15 daqiqa amal qiladi.");
      })}>{sentCode?"Kodni qayta yuborish":"Emailni tasdiqlash uchun kod yuborish"}</button>
      {sentCode && <form className={styles.form} onSubmit={event=>{
        event.preventDefault();
        const code=String(new FormData(event.currentTarget).get("code")||"").trim();
        void run(async()=>{await accountCommand("verify-email",{code});onAccount({...account,email_verified:true});setMessage("Email tasdiqlandi.");});
      }}>
        <label className={styles.field}>Email tasdiqlash kodi<input name="code" autoComplete="one-time-code" required/></label>
        <button className={styles.secondary} disabled={sending}>Emailni tasdiqlash</button>
      </form>}
    </div>)}
    {message && <p role="status">{message}</p>}
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {dashboard && <>
      <section aria-labelledby="account-plan">
        <h2 id="account-plan">Tarif va AI limiti</h2>
        <p>Joriy tarif · Bepul pilot</p>
        <p>{dashboard.practiceAi.enabled ? `O‘zlashtirishda bu oy ${dashboard.practiceAi.used} / ${dashboard.practiceAi.limit} ta Gemini so‘rovi ishlatildi.`:"Gemini ulanishi sozlanmagan."}</p>
        {dashboard.plans.length>0 && <ul>{dashboard.plans.map(item=><li key={item.plan}>{plans[item.plan]??item.plan} · Ariza saqlangan</li>)}</ul>}
      </section>
      <section aria-labelledby="account-sources">
        <h2 id="account-sources">Ulashilgan manbalar</h2>
        {dashboard.sources.length ? <ul>{dashboard.sources.map(source=><li key={source.id}><Link href={"/ozlashtirish?manba="+source.id}>{source.preview}</Link></li>)}</ul> : <p>Hozircha ulashilgan manba yo‘q.</p>}
      </section>
    </>}
    <section aria-labelledby="account-defense">
      <h2 id="account-defense">Ilmiy himoyalar arxivi</h2>
      {defenses?.length ? <ul>{defenses.map(room=><li key={room.id}>
        <a href={"/laboratoriyalar/himoya/?room="+encodeURIComponent(room.id)+"#participant="+encodeURIComponent(room.participant)}>{room.title}</a>
        {" · "+new Date(room.date).toLocaleDateString("uz-UZ",{timeZone:"Asia/Tashkent"})}
      </li>)}</ul> : <p>{historyFailed?"Himoyalar arxivi hozir ochilmadi.":defenses?"Hozircha hisobga bog‘langan yakuniy himoya yo‘q.":"Arxiv yuklanmoqda…"}</p>}
    </section>
    <details className={styles.accountDeletion}>
      <summary>Hisobni o‘chirish</summary>
      <p>Hisob, tarif arizalari, ulashilgan manbalar va chop etilgan darslar o‘chiriladi. Ishtirokchilarga berilgan dars yoki himoya bayonnomasi nusxalari saqlanadi.</p>
      <form className={styles.form} onSubmit={submitDeletion}>
        <label className={styles.field}>Hisobni o‘chirish uchun parol<input name="password" type="password" autoComplete="current-password" required maxLength={128}/></label>
        <button type="submit" className={styles.deleteButton} disabled={sending}>Hisobni butunlay o‘chirish</button>
      </form>
    </details>
  </div>;
}
