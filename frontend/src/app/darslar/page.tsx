import type { Metadata } from "next";
import { Site } from "@/features/marketing/SiteChrome";
import { LessonBoard } from "@/features/marketing/LessonBoard";
import "../site.css";
import "./lessons.css";

export const metadata: Metadata = { title: "Dars e’lonlari · Saboqchi", alternates: { canonical: "/darslar" } };

export default function LessonsPage() {
  return <Site current="/darslar"><LessonBoard /></Site>;
}
