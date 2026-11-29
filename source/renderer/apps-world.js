"use strict";
/* Studio apps: the web, money and this computer. Weather, Reader (RSS), Read Later, Money, Speed Test, Activity. */

/* ---------- Weather ---------- */
const WX = { 0: ["Clear", "☀️"], 1: ["Mostly clear", "🌤"], 2: ["Partly cloudy", "⛅️"], 3: ["Overcast", "☁️"], 45: ["Fog", "🌫"], 48: ["Freezing fog", "🌫"], 51: ["Light drizzle", "🌦"], 53: ["Drizzle", "🌦"], 55: ["Heavy drizzle", "🌧"], 56: ["Freezing drizzle", "🌧"], 57: ["Freezing drizzle", "🌧"], 61: ["Light rain", "🌦"], 63: ["Rain", "🌧"], 65: ["Heavy rain", "🌧"], 66: ["Freezing rain", "🌧"], 67: ["Freezing rain", "🌧"], 71: ["Light snow", "🌨"], 73: ["Snow", "🌨"], 75: ["Heavy snow", "❄️"], 77: ["Snow grains", "🌨"], 80: ["Showers", "🌦"], 81: ["Showers", "🌧"], 82: ["Heavy showers", "⛈"], 85: ["Snow showers", "🌨"], 86: ["Snow showers", "❄️"], 95: ["Thunderstorm", "⛈"], 96: ["Storm and hail", "⛈"], 99: ["Storm and hail", "⛈"] };
defApp({ id: "weather", name: "Weather", replaces: "Weather apps", cat: "world", h: 195, key: "W", keys: "forecast rain temperature",
  async mount(el) {
    let S = await db.get("weather", () => ({ places: [], cur: 0, unit: /US|LR|MM/.test(navigator.language.split("-")[1] || "") ? "f" : "c" }));
    const save = () => db.soon("weather", S);
    el.innerHTML = `<div class="sx-split"><div class="sx-card sx-col"><div class="sx-row nowrap"><input type="search" id="wq" placeholder="Add a city" class="grow"></div><div id="wres"></div><div class="sx-scroll" id="wpl"></div><div class="sx-tabs" id="wu"><button data-u="c">°C</button><button data-u="f">°F</button></div></div><div class="sx-card sx-fill" id="wb" style="overflow:auto"></div></div>`;
    const T = c => S.unit === "f" ? Math.round(c * 9 / 5 + 32) + "°" : Math.round(c) + "°";
    const places = () => { $("#wpl", el).innerHTML = S.places.map((p, i) => `<div class="sx-li" data-i="${i}" aria-current="${i === S.cur}"><span><b>${esc(p.name)}</b><small>${esc([p.admin, p.country].filter(Boolean).join(", "))}${p.last ? ` · ${T(p.last.t)} ${WX[p.last.c] ? WX[p.last.c][1] : ""}` : ""}</small></span><button class="x" data-x="${i}">✕</button></div>`).join("") || `<div class="sx-empty">Search for a city to start.</div>`; $$("#wu button", el).forEach(b => b.setAttribute("aria-pressed", b.dataset.u === S.unit)); };
    const show = async () => {
      const b = $("#wb", el), p = S.places[S.cur]; if (!p) { b.innerHTML = `<div class="sx-empty"><b>No city yet.</b>Type a city in the box on the left.</div>`; return; }
      b.innerHTML = `<div class="sx-empty">Getting the forecast for ${esc(p.name)}…</div>`;
      const r = await H.net.get(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,precipitation,is_day,uv_index&hourly=temperature_2m,precipitation_probability,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&timezone=auto&forecast_days=7`);
      if (!r.ok) { b.innerHTML = `<div class="sx-empty"><b>Couldn't get the weather.</b>${esc(r.error)}<button class="btn sm" id="wre">Try again</button></div>`; $("#wre", b).onclick = show; return; }
      const d = JSON.parse(r.text), c = d.current, w = WX[c.weather_code] || ["", ""]; p.last = { t: c.temperature_2m, c: c.weather_code }; save(); places();
      const nowI = d.hourly.time.findIndex(t => t >= c.time.slice(0, 13)), hrs = [...Array(24)].map((_, i) => nowI + i).filter(i => i < d.hourly.time.length);
      b.innerHTML = `<div class="wx-now"><div style="font-size:84px;line-height:1">${w[1]}</div><div><small class="muted">${esc(p.name)} · now</small><div class="sx-big" style="font-size:72px">${T(c.temperature_2m)}</div><b>${w[0]}</b> · feels like ${T(c.apparent_temperature)}</div></div>
        <div class="sx-grid3">${[["Humidity", c.relative_humidity_2m + "%"], ["Wind", Math.round(S.unit === "f" ? c.wind_speed_10m / 1.609 : c.wind_speed_10m) + (S.unit === "f" ? " mph" : " km/h")], ["UV index", Math.round(c.uv_index ?? 0)], ["Rain now", c.precipitation + " mm"], ["Sunrise", fmtTime(d.daily.sunrise[0])], ["Sunset", fmtTime(d.daily.sunset[0])]].map(([k, v]) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`).join("")}</div>
        <b class="sx-h">Next 24 hours</b><canvas class="sx-chart" id="wch"></canvas><div class="sx-row nowrap" style="overflow:auto;gap:12px">${hrs.filter((_, i) => i % 3 === 0).map(i => `<div style="text-align:center;font-size:12px;min-width:48px"><small class="muted">${new Date(d.hourly.time[i]).toLocaleTimeString(undefined, { hour: "numeric" })}</small><div style="font-size:20px">${(WX[d.hourly.weather_code[i]] || ["", "·"])[1]}</div><b>${T(d.hourly.temperature_2m[i])}</b><br><small class="muted">💧${d.hourly.precipitation_probability[i] ?? 0}%</small></div>`).join("")}</div>
        <b class="sx-h">This week</b><div class="wx-days">${d.daily.time.map((t, i) => `<div><small class="muted">${i ? fmtDay(fromKey(t), { weekday: "short" }) : "Today"}</small><span style="font-size:24px">${(WX[d.daily.weather_code[i]] || ["", "·"])[1]}</span><b>${T(d.daily.temperature_2m_max[i])}</b><small class="muted">${T(d.daily.temperature_2m_min[i])} · 💧${d.daily.precipitation_probability_max[i] ?? 0}%</small></div>`).join("")}</div><small class="muted">Forecast by Open-Meteo.</small>`;
      const temps = hrs.map(i => S.unit === "f" ? d.hourly.temperature_2m[i] * 9 / 5 + 32 : d.hourly.temperature_2m[i]), mn = Math.min(...temps);
      chart($("#wch", b), temps.map(t => t - mn + 1), { kind: "line", labels: hrs.map((i, k) => k % 4 === 0 ? new Date(d.hourly.time[i]).toLocaleTimeString(undefined, { hour: "numeric" }) : ""), color: "#ff8652" });
    };
    const search = debounced(async q => { const res = $("#wres", el); if (q.length < 2) { res.innerHTML = ""; return; } const r = await H.net.get(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=${navigator.language.split("-")[0]}`);
      if (!r.ok) { res.innerHTML = `<small class="muted">${esc(r.error)}</small>`; return; } const L = (JSON.parse(r.text).results || []);
      res.innerHTML = L.length ? L.map((x, i) => `<div class="sx-li" data-add="${i}"><span><b>${esc(x.name)}</b><small>${esc([x.admin1, x.country].filter(Boolean).join(", "))}</small></span>${SVG("plus", 14)}</div>`).join("") : `<small class="muted">No places found.</small>`; res._L = L; }, 300);
    $("#wq", el).addEventListener("input", e => search(e.target.value.trim()));
    $("#wres", el).onclick = e => { const r = e.target.closest("[data-add]"); if (!r) return; const x = $("#wres", el)._L[+r.dataset.add]; S.places.push({ name: x.name, admin: x.admin1, country: x.country, lat: x.latitude, lon: x.longitude }); S.cur = S.places.length - 1; $("#wres", el).innerHTML = ""; $("#wq", el).value = ""; save(); places(); show(); };
    $("#wpl", el).onclick = e => { const x = e.target.closest("[data-x]"); if (x) { e.stopPropagation(); S.places.splice(+x.dataset.x, 1); S.cur = 0; save(); places(); return show(); } const r = e.target.closest("[data-i]"); if (r) { S.cur = +r.dataset.i; save(); places(); show(); } };
    $("#wu", el).onclick = e => { const b = e.target.closest("[data-u]"); if (b) { S.unit = b.dataset.u; save(); places(); show(); } };
    places(); show();
    return {};
  } });

