"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { accountCommand, readAccount } from "../account/account-api";
import { ApiError, report } from "@/shared/api/http-client";
import styles from "./pricing.module.css";

const personalTerms = [
  { label: "1 oy", months: 1, total: 68650, unit: "oy" },
  { label: "3 oy", months: 3, total: 204000, unit: "3 oy" },
  { label: "1 yil", months: 12, total: 810000, unit: "yil" },
] as const;

const amountFormatter = new Intl.NumberFormat("en-US");

function formatAmount(amount: number) {
  // Keep the space used in so‘m prices consistent across servers and browsers.
  return amountFormatter.format(amount).replaceAll(",", "\u00a0");
}

function Features({ items }: { items: readonly string[] }) {
  return (
    <ul className={styles.features}>
      {items.map(item => (
        <li key={item}><Check size={17} aria-hidden="true" /> <span>{item}</span></li>
      ))}
    </ul>
  );
}

export function PricingPlans({heading: Heading = "h2"}: {heading?: "h2" | "h3"}) {
  const [term, setTerm] = useState<(typeof personalTerms)[number]>(personalTerms[0]);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [signIn, setSignIn] = useState(false);
  useEffect(()=>{
    try {
      const selected=sessionStorage.getItem("saboqchi-plan-choice");
      const option=personalTerms.find(item=>"personal-"+item.months===selected);
      if(option)setTerm(option);
    } catch {}
  },[]);

  function requireAccount(plan:string){
    try {sessionStorage.setItem("saboqchi-plan-choice",plan);} catch {}
    setFeedback("Tarifga ariza topshirish uchun hisobingizga kiring. Ariza yuborilganda to‘lov olinmaydi.");
    setSignIn(true);
  }

  async function requestPlan(plan: string) {
    setSending(true);
    setFeedback("");
    setSignIn(false);
    try {
      if(!await readAccount(AbortSignal.timeout(6000))){requireAccount(plan);return;}
      await accountCommand("plan-request", { plan });
      setFeedback("Arizangiz saqlandi. Onlayn to‘lov hali ulanmagan.");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        requireAccount(plan);
        return;
      }
      setFeedback(report(error));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className={styles.plans}>
      <article className={styles.plan} aria-labelledby="free-plan">
        <div className={styles.planHeader}>
          <Heading id="free-plan">Bepul</Heading>
          <p>Namuna bilan tanishish uchun</p>
        </div>
        <p className={styles.price}><strong>0</strong><span>so‘m</span></p>
        <Features items={["Tayyor namuna dars", "Raqamli doska va yozma xulosa"]} />
        <p className={styles.planNote}>
          <strong>O‘zlashtirishdagi Gemini so‘rovlari</strong>
          Hisob bilan oyiga 100 ta. Mehmonlar uchun 24 soatda bir tarmoq manziliga 5 ta.
        </p>
        <Link className={`${styles.action} ${styles.primaryAction}`} href="/namuna">
          Bepul sinash
        </Link>
      </article>

      <article className={`${styles.plan} ${styles.personal}`} aria-labelledby="personal-plan">
        <div className={styles.planHeader}>
          <Heading id="personal-plan">Shaxsiy</Heading>
          <p>Muntazam o‘rganish va mashq uchun</p>
        </div>
        <div role="status">
          <p className={styles.price}><strong>{formatAmount(term.total)}</strong><span>so‘m / {term.unit}</span></p>
          <p className={styles.monthly}>
            {term.months > 1 ? `Oyiga ${formatAmount(term.total / term.months)} so‘mga teng` : null}
          </p>
        </div>
        <fieldset className={styles.termField}>
          <legend>Obuna muddati</legend>
          <div className={styles.terms}>
            {personalTerms.map(option => (
              <label className={styles.term} key={option.months}>
                <input
                  type="radio"
                  name="pricing-term"
                  checked={option.months === term.months}
                  onChange={() => setTerm(option)}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Features items={[
          "AI ustoz va AI o‘quvchilar bilan chat",
          "Obuna imkoniyatlari rejalashtirilgan",
          term.months === 1 ? "1 ta himoya mashqi (30 daqiqa)" : `${term.months} ta himoya mashqi, har biri 30 daqiqa`,
        ]} />
        <button type="button" className={styles.action} disabled={sending} onClick={() => void requestPlan(`personal-${term.months}`)}>
          Shaxsiy tarifga ariza
        </button>
      </article>

      <article className={styles.plan} aria-labelledby="group-plan">
        <div className={styles.planHeader}>
          <Heading id="group-plan">Tashkilotlar uchun</Heading>
          <p>Guruh mashg‘ulotlari uchun pilot</p>
        </div>
        <p className={styles.price}><strong>{formatAmount(790000)}</strong><span>so‘m / oy</span></p>
        <Features items={["Guruhga oyiga 50 ta mashq", "Har bir mashq 30 daqiqa"]} />
        <p className={styles.planNote}>Ishtirokchilar soni pilotda kelishiladi.</p>
        <button type="button" className={styles.action} disabled={sending} onClick={() => void requestPlan("group")}>
          Pilot uchun ariza
        </button>
      </article>
      <div className={styles.planFeedback} role="status" hidden={!feedback && !sending}>
        {sending ? "Hisob va ariza tekshirilmoqda…" : feedback}
        {signIn && <> <Link href="/kirish?keyingi=/tariflar">Hisobga kirish</Link></>}
      </div>
    </div>
  );
}
