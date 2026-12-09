import test from 'node:test';
import assert from 'node:assert/strict';
import {
  colIndexToLetter,
  evaluateCell,
  letterToColIndex,
  parseCellRef,
  parseCsv,
  rowsToCsv,
  sortRowsByColumn,
} from './spreadsheetEngine';

test('column letter conversions round-trip', () => {
  assert.equal(colIndexToLetter(0), 'A');
  assert.equal(colIndexToLetter(25), 'Z');
  assert.equal(colIndexToLetter(26), 'AA');
  assert.equal(letterToColIndex('A'), 0);
  assert.equal(letterToColIndex('AA'), 26);
  assert.deepEqual(parseCellRef('C12'), { row: 11, col: 2 });
});

test('spreadsheet formulas evaluate SUM, AVERAGE, MIN, MAX, COUNT and arithmetic', () => {
  const rows = [
    ['Item', 'Qty', 'Price', 'Total'],
    ['Paper', '2', '10', '=B2*C2'],
    ['Ink', '3', '15', '=B3*C3'],
    ['Sum', '', '', '=SUM(D2:D3)'],
    ['Avg', '', '', '=AVERAGE(D2:D3)'],
    ['Min', '', '', '=MIN(D2:D3)'],
    ['Max', '', '', '=MAX(D2:D3)'],
    ['Count', '', '', '=COUNT(D2:D3)'],
  ];

  assert.equal(evaluateCell(1, 3, rows), '20');
  assert.equal(evaluateCell(2, 3, rows), '45');
  assert.equal(evaluateCell(3, 3, rows), '65');
  assert.equal(evaluateCell(4, 3, rows), '32.5');
  assert.equal(evaluateCell(5, 3, rows), '20');
  assert.equal(evaluateCell(6, 3, rows), '45');
  assert.equal(evaluateCell(7, 3, rows), '2');
});

test('sorting and CSV serialization preserve data cleanly', () => {
  const rows = [
    ['Name', 'Score'],
    ['Beta', '10'],
    ['Alpha', '30'],
    ['Gamma', '20'],
  ];

  const sortedDesc = sortRowsByColumn(rows, 1, 'desc', true);
  assert.deepEqual(sortedDesc[1], ['Alpha', '30']);
  assert.deepEqual(sortedDesc[3], ['Beta', '10']);

  const csv = rowsToCsv([['Hello, KiKi', 'He said "Hi"'], ['1', '2']]);
  assert.deepEqual(parseCsv(csv), [['Hello, KiKi', 'He said "Hi"'], ['1', '2']]);
});
