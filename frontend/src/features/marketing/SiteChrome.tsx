import Link from "next/link";
import { ArrowRight, ArrowUpRight, BookOpen, GraduationCap, MessagesSquare, Presentation } from "lucide-react";
import { version } from "../../../package.json";
import { AccountLink } from "@/features/account/AccountLink";
import { modes } from "@/features/lesson/modes/mode-registry";
import { BrandLink } from "@/shared/ui/BrandLink";

const details = {
  general: { icon: MessagesSquare, text: "Savoldan boshlang. AI bilan fikr almashing va g‘oyangizni doskada chizing.", example: "Quyosh paneli qanday ishlaydi?" },
  learn: { icon: BookOpen, text: "Bir misol orqali mavzuni o‘rganing. Keyin o‘xshash vazifani o‘z so‘zingiz bilan tushuntiring.", example: "Tezlik grafigidan masofani topish" },
  defend: { icon: GraduationCap, text: "Materialingizni kiriting, natijangizni ko‘rsating va AI komissiyaning savollariga javob bering.", example: "Tajriba natijasini asoslash" },
  teach: { icon: Presentation, text: "Doskada dars o‘ting. AI o‘quvchi qo‘l ko‘targanda unga so‘z bering.", example: "Fotosintezni sinfga tushuntirish" },
};

const siteLinks = [
  { href: "/", label: "Bosh sahifa" },
  { href: "/rejimlar", label: "Rejimlar" },
  { href: "/namuna", label: "Namuna" },
  { href: "/tariflar", label: "Tariflar" },
  { href: "/qollanma", label: "Qo‘llanma" },
];

export function Site({ current, children, posterHeader = false }: { current: string; children: React.ReactNode; posterHeader?: boolean }) {
  return (
    <div className="site">
      <a className="content-jump" href="#asosiy">Asosiy qismga o‘tish</a>
      <header className={posterHeader ? "site-head poster-head home-width" : "site-head"}>
        <BrandLink className="site-brand" />
        {!posterHeader && <>
        <nav aria-label="Asosiy navigatsiya">
          {siteLinks.map(({ href, label }) => <Link key={href} href={href} aria-current={current === href ? "page" : undefined}>{label}</Link>)}
        </nav>
        <div className="site-head-actions">
          <AccountLink current={current} className="site-account" />
          <Link className="site-open" href="/ish-xonasi">Ish xonasi <ArrowUpRight size={17} aria-hidden="true" /></Link>
        </div>
        </>}
      </header>
      <main id="asosiy" tabIndex={-1}>{children}</main>
      <footer className="site-footer">
        <div className="site-foot">
          <div className="footer-brand">
            <BrandLink className="site-brand" />
            <p>AI bilan o‘rganing va doskada o‘z so‘zingiz bilan tushuntiring.</p>
          </div>
          <nav aria-label="Mashq rejimlari" className="footer-links">
            <h2>Mashq rejimlari</h2>
            {modes.map(({ id, label }) => <Link href={`/rejimlar/${id}`} key={id}>{label}</Link>)}
          </nav>
          <nav aria-label="Yordam" className="footer-links">
            <h2>Yordam</h2>
            <Link href="/qollanma">Foydalanish qo‘llanmasi</Link>
            <Link href="/namuna">Namuna mashq</Link>
            <Link href="/ish-xonasi">Ish xonasini ochish ↗</Link>
          </nav>
        </div>
        <div className="footer-bottom"><span>Saboqchi</span><span>Versiya {version}</span></div>
      </footer>
    </div>
  );
}
export function ModeCards({full=false}: {full?: boolean}) {
  return <div className="mode-cards">{modes.map(({id,label})=>{
    const {icon: Icon,text,example}=details[id];
    return (
      <Link className={`catalog-card card-${id}`} key={id} href={`/rejimlar/${id}`}>
        <img className="card-art"
          src={id === "learn" ? "/dizayn/rejimlar/learn.webp" : `/dizayn/rejimlar/${id}-art.webp`}
          alt={id === "learn" ? "Avval o‘rganasiz. Keyin o‘rgatasiz." : ""} />
        <div className="catalog-copy">
          <div className="card-top">
            <span><Icon size={24} aria-hidden="true" /></span>
            <ArrowUpRight size={20} aria-hidden="true" />
          </div>
          <h3>{label}</h3>
          <p>{text}</p>
          {full && <small>Masalan, {example.charAt(0).toLocaleLowerCase()+example.slice(1)}</small>}
        </div>
      </Link>
    );
  })}</div>;
}
export function StartLink(){return <Link className="site-cta" href="/ish-xonasi">Mashg‘ulotni boshlash <ArrowRight size={18}/></Link>}
