import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Site } from "@/features/marketing/SiteChrome";
import { ModeStartForm } from "@/features/marketing/ModeStartForm";
import { modeSchema, modes, type Mode } from "@/features/lesson/modes/mode-registry";
import "@fontsource-variable/bricolage-grotesque";
import "../../site.css";
import "./mode-intro.css";

const introductions = {
  general: {
    title: "Yaxshi savol darsni boshlaydi.",
    copy: "Savolingizni yozing. AI bilan fikr almashing yoki javobni doskada birga chizing.",
    art: "",
    example: "Quyosh paneli qanday ishlaydi?",
    action: "Boshlash",
  },
  learn: {
    title: "Mavzuni mustahkamlang.",
    copy: "AI mavzuni misol bilan tushuntiradi. Keyin o‘xshash vazifani o‘z so‘zingiz bilan izohlaysiz.",
    art: "Avval o‘rganasiz. Keyin o‘rgatasiz.",
    example: "Tezlik grafigidan masofani topish",
    action: "Mavzuni o‘rganish",
  },
  defend: {
    title: "Konspektingizdan himoya mashqi yarating.",
    copy: "Materialni kiriting va ishingizni AI komissiyaning savollari orqali mashq qiling.",
    art: "Chiziqli daftar varag‘idagi uchburchak va qizil qalam",
    example: "Tajriba natijasini asoslash",
    action: "Himoyani boshlash",
  },
  teach: {
    title: "Endi navbat sizga.",
    copy: "Doskada mavzuni tushuntiring. AI o‘quvchi qo‘l ko‘targanda unga so‘z bering.",
    art: "O‘quvchi va ustoz rollari almashadigan to‘q sariq tablo",
    example: "Fotosintez qanday ishlaydi?",
    action: "Darsni boshlash",
  },
} satisfies Record<Mode, { title: string; copy: string; art: string; example: string; action: string }>;

export function generateStaticParams() {
  return modes.map(({ id }) => ({ rejim: id }));
}

export default async function ModeIntro({ params }: { params: Promise<{ rejim: string }> }) {
  const result = modeSchema.safeParse((await params).rejim);
  if (!result.success) notFound();
  const mode = result.data;
  const info = introductions[mode];
  const label = modes.find(({ id }) => id === mode)?.label;

  return (
    <Site current="/rejimlar">
      <article className="mode-intro" data-mode={mode}>
        <Link className="mode-back" href="/rejimlar"><ArrowLeft size={17} aria-hidden="true" />Barcha rejimlar</Link>
        <div className="mode-intro-layout">
          <div className="mode-intro-copy">
            <p className="mode-intro-label">{label}</p>
            <h1>{info.title}</h1>
            <p>{info.copy}</p>
            {mode === "defend" && <a href="/laboratoriyalar/himoya/">Ustoz-hakam bilan himoyani boshlash</a>}
            {mode === "teach" && <a href="/laboratoriyalar/sinf/students.html">Talabalar bilan jonli dars o‘tish</a>}
          </div>
          <div className="mode-intro-art" aria-hidden={info.art ? undefined : true}>
            <img src={`/dizayn/rejimlar/${mode}.webp`} alt={info.art} />
          </div>
          <ModeStartForm mode={mode} example={info.example} actionLabel={info.action} />
        </div>
      </article>
    </Site>
  );
}
