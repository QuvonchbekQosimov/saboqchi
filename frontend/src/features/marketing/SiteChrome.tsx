import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { version } from "../../../package.json";
import { AccountLink } from "@/features/account/AccountLink";
import { laboratories, laboratoryPicker } from "@/shared/laboratories";
import { BrandLink } from "@/shared/ui/BrandLink";

const siteLinks = [
  { href: "/", label: "Bosh sahifa" },
  { href: laboratoryPicker, label: "Laboratoriyalar" },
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
          <Link className="site-open" href={laboratoryPicker}>Laboratoriyalar <ArrowUpRight size={17} aria-hidden="true" /></Link>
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
            {laboratories.map(({ href, label }) => <a href={href} key={href}>{label}</a>)}
          </nav>
          <nav aria-label="Yordam" className="footer-links">
            <h2>Yordam</h2>
            <Link href="/qollanma">Foydalanish qo‘llanmasi</Link>
            <Link href="/namuna">Namuna mashq</Link>
            <Link href={laboratoryPicker}>Laboratoriyani tanlash ↗</Link>
          </nav>
        </div>
        <div className="footer-bottom"><span>Saboqchi</span><span>Versiya {version}</span></div>
      </footer>
    </div>
  );
}
export function StartLink(){return <Link className="site-cta" href={laboratoryPicker}>Mashg‘ulotni boshlash <ArrowRight size={18}/></Link>}
