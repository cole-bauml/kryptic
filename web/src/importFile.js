const fields = ['name', 'url', 'username', 'password', 'twoFactor', 'changedAt', 'notes'];
const aliases = {
  name: ['website or application', 'website', 'application', 'site', 'name', 'title', 'service', 'account'],
  url: ['url', 'website url', 'web address', 'domain', 'website address'],
  username: ['username/email/phone', 'username', 'email', 'phone', 'login', 'user name', 'account name'],
  password: ['password', 'passphrase', 'secret'],
  twoFactor: ['two-factor authentication (y/n)', 'two-factor authentication', '2fa', 'two factor', 'mfa', 'totp'],
  changedAt: ['entry/last changed date', 'last changed', 'date changed', 'date', 'updated', 'created'],
  notes: ['notes', 'note', 'comments', 'details', 'secure notes']
};
const norm = s => String(s ?? '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');

export function normalizeWebUrl(value) {
  let text = String(value ?? '').trim();
  if (!text) return '';
  if (/^[a-z][a-z\d+.-]*:\/\//i.test(text) && !/^https?:\/\//i.test(text)) return '';
  if (!/^https?:\/\//i.test(text) && /^[a-z][a-z\d+.-]*:/i.test(text) && !/^[^/:]+:\d+(?:\/|$)/.test(text)) return '';
  if (!/^https?:\/\//i.test(text)) text = `https://${text}`;
  try {
    const url = new URL(text);
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password) return '';
    return url.href;
  } catch { return ''; }
}

function parseText(text) {
  const clean = text.replace(/^\uFEFF/, '').trim();
  if (!clean) return [];
  const blocks = clean.split(/\r?\n\s*\r?\n/).map(block => block.split(/\r?\n/).filter(line => line.trim()));
  const keyValueBlocks = blocks.map(lines => lines.map(line => line.match(/^\s*([^:]+):\s*(.*)$/)).filter(Boolean));
  const labelWords = new Set(Object.values(aliases).flat().map(norm));
  const likelyStructured = keyValueBlocks.length > 0 && keyValueBlocks.every(pairs => pairs.length >= 2 && pairs.every(pair => labelWords.has(norm(pair[1]))));
  if (likelyStructured) {
    const headers = [...new Set(keyValueBlocks.flat().map(pair => pair[1].trim()))];
    return [headers, ...keyValueBlocks.map(pairs => { const values = Object.fromEntries(pairs.map(pair => [pair[1].trim(), pair[2].trim()])); return headers.map(header => values[header] || ''); })];
  }
  const lines = clean.split(/\r?\n/).filter(line => line.trim());
  const candidates = [',', '\t', ';', '|'];
  const delimiter = candidates.sort((a, b) => (lines[0].split(b).length - 1) - (lines[0].split(a).length - 1))[0];
  if (lines[0].includes(delimiter)) return lines.map(line => line.split(delimiter).map(cell => cell.trim().replace(/^"|"$/g, '')));
  return [['Password'], ...lines.map(line => [line.trim()])];
}

export async function readImportFile(file) {
  if (!file || file.size > 10 * 1024 * 1024) throw new Error('Choose a file smaller than 10 MB.');
  const name = file.name.toLowerCase(); let rows;
  if (/\.(xlsx|xls|ods)$/.test(name)) {
    const XLSX = await import('xlsx');
    const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true, dense: true, sheetRows: 502 });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!sheet) return { headers: [], rows: [] };
    rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '', blankrows: false }).slice(0, 502);
  } else rows = parseText(await file.text()).slice(0, 502);
  if (rows.length < 2) throw new Error('The file needs a heading row and at least one entry.');
  const headers = rows[0].map((v, i) => String(v || `Column ${i + 1}`).slice(0, 120));
  return { headers, rows: rows.slice(1).filter(row => row.some(v => String(v ?? '').trim())).map(row => Object.fromEntries(headers.map((h, i) => [h, String(row[i] ?? '').trim()]))) };
}

export function guessMapping(headers) {
  const mapping = {};
  for (const field of fields) mapping[field] = headers.find(h => aliases[field].includes(norm(h))) || null;
  return mapping;
}

export function candidatesFromRows(headers, rows, mapping) {
  return rows.map((row, index) => {
    const get = field => mapping[field] ? String(row[mapping[field]] ?? '').trim() : '';
    const first = row[headers[0]] || '';
    const name = get('name') || get('url') || get('username') || `Imported password ${index + 1}`;
    const importedUrl = get('url');
    return { id: crypto.randomUUID(), name: name.slice(0, 180), url: (normalizeWebUrl(importedUrl) || importedUrl).slice(0, 2048), username: get('username').slice(0, 512), password: get('password').slice(0, 4096), twoFactor: /^(y|yes|true|1|enabled)$/i.test(get('twoFactor')), changedAt: get('changedAt'), notes: get('notes').slice(0, 10000), favorite: false, createdAt: new Date().toISOString(), importChecked: Boolean(get('password') || get('username') || first) };
  }).filter(entry => entry.password || entry.username || entry.notes || entry.url);
}

export const importFields = fields;
