import { redirect } from "next/navigation";
import { laboratoryHref } from "@/shared/laboratories";

export default async function LegacyMode({ searchParams }: {
  searchParams: Promise<{ rejim?: string | string[] }>;
}) {
  redirect(laboratoryHref((await searchParams).rejim));
}
