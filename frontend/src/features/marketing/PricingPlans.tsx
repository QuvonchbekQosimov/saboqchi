"use client";

import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { useState } from "react";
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

export function PricingPlans() {
  const [term, setTerm] = useState<(typeof personalTerms)[number]>(personalTerms[0]);

  return (
    <div className={styles.plans}>
      <article className={styles.plan} aria-labelledby="free-plan">
        <header className={styles.planHeader}>
          <h2 id="free-plan">Bepul</h2>
          <p>Namuna bilan tanishish uchun</p>
        </header>
        <p className={styles.price}><strong>0</strong><span>so‘m</span></p>
        <Features items={["Tayyor namuna dars", "Raqamli doska va yozma xulosa"]} />
        <p className={styles.planNote}>
          <strong>Rejadagi AI limiti</strong>
          Oyiga 100 ta chat so‘rovi va bir martalik 2 soatlik AI mashqi.
        </p>
        <Link className={`${styles.action} ${styles.primaryAction}`} href="/namuna">
          Bepul sinash <ArrowUpRight size={17} aria-hidden="true" />
        </Link>
      </article>

      <article className={`${styles.plan} ${styles.personal}`} aria-labelledby="personal-plan">
        <header className={styles.planHeader}>
          <h2 id="personal-plan">Shaxsiy</h2>
          <p>Muntazam o‘rganish va mashq uchun</p>
        </header>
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
          "Kuniga 2 soatgacha AI mashqi",
          term.months === 1 ? "1 ta himoya mashqi (30 daqiqa)" : `${term.months} ta himoya mashqi, har biri 30 daqiqa`,
        ]} />
        <Link className={styles.action} href="/#namoyish">
          Dars namoyishini ko‘rish <ArrowUpRight size={17} aria-hidden="true" />
        </Link>
      </article>

      <article className={styles.plan} aria-labelledby="group-plan">
        <header className={styles.planHeader}>
          <h2 id="group-plan">Tashkilotlar uchun</h2>
          <p>Guruh mashg‘ulotlari uchun pilot</p>
        </header>
        <p className={styles.price}><strong>{formatAmount(790000)}</strong><span>so‘m / oy</span></p>
        <Features items={["Guruhga oyiga 50 ta mashq", "Har bir mashq 30 daqiqa"]} />
        <p className={styles.planNote}>Ishtirokchilar soni pilotda kelishiladi.</p>
        <Link className={styles.action} href="/#himoya">
          Himoya namunasini ko‘rish <ArrowUpRight size={17} aria-hidden="true" />
        </Link>
      </article>
    </div>
  );
}
