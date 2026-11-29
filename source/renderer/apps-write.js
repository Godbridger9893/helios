"use strict";
/* Studio apps: write and plan. Notes, Tasks, Board, Planner, Journal, Habits, Writer, Flashcards. */

/* ---------- Notes (Apple Notes, Bear) ---------- */
defApp({ id: "notes", name: "Notes", replaces: "Apple Notes, Bear", cat: "write", h: 42, key: "N", keys: "markdown memo",
  async mount(el, X) {
    let notes = await db.get("notes", () => []);
    if (!notes.length) { const q = (st && st.settings.notes) || ""; notes = [{ id: uid(), text: q.trim() ? q : "# Welcome to Notes\n\nWrite in plain text or **markdown**. The first line is the title.\n\n- [ ] Tick a box in Preview\n- [ ] Tag a note with #ideas\n- [x] Everything saves as you type", pinned: true, created: Date.now(), updated: Date.now() }]; db.set("notes", notes); }
    let cur = notes[0].id, q = "", tag = "", mode = "write";
    const save = () => db.soon("notes", notes);
    const title = n => (n.text.split("\n").find(l => l.trim()) || "New note").replace(/^#+\s*/, "").slice(0, 80);
    const tags = () => [...new Set(notes.flatMap(n => (n.text.match(/(^|\s)#[\p{L}\d_-]+/gu) || []).map(t => t.trim())))].sort();
    el.innerHTML = `<div class="sx-split"><div class="sx-card sx-col"><div class="sx-row nowrap"><input type="search" id="nq" placeholder="Search notes" class="grow"><button class="btn sm primary" id="nn" title="New note">${SVG("plus", 14)}</button></div>
      <div class="sx-row" id="ntags"></div><div class="sx-scroll" id="nl"></div></div>
      <div class="sx-card sx-fill"><div class="sx-row"><div class="sx-tabs" id="nm"><button data-m="write">Write</button><button data-m="split">Split</button><button data-m="read">Preview</button></div><span class="grow"></span><small class="muted" id="ninfo"></small>
        <button class="btn sm" id="npin">${SVG("pin", 14)} Pin</button><button class="btn sm" id="nexp">Export</button><button class="btn sm danger" id="ndel">${SVG("trash", 14)}</button></div>
        <div class="sx-row nowrap" style="flex:1;min-height:0;align-items:stretch"><textarea class="editor" id="ned" spellcheck="true" placeholder="Start typing…"></textarea><div class="sx-md sx-card" id="npv" style="flex:1"></div></div></div></div>`;
    const ed = $("#ned", el), pv = $("#npv", el);
    const curN = () => notes.find(n => n.id === cur);
    const list = () => {
      const s = q.toLowerCase(), L = notes.filter(n => (!s || n.text.toLowerCase().includes(s)) && (!tag || n.text.includes(tag))).sort((a, b) => (b.pinned - a.pinned) || b.updated - a.updated);
      $("#nl", el).innerHTML = L.length ? L.map(n => `<div class="sx-li" data-id="${n.id}" aria-current="${n.id === cur}"><span><b>${n.pinned ? "📌 " : ""}${esc(title(n))}</b><small>${ago(n.updated)} · ${esc(n.text.replace(/^.*\n?/, "").replace(/[#*>`\-\[\]]/g, "").trim().slice(0, 60) || "No more text")}</small></span></div>`).join("") : `<div class="sx-empty">No notes match.</div>`;
      $("#ntags", el).innerHTML = tags().slice(0, 12).map(t => `<button class="sx-pill ${t === tag ? "acc" : ""}" data-t="${esc(t)}">${esc(t)}</button>`).join("");
    };
    const show = () => {
      const n = curN(); if (!n) { cur = notes[0] && notes[0].id; if (!cur) return; return show(); }
      if (ed.value !== n.text) ed.value = n.text; pv.innerHTML = md(n.text) || `<p class="muted">Nothing to preview yet.</p>`;
      const w = n.text.trim() ? n.text.trim().split(/\s+/).length : 0; $("#ninfo", el).textContent = `${w} words · edited ${ago(n.updated)}`;
      $("#npin", el).innerHTML = `${SVG("pin", 14)} ${n.pinned ? "Unpin" : "Pin"}`;
      ed.hidden = mode === "read"; pv.hidden = mode === "write"; $$("#nm button", el).forEach(b => b.setAttribute("aria-pressed", b.dataset.m === mode));
    };
    const pvUpdate = debounced(() => { const n = curN(); if (n) pv.innerHTML = md(n.text); }, 200);
    ed.addEventListener("input", () => { const n = curN(); if (!n) return; n.text = ed.value; n.updated = Date.now(); save(); pvUpdate(); $("#ninfo", el).textContent = `${n.text.trim() ? n.text.trim().split(/\s+/).length : 0} words · saved`; clearTimeout(ed._t); ed._t = setTimeout(list, 500); });
    ed.addEventListener("keydown", e => {
      if (e.key === "Tab") { e.preventDefault(); document.execCommand("insertText", false, "  "); }
      if (e.key === "Enter") { const s = ed.value.slice(0, ed.selectionStart), line = s.slice(s.lastIndexOf("\n") + 1), m = /^(\s*)([-*] \[[ xX]\] |[-*] |\d+\. )/.exec(line); if (m) { e.preventDefault(); if (line.trim() === m[2].trim()) { ed.setSelectionRange(ed.selectionStart - line.length, ed.selectionStart); document.execCommand("insertText", false, ""); } else document.execCommand("insertText", false, "\n" + m[1] + m[2].replace(/\[[xX]\]/, "[ ]").replace(/^\d+/, d => +d + 1)); } }
    });
    mdWire(pv, () => curN().text, t => { const n = curN(); n.text = t; n.updated = Date.now(); save(); show(); });
    $("#nl", el).onclick = e => { const r = e.target.closest("[data-id]"); if (r) { cur = r.dataset.id; list(); show(); if (mode !== "read") ed.focus(); } };
    $("#ntags", el).onclick = e => { const b = e.target.closest("[data-t]"); if (b) { tag = tag === b.dataset.t ? "" : b.dataset.t; list(); } };
    $("#nq", el).addEventListener("input", e => { q = e.target.value; list(); });
    $("#nn", el).onclick = () => { const n = { id: uid(), text: "", pinned: false, created: Date.now(), updated: Date.now() }; notes.unshift(n); cur = n.id; q = ""; tag = ""; $("#nq", el).value = ""; if (mode === "read") mode = "write"; save(); list(); show(); ed.focus(); };
    $("#nm", el).onclick = e => { const b = e.target.closest("[data-m]"); if (b) { mode = b.dataset.m; show(); } };
    $("#npin", el).onclick = () => { const n = curN(); n.pinned = !n.pinned; save(); list(); show(); };
    $("#ndel", el).onclick = e => arm(e.currentTarget, () => { notes = notes.filter(n => n.id !== cur); if (!notes.length) notes.push({ id: uid(), text: "", pinned: false, created: Date.now(), updated: Date.now() }); cur = notes[0].id; save(); list(); show(); }, "Delete?");
    $("#nexp", el).onclick = () => { const n = curN(); saveFile(title(n).replace(/[^\w\s-]/g, "").trim().slice(0, 60) + ".md", n.text, { app: "notes" }); };
    list(); show();
    return { store(k, v) { if (k === "notes" && document.activeElement !== ed) { notes = v; list(); show(); } }, destroy() { db.set("notes", notes); } };
  } });

/* ---------- Tasks (Todoist, Reminders, Things) ---------- */
const parseTask = raw => {
  let t = " " + raw + " ", due = null, time = null, pri = 0, list = null;
  t = t.replace(/\s!([1-3])(?=\s)/, (_, p) => { pri = 4 - +p; return " "; });
  t = t.replace(/\s#([\p{L}\d_-]+)(?=\s)/u, (_, l) => { list = l; return " "; });
  const now = new Date(), base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  t = t.replace(/\s(today|tonight|tomorrow|tmr|next week|in (\d+) days?|(on )?(mon|tue|wed|thu|fri|sat|sun)[a-z]*)(?=\s)/i, (m, w, n, _o, d) => {
    w = w.toLowerCase(); if (w === "today" || w === "tonight") { due = base; if (w === "tonight") time = "20:00"; }
    else if (w === "tomorrow" || w === "tmr") due = new Date(+base + DAY); else if (w === "next week") due = new Date(+base + 7 * DAY);
    else if (n) due = new Date(+base + +n * DAY); else if (d) { const want = days.findIndex(x => x.startsWith(d.toLowerCase())); let k = (want - base.getDay() + 7) % 7 || 7; due = new Date(+base + k * DAY); }
    return " "; });
  t = t.replace(/\s(?:at\s)?(\d{1,2})(?::(\d\d))?\s?(am|pm)(?=\s)|\sat\s(\d{1,2}):(\d\d)(?=\s)/i, (m, h, mi, ap, h2, mi2) => {
    let H2 = +(h || h2), M = +(mi || mi2 || 0); if (ap) { ap = ap.toLowerCase(); if (ap === "pm" && H2 < 12) H2 += 12; if (ap === "am" && H2 === 12) H2 = 0; }
    time = `${pad(H2)}:${pad(M)}`; if (!due) due = base; return " "; });
  return { title: t.replace(/\s+/g, " ").trim(), due: due ? dayKey(due) : null, time, pri, list };
};
defApp({ id: "tasks", name: "Tasks", replaces: "Todoist, Reminders, Things", cat: "write", h: 210, key: "T", keys: "todo reminders",
  async mount(el) {
    let D = await db.get("tasks", () => ({ lists: ["Inbox", "Work", "Home"], items: [] }));
    let view = "today", sel = null;
    const save = () => { db.soon("tasks", D); sync(); };
    const sync = debounced(() => H.remind("tasks", D.items.filter(t => !t.done && t.due && t.time).map(t => ({ id: t.id, at: +fromKey(t.due) + (+t.time.slice(0, 2) * 3600 + +t.time.slice(3) * 60) * 1000, title: "Task due", body: t.title, app: "tasks" }))), 400);
    const today = dayKey(), isOver = t => t.due && t.due < today && !t.done;
    const views = () => [["today", "Today", D.items.filter(t => !t.done && t.due && t.due <= today).length], ["upcoming", "Upcoming", D.items.filter(t => !t.done && t.due && t.due > today).length], ["all", "All open", D.items.filter(t => !t.done).length],
      ...D.lists.map(l => ["list:" + l, l, D.items.filter(t => !t.done && t.list === l).length]), ["done", "Completed", D.items.filter(t => t.done).length]];
    el.innerHTML = `<div class="sx-split narrow"><div class="sx-card sx-col"><div class="sx-scroll" id="tv"></div><div class="sx-row nowrap"><input type="text" id="tnl" placeholder="New list" class="grow"><button class="btn sm" id="tnla">${SVG("plus", 14)}</button></div></div>
      <div class="sx-card sx-fill"><div class="sx-row"><b class="sx-h" id="tt"></b><span class="grow"></span><small class="sx-kbd-hint">Try: “Send invoice fri 3pm !1 #Work”</small></div>
        <div class="sx-row nowrap"><input type="text" id="tin" class="grow" placeholder="Add a task… dates like ‘tomorrow 9am’, priority !1, list #Home"><button class="btn primary" id="tadd">Add</button></div>
        <div class="sx-scroll" id="tl"></div><div id="tdet"></div></div></div>`;
    const viewItems = () => {
      let L = D.items;
      if (view === "today") L = L.filter(t => !t.done && t.due && t.due <= today); else if (view === "upcoming") L = L.filter(t => !t.done && t.due && t.due > today);
      else if (view === "all") L = L.filter(t => !t.done); else if (view === "done") L = L.filter(t => t.done).sort((a, b) => b.doneAt - a.doneAt).slice(0, 200);
      else if (view.startsWith("list:")) L = L.filter(t => !t.done && t.list === view.slice(5));
      if (view !== "done") L = [...L].sort((a, b) => (b.pri - a.pri) || String(a.due || "9").localeCompare(String(b.due || "9")) || String(a.time || "99").localeCompare(String(b.time || "99")) || a.created - b.created);
      return L;
    };
    const dueLabel = t => { if (!t.due) return ""; const d = fromKey(t.due), diff = Math.round((d - fromKey(today)) / DAY); return (diff === 0 ? "Today" : diff === 1 ? "Tomorrow" : diff === -1 ? "Yesterday" : diff < 0 ? `${-diff} days late` : diff < 7 ? fmtDay(d, { weekday: "long" }) : fmtDay(d)) + (t.time ? " " + fmtTime(+d + (+t.time.slice(0, 2) * 60 + +t.time.slice(3)) * 6e4) : ""); };
    const PC = ["", "#2a679b", "#d9822b", "#e5484d"];
    const draw = () => {
      $("#tv", el).innerHTML = views().map(([v, n, c]) => `<div class="sx-li" data-v="${esc(v)}" aria-current="${v === view}"><span><b>${esc(n)}</b></span>${c ? `<small>${c}</small>` : ""}${v.startsWith("list:") && v !== "list:Inbox" ? `<button class="x" data-dl="${esc(v.slice(5))}">✕</button>` : ""}</div>`).join("");
      $("#tt", el).textContent = (views().find(v => v[0] === view) || [0, "Tasks"])[1];
      const L = viewItems();
      $("#tl", el).innerHTML = L.length ? L.map(t => `<div class="sx-li" data-id="${t.id}" aria-current="${t.id === sel}"><button class="sx-check" role="checkbox" aria-checked="${!!t.done}" data-tick="${t.id}" style="${t.pri ? `border-color:${PC[t.pri]}` : ""}" aria-label="Done"></button><span><b style="${t.done ? "text-decoration:line-through;opacity:.6" : ""}">${esc(t.title)}</b><small>${[t.due ? `<span style="color:${isOver(t) ? "var(--warn)" : "inherit"}">${esc(dueLabel(t))}</span>` : "", t.list && t.list !== "Inbox" ? "#" + esc(t.list) : "", t.note ? "📝" : ""].filter(Boolean).join(" · ")}</small></span>${t.pri ? `<span class="sx-pill" style="color:${PC[t.pri]}">!${4 - t.pri}</span>` : ""}</div>`).join("")
        : `<div class="sx-empty"><b>${view === "today" ? "Nothing due today." : view === "done" ? "Nothing completed yet." : "All clear."}</b>Type a task above and press Enter.</div>`;
      const t = D.items.find(x => x.id === sel);
      $("#tdet", el).innerHTML = t ? `<div class="sx-card" style="display:grid;gap:8px;background:var(--fill)"><input type="text" id="te-t" value="${esc(t.title)}"><div class="sx-row"><input type="date" id="te-d" value="${t.due || ""}"><input type="time" id="te-h" value="${t.time || ""}"><select id="te-l">${D.lists.map(l => `<option ${l === t.list ? "selected" : ""}>${esc(l)}</option>`).join("")}</select><select id="te-p">${["None", "Low", "Medium", "High"].map((p, i) => `<option value="${i}" ${i === t.pri ? "selected" : ""}>${p} priority</option>`).join("")}</select></div><textarea id="te-n" placeholder="Notes" style="min-height:60px">${esc(t.note || "")}</textarea><div class="sx-row"><button class="btn sm danger" id="te-x">Delete task</button><span class="grow"></span><button class="btn sm" id="te-c">Done editing</button></div></div>` : "";
      if (t) {
        const up = (k, f) => $(k, el).addEventListener("change", e => { f(e.target.value); save(); draw(); });
        up("#te-t", v => (t.title = v.trim() || t.title)); up("#te-d", v => (t.due = v || null)); up("#te-h", v => (t.time = v || null)); up("#te-l", v => (t.list = v)); up("#te-p", v => (t.pri = +v));
        $("#te-n", el).addEventListener("input", e => { t.note = e.target.value; db.soon("tasks", D); });
        $("#te-x", el).onclick = e => arm(e.currentTarget, () => { D.items = D.items.filter(x => x.id !== t.id); sel = null; save(); draw(); }, "Delete?");
        $("#te-c", el).onclick = () => { sel = null; draw(); };
      }
    };
    const add = () => {
      const v = $("#tin", el).value.trim(); if (!v) return; const p = parseTask(v);
      if (p.list && !D.lists.some(l => l.toLowerCase() === p.list.toLowerCase())) D.lists.push(p.list); else if (p.list) p.list = D.lists.find(l => l.toLowerCase() === p.list.toLowerCase());
      const list = p.list || (view.startsWith("list:") ? view.slice(5) : "Inbox"), due = p.due || (view === "today" ? today : null);
      D.items.push({ id: uid(), title: p.title || v, due, time: p.time, pri: p.pri, list, done: false, created: Date.now() });
      $("#tin", el).value = ""; save(); draw(); say(due ? `Added for ${dueLabel({ due, time: p.time })}.` : "Added.");
    };
    $("#tadd", el).onclick = add; $("#tin", el).addEventListener("keydown", e => { if (e.key === "Enter") add(); });
    $("#tv", el).onclick = e => { const x = e.target.closest("[data-dl]"); if (x) { e.stopPropagation(); const l = x.dataset.dl; D.lists = D.lists.filter(y => y !== l); D.items.forEach(t => { if (t.list === l) t.list = "Inbox"; }); if (view === "list:" + l) view = "today"; save(); draw(); return; } const r = e.target.closest("[data-v]"); if (r) { view = r.dataset.v; sel = null; draw(); } };
    $("#tl", el).onclick = e => {
      const c = e.target.closest("[data-tick]"); if (c) { const t = D.items.find(x => x.id === c.dataset.tick); t.done = !t.done; t.doneAt = Date.now(); c.setAttribute("aria-checked", t.done);
        if (t.done && t.repeat) {} save(); setTimeout(draw, t.done ? 380 : 0); return; }
      const r = e.target.closest("[data-id]"); if (r) { sel = sel === r.dataset.id ? null : r.dataset.id; draw(); }
    };
    const addList = () => { const v = $("#tnl", el).value.trim(); if (v && !D.lists.includes(v)) { D.lists.push(v); view = "list:" + v; $("#tnl", el).value = ""; save(); draw(); } };
    $("#tnla", el).onclick = addList; $("#tnl", el).addEventListener("keydown", e => { if (e.key === "Enter") addList(); });
    draw(); sync(); setTimeout(() => $("#tin", el).focus(), 50);
    return { store(k, v) { if (k === "tasks") { D = v; draw(); } }, destroy() { db.set("tasks", D); } };
  } });

/* ---------- Board (Trello) ---------- */
defApp({ id: "board", name: "Board", replaces: "Trello, kanban boards", cat: "write", h: 190, key: "B", keys: "kanban",
  async mount(el, X) {
    let D = await db.get("boards", () => ({ cur: "b1", boards: [{ id: "b1", name: "My board", cols: [{ id: "c1", name: "To do", cards: [{ id: uid(), text: "Drag me to Doing", c: 1 }, { id: uid(), text: "Double-click a card to edit it" }] }, { id: "c2", name: "Doing", cards: [] }, { id: "c3", name: "Done", cards: [] }] }] }));
    const save = () => db.soon("boards", D), B = () => D.boards.find(b => b.id === D.cur) || D.boards[0];
    X.extra.innerHTML = `<select id="bsel"></select><button class="btn sm" id="bnew">New board</button><button class="btn sm" id="bren">Rename</button>`;
    el.innerHTML = `<div class="kb" id="kb"></div>`;
    let drag = null;
    const draw = () => {
      const b = B(); $("#bsel", X.extra).innerHTML = D.boards.map(x => `<option value="${x.id}" ${x.id === b.id ? "selected" : ""}>${esc(x.name)}</option>`).join("");
      $("#kb", el).innerHTML = b.cols.map(c => `<div class="kb-col" data-col="${c.id}"><header><input type="text" value="${esc(c.name)}" data-cn="${c.id}" aria-label="Column name"><span class="sx-pill">${c.cards.length}</span><button class="btn sm" data-cx="${c.id}" title="Delete column">✕</button></header>
        <div class="kb-cards">${c.cards.map(k => `<div class="kb-card" draggable="true" data-card="${k.id}">${k.c ? `<i class="lab" style="--c:${TAGCOLORS[k.c - 1]}"></i><br>` : ""}${esc(k.text)}</div>`).join("")}</div>
        <div class="sx-row nowrap"><input type="text" placeholder="Add a card" data-add="${c.id}" class="grow"></div></div>`).join("") + `<button class="kb-col" id="kbadd" style="place-items:center;display:grid;color:var(--mist);font-weight:650">+ Add column</button>`;
    };
    const find = id => { for (const c of B().cols) { const i = c.cards.findIndex(k => k.id === id); if (i >= 0) return [c, i]; } return [null, -1]; };
    el.addEventListener("dragstart", e => { const k = e.target.closest("[data-card]"); if (!k) return; drag = k.dataset.card; k.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", drag); });
    el.addEventListener("dragend", () => { drag = null; $$(".over", el).forEach(x => x.classList.remove("over")); $$(".dragging", el).forEach(x => x.classList.remove("dragging")); });
    el.addEventListener("dragover", e => { const col = e.target.closest("[data-col]"); if (!col || !drag) return; e.preventDefault(); $$(".over", el).forEach(x => x !== col && x.classList.remove("over")); col.classList.add("over"); });
    el.addEventListener("drop", e => {
      const col = e.target.closest("[data-col]"); if (!col || !drag) return; e.preventDefault();
      const [from, i] = find(drag); if (!from) return; const [card] = from.cards.splice(i, 1);
      const to = B().cols.find(c => c.id === col.dataset.col), over = e.target.closest("[data-card]");
      let j = to.cards.length; if (over && over.dataset.card !== card.id) { const r = over.getBoundingClientRect(); j = to.cards.findIndex(k => k.id === over.dataset.card) + (e.clientY > r.top + r.height / 2 ? 1 : 0); }
      to.cards.splice(j, 0, card); save(); draw();
    });
    el.addEventListener("keydown", e => { const a = e.target.closest("[data-add]"); if (a && e.key === "Enter" && a.value.trim()) { B().cols.find(c => c.id === a.dataset.add).cards.push({ id: uid(), text: a.value.trim() }); save(); draw(); const n = $(`[data-add="${a.dataset.add}"]`, el); if (n) n.focus(); } });
    el.addEventListener("change", e => { const n = e.target.closest("[data-cn]"); if (n) { B().cols.find(c => c.id === n.dataset.cn).name = n.value.trim() || "Untitled"; save(); } });
    el.addEventListener("dblclick", e => {
      const k = e.target.closest("[data-card]"); if (!k) return; const [c, i] = find(k.dataset.card), card = c.cards[i];
      k.outerHTML = `<div class="kb-card" style="cursor:auto;display:grid;gap:6px"><textarea id="kbe" style="min-height:70px">${esc(card.text)}</textarea><div class="sx-row">${TAGCOLORS.slice(0, 6).map((col, x) => `<button class="sx-swatch" style="background:${col};width:18px;height:18px" data-lab="${x + 1}" aria-pressed="${card.c === x + 1}"></button>`).join("")}<span class="grow"></span><button class="btn sm danger" id="kbx">Delete</button><button class="btn sm primary" id="kbok">Save</button></div></div>`;
      const ta = $("#kbe", el); ta.focus(); ta.select();
      $$("[data-lab]", el).forEach(b => (b.onclick = () => { card.c = card.c === +b.dataset.lab ? 0 : +b.dataset.lab; $$("[data-lab]", el).forEach(x => x.setAttribute("aria-pressed", +x.dataset.lab === card.c)); }));
      const done = () => { card.text = ta.value.trim() || card.text; save(); draw(); };
      $("#kbok", el).onclick = done; ta.addEventListener("keydown", ev => { if (ev.key === "Enter" && (ev.metaKey || ev.ctrlKey)) done(); if (ev.key === "Escape") { ev.preventDefault(); draw(); } });
      $("#kbx", el).onclick = () => { c.cards.splice(i, 1); save(); draw(); };
    });
    el.addEventListener("click", e => {
      const x = e.target.closest("[data-cx]"); if (x) { const b = B(), c = b.cols.find(c => c.id === x.dataset.cx); if (c.cards.length) return arm(x, () => { b.cols = b.cols.filter(y => y !== c); save(); draw(); }, "Sure?"); b.cols = b.cols.filter(y => y !== c); save(); draw(); }
      if (e.target.closest("#kbadd")) { B().cols.push({ id: uid(), name: "New column", cards: [] }); save(); draw(); }
    });
    $("#bsel", X.extra).onchange = e => { D.cur = e.target.value; save(); draw(); };
    $("#bnew", X.extra).onclick = () => { const b = { id: uid(), name: "Board " + (D.boards.length + 1), cols: [{ id: uid(), name: "To do", cards: [] }, { id: uid(), name: "Doing", cards: [] }, { id: uid(), name: "Done", cards: [] }] }; D.boards.push(b); D.cur = b.id; save(); draw(); };
    $("#bren", X.extra).onclick = () => { const b = B(); const s = $("#bsel", X.extra); s.outerHTML = `<input type="text" id="bname" value="${esc(b.name)}" style="width:160px">`; const i = $("#bname", X.extra); i.focus(); i.select(); const fin = () => { b.name = i.value.trim() || b.name; save(); i.outerHTML = `<select id="bsel"></select>`; $("#bsel", X.extra).onchange = e => { D.cur = e.target.value; save(); draw(); }; draw(); }; i.addEventListener("keydown", e => e.key === "Enter" && fin()); i.addEventListener("blur", fin); };
    draw();
    return { store(k, v) { if (k === "boards" && !el.contains(document.activeElement)) { D = v; draw(); } }, destroy() { db.set("boards", D); } };
  } });

/* ---------- Planner (Calendar, Fantastical) ---------- */
defApp({ id: "planner", name: "Planner", replaces: "Calendar, Fantastical", cat: "write", h: 0, key: "P", keys: "calendar events schedule",
  async mount(el) {
    let ev = await db.get("events", () => []);
    const tasks = (await db.get("tasks", null)) || { items: [] };
    let month = new Date(); month.setDate(1); let selDay = dayKey();
    const save = () => { db.soon("events", ev); sync(); };
    const occurs = (e, k) => { if (e.date === k) return true; if (!e.repeat || k < e.date) return false; const a = fromKey(e.date), b = fromKey(k); if (e.repeat === "daily") return true; if (e.repeat === "weekly") return a.getDay() === b.getDay(); if (e.repeat === "monthly") return a.getDate() === b.getDate(); if (e.repeat === "yearly") return a.getDate() === b.getDate() && a.getMonth() === b.getMonth(); return false; };
    const on = k => ev.filter(e => occurs(e, k)).sort((a, b) => String(a.time || "").localeCompare(String(b.time || "")));
    const sync = debounced(() => { const out = []; for (let i = 0; i < 14; i++) { const k = dayKey(Date.now() + i * DAY); for (const e of on(k)) if (e.time && e.remind >= 0) { const at = +fromKey(k) + (+e.time.slice(0, 2) * 60 + +e.time.slice(3)) * 6e4; out.push({ id: e.id + k, at: at - e.remind * 6e4, title: e.title, body: (e.remind ? `In ${e.remind} min · ` : "Now · ") + fmtTime(at), app: "planner" }); } } H.remind("planner", out); }, 400);
    el.innerHTML = `<div class="sx-split wide"><div class="sx-card sx-fill"><div class="sx-row"><button class="btn sm" id="cp">‹</button><b class="sx-h" id="cm" style="min-width:170px;justify-content:center"></b><button class="btn sm" id="cn">›</button><button class="btn sm" id="ct">Today</button><span class="grow"></span><button class="btn sm" id="cics">Export .ics</button></div><div class="calg" id="cg"></div></div>
      <div class="sx-card sx-col"><b class="sx-h" id="cdt"></b><div class="sx-scroll" id="cdl"></div>
        <div style="display:grid;gap:8px;border-top:1px solid var(--line);padding-top:10px"><input type="text" id="ce-t" placeholder="New event"><div class="sx-row"><input type="date" id="ce-d"><input type="time" id="ce-h"></div>
        <div class="sx-row"><select id="ce-r"><option value="">Doesn't repeat</option><option value="daily">Every day</option><option value="weekly">Every week</option><option value="monthly">Every month</option><option value="yearly">Every year</option></select><select id="ce-a"><option value="-1">No alert</option><option value="0">At the time</option><option value="10" selected>10 min before</option><option value="30">30 min before</option><option value="60">1 hour before</option><option value="1440">1 day before</option></select></div>
        <div class="sx-row" id="ce-c">${TAGCOLORS.slice(0, 6).map((c, i) => `<button class="sx-swatch" data-c="${i}" style="background:${c}" aria-pressed="${i === 0}"></button>`).join("")}<span class="grow"></span><button class="btn primary" id="ce-add">Add event</button></div></div></div></div>`;
    let col = 0;
    const draw = () => {
      $("#cm", el).textContent = month.toLocaleDateString(undefined, { month: "long", year: "numeric" });
      const first = new Date(month), start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
      let h = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => `<div class="h">${d}</div>`).join("");
      for (let i = 0; i < 42; i++) { const d = new Date(start); d.setDate(start.getDate() + i); const k = dayKey(d), E = on(k), T = tasks.items.filter(t => !t.done && t.due === k);
        h += `<div class="d ${d.getMonth() !== month.getMonth() ? "o" : ""} ${k === dayKey() ? "t" : ""}" data-k="${k}" aria-current="${k === selDay}"><b>${d.getDate()}</b>${E.slice(0, 3).map(e => `<span class="ev" style="--c:${TAGCOLORS[e.c || 0]}">${e.time ? e.time + " " : ""}${esc(e.title)}</span>`).join("")}${T.length ? `<span class="ev" style="--c:#64748b">✓ ${T.length} task${T.length > 1 ? "s" : ""}</span>` : ""}${E.length > 3 ? `<small class="muted">+${E.length - 3}</small>` : ""}</div>`; }
      $("#cg", el).innerHTML = h;
      const sd = fromKey(selDay); $("#cdt", el).innerHTML = `${fmtDay(sd, { weekday: "long", day: "numeric", month: "long" })}`; $("#ce-d", el).value = selDay;
      const E = on(selDay), T = tasks.items.filter(t => !t.done && t.due === selDay);
      $("#cdl", el).innerHTML = (E.length || T.length) ? E.map(e => `<div class="sx-li"><i class="sx-dot" style="--c:${TAGCOLORS[e.c || 0]}"></i><span><b>${esc(e.title)}</b><small>${e.time ? fmtTime(+fromKey(selDay) + (+e.time.slice(0, 2) * 60 + +e.time.slice(3)) * 6e4) : "All day"}${e.repeat ? " · repeats " + e.repeat : ""}${e.remind >= 0 && e.time ? " · 🔔" : ""}</small></span><button class="x" data-del="${e.id}">✕</button></div>`).join("") + T.map(t => `<div class="sx-li"><i class="sx-dot" style="--c:#64748b"></i><span><b>${esc(t.title)}</b><small>Task${t.time ? " · " + t.time : ""}</small></span></div>`).join("") : `<div class="sx-empty">Nothing planned.</div>`;
    };
    $("#cg", el).onclick = e => { const d = e.target.closest("[data-k]"); if (d) { selDay = d.dataset.k; draw(); } };
    $("#cg", el).ondblclick = e => { const d = e.target.closest("[data-k]"); if (d) { selDay = d.dataset.k; draw(); $("#ce-t", el).focus(); } };
    $("#cp", el).onclick = () => { month.setMonth(month.getMonth() - 1); draw(); }; $("#cn", el).onclick = () => { month.setMonth(month.getMonth() + 1); draw(); };
    $("#ct", el).onclick = () => { month = new Date(); month.setDate(1); selDay = dayKey(); draw(); };
    $("#ce-c", el).onclick = e => { const b = e.target.closest("[data-c]"); if (b) { col = +b.dataset.c; $$("[data-c]", el).forEach(x => x.setAttribute("aria-pressed", x === b)); } };
    const add = () => { const t = $("#ce-t", el).value.trim(); if (!t) return $("#ce-t", el).focus(); ev.push({ id: uid(), title: t, date: $("#ce-d", el).value || selDay, time: $("#ce-h", el).value || null, repeat: $("#ce-r", el).value || null, remind: +$("#ce-a", el).value, c: col }); $("#ce-t", el).value = ""; selDay = $("#ce-d", el).value || selDay; save(); draw(); say("Event added."); };
    $("#ce-add", el).onclick = add; $("#ce-t", el).addEventListener("keydown", e => e.key === "Enter" && add());
    $("#cdl", el).onclick = e => { const x = e.target.closest("[data-del]"); if (x) { ev = ev.filter(y => y.id !== x.dataset.del); save(); draw(); } };
    $("#cics", el).onclick = () => { const f = (k, t) => k.replace(/-/g, "") + (t ? "T" + t.replace(":", "") + "00" : ""); const R = { daily: "DAILY", weekly: "WEEKLY", monthly: "MONTHLY", yearly: "YEARLY" };
      const body = ev.map(e => ["BEGIN:VEVENT", "UID:" + e.id + "@helios", "SUMMARY:" + e.title.replace(/[,;]/g, "\\$&"), e.time ? "DTSTART:" + f(e.date, e.time) : "DTSTART;VALUE=DATE:" + f(e.date), e.repeat ? "RRULE:FREQ=" + R[e.repeat] : "", "END:VEVENT"].filter(Boolean).join("\r\n")).join("\r\n");
      saveFile("HELIOS calendar.ics", "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//HELIOS//Planner//EN\r\n" + body + "\r\nEND:VCALENDAR\r\n"); };
    draw(); sync();
    return { store(k, v) { if (k === "events") { ev = v; draw(); } if (k === "tasks") { tasks.items = v.items; draw(); } }, destroy() { db.set("events", ev); } };
  } });

/* ---------- Journal (Day One) ---------- */
defApp({ id: "journal", name: "Journal", replaces: "Day One, diaries", cat: "write", h: 25, key: "J", keys: "diary mood",
  async mount(el) {
    let J = await db.get("journal", () => ({}));
    let k = dayKey();
    const MOODS = [["😞", "Rough"], ["😕", "Meh"], ["🙂", "Okay"], ["😊", "Good"], ["🤩", "Great"]];
    const PROMPTS = ["What made today different?", "What are you grateful for?", "What did you learn?", "What's on your mind right now?", "What would make tomorrow great?", "Who did you enjoy talking to today?", "What drained you, and what gave you energy?"];
    const save = () => db.soon("journal", J);
    const streak = () => { let n = 0, d = new Date(); if (!(J[dayKey(d)] && J[dayKey(d)].text.trim())) d = new Date(Date.now() - DAY); while (J[dayKey(d)] && J[dayKey(d)].text.trim()) { n++; d = new Date(+d - DAY); } return n; };
    el.innerHTML = `<div class="sx-split"><div class="sx-card sx-col"><div class="sx-row"><b class="sx-h">Entries</b><span class="grow"></span><span class="sx-pill hot" id="jst"></span></div><input type="search" id="jq" placeholder="Search your journal"><div class="sx-scroll" id="jl"></div></div>
      <div class="sx-card sx-fill"><div class="sx-row"><button class="btn sm" id="jp">‹</button><b class="sx-h" id="jd"></b><button class="btn sm" id="jn">›</button><span class="grow"></span><div class="sx-row" id="jm"></div></div>
      <small class="muted" id="jpr"></small><textarea class="editor" id="je" placeholder="Write anything. It stays on this computer."></textarea><div class="sx-row"><small class="muted" id="jw"></small><span class="grow"></span><button class="btn sm" id="jx">Export all</button></div></div></div>`;
    let q = "";
    const draw = () => {
      const e = J[k] || { text: "", mood: null }; const d = fromKey(k);
      $("#jd", el).textContent = fmtDay(d, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
      if ($("#je", el).value !== e.text) $("#je", el).value = e.text;
      $("#jpr", el).textContent = "Prompt: " + PROMPTS[(d.getDate() + d.getMonth()) % PROMPTS.length];
      $("#jm", el).innerHTML = MOODS.map((m, i) => `<button class="btn sm" data-mood="${i}" title="${m[1]}" style="${e.mood === i ? "background:var(--accent);color:var(--on-accent)" : ""}">${m[0]}</button>`).join("");
      $("#jw", el).textContent = `${e.text.trim() ? e.text.trim().split(/\s+/).length : 0} words`;
      $("#jn", el).disabled = k >= dayKey(); $("#jst", el).textContent = `🔥 ${streak()} day streak`;
      const keys = Object.keys(J).filter(x => J[x].text.trim() && (!q || J[x].text.toLowerCase().includes(q))).sort().reverse();
      $("#jl", el).innerHTML = keys.length ? keys.map(x => `<div class="sx-li" data-k="${x}" aria-current="${x === k}"><span><b>${J[x].mood != null ? MOODS[J[x].mood][0] + " " : ""}${fmtDay(fromKey(x), { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</b><small>${esc(J[x].text.slice(0, 70))}</small></span></div>`).join("") : `<div class="sx-empty">${q ? "No entries match." : "Your entries will appear here."}</div>`;
    };
    $("#je", el).addEventListener("input", e => { J[k] = { ...(J[k] || {}), text: e.target.value, updated: Date.now() }; save(); $("#jw", el).textContent = `${e.target.value.trim() ? e.target.value.trim().split(/\s+/).length : 0} words · saved`; clearTimeout(el._t); el._t = setTimeout(draw, 800); });
    $("#jm", el).onclick = e => { const b = e.target.closest("[data-mood]"); if (b) { J[k] = { text: "", ...(J[k] || {}), mood: +b.dataset.mood }; save(); draw(); } };
    $("#jp", el).onclick = () => { k = dayKey(+fromKey(k) - DAY); draw(); }; $("#jn", el).onclick = () => { if (k < dayKey()) { k = dayKey(+fromKey(k) + DAY + 3600e3); draw(); } };
    $("#jl", el).onclick = e => { const r = e.target.closest("[data-k]"); if (r) { k = r.dataset.k; draw(); } };
    $("#jq", el).addEventListener("input", e => { q = e.target.value.toLowerCase(); draw(); });
    $("#jx", el).onclick = () => saveFile("Journal.md", Object.keys(J).filter(x => J[x].text.trim()).sort().map(x => `## ${fmtDay(fromKey(x), { weekday: "long", day: "numeric", month: "long", year: "numeric" })}${J[x].mood != null ? " " + MOODS[J[x].mood][0] : ""}\n\n${J[x].text}\n`).join("\n"), { app: "notes" });
    draw(); setTimeout(() => $("#je", el).focus(), 50);
    return { store(key, v) { if (key === "journal" && document.activeElement !== $("#je", el)) { J = v; draw(); } }, destroy() { db.set("journal", J); } };
  } });

/* ---------- Habits (Streaks) ---------- */
defApp({ id: "habits", name: "Habits", replaces: "Streaks, Habitica", cat: "time", h: 150, key: "H", keys: "streaks routine",
  async mount(el) {
    let D = await db.get("habits", () => ({ list: [{ id: uid(), name: "Drink water", c: 6, done: {} }, { id: uid(), name: "Read 20 minutes", c: 2, done: {} }, { id: uid(), name: "Move for 30 minutes", c: 3, done: {} }] }));
    const save = () => { db.soon("habits", D); sync(); };
    const sync = debounced(() => { const out = []; for (const h of D.list) if (h.time) for (let i = 0; i < 7; i++) { const k = dayKey(Date.now() + i * DAY); out.push({ id: h.id + k, at: +fromKey(k) + (+h.time.slice(0, 2) * 60 + +h.time.slice(3)) * 6e4, title: "Habit", body: h.name, app: "habits" }); } H.remind("habits", out); }, 400);
    const COLS = ["#2a679b", "#ff8652", "#7a5af8", "#2f9e6b", "#d6457a", "#d9a21b", "#0aa5b5"];
    const streak = h => { let n = 0, d = Date.now(); if (!h.done[dayKey(d)]) d -= DAY; while (h.done[dayKey(d)]) { n++; d -= DAY; } return n; };
    el.innerHTML = `<div class="sx-split wide"><div class="sx-card sx-fill"><div class="sx-row"><b class="sx-h">This week</b><span class="grow"></span><input type="text" id="hn" placeholder="New habit" style="width:200px"><button class="btn primary sm" id="ha">Add</button></div><div class="sx-scroll"><div class="hab" id="hg"></div></div></div>
      <div class="sx-card sx-col"><b class="sx-h">Last 16 weeks</b><div class="sx-scroll" id="hh"></div></div></div>`;
    const days = [...Array(7)].map((_, i) => dayKey(Date.now() - (6 - i) * DAY));
    const draw = () => {
      $("#hg", el).innerHTML = `<span></span>${days.map(k => `<span class="day">${fmtDay(fromKey(k), { weekday: "narrow" })}<br>${fromKey(k).getDate()}</span>`).join("")}<span class="day">streak</span>` +
        D.list.map(h => `<div class="sx-row nowrap" style="gap:6px;min-width:0"><i class="sx-dot" style="--c:${COLS[h.c % 7]}"></i><b style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(h.name)}">${esc(h.name)}</b><button class="x btn sm" data-ht="${h.id}" title="Daily reminder" style="padding:2px 6px">${h.time ? "🔔" + h.time : "🔕"}</button><button class="btn sm" data-hx="${h.id}" style="padding:2px 6px">✕</button></div>` +
          days.map(k => `<button class="cell" style="--c:${COLS[h.c % 7]}" data-h="${h.id}" data-k="${k}" aria-pressed="${!!h.done[k]}" aria-label="${esc(h.name)} on ${k}"></button>`).join("") + `<b style="font:700 14px var(--mono);text-align:center">🔥${streak(h)}</b>`).join("");
      const weeks = 16, start = Date.now() - ((new Date().getDay() + 6) % 7) * DAY - (weeks - 1) * 7 * DAY;
      $("#hh", el).innerHTML = D.list.map(h => { let cells = "", total = 0; for (let i = 0; i < weeks * 7; i++) { const k = dayKey(start + i * DAY), on = h.done[k]; if (on) total++; cells += `<i style="${on ? `background:${COLS[h.c % 7]}` : ""}${k > dayKey() ? ";opacity:.3" : ""}" title="${k}"></i>`; } return `<div style="display:grid;gap:6px;margin-bottom:14px"><div class="sx-row"><b style="font-size:13px">${esc(h.name)}</b><span class="grow"></span><small class="muted">${total} days</small></div><div class="heat">${cells}</div></div>`; }).join("") || `<div class="sx-empty">Add a habit to start.</div>`;
    };
    $("#hg", el).onclick = e => {
      const c = e.target.closest("[data-h]"); if (c) { const h = D.list.find(x => x.id === c.dataset.h); if (h.done[c.dataset.k]) delete h.done[c.dataset.k]; else h.done[c.dataset.k] = 1; save(); draw(); return; }
      const x = e.target.closest("[data-hx]"); if (x) return arm(x, () => { D.list = D.list.filter(h => h.id !== x.dataset.hx); save(); draw(); }, "Sure?");
      const t = e.target.closest("[data-ht]"); if (t) { const h = D.list.find(x => x.id === t.dataset.ht); t.outerHTML = `<input type="time" value="${h.time || "09:00"}" data-hti="${h.id}" style="width:110px">`; const i = $(`[data-hti="${h.id}"]`, el); i.focus(); i.addEventListener("change", () => { h.time = i.value || null; save(); }); i.addEventListener("blur", () => { h.time = i.value || null; save(); draw(); }); }
    };
    const add = () => { const v = $("#hn", el).value.trim(); if (!v) return; D.list.push({ id: uid(), name: v, c: D.list.length, done: {} }); $("#hn", el).value = ""; save(); draw(); };
    $("#ha", el).onclick = add; $("#hn", el).addEventListener("keydown", e => e.key === "Enter" && add());
    draw(); sync();
    return { store(k, v) { if (k === "habits") { D = v; draw(); } }, destroy() { db.set("habits", D); } };
  } });

/* ---------- Writer (iA Writer, Ulysses) ---------- */
defApp({ id: "writer", name: "Writer", replaces: "iA Writer, Ulysses", cat: "write", h: 230, key: "W", keys: "focus writing essay",
  async mount(el) {
    let D = await db.get("writer", () => ({ cur: null, docs: [] }));
    if (!D.docs.length) { D.docs.push({ id: uid(), title: "Untitled", text: "", goal: 500, updated: Date.now() }); D.cur = D.docs[0].id; }
    const save = () => db.soon("writer", D), doc = () => D.docs.find(d => d.id === D.cur) || D.docs[0];
    el.innerHTML = `<div class="sx-split narrow"><div class="sx-card sx-col"><button class="btn sm primary" id="wn">${SVG("plus", 14)} New document</button><div class="sx-scroll" id="wl"></div></div>
      <div class="sx-card sx-fill"><div class="sx-row"><input type="text" id="wt" class="grow" style="font:700 17px var(--display)!important;background:transparent!important;border-color:transparent!important"><div class="sx-tabs" id="wm"><button data-m="write">Write</button><button data-m="read">Preview</button></div><button class="btn sm" id="wf">Typewriter</button>
        <select id="wx"><option value="">Export…</option><option value="md">Markdown (.md)</option><option value="txt">Plain text (.txt)</option><option value="html">Web page (.html)</option></select><button class="btn sm danger" id="wd">${SVG("trash", 14)}</button></div>
        <textarea class="editor" id="we" placeholder="Write. Markdown works: # headings, **bold**, - lists." style="font:450 17px/1.75 var(--mono);padding:26px 8%"></textarea><div class="sx-md" id="wp" style="flex:1;padding:20px 8%" hidden></div>
        <div class="sx-row"><small class="muted" id="ws"></small><span class="grow"></span><small class="muted">Goal</small><input type="number" id="wg" min="0" step="50"><div class="sx-bar2" style="width:160px"><i id="wb"></i></div></div></div></div>`;
    let mode = "write", tw = false; const ed = $("#we", el);
    const stats = t => { const w = t.trim() ? t.trim().split(/\s+/).length : 0; return { w, c: t.length, s: (t.match(/[.!?]+(\s|$)/g) || []).length, min: Math.max(1, Math.round(w / 230)) }; };
    const draw = () => {
      const d = doc(); $("#wl", el).innerHTML = [...D.docs].sort((a, b) => b.updated - a.updated).map(x => `<div class="sx-li" data-id="${x.id}" aria-current="${x.id === d.id}"><span><b>${esc(x.title || "Untitled")}</b><small>${stats(x.text).w} words · ${ago(x.updated)}</small></span></div>`).join("");
      $("#wt", el).value = d.title; if (ed.value !== d.text) ed.value = d.text; $("#wg", el).value = d.goal || 0; foot();
      ed.hidden = mode !== "write"; $("#wp", el).hidden = mode === "write"; if (mode !== "write") $("#wp", el).innerHTML = md(d.text);
      $$("#wm button", el).forEach(b => b.setAttribute("aria-pressed", b.dataset.m === mode)); $("#wf", el).setAttribute("style", tw ? "background:var(--accent);color:var(--on-accent)" : "");
    };
    const foot = () => { const d = doc(), s = stats(d.text); $("#ws", el).textContent = `${s.w} words · ${s.c} characters · ${s.s} sentences · ${s.min} min read`; $("#wb", el).style.width = (d.goal ? clamp(s.w / d.goal, 0, 1) * 100 : 0) + "%"; };
    const center = () => { if (!tw) return; const before = ed.value.slice(0, ed.selectionStart).split("\n").length, lh = 17 * 1.75; ed.scrollTop = Math.max(0, before * lh - ed.clientHeight / 2); };
    ed.addEventListener("input", () => { const d = doc(); d.text = ed.value; d.updated = Date.now(); if (d.title === "Untitled" || !d.title) { const f = d.text.split("\n").find(l => l.trim()); if (f) { d.title = f.replace(/^#+\s*/, "").slice(0, 60); $("#wt", el).value = d.title; } } save(); foot(); center(); });
    ed.addEventListener("keyup", center); ed.addEventListener("click", center);
    $("#wt", el).addEventListener("input", e => { doc().title = e.target.value; doc().updated = Date.now(); save(); });
    $("#wt", el).addEventListener("change", draw);
    $("#wg", el).addEventListener("change", e => { doc().goal = Math.max(0, +e.target.value || 0); save(); foot(); });
    $("#wl", el).onclick = e => { const r = e.target.closest("[data-id]"); if (r) { D.cur = r.dataset.id; save(); draw(); } };
    $("#wn", el).onclick = () => { const d = { id: uid(), title: "Untitled", text: "", goal: 500, updated: Date.now() }; D.docs.push(d); D.cur = d.id; mode = "write"; save(); draw(); ed.focus(); };
    $("#wm", el).onclick = e => { const b = e.target.closest("[data-m]"); if (b) { mode = b.dataset.m; draw(); } };
    $("#wf", el).onclick = () => { tw = !tw; draw(); ed.focus(); center(); };
    $("#wd", el).onclick = e => arm(e.currentTarget, () => { D.docs = D.docs.filter(x => x.id !== D.cur); if (!D.docs.length) D.docs.push({ id: uid(), title: "Untitled", text: "", goal: 500, updated: Date.now() }); D.cur = D.docs[0].id; save(); draw(); }, "Delete?");
    $("#wx", el).onchange = e => { const d = doc(), k = e.target.value, n = (d.title || "Untitled").replace(/[^\w\s-]/g, "").trim() || "Untitled"; e.target.value = ""; if (k === "md") saveFile(n + ".md", d.text, { app: "notes" }); if (k === "txt") saveFile(n + ".txt", d.text, { app: "notes" }); if (k === "html") saveFile(n + ".html", mdHtml(d.title, d.text), { app: "notes" }); };
    draw();
    return { store(k, v) { if (k === "writer" && document.activeElement !== ed) { D = v; draw(); } }, destroy() { db.set("writer", D); } };
  } });

/* ---------- Flashcards (Anki) ---------- */
defApp({ id: "cards", name: "Flashcards", replaces: "Anki, Quizlet", cat: "write", h: 280, key: "F", keys: "study learn spaced repetition",
  async mount(el) {
    let D = await db.get("cards", () => ({ decks: [{ id: "d1", name: "Getting started", cards: [{ id: uid(), f: "What does HELIOS open with?", b: "Alt + Space (Ctrl + Alt + Space on Windows and Linux)", due: 0, ivl: 0, ef: 2.5, reps: 0 }, { id: uid(), f: "Capital of Japan", b: "Tokyo", due: 0, ivl: 0, ef: 2.5, reps: 0 }] }], cur: "d1" }));
    const save = () => db.soon("cards", D), deck = () => D.decks.find(d => d.id === D.cur) || D.decks[0];
    let mode = "study", flipped = false, queue = [];
    el.innerHTML = `<div class="sx-split narrow"><div class="sx-card sx-col"><div class="sx-scroll" id="fd"></div><div class="sx-row nowrap"><input type="text" id="fdn" class="grow" placeholder="New deck"><button class="btn sm" id="fda">${SVG("plus", 14)}</button></div></div>
      <div class="sx-card sx-fill"><div class="sx-row"><b class="sx-h" id="fdt"></b><span class="grow"></span><div class="sx-tabs" id="fm"><button data-m="study">Study</button><button data-m="edit">Cards</button></div></div><div id="fb" class="sx-fill"></div></div></div>`;
    const due = () => deck().cards.filter(c => c.due <= Date.now());
    const grade = (c, q) => { // SM-2
      if (q < 3) { c.reps = 0; c.ivl = 0; c.due = Date.now() + 60e3; } else { c.reps++; c.ivl = c.reps === 1 ? 1 : c.reps === 2 ? (q === 5 ? 4 : 3) : Math.round(c.ivl * c.ef * (q === 5 ? 1.3 : q === 3 ? .8 : 1)); c.due = Date.now() + c.ivl * DAY; }
      c.ef = Math.max(1.3, c.ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))); };
    const draw = () => {
      const d = deck(); $("#fd", el).innerHTML = D.decks.map(x => `<div class="sx-li" data-d="${x.id}" aria-current="${x.id === d.id}"><span><b>${esc(x.name)}</b><small>${x.cards.length} cards · ${x.cards.filter(c => c.due <= Date.now()).length} due</small></span>${D.decks.length > 1 ? `<button class="x" data-dx="${x.id}">✕</button>` : ""}</div>`).join("");
      $("#fdt", el).textContent = d.name; $$("#fm button", el).forEach(b => b.setAttribute("aria-pressed", b.dataset.m === mode));
      const fb = $("#fb", el);
      if (mode === "study") {
        if (!queue.length) queue = due().map(c => c.id);
        const c = d.cards.find(x => x.id === queue[0]);
        if (!c) { fb.innerHTML = `<div class="sx-empty" style="flex:1"><b>All caught up.</b>${d.cards.length ? `Next card is due ${ago(Math.min(...d.cards.map(x => x.due))).replace(" ago", "").replace("just now", "soon")}.` : "Add some cards to this deck first."}<button class="btn" id="fcram">Study all cards anyway</button></div>`; const b = $("#fcram", fb); if (b) b.onclick = () => { queue = d.cards.map(x => x.id).sort(() => Math.random() - .5); draw(); }; return; }
        fb.innerHTML = `<small class="muted">${queue.length} left in this session · Space flips · 1–4 grades</small><div class="fc"><div class="fc-card" id="fcc">${esc(flipped ? c.b : c.f)}</div></div>
          <div class="sx-row" style="justify-content:center">${flipped ? [["Again", 1, "<1 min"], ["Hard", 3, ""], ["Good", 4, ""], ["Easy", 5, ""]].map(([n, q], i) => `<button class="btn ${q === 4 ? "primary" : ""}" data-q="${q}">${i + 1} · ${n}</button>`).join("") : `<button class="btn primary" id="fflip">Show answer</button>`}</div>`;
        $("#fcc", fb).onclick = () => { flipped = !flipped; draw(); }; const f = $("#fflip", fb); if (f) f.onclick = () => { flipped = true; draw(); };
        $$("[data-q]", fb).forEach(b => (b.onclick = () => { grade(c, +b.dataset.q); queue.shift(); if (+b.dataset.q < 3) queue.push(c.id); flipped = false; save(); draw(); }));
      } else {
        fb.innerHTML = `<div class="sx-row nowrap"><input type="text" id="ff" class="grow" placeholder="Front"><input type="text" id="fbk" class="grow" placeholder="Back"><button class="btn primary" id="fadd">Add</button></div>
          <details><summary class="muted" style="cursor:pointer">Paste many at once</summary><textarea id="fimp" class="code" placeholder="front, back — or front[tab]back — one card per line" style="min-height:90px;margin-top:6px"></textarea><button class="btn sm" id="fimpb" style="margin-top:6px">Import</button></details>
          <div class="sx-scroll"><table class="tbl"><tr><th>Front</th><th>Back</th><th>Next</th><th></th></tr>${d.cards.map(c => `<tr><td>${esc(c.f)}</td><td>${esc(c.b)}</td><td>${c.due <= Date.now() ? "due" : fmtDay(c.due)}</td><td><button class="btn sm" data-cx="${c.id}">✕</button></td></tr>`).join("")}</table></div>`;
        const add = () => { const f = $("#ff", fb).value.trim(), b = $("#fbk", fb).value.trim(); if (!f || !b) return; d.cards.push({ id: uid(), f, b, due: 0, ivl: 0, ef: 2.5, reps: 0 }); save(); draw(); $("#ff", el).focus(); };
        $("#fadd", fb).onclick = add; $("#fbk", fb).addEventListener("keydown", e => e.key === "Enter" && add());
        $("#fimpb", fb).onclick = () => { let n = 0; $("#fimp", fb).value.split("\n").forEach(l => { const p = l.includes("\t") ? l.split("\t") : l.split(/,(.+)/); if (p[0] && p[1] && p[0].trim() && p[1].trim()) { d.cards.push({ id: uid(), f: p[0].trim(), b: p[1].trim(), due: 0, ivl: 0, ef: 2.5, reps: 0 }); n++; } }); save(); draw(); say(`Imported ${n} cards.`); };
        fb.onclick = e => { const x = e.target.closest("[data-cx]"); if (x) { d.cards = d.cards.filter(c => c.id !== x.dataset.cx); save(); draw(); } };
      }
    };
    const key = e => { if (mode !== "study" || e.target.matches("input,textarea") || !el.isConnected) return; if (e.key === " ") { e.preventDefault(); flipped = !flipped; draw(); } else if (flipped && /^[1-4]$/.test(e.key)) { const b = $$("[data-q]", el)[+e.key - 1]; if (b) b.click(); } };
    addEventListener("keydown", key);
    $("#fd", el).onclick = e => { const x = e.target.closest("[data-dx]"); if (x) { e.stopPropagation(); return arm(x, () => { D.decks = D.decks.filter(d => d.id !== x.dataset.dx); D.cur = D.decks[0].id; queue = []; save(); draw(); }, "Sure?"); } const r = e.target.closest("[data-d]"); if (r) { D.cur = r.dataset.d; queue = []; flipped = false; save(); draw(); } };
    const addDeck = () => { const v = $("#fdn", el).value.trim(); if (!v) return; const d = { id: uid(), name: v, cards: [] }; D.decks.push(d); D.cur = d.id; mode = "edit"; queue = []; $("#fdn", el).value = ""; save(); draw(); };
    $("#fda", el).onclick = addDeck; $("#fdn", el).addEventListener("keydown", e => e.key === "Enter" && addDeck());
    $("#fm", el).onclick = e => { const b = e.target.closest("[data-m]"); if (b) { mode = b.dataset.m; queue = []; flipped = false; draw(); } };
    draw();
    return { destroy() { removeEventListener("keydown", key); db.set("cards", D); } };
  } });
