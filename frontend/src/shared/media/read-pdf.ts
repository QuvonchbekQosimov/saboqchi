export async function readPdf(file: File) {
  if (file.size > 10_000_000) throw new Error("10 MB dan kichik PDF tanlang.");
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const document = await task.promise;
    const pages = [];
    let length = 0;
    for (let page = 1; page <= Math.min(document.numPages, 25) && length < 22_000; page++) {
      const text = (await (await document.getPage(page)).getTextContent()).items
        .map((item) => "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "").join("").trim();
      if (text) {
        const block = `${page}-sahifa\n${text}`;
        pages.push(block);
        length += block.length + 2;
      }
    }
    if (!pages.length) throw new Error("PDFda o‘qiladigan matn topilmadi. Kerakli parchani qo‘lda kiriting.");
    return pages.join("\n\n").slice(0, 23_000);
  } finally {
    await task.destroy();
  }
}
