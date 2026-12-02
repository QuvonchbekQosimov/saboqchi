import { PracticeDemo } from "@/features/practice/components/PracticeDemo";
import { Site } from "@/features/marketing/SiteChrome";
import "../site.css";
import "./practice.css";

export const metadata = { title: "Namuna mashq · Saboqchi", alternates: { canonical: "/namuna" } };

export default function PracticePage() {
  return <Site current="/namuna"><PracticeDemo /></Site>;
}
