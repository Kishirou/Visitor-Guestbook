import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import { getSettings, getSmtpSecret } from '../settings/service.js';
import { drawCard, cardPdf } from '../cards/card.js';
import { cardInputFor, codeOfRow, inviteUrl } from '../invitations/service.js';

const TEMPLATE = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'templates', 'invitation.html'), 'utf8');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fill = (tpl, vars) => tpl.replace(/<!--[\s\S]*?-->\s*/, '').replace(/\{\{(\w+)\}\}/g, (_, k) => esc(vars[k]));
const safeName = s => s.replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '-') || 'Undangan';

// SMTP settings are read at send time, so changes in Settings apply without a restart.
export function createMailer({ pool, config, transportFactory }) {
  const makeTransport = transportFactory || (async () => {
    const s = (await getSettings(pool)).smtp;
    const secret = await getSmtpSecret(pool, config);
    return nodemailer.createTransport({ host: s.host, port: s.port, secure: s.secure,
      auth: s.user ? { user: s.user, pass: secret?.password } : undefined, connectionTimeout: 15000 });
  });
  return {
    async send(message) {
      const s = await getSettings(pool);
      if (!s.smtp.host && !transportFactory) throw new Error('Email (SMTP) is not set up in Settings');
      const t = await makeTransport();
      return t.sendMail({ from: s.smtp.from || s.smtp.user, ...message });
    },
  };
}

export async function invitationEmail(row, settings, config) {
  const card = cardInputFor(row, settings, config);
  const url = inviteUrl(codeOfRow(row, config), config);
  const vars = { siteName: settings.siteName, name: row.name, date: card.dateText, host: row.host, url };
  return {
    to: row.email,
    subject: `Undangan kunjungan / Visit invitation — ${settings.siteName}, ${card.dateText}`,
    html: fill(TEMPLATE, vars),
    text: `Halo ${row.name},\nAnda diundang berkunjung pada ${card.dateText} untuk bertemu ${row.host} (${row.purpose}).\n`
      + `Hello ${row.name}, you are invited to visit on ${card.dateText} to meet ${row.host} (${row.purpose}).\n\n`
      + `Undangan / Invitation: ${url}\n`,
    attachments: [
      { filename: 'card.png', content: await drawCard(card, { widthPx: 1104 }), contentType: 'image/png', cid: 'card' },
      { filename: `Undangan-${safeName(row.name)}.pdf`, content: await cardPdf(card), contentType: 'application/pdf' },
    ],
  };
}
