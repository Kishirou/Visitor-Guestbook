import path from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import PDFDocument from 'pdfkit';

const FONTS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fonts');
const BRAND = '#0f766e', INK = '#111827', MUTED = '#4b5563';
const MM = 72 / 25.4;

export async function posterPdf({ siteName, checkinUrl }) {
  const doc = new PDFDocument({ size: 'A4', margin: 0 });
  doc.registerFont('R', path.join(FONTS, 'Inter-Regular.otf'));
  doc.registerFont('B', path.join(FONTS, 'Inter-SemiBold.otf'));
  const W = doc.page.width, H = doc.page.height, pad = 20 * MM;

  doc.rect(0, 0, W, 34 * MM).fill(BRAND);
  doc.fill('#ffffff').font('B').fontSize(22).text(siteName || '', pad, 12 * MM, { width: W - 2 * pad, align: 'center' });

  doc.fill(INK).font('B').fontSize(34).text('Scan untuk check-in', pad, 48 * MM, { width: W - 2 * pad, align: 'center' });
  doc.fill(MUTED).font('R').fontSize(22).text('Scan to check in', pad, 62 * MM, { width: W - 2 * pad, align: 'center' });

  const qrPt = 125 * MM;
  const qr = await QRCode.toBuffer(checkinUrl, { errorCorrectionLevel: 'M', margin: 1, width: 1200 });
  doc.image(qr, (W - qrPt) / 2, 78 * MM, { width: qrPt, height: qrPt });

  const steps = [
    ['1. Buka kamera ponsel dan arahkan ke kode QR.', '1. Open your phone camera and point it at the QR code.'],
    ['2. Isi formulir singkat (hanya pertama kali).', '2. Fill in the short form (first visit only).'],
    ['3. Selesai! Kunjungan berikutnya cukup scan.', '3. Done! Next time, just scan.'],
  ];
  let y = 212 * MM;
  for (const [id, en] of steps) {
    doc.fill(INK).font('B').fontSize(14).text(id, pad, y, { width: W - 2 * pad });
    doc.fill(MUTED).font('R').fontSize(12).text(en, pad, y + 7 * MM, { width: W - 2 * pad });
    y += 17 * MM;
  }
  doc.fill(MUTED).font('R').fontSize(9).text(checkinUrl, pad, H - 12 * MM, { width: W - 2 * pad, align: 'center' });

  return new Promise((resolve, reject) => {
    const chunks = []; doc.on('data', d => chunks.push(d)); doc.on('end', () => resolve(Buffer.concat(chunks))); doc.on('error', reject); doc.end();
  });
}
