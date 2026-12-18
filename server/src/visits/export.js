import ExcelJS from 'exceljs';

// Text starting with = + - @ would run as a formula in Excel; prefix it with an apostrophe.
export const safeCell = v => (typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : v);

const fmtTime = (iso, tz) => new Intl.DateTimeFormat('id-ID', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
const TYPES = { self: 'Self', returning: 'Returning', invited: 'Invited', operator: 'Operator' };

export async function exportVisits(visits, tz) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Visits');
  ws.columns = [
    { header: 'Time (WIB)', width: 18 }, { header: 'Name', width: 26 }, { header: 'Company', width: 26 }, { header: 'Phone', width: 16 },
    { header: 'Host', width: 22 }, { header: 'Purpose', width: 14 }, { header: 'People', width: 8 }, { header: 'Type', width: 11 },
    { header: 'Entered by', width: 18 },
  ];
  ws.getRow(1).font = { bold: true };
  for (const v of visits) {
    ws.addRow([fmtTime(v.checkedInAt, tz), v.name, v.company, v.phone, v.host, v.purpose, v.peopleCount, TYPES[v.type], v.enteredBy].map(safeCell));
  }
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  return Buffer.from(await wb.xlsx.writeBuffer());
}
