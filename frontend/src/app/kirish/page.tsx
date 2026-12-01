import type { Metadata } from "next";
import { AccountEntry } from "@/features/account/AccountEntry";
import { Site } from "@/features/marketing/SiteChrome";
import "@fontsource-variable/outfit";
import "../site.css";

export const metadata: Metadata = { title: "Kirish • Saboqchi" };

export default function LoginPage() {
  return <Site current="/kirish"><AccountEntry action="login" /></Site>;
}
