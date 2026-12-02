const configured = process.env.SABOQCHI_PUBLIC_ORIGIN;
export const localSite = !configured;
export const siteUrl = new URL(configured || "http://127.0.0.1:3050");
export const publicPages = ["/", "/darslar", "/namuna", "/ozlashtirish", "/qollanma", "/tariflar"];
