import { describe, it, expect } from 'vitest';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';
import { PDFDocument } from 'pdf-lib';
import { drawCard, cardPdf, cardsTwoUpPdf, posterPdf } from '../src/cards/card.js';

const input = (o = {}) => ({ siteName: 'PT United Steel Center Indonesia', guestName: 'Budi Santoso', company: 'PT Maju Jaya',
  dateText: '18 Des 2026', host: 'Andi (IT)', purpose: 'Meeting', qrText: 'http://localhost:8080/i/abcDEF123', ...o });
const pages = async buf => (await PDFDocument.load(buf)).getPages().map(p => p.getSize());

describe('cards', () => {
  it('draws a 600 px A5-shaped PNG whose QR decodes', async () => {
    const png = PNG.sync.read(await drawCard(input(), { widthPx: 600 }));
    expect(png.width).toBe(600);
    expect(Math.abs(png.height - 851)).toBeLessThanOrEqual(1);
    const qr = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
    expect(qr?.data).toBe('http://localhost:8080/i/abcDEF123');
  });
  it('copes with a 100-character name', async () => {
    const png = PNG.sync.read(await drawCard(input({ guestName: 'N'.repeat(100) }), { widthPx: 600 }));
    expect(png.width).toBe(600);
  });
  it('makes an A5 PDF', async () => {
    const [p] = await pages(await cardPdf(input()));
    expect(p.width).toBeCloseTo(419.53, 0); expect(p.height).toBeCloseTo(595.28, 0);
  });
  it('puts two cards per A4 landscape page', async () => {
    const ps = await pages(await cardsTwoUpPdf([input(), input(), input()]));
    expect(ps).toHaveLength(2);
    expect(ps[0].width).toBeCloseTo(841.89, 0); expect(ps[0].height).toBeCloseTo(595.28, 0);
  });
  it('makes an A4 poster', async () => {
    const ps = await pages(await posterPdf({ siteName: 'Kishirou', checkinUrl: 'http://localhost:8080/' }));
    expect(ps).toHaveLength(1); expect(ps[0].height).toBeCloseTo(841.89, 0);
  });
});
