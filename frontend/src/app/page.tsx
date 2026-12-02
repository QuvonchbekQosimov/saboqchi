import Link from "next/link";
import { BookOpen, ChevronDown, ClipboardCheck, GraduationCap, Presentation } from "lucide-react";
import { DefensePreview } from "@/features/marketing/DefensePreview";
import { LessonWalkthrough } from "@/features/marketing/LessonWalkthrough";
import { LegacyPracticeLink } from "@/features/marketing/LegacyPracticeLink";
import { PricingPlans } from "@/features/marketing/PricingPlans";
import { RoomPreview } from "@/features/marketing/RoomPreview";
import { Site } from "@/features/marketing/SiteChrome";
import { laboratories, laboratoryHref } from "@/shared/laboratories";
import "./site.css";
import "./studio.css";

export const metadata = { alternates: { canonical: "/" } };

const modeDetails = {
  teach: { icon: Presentation, copy: "Sinf oching, talabalarni taklif qiling va interaktiv doskada dars o‘ting.", action: "Sinfni ochish" },
  defend: { icon: GraduationCap, copy: "Taqdimot qiling, ustoz-hakamni taklif qiling va kengash savollariga javob bering.", action: "Himoyani ochish" },
  learn: { icon: BookOpen, copy: "Matn yoki PDF bilan ishlang, manba bo‘yicha savol bering va mashq bajaring.", action: "Mashqni ochish" },
} as const;

const steps = [
  { title: "O‘rganing", text: "Manbani o‘qing va savol berib tushunchalarni aniqlashtiring.", icon: BookOpen },
  { title: "Tushuntiring", text: "Fikringizni doskada ko‘rsating yoki taqdimotda asoslang.", icon: Presentation },
  { title: "Xulosa chiqaring", text: "Javoblar va fikr-mulohazalar orqali qaysi jihatni qayta ko‘rish kerakligini aniqlang.", icon: ClipboardCheck },
];

const questions = [
  { question: "Hisobsiz nimani sinab ko‘rish mumkin?", answer: "Bosh sahifadagi interaktiv namunalar va tayyor mashq hisobsiz ishlaydi. Jonli sinfni boshqarish va hisobotlaringizni ko‘rish uchun hisobga kiring." },
  { question: "Talaba va ustoz-hakam qanday qo‘shiladi?", answer: "Jonli sinf talaba uchun taklif havolasini beradi. Ilmiy himoyada himoyachi ustoz-hakam uchun alohida taklif yaratadi." },
  { question: "O‘zlashtirish uchun qanday manba ishlata olaman?", answer: "Matnni yozishingiz yoki PDF va TXT faylini yuklashingiz mumkin. Suhbat va mashq yuklangan matnga tayanadi." },
];

export default function Home() {
  return (
    <Site current="/">
      <div className="landing" id="sahifa-boshi">
        <LegacyPracticeLink />
        <section id="kirish" className="home-hero home-wrap" aria-labelledby="home-title">
          <div className="home-hero-copy">
            <p className="home-kicker"><span />Saboqchi ta’lim muhiti</p>
            <h1 id="home-title">O‘quvchi <span className="home-hero-arrow">→</span> Ustoz</h1>
            <p className="home-intro">Manba bilan o‘rganing, jonli sinfda dars o‘ting va ilmiy ishingizni kengash oldida himoya qiling.</p>
            <div className="home-actions">
              <a className="home-button home-primary" href="#laboratoriyalar">Rejimni tanlash</a>
              <a className="home-button home-secondary" href="#namoyish">Namunani sinash</a>
            </div>
          </div>
          <RoomPreview />
        </section>

        <section className="home-wrap home-section" id="laboratoriyalar" aria-labelledby="lab-title">
          <div className="home-section-heading">
            <h2 id="lab-title">Ish joyingizni tanlang</h2>
            <p>Jonli sinf, ilmiy himoya yoki manba bilan mashq.</p>
          </div>
          <div className="home-modes">
            {laboratories.map(({ mode, label, href }) => {
              const { icon: Icon, copy, action } = modeDetails[mode];
              return <article className="home-mode" key={mode}>
                <span className="home-icon"><Icon size={23} aria-hidden="true" /></span>
                <h3>{label}</h3><p>{copy}</p>
                <a className="home-mode-link" href={href}>{action}</a>
              </article>;
            })}
          </div>
        </section>

        <section className="home-process" id="jarayon" aria-labelledby="process-title">
          <div className="home-wrap">
            <span id="goya" />
            <h2 id="process-title">Qanday ishlaydi?</h2>
            <ol>
              {steps.map(({ title, text, icon: Icon }) => <li key={title}>
                <span className="home-icon"><Icon size={21} aria-hidden="true" /></span>
                <div><h3>{title}</h3><p>{text}</p></div>
              </li>)}
            </ol>
          </div>
        </section>

        <section className="home-wrap home-section home-demo" id="namoyish" aria-labelledby="demo-title">
          <div className="home-demo-copy">
            <p className="home-kicker"><span />Jonli dars namunasi</p>
            <h2 id="demo-title">Endi ustoz rolini sinang</h2>
            <p>Yaxshi savol qanday berilishini ko‘ring. So‘ng AI o‘quvchi va Madinaning savollariga javob berib mashq qiling.</p>
            <small>Savollar namuna uchun oldindan yozilgan.</small>
          </div>
          <LessonWalkthrough className="home-demo-card" />
        </section>

        <section className="home-defense-section" id="himoya" aria-labelledby="defense-title">
          <div className="home-wrap home-demo">
            <div className="home-demo-copy">
              <p className="home-kicker"><span />Ilmiy himoya namunasi</p>
              <h2 id="defense-title">Himoyaga savol-javob bilan tayyorlaning</h2>
              <p>Kengash a’zosini tanlang, uning savolini ko‘ring va tadqiqotchi javobini oching.</p>
              <a className="home-button home-secondary" href={laboratoryHref("defend")}>Himoya xonasiga kirish</a>
            </div>
            <DefensePreview className="home-demo-card" />
          </div>
        </section>

        <section className="home-wrap home-section" id="tariflar" aria-labelledby="home-pricing-title">
          <div className="home-section-heading">
            <div><h2 id="home-pricing-title">Tariflar</h2><p>Bepul namuna ochiq. Shaxsiy va guruh obunalari rejalashtirilgan.</p></div>
            <Link href="/tariflar" className="home-mode-link">Tariflar tafsiloti</Link>
          </div>
          <PricingPlans heading="h3" />
        </section>

        <section className="home-wrap home-section home-faq" id="savollar" aria-labelledby="faq-title">
          <h2 id="faq-title">Boshlashdan oldin</h2>
          <div className="home-faq-list">
            {questions.map(({ question, answer }) => <details key={question}>
              <summary>{question}<ChevronDown size={18} aria-hidden="true" /></summary><p>{answer}</p>
            </details>)}
          </div>
        </section>

        <section className="home-wrap home-section home-final" id="boshlash" aria-labelledby="start-title">
          <div className="home-final-inner">
            <h2 id="start-title">Mashg‘ulotni boshlang</h2>
            <nav aria-label="Mashg‘ulot rejimlari">
              {laboratories.map(({ href, label }) => <a className="home-button" key={label} href={href}>{label}</a>)}
            </nav>
          </div>
        </section>
      </div>
    </Site>
  );
}
