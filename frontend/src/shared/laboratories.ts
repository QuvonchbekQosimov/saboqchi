export const laboratoryPicker = "/#laboratoriyalar";

export const laboratories = [
  { mode: "teach", label: "Jonli dars", href: "/laboratoriyalar/sinf/students.html" },
  { mode: "defend", label: "Ilmiy himoya", href: "/laboratoriyalar/himoya/" },
  { mode: "learn", label: "O‘zlashtirish", href: "/ozlashtirish" },
] as const;

export function laboratoryHref(mode: unknown) {
  return laboratories.find(lab => lab.mode === mode)?.href ?? laboratoryPicker;
}
