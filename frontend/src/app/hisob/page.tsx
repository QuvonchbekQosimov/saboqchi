import type { Metadata } from "next";
import { AccountScreen } from "@/features/account/AccountScreen";
import { Site } from "@/features/marketing/SiteChrome";
import "@fontsource-variable/outfit";
import "../site.css";

export const metadata: Metadata = { title: "Hisobim • Saboqchi", robots: { index: false } };

export default function AccountPage() {
  return <Site current="/hisob"><AccountScreen /></Site>;
}