/* ---------- Reader: RSS and Atom feeds (Reeder, Feedly) ---------- */
defApp({ id: "reader", name: "Reader", replaces: "Reeder, Feedly, NetNewsWire", cat: "world", h: 22, key: "U", keys: "rss atom feeds news blogs",
  async mount(el) {
    let D = await db.get("reader", () => ({ feeds: [{ url: "https://hnrss.org/frontpage", title: "Hacker News" }, { url: "https://www.theverge.com/rss/index.xml", title: "The Verge" }], items: {}, read: {}, cur: "all" }));
    const save = () => db.soon("reader", D);
    el.innerHTML = `<div class="sx-split"><div class="sx-card sx-col"><div class="sx-row nowrap"><input type="url" id="ru" placeholder="Feed or site address" class="grow"><button class="btn sm primary" id="ra">Add</button></div><div class="sx-scroll" id="rf"></div><button class="btn sm" id="rr">↻ Refresh all</button></div>
      <div class="sx-card sx-fill"><div class="sx-row"><b class="sx-h" id="rt">All articles</b><span class="grow"></span><label class="sx-row" style="gap:6px"><input type="checkbox" id="ro"> Unread only</label><button class="btn sm" id="rm">Mark all read</button></div><div class="sx-scroll" id="rl"></div></div></div>`;
    let unread = false;
    const parse = (xml, url) => { const doc = new DOMParser().parseFromString(xml, "text/xml"); if (doc.querySelector("parsererror")) throw new Error("That address isn't a feed.");
      const txt = (n, s) => { const x = n.querySelector(s); return x ? x.textContent.trim() : ""; }, title = txt(doc, "channel > title") || txt(doc, "feed > title") || url;
      const items = [...doc.querySelectorAll("item, entry")].slice(0, 60).map(n => { const l = n.querySelector("link[href]"); const link = l ? l.getAttribute("href") : txt(n, "link"); const sum = (txt(n, "description") || txt(n, "summary") || txt(n, "content")).replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();
        return { id: txt(n, "guid") || txt(n, "id") || link, title: txt(n, "title") || "(untitled)", link, sum: sum.slice(0, 280), at: Date.parse(txt(n, "pubDate") || txt(n, "published") || txt(n, "updated") || txt(n, "dc\\:date")) || Date.now() }; });
      return { title, items }; };
    const fetchFeed = async f => { const r = await H.net.get(f.url); if (!r.ok) { f.err = r.error; return; } try { const p = parse(r.text, f.url); f.title = f.title || p.title; f.err = ""; D.items[f.url] = p.items; } catch (e) { f.err = e.message; } };
    const refresh = async () => { $("#rr", el).textContent = "Refreshing…"; await Promise.all(D.feeds.map(fetchFeed)); D.fetched = Date.now(); save(); $("#rr", el).textContent = "↻ Refresh all"; draw(); };
    const draw = () => {
      const cnt = u => (D.items[u] || []).filter(i => !D.read[i.id]).length, all = D.feeds.reduce((a, f) => a + cnt(f.url), 0);
      $("#rf", el).innerHTML = `<div class="sx-li" data-f="all" aria-current="${D.cur === "all"}"><span><b>All articles</b></span><small>${all || ""}</small></div>` + D.feeds.map(f => `<div class="sx-li" data-f="${esc(f.url)}" aria-current="${D.cur === f.url}"><span><b>${esc(f.title || f.url)}</b>${f.err ? `<small style="color:var(--warn)">${esc(f.err)}</small>` : ""}</span><small>${cnt(f.url) || ""}</small><button class="x" data-x="${esc(f.url)}">✕</button></div>`).join("");
      const F = D.cur === "all" ? D.feeds : D.feeds.filter(f => f.url === D.cur);
      $("#rt", el).textContent = D.cur === "all" ? "All articles" : (F[0] && F[0].title) || "Feed";
      const L = F.flatMap(f => (D.items[f.url] || []).map(i => ({ ...i, src: f.title }))).filter(i => !unread || !D.read[i.id]).sort((a, b) => b.at - a.at).slice(0, 200);
      $("#rl", el).innerHTML = L.length ? L.map(i => `<div class="sx-li" data-open="${esc(i.link)}" data-id="${esc(i.id)}" style="align-items:flex-start;${D.read[i.id] ? "opacity:.55" : ""}"><i class="sx-dot" style="margin-top:6px;${D.read[i.id] ? "background:transparent" : ""}"></i><span><b style="white-space:normal">${esc(i.title)}</b><small style="white-space:normal;max-height:2.9em;overflow:hidden">${esc(i.src)} · ${ago(i.at)}${i.sum ? " · " + esc(i.sum) : ""}</small></span></div>`).join("") : `<div class="sx-empty">${D.feeds.length ? "Nothing to read. Refresh, or add more feeds." : "Add a feed to start."}</div>`;
    };
    const add = async () => { let u = $("#ru", el).value.trim(); if (!u) return; if (!/^https?:\/\//i.test(u)) u = "https://" + u; if (D.feeds.some(f => f.url === u)) return say("You already follow that.");
      let r = await H.net.get(u); if (!r.ok) return say(r.error, "warn");
      if (/<html/i.test(r.text.slice(0, 2000))) { const m = /<link[^>]+type=["']application\/(rss|atom)\+xml["'][^>]*>/i.exec(r.text), h = m && /href=["']([^"']+)/i.exec(m[0]); if (!h) return say("Couldn't find a feed on that page.", "warn"); u = new URL(h[1], u).href; r = await H.net.get(u); if (!r.ok) return say(r.error, "warn"); }
      try { const p = parse(r.text, u); D.feeds.push({ url: u, title: p.title }); D.items[u] = p.items; D.cur = u; $("#ru", el).value = ""; save(); draw(); say(`Following ${p.title}.`); } catch (e) { say(e.message, "warn"); } };
    $("#ra", el).onclick = add; $("#ru", el).addEventListener("keydown", e => e.key === "Enter" && add());
    $("#rf", el).onclick = e => { const x = e.target.closest("[data-x]"); if (x) { e.stopPropagation(); D.feeds = D.feeds.filter(f => f.url !== x.dataset.x); delete D.items[x.dataset.x]; D.cur = "all"; save(); return draw(); } const r = e.target.closest("[data-f]"); if (r) { D.cur = r.dataset.f; save(); draw(); } };
    $("#rl", el).onclick = e => { const r = e.target.closest("[data-open]"); if (!r) return; D.read[r.dataset.id] = 1; save(); openUrl(r.dataset.open); draw(); };
    $("#ro", el).onchange = e => { unread = e.target.checked; draw(); };
    $("#rm", el).onclick = () => { const F = D.cur === "all" ? D.feeds : D.feeds.filter(f => f.url === D.cur); F.forEach(f => (D.items[f.url] || []).forEach(i => (D.read[i.id] = 1))); save(); draw(); };
    $("#rr", el).onclick = refresh;
    draw(); if (!D.fetched || Date.now() - D.fetched > 15 * 6e4) refresh();
    return {};
  } });

/* ---------- Read later (Pocket, Instapaper) ---------- */
defApp({ id: "later", name: "Read Later", replaces: "Pocket, Instapaper, bookmarks", cat: "world", h: 5, key: "R", keys: "bookmarks links save",
  async mount(el) {
    let L = await db.get("later", () => []), view = "unread", q = "";
    const save = () => db.soon("later", L);
    el.innerHTML = `<div class="sx-fill"><div class="sx-card sx-row nowrap"><input type="url" id="lu" placeholder="Paste a link to save it" class="grow"><input type="text" id="lt" placeholder="tags" style="width:150px"><button class="btn primary" id="la">Save</button><button class="btn sm" id="lc" title="Save the link on your clipboard">From clipboard</button></div>
      <div class="sx-row"><div class="sx-tabs" id="lv"><button data-v="unread">To read</button><button data-v="fav">Favourites</button><button data-v="read">Archive</button></div><input type="search" id="lq" placeholder="Search" style="width:220px"><span class="grow"></span><div class="sx-row" id="ltags"></div></div><div class="sx-card sx-scroll" id="ll"></div></div>`;
    const draw = () => { $$("#lv button", el).forEach(b => b.setAttribute("aria-pressed", b.dataset.v === view)); const s = q.toLowerCase();
      const I = L.filter(x => (view === "fav" ? x.fav : view === "read" ? x.read : !x.read) && (!s || (x.title + x.url + (x.tags || []).join(" ") + (x.desc || "")).toLowerCase().includes(s.replace(/^#/, ""))));
      const tags = [...new Set(L.flatMap(x => x.tags || []))].slice(0, 12); $("#ltags", el).innerHTML = tags.map(t => `<button class="sx-pill" data-tag="${esc(t)}">#${esc(t)}</button>`).join("");
      $("#ll", el).innerHTML = I.length ? I.map(x => `<div class="sx-li" data-id="${x.id}" style="align-items:flex-start"><i class="sx-ic" style="--h:${hue(x.host)};width:32px;height:32px;border-radius:9px;font:800 14px var(--display);font-style:normal">${esc((x.host[0] || "?").toUpperCase())}</i><span><b style="white-space:normal">${esc(x.title)}</b><small style="white-space:normal">${esc(x.host)} · saved ${ago(x.at)}${x.mins ? ` · ${x.mins} min read` : ""}${(x.tags || []).map(t => ` · #${esc(t)}`).join("")}</small>${x.desc ? `<small style="white-space:normal;max-height:2.9em;overflow:hidden">${esc(x.desc)}</small>` : ""}</span>
        <button class="btn sm" data-a="open">Open</button><button class="btn sm" data-a="fav" title="Favourite">${x.fav ? "★" : "☆"}</button><button class="btn sm" data-a="read">${x.read ? "Unarchive" : "Done"}</button><button class="btn sm" data-a="del">✕</button></div>`).join("") : `<div class="sx-empty">${view === "unread" ? "Save links here to read when you have time." : "Nothing here yet."}</div>`; };
    const add = async (u, tags) => { u = (u || "").trim(); if (!u) return; if (!/^https?:\/\//i.test(u)) u = "https://" + u; let host; try { host = new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return say("That doesn't look like a link.", "warn"); }
      if (L.some(x => x.url === u)) return say("Already saved.");
      const it = { id: uid(), url: u, host, title: host, at: Date.now(), tags: (tags || "").split(/[\s,]+/).map(t => t.replace(/^#/, "")).filter(Boolean) }; L.unshift(it); save(); draw();
      const r = await H.net.get(u); if (r.ok) { const m = (re) => { const x = re.exec(r.text); return x ? x[1].replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&[a-z#0-9]+;/gi, " ").trim() : ""; };
        it.title = m(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i) || m(/<title[^>]*>([^<]+)/i) || host; it.desc = m(/<meta[^>]+(?:name|property)=["'](?:og:)?description["'][^>]+content=["']([^"']+)/i).slice(0, 220);
        const words = r.text.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, " ").split(/\s+/).length; it.mins = Math.max(1, Math.round(words / 260)); save(); draw(); } };
    $("#la", el).onclick = () => { add($("#lu", el).value, $("#lt", el).value); $("#lu", el).value = ""; $("#lt", el).value = ""; };
    $("#lu", el).addEventListener("keydown", e => e.key === "Enter" && $("#la", el).click());
    $("#lc", el).onclick = () => { const c = ((st && st.clip) || []).find(t => /^https?:\/\/\S+$/.test(t.trim())); c ? add(c) : say("No link on the clipboard.", "warn"); };
    $("#lv", el).onclick = e => { const b = e.target.closest("[data-v]"); if (b) { view = b.dataset.v; draw(); } };
    $("#lq", el).addEventListener("input", e => { q = e.target.value; draw(); });
    $("#ltags", el).onclick = e => { const b = e.target.closest("[data-tag]"); if (b) { q = "#" + b.dataset.tag; $("#lq", el).value = q; draw(); } };
    $("#ll", el).onclick = e => { const b = e.target.closest("[data-a]"); if (!b) return; const x = L.find(y => y.id === b.closest("[data-id]").dataset.id);
      if (b.dataset.a === "open") { openUrl(x.url); } if (b.dataset.a === "fav") x.fav = !x.fav; if (b.dataset.a === "read") x.read = !x.read; if (b.dataset.a === "del") L = L.filter(y => y !== x); save(); draw(); };
    draw();
    return { store(k, v) { if (k === "later") { L = v; draw(); } } };
  } });

/* ---------- Money (budget tracker) ---------- */
defApp({ id: "money", name: "Money", replaces: "Budget and expense trackers", cat: "world", h: 140, key: "Y", keys: "budget expenses spending finance",
  async mount(el) {
    let D = await db.get("money", () => ({ cur: (Intl.NumberFormat().resolvedOptions().locale.includes("GB") ? "GBP" : "USD"), cats: ["Food", "Rent", "Transport", "Bills", "Fun", "Shopping", "Health", "Other"], budgets: {}, tx: [] }));
    let month = dayKey().slice(0, 7);
    const save = () => db.soon("money", D), money = v => { try { return v.toLocaleString(undefined, { style: "currency", currency: D.cur }); } catch (e) { return v.toFixed(2); } };
    el.innerHTML = `<div class="sx-split wide"><div class="sx-card sx-fill"><div class="sx-row"><button class="btn sm" id="mp">‹</button><b class="sx-h" id="mm" style="min-width:150px;justify-content:center"></b><button class="btn sm" id="mn">›</button><span class="grow"></span><select id="mcur"></select><button class="btn sm" id="mcsv">Export CSV</button></div>
      <div class="sx-grid3" id="msum"></div><div class="sx-row nowrap"><select id="mk"><option value="out">Spent</option><option value="in">Earned</option></select><input type="text" id="mamt" placeholder="Amount" style="width:110px"><select id="mc"></select><input type="text" id="mnote" class="grow" placeholder="Note"><input type="date" id="md"><button class="btn primary" id="madd">Add</button></div>
      <div class="sx-scroll"><table class="tbl" id="mtx"></table></div></div>
      <div class="sx-card sx-col"><b class="sx-h">By category<small>set a monthly budget</small></b><div class="sx-scroll" id="mcats" style="display:grid;gap:10px;align-content:start"></div><b class="sx-h">Last 6 months</b><canvas class="sx-chart" id="mch"></canvas></div></div>`;
    const draw = () => {
      const [y, m] = month.split("-").map(Number); $("#mm", el).textContent = new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
      $("#mcur", el).innerHTML = ["USD", "EUR", "GBP", "JPY", "CAD", "AUD", "CHF", "CNY", "INR", "SGD", "HKD", "NZD", "SEK", "NOK", "MXN", "BRL", "ZAR", "KRW"].map(c => `<option ${c === D.cur ? "selected" : ""}>${c}</option>`).join("");
      $("#mc", el).innerHTML = D.cats.map(c => `<option>${esc(c)}</option>`).join(""); if (!$("#md", el).value) $("#md", el).value = dayKey();
      const T = D.tx.filter(t => t.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at), out = T.filter(t => t.k === "out").reduce((a, t) => a + t.amt, 0), inc = T.filter(t => t.k === "in").reduce((a, t) => a + t.amt, 0);
      $("#msum", el).innerHTML = [["Spent", money(out)], ["Earned", money(inc)], ["Left over", money(inc - out)]].map(([k, v]) => `<div class="stat"><span>${k}</span><b style="font-size:20px">${v}</b></div>`).join("");
      $("#mtx", el).innerHTML = T.length ? `<tr><th>Date</th><th>Category</th><th>Note</th><th style="text-align:right">Amount</th><th></th></tr>` + T.map(t => `<tr><td>${fmtDay(fromKey(t.date), { day: "numeric", month: "short" })}</td><td>${esc(t.cat)}</td><td>${esc(t.note || "")}</td><td class="num" style="color:${t.k === "in" ? "var(--ok)" : "inherit"}">${t.k === "in" ? "+" : "−"}${money(t.amt)}</td><td><button class="btn sm" data-x="${t.id}">✕</button></td></tr>`).join("") : `<tr><td class="sx-empty">No money in or out this month yet.</td></tr>`;
      $("#mcats", el).innerHTML = D.cats.map(c => { const s = T.filter(t => t.k === "out" && t.cat === c).reduce((a, t) => a + t.amt, 0), b = +D.budgets[c] || 0, pct = b ? s / b : out ? s / out : 0;
        return `<div style="display:grid;gap:4px"><div class="sx-row nowrap"><b style="font-size:13px">${esc(c)}</b><span class="grow"></span><small class="muted">${money(s)}${b ? " of " : ""}</small>${`<input type="text" data-b="${esc(c)}" value="${b || ""}" placeholder="budget" style="width:80px;padding:4px 8px!important">`}</div><div class="sx-bar2"><i style="width:${clamp(pct, 0, 1) * 100}%;${b && s > b ? "background:var(--warn)" : ""}"></i></div></div>`; }).join("") + `<div class="sx-row nowrap"><input type="text" id="mnc" placeholder="New category" class="grow"><button class="btn sm" id="mnca">Add</button></div>`;
      const months = [...Array(6)].map((_, i) => { const d = new Date(y, m - 6 + i, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; });
      chart($("#mch", el), months.map(k => D.tx.filter(t => t.k === "out" && t.date.startsWith(k)).reduce((a, t) => a + t.amt, 0)), { labels: months.map(k => new Date(k + "-01T00:00").toLocaleDateString(undefined, { month: "short" })) });
      const nc = $("#mnc", el); const addCat = () => { const v = nc.value.trim(); if (v && !D.cats.includes(v)) { D.cats.push(v); save(); draw(); } }; $("#mnca", el).onclick = addCat; nc.addEventListener("keydown", e => e.key === "Enter" && addCat());
    };
    const add = () => { let a; try { a = calcEval($("#mamt", el).value.replace(/[^\d.+\-*/() ]/g, ""), {}); } catch (e) { return say("Type an amount, like 12.50.", "warn"); } if (!(a > 0)) return say("Type an amount above zero.", "warn");
      D.tx.push({ id: uid(), k: $("#mk", el).value, amt: Math.round(a * 100) / 100, cat: $("#mc", el).value, note: $("#mnote", el).value.trim(), date: $("#md", el).value || dayKey(), at: Date.now() }); $("#mamt", el).value = ""; $("#mnote", el).value = ""; month = ($("#md", el).value || dayKey()).slice(0, 7); save(); draw(); $("#mamt", el).focus(); };
    $("#madd", el).onclick = add; [$("#mamt", el), $("#mnote", el)].forEach(i => i.addEventListener("keydown", e => e.key === "Enter" && add()));
    $("#mtx", el).onclick = e => { const x = e.target.closest("[data-x]"); if (x) { D.tx = D.tx.filter(t => t.id !== x.dataset.x); save(); draw(); } };
    $("#mcats", el).addEventListener("change", e => { const i = e.target.closest("[data-b]"); if (i) { D.budgets[i.dataset.b] = Math.max(0, +i.value || 0); save(); draw(); } });
    const shift = d => { const [y, m] = month.split("-").map(Number), n = new Date(y, m - 1 + d, 1); month = `${n.getFullYear()}-${pad(n.getMonth() + 1)}`; draw(); };
    $("#mp", el).onclick = () => shift(-1); $("#mn", el).onclick = () => shift(1);
    $("#mcur", el).onchange = e => { D.cur = e.target.value; save(); draw(); };
    $("#mcsv", el).onclick = () => saveFile(`Money ${dayKey()}.csv`, "Date,Type,Category,Note,Amount\n" + D.tx.sort((a, b) => a.date.localeCompare(b.date)).map(t => [t.date, t.k === "in" ? "Earned" : "Spent", t.cat, `"${(t.note || "").replace(/"/g, '""')}"`, (t.k === "in" ? 1 : -1) * t.amt].join(",")).join("\n"));
    draw();
    return { store(k, v) { if (k === "money") { D = v; draw(); } } };
  } });

/* ---------- Speed test (Speedtest) ---------- */
defApp({ id: "speed", name: "Speed Test", replaces: "Speedtest, Fast.com", cat: "system", h: 175, key: "T", keys: "internet bandwidth ping",
  async mount(el) {
    let H2 = await db.get("speed", () => []), running = false;
    el.innerHTML = `<div class="sx-split wide"><div class="sx-card sx-fill" style="align-items:center;justify-content:center;gap:20px"><div id="sg"></div><div class="speed-g" style="width:min(560px,100%)">${[["ping", "Ping"], ["down", "Download"], ["up", "Upload"]].map(([k, n]) => `<div class="sx-card"><small class="muted">${n}</small><b class="sx-big" style="font-size:30px" id="s-${k}">—</b><small class="muted">${k === "ping" ? "ms" : "Mbps"}</small></div>`).join("")}</div><button class="btn primary" id="sgo" style="min-width:170px">Start test</button><small class="muted" id="sinfo">Measured against Cloudflare's speed test servers.</small></div>
      <div class="sx-card sx-col"><b class="sx-h">History</b><div class="sx-scroll" id="sh"></div></div></div>`;
    $("#sg", el).innerHTML = ring(0, 230, 14, `<div class="sx-big" id="sv">0</div><small class="muted" id="sph">Mbps</small>`);
    const gauge = (v, ph) => { setRing($("#sg", el), clamp(Math.log10(1 + v) / 3, 0, 1)); $("#sv", el).textContent = v >= 100 ? Math.round(v) : v.toFixed(1); $("#sph", el).textContent = ph; };
    const hist = () => { $("#sh", el).innerHTML = H2.length ? H2.map(r => `<div class="sx-li"><span><b>↓ ${r.down.toFixed(1)} · ↑ ${r.up.toFixed(1)} Mbps</b><small>${r.ping} ms ping · ${ago(r.at)}</small></span></div>`).join("") : `<div class="sx-empty">Your results will be listed here.</div>`; };
    H.on("speed", d => { if (!running || !el.isConnected) return; $("#s-" + d.phase, el).textContent = d.mbps.toFixed(1); gauge(d.mbps, d.phase === "down" ? "Download Mbps" : "Upload Mbps"); });
    $("#sgo", el).onclick = async () => { if (running) return; running = true; $("#sgo", el).disabled = true; ["ping", "down", "up"].forEach(k => ($("#s-" + k, el).textContent = "—"));
      $("#sinfo", el).textContent = "Checking ping…"; const p = await H.net.speed("ping"); if (!p.ok) { running = false; $("#sgo", el).disabled = false; $("#sinfo", el).textContent = p.error; return; } $("#s-ping", el).textContent = p.ms;
      $("#sinfo", el).textContent = "Testing download…"; const d = await H.net.speed("down"); $("#sinfo", el).textContent = "Testing upload…"; const u = await H.net.speed("up");
      running = false; $("#sgo", el).disabled = false; $("#sgo", el).textContent = "Test again";
      if (d.ok) { $("#s-down", el).textContent = d.mbps.toFixed(1); gauge(d.mbps, "Download Mbps"); } if (u.ok) $("#s-up", el).textContent = u.mbps.toFixed(1);
      $("#sinfo", el).textContent = d.ok ? `Jitter ${p.jitter} ms. ${d.mbps > 100 ? "Fast enough for 4K streaming on several screens." : d.mbps > 25 ? "Good for HD video calls and streaming." : "Fine for browsing; video may buffer."}` : d.error;
      if (d.ok && u.ok) { H2.unshift({ ping: p.ms, down: d.mbps, up: u.mbps, at: Date.now() }); H2 = H2.slice(0, 30); db.set("speed", H2); hist(); } };
    hist();
    return {};
  } });

/* ---------- Activity (Activity Monitor, iStat Menus) ---------- */
defApp({ id: "monitor", name: "Activity", replaces: "Activity Monitor, iStat Menus, Task Manager", cat: "system", h: 140, key: "A", keys: "cpu memory processes task manager",
  async mount(el) {
    let sort = "cpu", q = "";
    el.innerHTML = `<div class="sx-split wide"><div class="sx-col"><div class="sx-grid3">${[["cpu", "CPU"], ["mem", "Memory"], ["net", "Network"]].map(([k, n]) => `<div class="sx-card" style="display:grid;gap:4px"><small class="muted">${n}</small><b class="sx-big" style="font-size:30px" id="m-${k}">—</b><canvas class="sx-chart" id="mc-${k}" style="height:70px"></canvas></div>`).join("")}</div>
      <div class="sx-card sx-fill"><div class="sx-row"><b class="sx-h">Apps using the most</b><input type="search" id="mq" placeholder="Filter" style="width:160px"><span class="grow"></span><div class="sx-tabs" id="ms"><button data-s="cpu">CPU</button><button data-s="mem">Memory</button><button data-s="name">Name</button></div><button class="btn sm" id="mr">↻</button></div><div class="sx-scroll"><table class="tbl" id="mp"></table></div></div></div>
      <div class="sx-card sx-col"><b class="sx-h">This computer</b><div class="kv" id="mi"></div><b class="sx-h">Disk</b><div class="sx-bar2"><i id="mdk"></i></div><small class="muted" id="mdt"></small><b class="sx-h">Battery</b><div class="sx-bar2"><i id="mbt"></i></div><small class="muted" id="mbtt"></small></div></div>`;
    const procs = () => H.act("procs.refresh");
    const draw = s => { if (!s) return; const t = s.stats;
      $("#m-cpu", el).textContent = t.cpu + "%"; $("#m-mem", el).textContent = t.mem + "%"; $("#m-net", el).textContent = fmtRate(t.down);
      chart($("#mc-cpu", el), t.hist.cpu, { kind: "line", max: 100 }); chart($("#mc-mem", el), t.hist.mem, { kind: "line", max: 100, color: "#ff8652" }); chart($("#mc-net", el), t.hist.down, { kind: "line", color: "#2f9e6b" });
      const P = (s.procs || []).filter(p => !q || p.name.toLowerCase().includes(q)).sort((a, b) => sort === "name" ? a.name.localeCompare(b.name) : b[sort] - a[sort]);
      $("#mp", el).innerHTML = P.length ? `<tr><th>App</th><th style="text-align:right">CPU</th><th style="text-align:right">Memory</th><th></th></tr>` + P.slice(0, 60).map(p => `<tr><td>${esc(p.name)}</td><td class="num">${p.cpu.toFixed(1)}%</td><td class="num">${p.mem.toFixed(1)}%</td><td style="text-align:right"><button class="btn sm" data-q="${p.pid}">Quit</button></td></tr>`).join("") : `<tr><td class="sx-empty">Loading…</td></tr>`;
      const y = s.sys || {}; $("#mi", el).innerHTML = [["Name", y.host], ["System", y.os], ["Processor", y.cpu], ["Cores", y.cores], ["Memory", y.memGB + " GB"], ["Chip", y.arch], ["Up for", y.uptime ? dur(y.uptime).replace(/^(\d+):(\d\d):\d\d$/, "$1 h $2 m") : ""], ["Local IP", y.ip], ["HELIOS", y.app]].map(([k, v]) => `<span>${k}</span><b title="${esc(v)}">${esc(v ?? "")}</b>`).join("");
      if (t.disk) { $("#mdk", el).style.width = t.disk.pct + "%"; $("#mdt", el).textContent = `${t.disk.pct}% used · ${t.disk.freeGB} GB free`; }
      const b = s.battery; if (b && b.present) { $("#mbt", el).style.width = b.pct + "%"; $("#mbtt", el).textContent = `${b.pct}% · ${b.state}${b.remaining ? " · " + b.remaining + " left" : ""}`; } else $("#mbtt", el).textContent = "No battery. Running on power.";
      $$("#ms button", el).forEach(x => x.setAttribute("aria-pressed", x.dataset.s === sort)); };
    $("#ms", el).onclick = e => { const b = e.target.closest("[data-s]"); if (b) { sort = b.dataset.s; draw(st); } };
    $("#mq", el).addEventListener("input", e => { q = e.target.value.toLowerCase(); draw(st); });
    $("#mr", el).onclick = procs;
    $("#mp", el).onclick = e => { const b = e.target.closest("[data-q]"); if (b) arm(b, () => H.act("procs.quit", +b.dataset.q), "Sure?"); };
    procs(); const iv = setInterval(procs, 5000);
    return { state: draw, destroy() { clearInterval(iv); } };
  } });
