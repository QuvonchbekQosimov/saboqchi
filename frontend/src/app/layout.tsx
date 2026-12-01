import type { Metadata } from "next";
import "@fontsource-variable/manrope";
import "./colors.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Saboqchi • O‘rgatib o‘rganing",
  description: "O‘zbekcha suhbat, raqamli doska va amaliy mashqlar bitta joyda.",
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="uz"><body>{children}</body></html>;
}
