"use strict";

// Workbook clipboard text is TSV. CSV exports use ';' or ',' and double quotes.
function splitTable(source) {
  const text = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  let inQuotes = false, sep = ",";
  for (const c of text.trimStart()) {
    if (c === '"') inQuotes = !inQuotes;
    if (inQuotes) continue;
    if (c === "\n") break;
    if (c === ";") sep = ";";
    if (c === "\t") { sep = c; break; }
  }
  const table = [];
  let row = [], value = "", quoted = false, closed = false;
  function endCell() {
    row.push(value.trim());
    value = "";
    closed = false;
    if (row.length > 3) throw new Error("В строке больше трёх столбцов.");
  }
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') value += c;
      else if (text[i + 1] === '"') { value += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (c === sep || c === "\n") {
      endCell();
      if (c === "\n") {
        if (row.some(Boolean)) table.push(row);
        row = [];
      }
    } else if (closed) {
      if (!/\s/.test(c)) throw new Error("Лишний текст после кавычек.");
    } else if (c === '"' && value === "") quoted = true;
    else value += c;
  }
  if (quoted) throw new Error("Не закрыты кавычки в таблице.");
  endCell();
  if (row.some(Boolean)) table.push(row);
  if (table.length && /^(задача|title)$/i.test(table[0][0]) &&
      /^(исполнитель|id|responsible_id)$/i.test(table[0][1])) table.shift();
  if (table.length > 500) throw new Error("Разделите таблицу на части по 500 строк.");
  return table.map(([title, owner = "", due = ""]) => ({title, owner, due}));
}

function validDay(s) {
  if (!/^[1-9]\d{3}-\d\d-\d\d$/.test(s)) return false;
  const date = new Date(s + "T00:00:00Z");
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === s;
}

function check(rows) {
  const first = new Map();
  return rows.map(({title, owner, due}, i) => {
    title = title.trim().replace(/\s+/g, " ");
    owner = owner.trim();
    due = due.trim();
    let error = "";
    if (!title) error = "Нет названия";
    else if (title.length > 200) error = "Длинное название";
    else if (!/^[1-9]\d{0,8}$/.test(owner)) error = "Проверьте ID";
    else if (due && !validDay(due)) error = "Проверьте дату";
    const key = JSON.stringify([title.normalize("NFC").toLowerCase(), owner, due]);
    const repeat = !error && first.has(key);
    if (repeat) error = "Дубль строки " + first.get(key);
    if (!error) first.set(key, i + 1);
    return {title, owner, due, error, status: repeat ? "duplicate" : error ? "error" : "ready"};
  });
}

function exportRows(rows) {
  return check(rows).filter(r => r.status === "ready").map(r => ({
    title: r.title, responsibleId: Number(r.owner), dueDate: r.due || null
  }));
}
const TaskPaste = { splitTable, check, exportRows };
if (typeof module !== "undefined") module.exports = TaskPaste;
