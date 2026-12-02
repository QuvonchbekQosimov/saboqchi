import type { Metadata } from "next";
import { PricingPlans } from "@/features/marketing/PricingPlans";
import { Site } from "@/features/marketing/SiteChrome";
import "../site.css";
import styles from "@/features/marketing/pricing.module.css";

export const metadata: Metadata = {
  title: "Tariflar · Saboqchi",
  alternates: { canonical: "/tariflar" },
  description: "Saboqchining bepul namunasi, shaxsiy obunasi va tashkilotlar uchun rejalashtirilgan tariflari.",
};

export default function PricingPage() {
  return (
    <Site current="/tariflar">
      <section className={styles.pricing} aria-labelledby="pricing-title">
        <header className={styles.intro}>
          <h1 id="pricing-title" className={styles.title}>Tariflar</h1>
          <div className={styles.availability}>
            <strong>Rejalashtirilgan obunalar</strong>
            <p>Hozir bepul namuna mashqi ochiq.</p>
          </div>
        </header>
        <PricingPlans />
      </section>
    </Site>
  );
}
