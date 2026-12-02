"use client";

import { useState } from "react";
import Link from "next/link";
import "@fontsource-variable/bricolage-grotesque";
import "./gallery.css";

const logos = [
  ["Suhbat navbati", "Ikki belgi savol va unga qaytgan javobni ifodalaydi."],
  ["Chizma izi", "Qalam va yoy doskada fikrlashni ko‘rsatadi."],
  ["Fikr zanjiri", "Har bir qadam keyingi tushunchaga ulanadi."],
  ["Qo‘l ko‘targan sinf", "O‘quvchi savol berish uchun qo‘l ko‘taradi."],
  ["Dalil tayanchi", "Ikki dalil bitta xulosani ko‘tarib turadi."]
];
const backgrounds = ["Shisha suhbat", "Chizma ustaxonasi", "Izoh qadamlari", "Kichik sinf", "Dalil ko‘prigi"];
function asset(kind: "logo" | "fon", index: number) {
  return `/dizayn/saboq/${kind}-${String(index+1).padStart(2,"0")}.${kind === "logo" ? "svg" : "webp"}`;
}

export default function Gallery() {
  const [logo, setLogo] = useState(0);
  const [background, setBackground] = useState(0);
  return <main className="identity-gallery">
    <header><Link href="/">← Saboqchi</Link><a href="#logos">Logotiplar</a><a href="#backgrounds">Fonlar</a></header>
    <h1>Saboqchi timsollari</h1>
    <p>Savoldan dalilgacha. Har bir logotip va fonni bosh ekran matni bilan sinab ko‘ring.</p>
    <section className="hero-proof" aria-label="Tanlangan dizayn namunasi">
      <img src={asset("fon",background)} alt={backgrounds[background]} className="proof-image"/>
      <div className="proof-copy"><div className="proof-brand"><img src={asset("logo",logo)} alt=""/>Saboqchi</div>
      <h2>Tushunish uchun tushuntiring.</h2><p>Mavzuni AI bilan o‘rganing va doskada o‘z so‘zingiz bilan tushuntiring.</p><Link href="/#laboratoriyalar">Mashg‘ulotni boshlash →</Link></div>
    </section>
    <p aria-live="polite" className="proof-caption">{logo+1}. {logos[logo][0]} × {background+1}. {backgrounds[background]} <a href={asset("logo",logo)} download>SVG yuklash</a> <a href={asset("fon",background)} download>Fon yuklash</a></p>
    <section id="logos"><h2>Logotiplar</h2><div className="swatches">
      {logos.map(([name,idea],i)=><button key={name} aria-pressed={logo===i} onClick={()=>setLogo(i)}>
        <img className="logo-art" src={asset("logo",i)} alt=""/><strong>{i+1}. {name}</strong><small>{idea}</small>
      </button>)}
    </div></section>
    <section id="backgrounds"><h2>Bosh ekran fonlari</h2><div className="swatches landscape">
      {backgrounds.map((name,i)=><button key={name} aria-pressed={background===i} onClick={()=>setBackground(i)}>
        <img src={asset("fon",i)} loading="lazy" alt=""/><strong>{i+1}. {name}</strong>
      </button>)}
    </div></section><a href="#top" onClick={()=>window.scrollTo(0,0)}>Tanlangan juftlikni ko‘rish ↑</a>
  </main>;
}
