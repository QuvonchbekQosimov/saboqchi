import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUp, ArrowUpRight, BookOpen, ChevronDown, GraduationCap, MessageCircle, Repeat2 } from "lucide-react";
import { BrandLink } from "@/shared/ui/BrandLink";
import { AccountLink } from "@/features/account/AccountLink";
import { DefensePreview } from "@/features/marketing/DefensePreview";
import { LessonWalkthrough } from "@/features/marketing/LessonWalkthrough";
import { LessonBoard } from "@/features/marketing/LessonBoard";
import { LegacyPracticeLink } from "@/features/marketing/LegacyPracticeLink";
import { laboratoryHref } from "@/shared/laboratories";
import "@fontsource-variable/outfit";
import "./studio.css";

const steps = [
  { title: "Avval o‘rganing", text: "Mavzuni tanlang. AI ustoz uni misol bilan tushuntiradi. Tushunarsiz joyini so‘rab oling.", icon: BookOpen },
  { title: "Rollarni almashtiring", text: "Mavzuni o‘z so‘zingiz bilan ayting. Mashg‘ulotda AI o‘quvchilar va taklif qilingan do‘stlar qatnashishi mumkin.", icon: Repeat2 },
  { title: "Savollarga javob bering", text: "Qatnashchilar savol berishadi. Javob berayotganda qaysi fikrni yaxshi tushunganingizni va qaysi joyini yana ko‘rib chiqish kerakligini sezasiz.", icon: MessageCircle },
];

const questions = [
  {
    question: "AI bilan yolg‘iz boshlay olamanmi?",
    answer: "Ha. Mavzuni tanlab, AI bilan darsni boshlashingiz mumkin. Sahifadagi namuna esa AI ulanishisiz ishlaydi.",
  },
  {
    question: "Do‘stlarim va ustozim qanday qatnashadi?",
    answer: "Jonli sinfda talabalar uchun taklif havolasini olasiz. Himoyani boshlaganingizda ustoz-hakam uchun alohida havola beriladi. U orqali ustoz savol beradi va ovoz beradi.",
  },
  {
    question: "Himoya mashqida nima qilaman?",
    answer: "Ishingizni tanishtirasiz, qanday usulni tanlaganingizni asoslab berasiz va savollarga javob berishni mashq qilasiz. Bu usul dissertatsiya, loyiha yoki boshqa taqdimotga tayyorlanishda qo‘l keladi.",
  },
];

function NextSection({ to, children }: { to: string; children: string }) {
  return (
    <div className="landing-width section-next">
      <a className="section-next-link" href={`#${to}`}>
        {children} <ArrowDown size={18} aria-hidden="true" />
      </a>
    </div>
  );
}

