// Invitation card drawing. drawCard() makes the picture; the PDF functions only place it on pages,
// so a custom background/design can later replace drawCard without touching the PDF code.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas, loadImage, GlobalFonts } from '@napi-rs/canvas';
import QRCode from 'qrcode';
import PDFDocument from 'pdfkit';

export const FONT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fonts');
GlobalFonts.registerFromPath(path.join(FONT_DIR, 'Inter-Regular.otf'), 'GBInter');
GlobalFonts.registerFromPath(path.join(FONT_DIR, 'Inter-SemiBold.otf'), 'GBInterSemi');

export const BRAND = '#0f766e';
const INK = '#111827', MUTED = '#6b7280', LINE = '#e5e7eb';
const A5 = [419.53, 595.28], A4 = [595.28, 841.89];

// Fit text to maxWidth: shrink down to 60 % of the size, then wrap into at most two lines.
function fitLines(ctx, text, family, size, maxWidth) {
  for (let s = size; s >= size * 0.6; s -= 1) {
    ctx.font = `${s}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) return { size: s, lines: [text] };
  }
  const s = Math.round(size * 0.6);
  ctx.font = `${s}px ${family}`;
  const lines = [''];
  for (const word of text.split(/\s+/)) {
    for (const chunk of breakLong(ctx, word, maxWidth)) {
      const tryLine = lines.at(-1) ? `${lines.at(-1)} ${chunk}` : chunk;
      if (ctx.measureText(tryLine).width <= maxWidth || !lines.at(-1)) lines[lines.length - 1] = tryLine;
      else lines.push(chunk);
    }
  }
  if (lines.length > 2) { lines.length = 2; lines[1] = ellipsize(ctx, lines[1] + '…', maxWidth); }
  return { size: s, lines };
}
function breakLong(ctx, word, maxWidth) {
  if (ctx.measureText(word).width <= maxWidth) return [word];
  const out = []; let cur = '';
  for (const ch of word) { if (ctx.measureText(cur + ch).width > maxWidth) { out.push(cur); cur = ch; } else cur += ch; }
  return [...out, cur];
}
function ellipsize(ctx, text, maxWidth) {
  let t = text;
  while (t.length > 1 && ctx.measureText(t).width > maxWidth) t = t.slice(0, -2) + '…';
  return t;
}

export async function drawCard(c, { widthPx = 600 } = {}) {
  const W = widthPx, H = Math.round(W * 210 / 148), u = W / 600, pad = 40 * u, inner = W - 2 * pad;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);

  // Header band with site name (and logo when given)
  const band = 110 * u;
  ctx.fillStyle = BRAND; ctx.fillRect(0, 0, W, band);
  let textX = pad;
  if (c.logoPath) {
    try { const img = await loadImage(c.logoPath); const s = 60 * u; ctx.drawImage(img, pad, (band - s) / 2, s * img.width / img.height, s); textX += s * img.width / img.height + 16 * u; } catch { /* logo optional */ }
  }
  ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'middle';
  const site = fitLines(ctx, c.siteName || '', 'GBInterSemi', 26 * u, W - textX - pad);
  site.lines.forEach((l, i) => ctx.fillText(l, textX, band / 2 + (i - (site.lines.length - 1) / 2) * site.size * 1.15));

  ctx.textBaseline = 'alphabetic';
  let y = band + 52 * u;
  ctx.fillStyle = BRAND; ctx.font = `${15 * u}px GBInterSemi`;
  ctx.fillText('UNDANGAN  ·  INVITATION', pad, y);

  y += 50 * u;
  ctx.fillStyle = INK;
  const name = fitLines(ctx, c.guestName || '', 'GBInterSemi', 38 * u, inner);
  for (const l of name.lines) { ctx.font = `${name.size}px GBInterSemi`; ctx.fillText(l, pad, y); y += name.size * 1.2; }
  if (c.company) {
    ctx.fillStyle = MUTED;
    const co = fitLines(ctx, c.company, 'GBInter', 20 * u, inner);
    ctx.font = `${co.size}px GBInter`; ctx.fillText(co.lines[0], pad, y + 2 * u); y += 30 * u;
  }

  y += 14 * u;
  ctx.fillStyle = LINE; ctx.fillRect(pad, y, inner, 2 * u); y += 36 * u;
  const rows = [['Tanggal · Date', c.dateText], ['Bertemu · Host', c.host], ['Keperluan · Purpose', c.purpose]];
  for (const [label, value] of rows) {
    ctx.fillStyle = MUTED; ctx.font = `${14 * u}px GBInter`; ctx.fillText(label, pad, y);
    ctx.fillStyle = INK;
    const v = fitLines(ctx, value || '-', 'GBInterSemi', 20 * u, inner * 0.62);
    ctx.font = `${v.size}px GBInterSemi`; ctx.fillText(v.lines[0], pad + inner * 0.38, y);
    y += 36 * u;
  }

  // QR code, centred in the space left above the instructions
  const qrSize = Math.round(W * 0.44);
  const qr = await loadImage(await QRCode.toBuffer(c.qrText, { errorCorrectionLevel: 'M', margin: 2, width: qrSize }));
  const footer = 70 * u;
  const qrY = Math.max(y + 6 * u, y + (H - footer - y - qrSize) / 2);
  ctx.drawImage(qr, (W - qrSize) / 2, qrY, qrSize, qrSize);

  ctx.textAlign = 'center';
  ctx.fillStyle = INK; ctx.font = `${15 * u}px GBInterSemi`;
  ctx.fillText('Tunjukkan kode ini di pintu masuk.', W / 2, H - footer + 24 * u);
  ctx.fillStyle = MUTED; ctx.font = `${14 * u}px GBInter`;
  ctx.fillText('Show this code at the entrance.', W / 2, H - footer + 46 * u);
  return canvas.encode('png');
}

const toBuffer = doc => new Promise((resolve, reject) => {
  const chunks = []; doc.on('data', d => chunks.push(d)); doc.on('end', () => resolve(Buffer.concat(chunks))); doc.on('error', reject); doc.end();
});

export async function cardPdf(c) {
  const doc = new PDFDocument({ size: A5, margin: 0 });
  doc.image(await drawCard(c, { widthPx: 1748 }), 0, 0, { width: A5[0], height: A5[1] });
  return toBuffer(doc);
}

export async function cardsTwoUpPdf(cards) {
  const doc = new PDFDocument({ size: A4, layout: 'landscape', margin: 0, autoFirstPage: false });
  const gap = (A4[1] - 2 * A5[0]) / 3;
  for (let i = 0; i < cards.length; i++) {
    if (i % 2 === 0) doc.addPage();
    doc.image(await drawCard(cards[i], { widthPx: 1748 }), gap + (i % 2) * (A5[0] + gap), 0, { width: A5[0], height: A5[1] });
  }
  return toBuffer(doc);
}

export { posterPdf } from './poster.js';
