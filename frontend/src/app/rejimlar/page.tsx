import { redirect } from "next/navigation";
import { laboratoryPicker } from "@/shared/laboratories";

export default function Modes() {
  redirect(laboratoryPicker);
}
