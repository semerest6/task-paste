const { test } = require("node:test");
const assert = require("node:assert/strict");
const { splitTable, check, exportRows } = require("./parser.js");

test("clipboard, BOM, heading, optional deadline", () => {
  const rows = splitTable("\uFEFFЗадача\tID\tДата\r\nЗамер\t2\t\r\n");
  assert.deepEqual(exportRows(rows), [{title:"Замер",responsibleId:2,dueDate:null}]);
});
test("quotes, separators, multiline title", () => {
  const rows = splitTable('"Тест; ""А""\nB";7;2028-02-29');
  assert.equal(exportRows(rows)[0].title,'Тест; "А" B');
});
test("a normalized duplicate is excluded, another owner is independent", () => {
  const rows = splitTable('Fix panel,3\nFix   PANEL,3\nFix panel,4');
  assert.deepEqual(check(rows).map(r => r.status), ["ready","duplicate","ready"]);
  rows[0].owner = "";
  assert.equal(check(rows)[1].status,"ready");
});
test("invalid calendar days and owner IDs cannot reach export", () => {
  const rows = splitTable("A;2;2027-02-29\nB;-2\nC;1.4\nD;0\nE;9;2027-13-01\n;2");
  assert.deepEqual(exportRows(rows),[]);
});
test("malformed tables are rejected as a unit", () => {
  for (const data of ['"a;2', '"a"x;2', 'a;b;c;d', 'a;1\n'.repeat(501)]) {
    assert.throws(() => splitTable(data));
  }
});
test("text is preserved as data", () => {
  const raw = "<img src=x>";
  assert.equal(exportRows(splitTable(raw + "\t3"))[0].title, raw);
});
