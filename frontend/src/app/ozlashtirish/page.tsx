import { ArrowLeft, BookOpen } from "lucide-react";
import { BrandLink } from "@/shared/ui/BrandLink";
import { PracticeLab } from "@/features/marketing/PracticeLab";
import "./practice.css";

export const metadata = { title: "O‘zlashtirish · Saboqchi", alternates: { canonical: "/ozlashtirish" } };

export default function PracticePage() {
  return <main className="practice-desk">
    <nav><BrandLink className="practice-brand" /><a href="/#laboratoriyalar"><ArrowLeft size={16} /> Laboratoriyalar</a></nav>
    <header><BookOpen size={32} aria-hidden="true" /><h1>O‘zlashtirish</h1>
      <p>Matn kiriting yoki PDF, DOCX va TXT yuklang. Manba bo‘yicha savol bering va o‘zingizni mashq bilan tekshiring.</p>
    </header>
    <PracticeLab />
  </main>;
}
