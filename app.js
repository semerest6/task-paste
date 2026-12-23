"use strict";
const $ = id => document.getElementById(id);
let rows = [];
let filter = "all";
const names = { all: "Все", ready: "Готовы", error: "Ошибки", duplicate: "Дубли" };
const sample = [
  ["Подготовить чертёж корпуса", "12", "2028-03-04"],
  ["Согласовать размеры панели", "18", "2028-03-06"],
  ["Проверить датчик положения", "", "2028-03-07"],
  ["Подготовить чертёж корпуса", "12", "2028-03-04"],
  ["Собрать прототип", "21", "2028-03-12"]
].map(row => row.join("\t")).join("\n");

function draw() {
  const checked = TaskPaste.check(rows);
  $("count").textContent = rows.length;
  $("download").disabled = !checked.some(r => r.status === "ready");
  $("filters").replaceChildren();
  for (const [key,label] of Object.entries(names)) {
    const b = document.createElement("button");
    const count = checked.filter(r => key === "all" || r.status === key).length;
    b.textContent = label + " " + count;
    b.setAttribute("aria-pressed", String(key === filter));
    b.onclick = () => { filter = key; draw(); };
    $("filters").append(b);
  }
  $("tasks").replaceChildren();
  checked.forEach((item, index) => {
    if (filter !== "all" && item.status !== filter) return;
    const tr = $("tasks").insertRow();
    tr.insertCell().textContent = index + 1;
    for (const [key, label] of [["title","Задача"],["owner","Исполнитель"],["due","Срок"]]) {
      const field = document.createElement("input");
      field.value = rows[index][key];
      field.setAttribute("aria-label", label + ", строка " + (index + 1));
      if (key === "owner") {
        field.inputMode = "numeric";
        field.placeholder = "ID";
      }
      field.oninput = () => {
        rows[index][key] = field.value;
        const now = TaskPaste.check(rows);
        $("download").disabled = !now.some(r => r.status === "ready");
      };
      field.onchange = () => {
        $("text").value = rows.map(r => [r.title,r.owner,r.due].map(v =>
          '"' + v.replaceAll('"','""') + '"').join("\t")).join("\n");
        draw();
      };
      field.onkeydown = e => { if (e.key === "Enter") field.blur(); };
      tr.insertCell().append(field);
    }
    const badge = document.createElement("span");
    badge.className = "status " + item.status;
    badge.textContent = item.error || "Готово";
    tr.insertCell().append(badge);
  });
  if (!$("tasks").rows.length) {
    const cell = $("tasks").insertRow().insertCell();
    cell.colSpan = 5;
    cell.textContent = "Нет строк по этому фильтру";
  }
}

function reset() {
  rows = [];
  filter = "all";
  $("notice").textContent = "";
  $("result").hidden = true;
  $("download").disabled = true;
  $("tasks").replaceChildren();
}
function preview() {
  reset();
  try {
    if ($("text").value.length > 500000) throw new Error("Слишком большой объём данных.");
    rows = TaskPaste.splitTable($("text").value);
    if (!rows.length) throw new Error("Сначала вставьте таблицу.");
    $("result").hidden = false;
    draw();
  } catch (e) { $("notice").textContent = e.message; }
}
$("preview").onclick = preview;
$("text").oninput = reset;
$("sample").onclick = () => { $("text").value = sample; preview(); };
$("clear").onclick = () => { $("text").value = ""; reset(); $("text").focus(); };
$("load").onclick = () => $("file").click();
$("file").onchange = async () => {
  const f = $("file").files[0];
  if (!f) return;
  $("file").value = "";
  reset();
  if (f.size > 500000) { $("notice").textContent = "Файл больше 500 КБ."; return; }
  try {
    $("text").value = new TextDecoder("utf-8", {fatal:true}).decode(await f.arrayBuffer());
    preview();
  } catch { $("notice").textContent = "Не удалось прочитать файл в UTF-8."; }
};
$("download").onclick = () => {
  const data = TaskPaste.exportRows(rows);
  if (!data.length) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)], {type:"application/json"}));
  a.download = "tasks.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