export default function Home() {
  return (
    <div className="landing" id="sahifa-boshi" tabIndex={-1}>
      <a href="#asosiy" className="landing-skip">Asosiy qismga o‘tish</a>
      <header className="landing-header">
        <div className="landing-width landing-header-inner">
          <BrandLink className="landing-brand" />
          <nav aria-label="Bosh sahifa bo‘limlari">
            <a href="#jarayon">Qanday ishlaydi</a>
            <a href="#laboratoriyalar">Laboratoriyalar</a>
            <a href="#himoya">Himoya mashqi</a>
            <a href="#elonlar">Dars e’lonlari</a>
            <AccountLink current="/" />
          </nav>
          <a className="landing-button landing-button-light" href="#laboratoriyalar">Mashg‘ulot boshlash <ArrowUpRight size={17} aria-hidden="true" /></a>
        </div>
      </header>

      <main id="asosiy" tabIndex={-1}>
        <section id="kirish" className="landing-scene" tabIndex={-1} aria-labelledby="home-title">
          <div className="landing-width landing-scene-content landing-hero-inner">
            <div className="landing-hero-copy">
              <h1 id="home-title">
                <img src="/dizayn/oquvchi-ustoz-kobalt.webp" width="1659" height="948"
                  fetchPriority="high" alt="O‘quvchi → Ustoz. Ikkalasi ham siz." />
              </h1>
              <p>Talabalaringizga jonli dars o‘ting, ilmiy ishingizni himoya qiling yoki manba asosida mustaqil mashq qiling.</p>

              <div className="landing-hero-actions">
                <a className="landing-button landing-button-light" href="#namoyish">Namunani sinash <ArrowRight size={19} aria-hidden="true" /></a>
                <a className="section-next-link" href="#goya">Saboqchi g‘oyasi <ArrowDown size={18} aria-hidden="true" /></a>
              </div>
            </div>
            <div className="hero-launch">
              <nav className="landing-task-links" aria-label="Mashg‘ulot turini tanlash">
                <a className="landing-button landing-button-light" href={laboratoryHref("teach")}>Jonli dars o‘tish</a>
                <a className="landing-button landing-button-light" href={laboratoryHref("defend")}>Himoya qilish</a>
                <a className="landing-button landing-button-light" href={laboratoryHref("learn")}>Mashq bajarish</a>
              </nav>
            </div>
          </div>
        </section>

        <section className="landing-width lab-section" id="laboratoriyalar" aria-labelledby="lab-title">
          <h2 id="lab-title">Saboqchi laboratoriyalari</h2>
          <div className="lab-cards">
            <article><MessageCircle aria-hidden="true" /><h3>Jonli dars</h3><p>Talabalarni taklif qiling. Doska, kamera, mikrofon va savol navbatidan foydalaning.</p><a className="landing-button landing-button-light" href={laboratoryHref("teach")}>Sinfni ochish</a></article>
            <article><GraduationCap aria-hidden="true" /><h3>Ilmiy himoya</h3><p>Himoyachi sifatida taqdimotingizni boshlang. Ustoz-hakamni taklif qiling, savollarga javob bering va bahoni oling.</p><a className="landing-button landing-button-light" href={laboratoryHref("defend")}>Himoyani ochish</a></article>
            <article><BookOpen aria-hidden="true" /><h3>O‘zlashtirish</h3><p>Matn yoki PDF asosida savol bering va javoblarni manba bilan solishtiring.</p><a className="landing-button landing-button-light" href={laboratoryHref("learn")}>Mashqni ochish</a></article>
          </div>
          <LegacyPracticeLink />
        </section>

        <LessonBoard />
        <section id="goya" className="landing-scene landing-idea" tabIndex={-1} aria-labelledby="idea-title">
          <div className="landing-width landing-scene-content idea-content">
            <h2 id="idea-title"><span className="landing-title-light">Tushuntirib ko‘ring.</span><br className="idea-break" /> Nimalarni bilishingizni sezasiz.</h2>
            <p>Masalan, foydali savol berishni o‘rganayotganingizda, bitta darsda ikki rolni sinaysiz.</p>
            <div className="idea-roles">
              <article className="idea-role">
                <BookOpen size={24} aria-hidden="true" />
                <h3>O‘quvchi sifatida</h3>
                <p>AI ustoz sizga aniq savol tuzishni tushuntiradi. Masalan, «Kirishdagi qaysi misol tushunarsiz bo‘ldi?»</p>
              </article>
              <article className="idea-role idea-role-teach">
                <MessageCircle size={24} aria-hidden="true" />
                <h3>Ustoz sifatida</h3>
                <p>Endi siz sababini aytasiz. AI o‘quvchi «Nega aynan kirish qismi haqida so‘rash kerak?» deb savol beradi.</p>
              </article>
            </div>
          </div>
          <NextSection to="jarayon">Dars qanday o‘tadi?</NextSection>
        </section>

        <section id="jarayon" className="landing-scene" tabIndex={-1} aria-labelledby="process-title">
          <div className="landing-width landing-scene-content">
            <h2 id="process-title">Dars qanday o‘tadi?</h2>
            <ol className="landing-steps">
              {steps.map(({ title, text, icon: Icon }) =>
                <li key={title} className="landing-reveal">
                  <span className="step-icon"><Icon size={25} aria-hidden="true" /></span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              )}
            </ol>
          </div>
          <NextSection to="namoyish">Namuna darsga o‘tish</NextSection>
        </section>

        <section id="namoyish" className="landing-scene landing-demo" tabIndex={-1} aria-labelledby="demo-title">
          <div className="landing-width landing-scene-content landing-demo-inner">
            <div className="landing-section-copy">
              <MessageCircle className="showcase-icon" size={24} aria-hidden="true" />
              <h2 id="demo-title">Endi ustoz rolini sinang.</h2>
              <p>Yaxshi savol qanday berilishini o‘rganing. Keyin AI o‘quvchi va Madinaning savollariga javob berib, fikrni boshqaga qanday tushuntirishni mashq qiling.</p>
              <p className="demo-note">Savollar namuna uchun oldindan yozilgan.</p>
            </div>
            <LessonWalkthrough className="landing-demo-card" />
          </div>
          <NextSection to="himoya">Himoya namunasiga o‘tish</NextSection>
        </section>

        <section id="himoya" className="landing-scene landing-defense" tabIndex={-1} aria-labelledby="defense-title">
          <div className="landing-width landing-scene-content landing-defense-inner">
            <div className="landing-section-copy">
              <GraduationCap className="showcase-icon" size={26} aria-hidden="true" />
              <h2 id="defense-title">Himoyaga savol-javob bilan tayyorlaning.</h2>
              <p>Loyiha yoki dissertatsiyangizni qisqacha taqdim eting. AI o‘qituvchi tanlagan usulingizni so‘raydi, taklif qilingan ustoz esa javobingizga qarab qo‘shimcha savol berishi mumkin.</p>
              <a className="landing-text-link" href={laboratoryHref("defend")}>Himoya rejimiga o‘tish <ArrowUpRight size={18} aria-hidden="true" /></a>
            </div>
            <DefensePreview className="landing-defense-card" />
          </div>
          <NextSection to="savollar">Ko‘p so‘raladigan savollar</NextSection>
        </section>

        <section id="savollar" className="landing-scene" tabIndex={-1} aria-labelledby="faq-title">
          <div className="landing-width landing-scene-content landing-faq-inner">
            <h2 id="faq-title">Boshlashdan oldin</h2>
            <div className="faq-items">
              {questions.map(({ question, answer }) =>
                <details key={question}>
                  <summary>{question} <ChevronDown size={19} aria-hidden="true" /></summary>
                  <p>{answer}</p>
                </details>
              )}
            </div>
          </div>
          <NextSection to="boshlash">Mashg‘ulotni tanlash</NextSection>
        </section>
        <section id="boshlash" className="landing-scene landing-start" tabIndex={-1} aria-labelledby="start-title">
          <div className="landing-width landing-scene-content">
            <h2 id="start-title">Bugun nimani mashq qilasiz?</h2>
            <div className="start-options">
              <div className="start-card">
                <BookOpen size={26} aria-hidden="true" />
                <h3>Mavzuni o‘rganish va tushuntirish</h3>
                <p>AI ustoz bilan mavzuni o‘rganing, so‘ng o‘z so‘zingiz bilan tushuntirib ko‘ring.</p>
                <a className="landing-button landing-button-primary" href={laboratoryHref("learn")}>Mashqni ochish <ArrowUpRight size={18} aria-hidden="true" /></a>
              </div>
              <div className="start-card">
                <GraduationCap size={28} aria-hidden="true" />
                <h3>Himoyaga tayyorlanish</h3>
                <p>Ishingizning mavzusini kiriting yoki material asosida savol-javobga tayyorlaning.</p>
                <a className="landing-button landing-button-light" href={laboratoryHref("defend")}>Himoya rejimini ochish <ArrowUpRight size={18} aria-hidden="true" /></a>
              </div>
            </div>
            <Link className="landing-text-link landing-pricing-link" href="/tariflar">
              Tariflar bilan tanishish <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <NextSection to="yordam">Yordam va havolalar</NextSection>
        </section>
      </main>
      <footer className="landing-footer" id="yordam" tabIndex={-1}>
        <div className="landing-width landing-footer-inner">
          <BrandLink className="landing-brand" />
          <nav aria-label="Yordam va qo‘llanma">
            <Link href="/qollanma">Qo‘llanma</Link>
            <Link href="/namuna">Tayyor mashqni sinash</Link>
            <Link href="/tariflar">Tariflar</Link>
            <Link href="#laboratoriyalar">Laboratoriyalar <ArrowUpRight size={15} aria-hidden="true" /></Link>
            <a className="section-next-link" href="#sahifa-boshi">Boshiga qaytish <ArrowUp size={16} aria-hidden="true" /></a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
