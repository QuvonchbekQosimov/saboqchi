import PDFDocument from 'pdfkit';
import { readFileSync } from 'node:fs';

const font = readFileSync(new URL('./fonts/NotoSans.ttf', import.meta.url));
const roles = {chair:'Kengash raisi', opponent:'Opponent', council:'Kengash a’zosi',
  supervisor:'Ilmiy rahbar', secretary:'Ilmiy kotib', candidate:'Himoyachi'};
const criteria = {novelty:'Ilmiy yangilik', impact:'Amaliy ahamiyat', speech:'Himoya nutqi'};

export function certificate(data) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({size:'A4', margin:48, info:{Title:data.result.passed ? 'Ilmiy himoya bayonnomasi va sertifikati' : 'Ilmiy himoya bayonnomasi'}});
    const chunks = [];
    doc.on('data', chunk => chunks.push(chunk));
    doc.on('error', reject);
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.font(font);
    const center = {align:'center'};
    const heading = label => doc.moveDown().fontSize(15).fillColor('#22385a').text(label).moveDown(0.3);
    const paragraph = value => doc.fontSize(10).fillColor('#18263d').text(value, {lineGap:3}).moveDown(0.35);
    const date = new Intl.DateTimeFormat('uz-UZ', {
      timeZone:'Asia/Tashkent', dateStyle:'long', timeStyle:'short',
    }).format(new Date(data.finalizedAt));
    const result = data.result;
    doc.fontSize(11).fillColor('#69543b').text(data.institution || 'Ixtisoslashtirilgan ilmiy kengash', center).moveDown();
    doc.fontSize(23).fillColor('#22385a').text('Ilmiy himoya bayonnomasi', center).moveDown(0.45);
    doc.fontSize(16).fillColor('#22385a').text(result.passed ? 'Himoya muvaffaqiyatli o‘tdi' : 'Himoya tasdiqlanmadi', center).moveDown(0.45);
    doc.fontSize(13).text(data.candidate, center).moveDown(0.3);
    doc.fontSize(11).text(data.title, center).moveDown(0.5);
    doc.fontSize(10).fillColor('#4a5769').text(date + ' (Toshkent vaqti)', center).moveDown();
    heading('Kengash qarori');
    paragraph('Yoqlab ' + result.yes + ' · Qarshi ' + result.no + ' · Betaraf ' + result.abstain + ' · Qatnashmagan ' + result.absent);
    if (result.criteria) {
      for (const [key, label] of Object.entries(criteria)) paragraph(label + '  ' + result.criteria[key] + ' / 5');
    }
    heading('Kengash tarkibi');
    for (const member of data.members) paragraph(member.name + ' · ' + (roles[member.role] || member.role));
    heading('Savol-javoblar');
    if (!data.questions.length) paragraph('Savol berilmagan.');
    for (const [index, question] of data.questions.entries()) {
      paragraph((index + 1) + '. ' + question.author + ' · ' + question.text);
      if (question.answer) paragraph('Javob: ' + question.answer);
    }
    if (result.passed) {
      doc.addPage();
      doc.roundedRect(40, 70, doc.page.width - 80, doc.page.height - 140, 18).lineWidth(1.2).stroke('#ac8b57');
      const certificateText = {align:'center', width:doc.page.width - 144};
      const certificateLine = (value, size, color) => doc.fontSize(size).fillColor(color).text(value, 72, doc.y, certificateText);
      doc.y = 182;
      certificateLine(data.institution || 'Ixtisoslashtirilgan ilmiy kengash', 13, '#69543b');
      doc.moveDown(1.5);
      certificateLine('Himoya sertifikati', 32, '#22385a');
      doc.moveDown(0.8);
      certificateLine(data.candidate, 20, '#22385a');
      doc.moveDown(0.7);
      certificateLine(data.title, 15, '#22385a');
      doc.moveDown(1);
      certificateLine('Ilmiy kengash himoya natijasini tasdiqladi.', 12, '#4a5769');
      doc.moveDown(0.5);
      certificateLine(date + ' (Toshkent vaqti)', 11, '#4a5769');
    }
    doc.end();
  });
}
