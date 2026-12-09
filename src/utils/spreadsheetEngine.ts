export interface CellStyle {
  bold?: boolean;
  align?: 'left' | 'center' | 'right';
  bg?: string;
}

export interface SheetData {
  name: string;
  rows: string[][];
  styles: Record<string, CellStyle>;
}

export function colIndexToLetter(index: number): string {
  let result = '';
  let n = index;
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export function letterToColIndex(letters: string): number {
  let col = 0;
  const upper = letters.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    col = col * 26 + (upper.charCodeAt(i) - 64);
  }
  return col - 1;
}

export function parseCellRef(ref: string): { row: number; col: number } | null {
  const match = /^([A-Za-z]+)(\d+)$/.exec(ref.trim());
  if (!match) return null;
  const col = letterToColIndex(match[1]);
  const row = parseInt(match[2], 10) - 1;
  if (row < 0 || col < 0) return null;
  return { row, col };
}

function expandRange(rangeExpr: string): Array<{ row: number; col: number }> {
  const parts = rangeExpr.split(':');
  if (parts.length !== 2) return [];
  const start = parseCellRef(parts[0]);
  const end = parseCellRef(parts[1]);
  if (!start || !end) return [];

  const r1 = Math.min(start.row, end.row);
  const r2 = Math.max(start.row, end.row);
  const c1 = Math.min(start.col, end.col);
  const c2 = Math.max(start.col, end.col);

  const coords: Array<{ row: number; col: number }> = [];
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
      coords.push({ row: r, col: c });
    }
  }
  return coords;
}

function getNumericValuesFromArgs(
  argsStr: string,
  rows: string[][],
  visited: Set<string>,
): number[] {
  const values: number[] = [];
  const tokens = argsStr.split(',').map((t) => t.trim()).filter(Boolean);
  for (const token of tokens) {
    if (token.includes(':')) {
      for (const coord of expandRange(token)) {
        const val = Number(evaluateCell(coord.row, coord.col, rows, visited));
        if (!Number.isNaN(val)) values.push(val);
      }
    } else {
      const ref = parseCellRef(token);
      if (ref) {
        const val = Number(evaluateCell(ref.row, ref.col, rows, visited));
        if (!Number.isNaN(val)) values.push(val);
      } else {
        const num = Number(token);
        if (!Number.isNaN(num)) values.push(num);
      }
    }
  }
  return values;
}

function evaluateSafeArithmetic(expr: string): number | null {
  const cleaned = expr.replace(/\s+/g, '');
  if (!/^[0-9+\-*/().]+$/.test(cleaned)) return null;
  try {
    // Recursive descent parser for safe basic arithmetic (+, -, *, /, parentheses)
    let pos = 0;
    const parseExpr = (): number => {
      let val = parseTerm();
      while (pos < cleaned.length && (cleaned[pos] === '+' || cleaned[pos] === '-')) {
        const op = cleaned[pos++];
        const right = parseTerm();
        val = op === '+' ? val + right : val - right;
      }
      return val;
    };
    const parseTerm = (): number => {
      let val = parseFactor();
      while (pos < cleaned.length && (cleaned[pos] === '*' || cleaned[pos] === '/')) {
        const op = cleaned[pos++];
        const right = parseFactor();
        if (op === '/' && right === 0) throw new Error('DIV/0');
        val = op === '*' ? val * right : val / right;
      }
      return val;
    };
    const parseFactor = (): number => {
      if (cleaned[pos] === '-') {
        pos++;
        return -parseFactor();
      }
      if (cleaned[pos] === '+') {
        pos++;
        return parseFactor();
      }
      if (cleaned[pos] === '(') {
        pos++;
        const inner = parseExpr();
        if (cleaned[pos] !== ')') throw new Error('Paren');
        pos++;
        return inner;
      }
      const start = pos;
      while (pos < cleaned.length && /[0-9.]/.test(cleaned[pos])) pos++;
      if (start === pos) throw new Error('Syntax');
      return Number(cleaned.slice(start, pos));
    };
    const result = parseExpr();
    if (pos !== cleaned.length || !Number.isFinite(result)) return null;
    return Math.round(result * 100000) / 100000;
  } catch {
    return null;
  }
}

export function evaluateCell(
  row: number,
  col: number,
  rows: string[][],
  visited: Set<string> = new Set(),
): string {
  const raw = rows[row]?.[col] ?? '';
  if (!raw.startsWith('=')) return raw;

  const key = `${row}:${col}`;
  if (visited.has(key)) return '#CYCLE!';
  const nextVisited = new Set(visited);
  nextVisited.add(key);

  const formula = raw.slice(1).trim();
  const fnMatch = /^(SUM|AVERAGE|AVG|MIN|MAX|COUNT)\((.+)\)$/i.exec(formula);
  if (fnMatch) {
    const fnName = fnMatch[1].toUpperCase();
    const nums = getNumericValuesFromArgs(fnMatch[2], rows, nextVisited);
    if (fnName === 'COUNT') return String(nums.length);
    if (nums.length === 0) return '0';
    if (fnName === 'SUM') return String(Math.round(nums.reduce((a, b) => a + b, 0) * 100000) / 100000);
    if (fnName === 'AVERAGE' || fnName === 'AVG') {
      return String(Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 100000) / 100000);
    }
    if (fnName === 'MIN') return String(Math.min(...nums));
    if (fnName === 'MAX') return String(Math.max(...nums));
  }

  // Replace cell references like A1, B2 inside arithmetic expressions
  const substituted = formula.replace(/\b([A-Za-z]+\d+)\b/g, (match) => {
    const ref = parseCellRef(match);
    if (!ref) return match;
    const val = evaluateCell(ref.row, ref.col, rows, nextVisited);
    const num = Number(val);
    return Number.isNaN(num) || val.trim() === '' ? '0' : String(num);
  });

  const arith = evaluateSafeArithmetic(substituted);
  if (arith !== null) return String(arith);
  return '#ERR!';
}

export function sortRowsByColumn(
  rows: string[][],
  colIndex: number,
  direction: 'asc' | 'desc',
  hasHeaderRow = true,
): string[][] {
  if (rows.length <= 1) return rows;
  const header = hasHeaderRow ? [rows[0]] : [];
  const body = hasHeaderRow ? rows.slice(1) : rows.slice();

  body.sort((a, b) => {
    const va = (a[colIndex] ?? '').trim();
    const vb = (b[colIndex] ?? '').trim();
    const na = Number(va);
    const nb = Number(vb);
    let cmp = 0;
    if (va !== '' && vb !== '' && !Number.isNaN(na) && !Number.isNaN(nb)) {
      cmp = na - nb;
    } else {
      cmp = va.localeCompare(vb, undefined, { numeric: true, sensitivity: 'base' });
    }
    return direction === 'asc' ? cmp : -cmp;
  });

  return [...header, ...body];
}

export function rowsToCsv(rows: string[][]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const s = String(cell ?? '');
          return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(','),
    )
    .join('\n');
}

export function parseCsv(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(current);
      current = '';
    } else if (ch === '\n' || (ch === '\r' && next === '\n')) {
      if (ch === '\r') i++;
      row.push(current);
      rows.push(row);
      row = [];
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.length > 0 || row.length > 0) {
    row.push(current);
    rows.push(row);
  }
  return rows;
}
