import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Site } from "@/features/marketing/SiteChrome";
import "./site.css";

export const metadata = { title: "Sahifa topilmadi • Saboqchi" };

export default function NotFound() {
  return <Site current="">
    <section className="public-inner" aria-labelledby="missing-page">
      <h1 id="missing-page">Sahifa topilmadi</h1>
      <p className="intro">Bosh sahifaga qaytib, kerakli rejimni tanlashingiz mumkin.</p>
      <Link className="site-cta" href="/">Bosh sahifaga qaytish <ArrowRight size={17} aria-hidden="true" /></Link>
    </section>
  </Site>;
}
