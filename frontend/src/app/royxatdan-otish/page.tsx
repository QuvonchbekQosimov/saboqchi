import type { Metadata } from "next";
import { AccountEntry } from "@/features/account/AccountEntry";
import { Site } from "@/features/marketing/SiteChrome";
import "@fontsource-variable/outfit";
import "../site.css";

export const metadata: Metadata = { title: "Ro‘yxatdan o‘tish • Saboqchi" };

export default function RegistrationPage() {
  return <Site current="/royxatdan-otish"><AccountEntry action="register" /></Site>;
}
