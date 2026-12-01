import { BookOpen, Check, Eye, LockKeyhole, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { report } from "@/shared/api/http-client";
import type { useLessonSession } from "../hooks/useLessonSession";

type DialogProps = ReturnType<typeof useLessonSession>["dialogs"];

export function LessonDialogs({
  showAccess, setShowAccess, error, enabled, unlock, disableAccess, evidenceTurn, setEvidenceTurn,
  showMaterial, setShowMaterial, materialDraft, setMaterialDraft, materialNotice, setMaterialNotice,
  readingPdf, setReadingPdf, setMaterial,
}: DialogProps) {
  const accessDialog = useRef<HTMLDialogElement>(null);
  const materialDialog = useRef<HTMLDialogElement>(null);
  const evidenceDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => { if (showAccess) accessDialog.current?.showModal(); else accessDialog.current?.close(); }, [showAccess]);
  useEffect(() => { if (showMaterial) materialDialog.current?.showModal(); else materialDialog.current?.close(); }, [showMaterial]);
  useEffect(() => { if (evidenceTurn) evidenceDialog.current?.showModal(); else evidenceDialog.current?.close(); }, [evidenceTurn]);

  return <>
    <dialog ref={accessDialog} onClose={() => setShowAccess(false)} className="dialog">
      <form onSubmit={unlock}>
        <div className="dialog-heading"><span className="panel-icon ai"><LockKeyhole size={20} /></span><button type="button" className="icon-button" aria-label="Yopish" onClick={() => setShowAccess(false)}><X size={20} /></button></div>
        <h2>AI ulanishi</h2>
        {enabled ? <><p>Gemini ulanishi ochiq.</p><button type="button" className="button secondary" onClick={disableAccess}>Ulanishni yopish</button></> :
          <>
            <label className="dialog-field">Kirish kodi<input type="password" name="code" required autoComplete="off" /></label>
            <button className="button primary" type="submit">Ulash</button>
          </>}
        {error && <p role="alert" className="error">{error}</p>}
      </form>
    </dialog>

    <dialog ref={evidenceDialog} className="dialog evidence-dialog" aria-labelledby="evidence-title" onClose={() => setEvidenceTurn(null)}>
      <div className="dialog-heading">
        <span className="panel-icon"><Eye size={19} /></span>
        <button type="button" className="icon-button" aria-label="Dalil oynasini yopish" onClick={() => setEvidenceTurn(null)}><X size={20} /></button>
      </div>
      <h2 id="evidence-title">Mashqdagi javobingiz</h2>
      {evidenceTurn && <>
        <blockquote>{evidenceTurn.text}</blockquote>
        {evidenceTurn.board?.image && <figure>
          {/* This is a captured whiteboard image stored in the browser. */}
          <img src={`data:image/jpeg;base64,${evidenceTurn.board.image}`} alt="Javob berilgan paytdagi doska" />
          <figcaption>Javob berilgan paytdagi doska</figcaption>
        </figure>}
      </>}
    </dialog>

    <dialog ref={materialDialog} onClose={() => setShowMaterial(false)} className="dialog material-dialog">
      <form onSubmit={(event) => {
        event.preventDefault();
        if (readingPdf) return;
        setMaterial(materialDraft.trim());
        setShowMaterial(false);
      }}>
        <div className="dialog-heading"><span className="panel-icon"><BookOpen size={20} /></span><button type="button" className="icon-button" aria-label="Yopish" onClick={() => setShowMaterial(false)}><X size={20} /></button></div>
        <h2>Himoya materiali</h2>
        <p>Ishingizdan maqsad, usul va natijalar yozilgan parchani kiriting. Himoya rejimida xabar yuborganingizda, shu matn ham AI xizmatiga uzatiladi.</p>

        <label className="dialog-field">PDF yuklash <input type="file" accept="application/pdf,.pdf" disabled={readingPdf} onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          setReadingPdf(true);
          setMaterialNotice("PDF o‘qilmoqda…");
          try {
            setMaterialDraft(await (await import("@/shared/media/read-pdf")).readPdf(file));
            setMaterialNotice("PDF matni olindi. Kerakli qismini bu yerda tekshiring.");
          } catch (failure) {
            setMaterialNotice(report(failure));
          } finally {
            setReadingPdf(false);
          }
        }} /></label>
        {materialNotice && <p role="status">{materialNotice}</p>}
        <label className="dialog-field">Material matni<textarea value={materialDraft} onChange={(event) => setMaterialDraft(event.target.value)} rows={8} maxLength={24000} /></label>
        <button className="button primary" type="submit" disabled={readingPdf}><Check size={17} /> Saqlash</button>
      </form>
    </dialog>
  </>;
}
