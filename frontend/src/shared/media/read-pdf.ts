export async function readPdf(file: File, onTruncated?: () => void) {
  if (file.size > 10_000_000) throw new Error("10 MB dan kichik PDF tanlang.");
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const document = await task.promise;
    const pages = [];
    let length = 0;
    let page = 1;
    for (; page <= Math.min(document.numPages, 25) && length < 22_000; page++) {
      const text = (await (await document.getPage(page)).getTextContent()).items
        .map((item) => "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "").join("").trim();
      if (text) {
        const block = `${page}-sahifa\n${text}`;
        pages.push(block);
        length += block.length + 2;
      }
    }
    if (!pages.length) throw new Error("PDFda o‘qiladigan matn topilmadi. Kerakli parchani qo‘lda kiriting.");
    const text=pages.join("\n\n");
    if(page<=document.numPages || text.length>23_000) onTruncated?.();
    return text.slice(0, 23_000);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("PDFda")) throw error;
    if (error instanceof Error && error.name === "PasswordException") throw new Error("Parolsiz PDF nusxasini yuklang.");
    throw new Error("PDF faylini o‘qib bo‘lmadi. Uni qayta eksport qilib yuklang.");
  } finally {
    await task.destroy().catch(() => {});
  }
}
