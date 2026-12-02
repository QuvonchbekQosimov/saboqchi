import { redirect } from "next/navigation";
import { laboratoryHref } from "@/shared/laboratories";

export default async function LegacyMode({ params }: {
  params: Promise<{ rejim?: string | string[] }>;
}) {
  redirect(laboratoryHref((await params).rejim));
}
