import type { Metadata } from "next";
import { siteUrl } from "@/shared/seo/site-url";
import "@fontsource-variable/manrope";
import "@fontsource-variable/outfit";
import "../../public/dizayn/tokens.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: "Saboqchi · O‘rgatib o‘rganing",
  description: "O‘zbekcha suhbat, raqamli doska va amaliy mashqlar bitta joyda.",
  openGraph: {
    siteName: "Saboqchi",
    type: "website",
    locale: "uz_UZ",
    title: "Saboqchi · O‘rgatib o‘rganing",
    description: "Jonli dars, ilmiy himoya va manba asosida o‘zlashtirish.",
    images: [{ url: "/dizayn/saboqchi-logo.webp", width: 288, height: 288, alt: "Saboqchi" }],
  },
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="uz"><body>{children}</body></html>;
}
