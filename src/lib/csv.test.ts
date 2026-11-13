import { test } from 'node:test';
import assert from 'node:assert/strict';
import { csvCell, toCsv } from './csv';

test('neutralizes formula-leading cells', () => {
  for (const bad of ['=HYPERLINK("x")', '+1+1', '-2+3', '@SUM(A1)', '\tcmd', '\r=1']) {
    assert.ok(csvCell(bad).startsWith(`"'`), bad);
  }
});

test('quotes and escapes ordinary cells', () => {
  assert.equal(csvCell('Jane Doe'), '"Jane Doe"');
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
  assert.equal(csvCell(null), '""');
  assert.equal(csvCell(12), '"12"');
});

test('builds rows', () => {
  assert.equal(toCsv([['Name', 'Minutes'], ['=1', 5]]), '"Name","Minutes"\r\n"\'=1","5"');
});
