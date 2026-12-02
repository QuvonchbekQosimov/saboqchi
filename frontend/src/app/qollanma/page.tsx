import { Site } from "@/features/marketing/SiteChrome";
import { laboratoryHref } from "@/shared/laboratories";
import "../site.css";

export const metadata = { title: "Qo‘llanma · Saboqchi", alternates: { canonical: "/qollanma" } };

const steps = [
  { title: "Jonli dars", copy: "Ustoz sifatida sinfni oching va talabalarga taklif havolasini yuboring. Doskadan, mikrofon va savollar navbatidan foydalaning. Dars yakunida savollar va talaba fikrlarini hisobotda ko‘ring.", mode: "teach", link: "Jonli sinfni ochish" },
  { title: "Ilmiy himoya", copy: "Ismingiz va mavzuni kiriting, taqdimotni oching va ustoz-hakamni taklif qiling. Savol-javobni o‘tkazing. Kengash yopiq ovoz berish orqali yakuniy qarorni tasdiqlaydi.", mode: "defend", link: "Himoyani ochish" },
  { title: "O‘zlashtirish", copy: "Matn yozing yoki PDF yoxud TXT faylini yuklang. Suhbatda manba bo‘yicha savol bering yoki mashq tuzing. Manba havolasini ulashishingiz mumkin.", mode: "learn", link: "Mashqni ochish" },
] as const;

export default function Guide() {
  return <Site current="/qollanma">
    <section className="public-inner">
      <h1>Saboqchi qo‘llanmasi</h1>
      <div className="guide-list">
        {steps.map(({ title, copy, mode, link }) => <article key={mode}><div>
          <h2>{title}</h2><p>{copy}</p><a className="site-cta" href={laboratoryHref(mode)}>{link}</a>
        </div></article>)}
      </div>
    </section>
  </Site>;
}
