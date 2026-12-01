import { Eye } from "lucide-react";

export function PrivacyBanner({ enabled }: { enabled: boolean }) {
  return <div className="board-footer">
    <Eye size={15} aria-hidden="true" />
    {enabled ? "Gemini yuborilgan xabar bilan doskani ham ko‘radi." : "Doskada chizish va yozish AI ulanishisiz ham ishlaydi."}
  </div>;
}
