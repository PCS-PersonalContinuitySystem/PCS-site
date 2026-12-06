"use strict";
// The sky and reader for the Continuity page: saved themes drawn as stars beside a reading pane.
// It reads the Continuity Map, saved memories and PCS Perspective through their existing requests and
// keeps page choices in browser storage. Three things are saved, each only when the owner asks: hidden
// themes and links, notes on links (both in the vault's Map presentation), and the connection index.
((root) => {
  const DAY = 86400000;
  const COLORS = ["#c6d8ff", "#f3dfae", "#bfe6d4", "#f1c4cc", "#d3c9f6", "#a9dff0", "#e8d0b0", "#cfe3a8"];
  const KIND = {interest: "Interest", inquiry: "Open question", perspective: "View", encounter: "Example", reflection: "Reflection"};
  const REL = {inspired_by: "follows from", supports: "supports", challenges: "challenges", revises: "revises", branches_into: "branches off from"};
  const TSTATE = {open: "Still open", parked: "Parked", settled: "Settled for now"};
  const SHOWS = {
    lately: ["Saved lately", "Something was saved in the last 45 days."],
    quiet: ["Gone quiet", "Nothing has been saved for 120 days or more."],
    strong: ["Strongest links", "The five strongest links between themes."],
    start: ["Told at Start", "What PCS would be told about if a conversation started now."]
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const text = v => typeof v === "string" ? v : "";
  const when = v => { const t = Date.parse(text(v)); return Number.isFinite(t) ? t : 0; };
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const count = (n, one, many) => n + " " + (n === 1 ? one : many);

  // The title PCS shows for a memory: a named field, else its first topic, else its first words.
  function titleOf(payload) {
    const p = payload && typeof payload === "object" ? payload : {};
    for (const key of ["title", "name", "topic", "subject", "description", "summary"]) if (text(p[key]).trim()) return text(p[key]).trim().slice(0, 160);
    if (Array.isArray(p.topics) && text(p.topics[0]).trim()) return text(p.topics[0]).trim().slice(0, 160);
    const first = linesOf(p)[0];
    return first ? (first.t.length > 160 ? first.t.slice(0, 159) + "…" : first.t) : "Saved memory";
  }
  // A memory as lines: each current statement with the day it was recorded, or the plain words of an older record.
  function linesOf(payload) {
    const p = payload && typeof payload === "object" ? payload : {}, out = [];
    if (Array.isArray(p.current)) {
      for (const row of p.current) if (row && text(row.statement).trim()) out.push({t: text(row.statement).trim(), date: /^\d{4}-\d{2}-\d{2}$/.test(text(row.recorded)) ? row.recorded : "", d: when(text(row.recorded) ? row.recorded + "T12:00:00Z" : "")});
      return out.sort((a, b) => a.d - b.d);
    }
    // The same housekeeping and label fields PCS itself leaves out when it shows a record (continuity_content.py).
    const skip = new Set(("id kind type status basis authorship historical_note source_ids source_id revision expected_revision memory_id target_id source_refs sources references "
      + "created_at updated_at timestamp model provider confidence certainty schema_version operation action origin correction_history history recorded recorded_until ended ended_by replaced_by "
      + "tags themes topics topic subject interests title name owner_correction scope earlier_account").split(" "));
    const walk = (value, depth) => {
      if (out.length >= 60) return;
      if (typeof value === "string") { if (value.trim()) out.push({t: value.trim().slice(0, 2000), date: "", d: 0}); }
      else if (Array.isArray(value)) { if (depth < 4) value.forEach(x => walk(x, depth + 1)); }
      else if (value && typeof value === "object" && depth < 4) for (const k of Object.keys(value)) if (!skip.has(k.toLowerCase())) walk(value[k], depth + 1);
    };
    walk(p, 0);
    return out;
  }
  const wordPattern = name => new RegExp("(^|[^\\p{L}\\p{N}])(" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")(?![\\p{L}\\p{N}])", "iu");

function layout(stars, edges, areas) {
  areas.forEach(a => { a.members = []; });
  stars.forEach(s => areas[s.area].members.push(s));
  for (const a of areas) {
    const ms = a.members.sort((p, q) => q.total - p.total);
    ms.forEach((s, i) => { const rr = 58 * Math.sqrt(i), th = i * 2.399963 + a.i * 1.7; s.lx = rr * Math.cos(th); s.ly = rr * Math.sin(th); });
    const inner = edges.filter(e => e.a.area === a.i && e.b.area === a.i);
    for (let it = 0; it < 170; it++) {
      const cool = 1 - it / 170;
      for (const s of ms) { s.fx = -s.lx * .012; s.fy = -s.ly * .012; }
      for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) {
        const p = ms[i], q = ms[j]; let dx = p.lx - q.lx, dy = p.ly - q.ly, d2 = dx * dx + dy * dy + 1; const f = Math.min(8, 6400 / d2), d = Math.sqrt(d2);
        dx /= d; dy /= d; p.fx += dx * f; p.fy += dy * f; q.fx -= dx * f; q.fy -= dy * f;
      }
      for (const e of inner) { const dx = e.b.lx - e.a.lx, dy = e.b.ly - e.a.ly, d = Math.sqrt(dx * dx + dy * dy) + .01, f = (d - 108) * .03 * Math.min(2, Math.sqrt(e.w0)); e.a.fx += dx / d * f; e.a.fy += dy / d * f; e.b.fx -= dx / d * f; e.b.fy -= dy / d * f; }
      for (const s of ms) { s.lx += s.fx * cool * 1.4; s.ly += s.fy * cool * 1.4; }
    }
    a.R = 46 + Math.max(0, ...ms.map(s => Math.hypot(s.lx, s.ly)));
  }
  const order = [...areas].sort((p, q) => q.R - p.R);
  order.forEach((a, i) => { const rr = i ? (order[0].R + a.R) * .9 * Math.sqrt(i) : 0, th = i * 2.399963 + .6; a.x = rr * Math.cos(th) * 1.3; a.y = rr * Math.sin(th); });
  for (let it = 0; it < 400; it++) {
    for (const a of areas) { a.x -= a.x * .012; a.y -= a.y * .03; }
    for (let i = 0; i < areas.length; i++) for (let j = i + 1; j < areas.length; j++) {
      const p = areas[i], q = areas[j]; let dx = p.x - q.x, dy = p.y - q.y; const d = Math.hypot(dx, dy) + .01, over = p.R + q.R + (areas.length > 8 ? 110 : areas.length > 4 ? 64 : 26) - d;
      if (over > 0) { dx /= d; dy /= d; p.x += dx * over * .5; p.y += dy * over * .5; q.x -= dx * over * .5; q.y -= dy * over * .5; }
    }
  }
  stars.forEach(s => { const a = areas[s.area]; s.x = a.x + s.lx; s.y = a.y + s.ly; });
}


  // Everything the sky draws, built from what the existing requests return. Pure: no page, no network.
  function buildModel(view, persp, memories, now, aspect) {
    const r = rng(5), byId = new Map(), areas = [], aIx = new Map();
    const area = g => { const k = Number.isInteger(g) ? g : -1; if (!aIx.has(k)) { aIx.set(k, areas.length); areas.push({i: areas.length, name: "", color: COLORS[areas.length % COLORS.length], av: 0, on: true, members: []}); } return aIx.get(k); };
    const stars = (Array.isArray(view && view.nodes) ? view.nodes : []).filter(n => n && typeof n.id === "string").map((n, i) => {
      const total = Math.max(1, Number.isInteger(n.observation_count) ? n.observation_count : Number.isInteger(n.support_count) ? n.support_count : 1);
      const s = {i, id: n.id, name: text(n.label) || "Theme", total, n: total, last: when(n.last_saved), last0: when(n.last_saved),
        support: Number.isInteger(n.support_count) && n.support_count > 0 ? n.support_count : 0,
        monthly: Array.isArray(n.monthly_counts) && n.monthly_counts.length === 12 ? n.monthly_counts.map(x => Number.isInteger(x) && x > 0 ? x : 0) : null,
        basis: text(n.basis), memoryCount: n.memory_count || 0, notebookCount: n.notebook_count || 0, area: area(n.group), edges: [], mems: [], mem: null,
        av: 0, dv: 1, phase: r() * 6.283, flash: -1e9, x: 0, y: 0, px: 0, py: 0, rs: 3};
      byId.set(n.id, s); return s; });
    const edges = [];
    for (const e of Array.isArray(view && view.edges) ? view.edges : []) {
      const a = e && byId.get(e.from), b = e && byId.get(e.to); if (!a || !b || a === b) continue;
      const w = Math.max(1, Number.isInteger(e.support_count) ? e.support_count : 1), x = {i: edges.length, id: e.id, a, b, w, w0: w, rest: false, phase: r()};
      edges.push(x); a.edges.push(x); b.edges.push(x);
    }
    for (const s of stars) { let best = null; for (const e of s.edges) if (e.a.area === e.b.area && (!best || e.w0 > best.w0)) best = e; if (best) best.rest = true; }
    layout(stars, edges, areas);
    for (const a of areas) { const top = a.members.slice().sort((p, q) => q.total - p.total)[0]; a.name = top ? top.name : "Themes"; }

    // the months the Map reports, oldest first, ending with this month
    const end = new Date(now), monthEnds = [], hist = new Array(12).fill(0);
    for (let k = 11; k >= 0; k--) monthEnds.push(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - k + 1, 1) - 1);
    let hasMonthly = false;
    for (const s of stars) if (s.monthly) { hasMonthly = true; s.monthly.forEach((c, k) => { hist[k] += c; }); }

    // saved memories, and which stars each one touches: its topics, then theme names found in its words
    const memById = new Map(), byName = new Map(stars.map(s => [s.name.toLowerCase(), s]));
    const mems = (Array.isArray(memories) ? memories : []).filter(m => m && typeof m.id === "string").map((m, i) => {
      const p = m.payload && typeof m.payload === "object" ? m.payload : {}, updated = when(m.updated_at);
      const x = {i, id: m.id, revision: m.revision, title: titleOf(p), topics: ["topics", "tags", "themes", "interests"].flatMap(k => Array.isArray(p[k]) ? p[k] : typeof p[k] === "string" ? [p[k]] : []).filter(t => typeof t === "string" && t.trim()).slice(0, 16),
        lines: linesOf(p), updated, created: when(m.created_at) || updated, stars: [], star: null, vis: true, cur: []};
      // when the memory began: its first save, or the earliest day one of its lines was recorded
      x.first = Math.min(x.created || now, ...x.lines.filter(l => l.d).map(l => l.d));
      memById.set(x.id, x); return x; });
    const named = stars.filter(s => s.name.length >= 3).map(s => [s, s.name.toLowerCase(), wordPattern(s.name)]);
    for (const m of mems) {
      const set = new Set(), own = byName.get(m.title.toLowerCase()), words = m.lines.map(l => l.t).join("\n"), low = words.toLowerCase();
      if (own) set.add(own);
      for (const t of m.topics) { const s = byName.get(t.toLowerCase()); if (s) set.add(s); }
      for (const [s, nameLow, re] of named) if (!set.has(s) && low.includes(nameLow) && re.test(words)) set.add(s);
      m.stars = [...set]; m.star = own || m.stars.find(s => m.topics.some(t => t.toLowerCase() === s.name.toLowerCase())) || null;
      for (const s of set) s.mems.push(m);
      if (m.star && !m.star.mem) m.star.mem = m;
    }

    // The time bar runs from the earliest saved date read to now, in up to sixty even steps (about a day each for a
    // young vault). Each step shows what was saved by the end of its UTC day, the day a line's date names; the last is now.
    // A star's history is the dated lines of the memories that touch it.
    let first = now;
    for (const m of mems) { if (m.created) first = Math.min(first, m.created); for (const l of m.lines) if (l.d) first = Math.min(first, l.d); }
    for (const v of [view && view.timeline && view.timeline.earliest, view && view.coverage && view.coverage.earliest_matching_save]) { const t = when(v); if (t) first = Math.min(first, t); }
    for (const s of stars) { const ts = []; for (const m of s.mems) for (const l of m.lines) ts.push(l.d || m.created); s.times = ts.filter(t => t > 0).sort((a, b) => a - b); }
    const span = Math.max(1, now - first), stepsN = clamp(Math.ceil(span / DAY), 2, 60), steps = [], growth = new Array(stepsN + 1).fill(0);
    for (let k = 0; k <= stepsN; k++) steps.push(k === stepsN ? now : first + span * k / stepsN);
    const upto = steps.map((t, k) => k === stepsN ? Infinity : Math.floor(t / DAY) * DAY + DAY - 1);
    const stepOf = t => { let lo = 0, hi = stepsN; while (lo < hi) { const mid = (lo + hi) >> 1; if (upto[mid] >= t) hi = mid; else lo = mid + 1; } return lo; };
    for (const m of mems) for (const l of m.lines) { const t = l.d || m.created; if (t) growth[stepOf(t)]++; }

    // PCS's own records: where each rests comes from the Map; its words and links from PCS Perspective
    const recs = [], rById = new Map(), restOn = new Map((view && view.companions && Array.isArray(view.companions.thoughts) ? view.companions.thoughts : []).filter(t => t && typeof t.id === "string").map(t => [t.id, t]));
    const source = persp && Array.isArray(persp.records) ? persp.records : [...restOn.values()];
    for (const p of source) {
      if (!p || typeof p.id !== "string" || rById.has(p.id) || p.state === "retired") continue;
      const hint = restOn.get(p.id), basisMems = (Array.isArray(p.basis) ? p.basis : []).filter(b => b && b.kind === "memory").map(b => memById.get(b.id)).filter(Boolean);
      const on = new Set((hint && Array.isArray(hint.themes) ? hint.themes : []).map(id => byId.get(id)).filter(Boolean));
      for (const m of basisMems) if (m.star) on.add(m.star);
      const who = p.authorship && typeof p.authorship === "object" ? [text(p.authorship.provider), text(p.authorship.model)].filter(Boolean).join(" · ") : "";
      const d = when(p.created_at) || when(p.updated_at) || now, title = text(p.title) || "A thought";
      const x = {id: p.id, kind: KIND[p.kind] ? p.kind : "perspective", name: title, title, body: text(p.body), state: text(p.state) || "active",
        why: text(p.rationale), unsure: text(p.uncertainty), next: text(p.next_question), gen: p.generated === true, review: p.needs_review === true, by: who,
        d, last: d, basis: [...on].map(star => ({star, mem: basisMems.find(m => m.stars.includes(star)) || null})), basisMems,
        basisStatus: Array.isArray(p.basis_status) ? p.basis_status : [], isRec: true, av: 0, dv: 1, on: true, flash: -1e9, phase: r() * 6.283,
        x: 0, y: 0, px: 0, py: 0, rs: 4, rel: null, placed: false, thread: null};
      recs.push(x); rById.set(x.id, x);
    }
    const plinks = [];
    for (const l of persp && Array.isArray(persp.links) ? persp.links : []) {
      const from = l && l.from && rById.get(l.from.id), to = l && l.to && rById.get(l.to.id); if (!from || !to || from === to || !REL[l.kind]) continue;
      const b = from.d >= to.d ? from : to, a = b === from ? to : from; plinks.push({a, b, kind: l.kind, phase: r()}); if (!b.rel) b.rel = {kind: l.kind, other: a};
    }
    const par = new Map(recs.map(x => [x, x])), find = x => { while (par.get(x) !== x) x = par.get(x); return x; };
    plinks.forEach(l => par.set(find(l.a), find(l.b)));
    const groups = new Map(); recs.forEach(x => { const k = find(x); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); });
    const threads = [...groups.values()].map((list, i) => { list.sort((a, b) => a.d - b.d); const t = {i, recs: list, own: list.every(x => !x.basis.length)}; list.forEach(x => { x.thread = t; }); return t; });
    const resting = new Map(), restingMem = new Map();
    for (const x of recs) { for (const b of x.basis) { if (!resting.has(b.star)) resting.set(b.star, []); resting.get(b.star).push(x); } for (const m of x.basisMems) { if (!restingMem.has(m)) restingMem.set(m, []); restingMem.get(m).push(x); } }
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    stars.forEach(s => { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); y0 = Math.min(y0, s.y); y1 = Math.max(y1, s.y); });
    if (!stars.length) { x0 = y0 = -100; x1 = y1 = 100; }
    recs.filter(x => x.basis.length).forEach(x => {
      let cx = 0, cy = 0; x.basis.forEach(b => { cx += b.star.x; cy += b.star.y; }); cx /= x.basis.length; cy /= x.basis.length;
      const a = areas[x.basis[0].star.area], ang = Math.atan2(cy - a.y, cx - a.x) + (r() - .5) * 1.8; x.x = cx + Math.cos(ang) * 88; x.y = cy + Math.sin(ang) * 88; x.placed = true; });
    threads.filter(t => !t.own).forEach(t => t.recs.forEach(x => { if (x.placed) return;
      const near = t.recs.filter(q => q.placed).sort((p, q) => Math.abs(p.d - x.d) - Math.abs(q.d - x.d))[0]; x.x = near.x + 44 + r() * 16; x.y = near.y + 36 + r() * 16; x.placed = true; }));
    const own = threads.filter(t => t.own); let ownArea = null;
    if (own.length) {
      const wide = (x1 - x0) / Math.max(1, y1 - y0) < (aspect || 1.4), per = 8, rows = [];
      own.forEach(t => { for (let k = 0; k < t.recs.length; k += per) rows.push(t.recs.slice(k, k + per)); });
      const ox = wide ? x1 + 200 + 33 * Math.min(per, Math.max(...rows.map(q => q.length))) : (x0 + x1) / 2, oy = wide ? (y0 + y1) / 2 : y1 + 150 + rows.length * 35;
      rows.forEach((row, k) => row.forEach((x, j) => { x.x = ox + (j - (row.length - 1) / 2) * 66; x.y = oy + (k - (rows.length - 1) / 2) * 70 + (j % 2 ? 14 : -8); }));
      ownArea = {x: ox, y: oy, top: rows.length * 35 + 34, av: 0, recs: own.flatMap(t => t.recs)};
    }
    const fixed = new Set(ownArea ? ownArea.recs : []);
    if (recs.length && recs.length * (stars.length + recs.length) < 400000) for (let it = 0; it < 60; it++) for (const x of recs) { if (fixed.has(x)) continue;
      for (const o of stars) { const dx = x.x - o.x, dy = x.y - o.y, d = Math.hypot(dx, dy) + .01; if (d < 60) { x.x += dx / d * (60 - d) * .5; x.y += dy / d * (60 - d) * .5; } }
      for (const o of recs) { if (o === x) continue; const dx = x.x - o.x, dy = x.y - o.y, d = Math.hypot(dx, dy) + .01; if (d < 54) { x.x += dx / d * (54 - d) * .5; x.y += dy / d * (54 - d) * .5; } } }
    // Told at Start, as the Map lights it: the named areas, then displayed themes carrying their other names.
    const told = view && view.companions && view.companions.start && typeof view.companions.start === "object" ? view.companions.start : {};
    const toldAreas = Array.isArray(told.areas) ? told.areas.filter(a => a && typeof a === "object") : [], toldNames = new Set();
    for (const a of toldAreas) for (const w of Array.isArray(a.also) ? a.also : []) if (typeof w === "string") toldNames.add(w);
    for (const g of Array.isArray(told.more) ? told.more : []) for (const w of Array.isArray(g && g[1]) ? g[1] : []) if (typeof w === "string") toldNames.add(w);
    const start = new Set(toldAreas.map(a => byId.get(a.id)).filter(Boolean).concat(stars.filter(s => toldNames.has(s.name))));
    return {stars, edges, areas, mems, memById, recs, plinks, threads, resting, restingMem, ownArea, start, monthEnds, hist, hasMonthly, now, first, steps, upto, growth,
      snapshot: view ? view.snapshot : null, filters: view && view.filters && typeof view.filters === "object" ? view.filters : null, coverage: view ? view.coverage : null,
      perspectiveOn: !!(persp && persp.settings && persp.settings.enabled === true)};
  }
  // A theme's count and latest line at a moment, from the dated lines of the memories that touch it; null when
  // none of the memories read touches it (then the Map's monthly counts below stand in).
  function starAt(s, at) {
    if (!s.times || !s.times.length) return null;
    let k = 0; while (k < s.times.length && s.times[k] <= at) k++;
    return {n: k ? Math.max(1, Math.round(s.total * k / s.times.length)) : 0, last: k ? s.times[k - 1] : 0};
  }
  // A theme's count and last save as they stood at the end of one of the twelve months (11 is now).
  function starAsOf(s, month, monthEnds) {
    if (month >= 11 || !s.monthly) return {n: s.total, last: s.last0};
    let after = 0; for (let k = month + 1; k < 12; k++) after += s.monthly[k];
    // The monthly counts are saved records; the size counts observations. Take records from records.
    const records = s.support || s.total, left = Math.max(0, records - after), n = left ? Math.max(1, Math.round(s.total * left / records)) : 0; let last = 0;
    for (let k = month; k >= 0; k--) if (s.monthly[k]) { last = monthEnds[k]; break; }
    // Before the twelve months, or with no record in them by then, the day is not known: no date is made up.
    return {n, last: n ? last : 0};
  }

  // The shortest way from one star to another along links that are shown; [] when nothing joins them.
  function pathBetween(a, b) {
    if (!a || !b || a === b) return [];
    const from = new Map([[a, null]]), queue = [a];
    for (let i = 0; i < queue.length; i++) {
      const s = queue[i];
      if (s === b) { const out = []; for (let x = b; x; x = from.get(x)) out.unshift(x); return out; }
      for (const e of s.edges) { if (!e.w) continue; const o = e.a === s ? e.b : e.a; if (!from.has(o)) { from.set(o, s); queue.push(o); } }
    }
    return [];
  }
  // The vault's saved Map presentation as the sky uses it: what is hidden and the notes on links. The rest
  // (positions and views saved by the earlier Map) is carried along unchanged when the sky saves.
  function readPresentation(value) {
    if (!value || typeof value !== "object" || ![1, 2].includes(value.version) || typeof value.mode !== "string") return null;
    const base = value.version === 2 ? value : {version: 2, mode: value.mode, layouts: {[value.mode]: Array.isArray(value.positions) ? value.positions : []}, hidden_themes: [], hidden_links: []};
    const list = v => Array.isArray(v) ? v.filter(x => typeof x === "string") : [];
    return {base, themes: new Set(list(base.hidden_themes)), links: new Set(list(base.hidden_links)), saving: false,
      notes: new Map((Array.isArray(base.connection_notes) ? base.connection_notes : []).filter(n => n && typeof n.id === "string" && typeof n.text === "string").map(n => [n.id, n.text]))};
  }
  function presentationPayload(base, next) {
    const out = {version: 2, mode: base.mode, layouts: base.layouts && typeof base.layouts === "object" ? base.layouts : {}, hidden_themes: [...next.themes], hidden_links: [...next.links]};
    if (base.named_views !== undefined) out.named_views = base.named_views;
    if (next.notes.size || base.connection_notes !== undefined) out.connection_notes = [...next.notes].map(([id, text]) => ({id, text}));
    return out;
  }
  const PAGES = {stars: "All stars", notes: "Your notes", hidden: "Hidden from the sky", settings: "Sky settings", about: "About this sky"};
  const TOOLS = {search: "saved-search-query", records: "library-browse", lessons: "lessons-panel", recall: "library-tools"};
  // The search and memory tools as pages of the reader: the existing panel (with its own handlers) is lent to the reader
  // while its page is open, and put back where it was the moment the reader shows anything else.
  const TOOL_PAGES = {
    search: {title: "Search everything saved", node: "saved-search-panel", lede: "Memories, notebooks, recent conversation, web pages, notes, Calendar and kept thoughts. Choose where to look, then Search."},
    records: {title: "Notebooks and all records", node: "library-browse", lede: "Every saved memory and notebook, page by page. Choose one to read it, check its sources or continue the thought."},
    lessons: {title: "Lessons", node: "lessons-panel", lede: "Short stories you name, with what they taught you, and links PCS suggests that wait for your yes."},
    recall: {title: "Recall and upkeep", node: "library-tools", lede: "Ask your memory model to recall something, look after memory search, or process the recent conversation."}
  };

  function create({document, api, context, authorize, storage, inspect, reviewSelection, showClassic, hideClassic, searchLibrary, openThought, openPerspective, useLibrary, sound = null}) {
    const $ = name => document.getElementById("sky-" + name);
    const page = document.getElementById("page-memories"), stage = $("stage"), canvas = $("canvas"), pane = $("pane"), body = $("pane-body");
    if (!page || !stage || !canvas || !pane || !body || typeof canvas.getContext !== "function") return null;
    const ctx = canvas.getContext("2d");
    // With the sky present the Map / Library tabs and PCS Perspective's own picture of threads are not shown.
    page.classList.toggle("sky-on", true); document.getElementById("pcs-perspective-dialog")?.classList?.toggle("sky-on", true);
    const RM = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const PREF = "pcs.continuity.sky.v1";
    const prefs = {active: true, reader: true, width: 0, folded: []};
    try { const saved = JSON.parse(storage?.getItem(PREF) || "null"); if (saved && typeof saved === "object") { if (saved.reader === false) prefs.reader = false; if (Number.isFinite(saved.width)) prefs.width = saved.width; if (Array.isArray(saved.folded)) prefs.folded = saved.folded.filter(x => typeof x === "string").slice(0, 12); } } catch {}
    const keep = () => { try { storage?.setItem(PREF, JSON.stringify({reader: prefs.reader, width: prefs.width, folded: prefs.folded})); } catch {} };
    const folded = new Set(prefs.folded);

    const eligible = () => { const c = context(); return c.unlocked && !c.locking && !c.closed; };
    const owner = () => { const c = context(); return {generation: c.generation, session: c.session, temporaryGeneration: c.temporaryGeneration, controller: c.controller}; };
    const current = bound => { const c = context(); return eligible() && bound.generation === c.generation && bound.session === c.session && bound.temporaryGeneration === c.temporaryGeneration && (!bound.controller || bound.controller === c.controller); };
    const h = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined && txt !== null) e.textContent = txt; return e; };
    const add = (parent, ...kids) => { for (const k of kids) if (k) parent.append(k); return parent; };
    const button = (cls, txt, fn) => { const b = h("button", cls, txt); b.type = "button"; b.addEventListener("click", fn); return b; };
    const fmt = d => new Date(d).toLocaleDateString(undefined, {day: "numeric", month: "short", year: "numeric"});
    const fmtMonth = d => new Date(d).toLocaleDateString(undefined, {month: "short", year: "numeric", timeZone: "UTC"});
    const fmtDay = d => new Date(d).toLocaleDateString(undefined, {day: "numeric", month: "short", year: "numeric", timeZone: "UTC"});
    function ago(d) { if (!d) return "earlier"; const n = Math.floor((T - d) / DAY); return n < 1 ? "today" : n === 1 ? "yesterday" : n < 14 ? n + " days ago" : n < 60 ? Math.round(n / 7) + " weeks ago" : n < 730 ? Math.round(n / 30) + " months ago" : Math.round(n / 365) + " years ago"; }

    // Every request is made as this page's controller, the way the Map and Library make theirs.
    async function ask(path, options, bound) {
      await authorize();
      if (!current(bound)) throw Object.assign(new Error("This view belongs to an earlier page."), {stale: true});
      bound.controller = context().controller;
      if (typeof bound.controller !== "string" || !bound.controller) throw new Error("This controlling page could not be confirmed.");
      return api(path, Object.assign({}, options, {headers: {"X-PCS-Controller": bound.controller}}));
    }
    let V = null, W = 0, H = 0, view = {cx: 0, cy: 0, w: 0, h: 0}, k0 = 1;
    const cam = {x: 0, y: 0, k: 1}, tgt = {x: 0, y: 0, k: 1};
    let T = Date.now(), month = 11, step = 0, sel = null, focus = null, hover = null, hoverEdge = null, hoverRec = null, show = "all", query = "", qStars = new Set(), qMems = new Map(), qRecs = new Set(), whose = "both";
    const stack = [], mind = new Map(), ping = new Map(), mindMems = [];
    let ready = false, grow = null, drawn = [], areaRects = [], lastPane = 0, paneDirty = false, running = false, raf = 0;
    let loading = false, again = false, stale = false, failed = false, conflicts = 0, message = "Unlock your vault to see your sky.", cards = new Map(), litId = "";
    // What was last read (kept so hiding or resizing redraws without another read), the saved presentation,
    // and the page-only sky settings, which go back to the usual sky at Lock.
    const usual = () => ({kind: "all", themes: "all", single: null, strong: false, query: "", sizeBy: "lines"});
    let raw = null, P = null, opts = usual(), indexing = null, indexNote = "", sayTimer = 0, presTurn = 0;
    const typing = () => { const a = document.activeElement; return !!a && typeof body.contains === "function" && body.contains(a) && ["TEXTAREA", "INPUT", "SELECT"].includes(String(a.tagName).toUpperCase()); };
    const noteDrafts = new Map();
    function say(msg) { status(msg); if (typeof setTimeout !== "function") return; if (sayTimer) clearTimeout(sayTimer); sayTimer = setTimeout(() => { sayTimer = 0; if (message === msg) status(""); }, 7000); }

    // The message line sits outside the reader; the reader shows it only while nothing is read, so only then is it redrawn.
    function status(msg) { message = msg || ""; const el = $("status"); if (el) { el.textContent = message; el.hidden = !message; } if (!V) paneDirty = true; }
    function everything() { return !V ? [] : whose === "yours" ? V.stars : V.stars.concat(V.recs.filter(x => x.on)); }
    function asOf(now) {
      const end = step >= V.steps.length - 1, by = V.upto[step]; T = end ? V.now : V.steps[step];
      month = end ? 11 : T < V.monthEnds[0] - 31 * DAY ? -1 : Math.max(0, V.monthEnds.findIndex(e => e >= T));
      let bornStars = 0, bornThoughts = 0;
      for (const s of V.stars) { const v = end ? {n: s.total, last: s.last0} : starAt(s, by) || starAsOf(s, month, V.monthEnds); if (ready && !s.n && v.n) { s.flash = now; bornStars++; } s.n = v.n; s.last = v.last; }
      for (const e of V.edges) e.w = e.a.n && e.b.n ? e.w0 : 0;
      V.strong = new Set(V.edges.filter(e => e.w).sort((p, q) => q.w - p.w || p.i - q.i).slice(0, 5));
      // Today shows every line. An earlier day shows only the lines recorded by its end, never a later line in their place.
      for (const m of V.mems) { m.vis = end || m.first <= by; m.cur = end ? m.lines.slice() : m.lines.filter(l => !l.d || l.d <= by); if (!m.cur.length) m.vis = false; }
      for (const a of V.areas) a.on = a.members.some(s => s.n > 0);
      for (const x of V.recs) { const on = end || x.d <= by; if (ready && on && !x.on) { x.flash = now; bornThoughts++; } x.on = on; }
      // 0.9.224: while Watch it grow runs, the stars and PCS's thoughts that first appear at this step are heard.
      if (grow && (bornStars || bornThoughts)) chimeStep(bornStars, whose === "yours" ? 0 : bornThoughts);
      if (sel && ((sel.type === "star" && !sel.star.n) || (sel.type === "mem" && !sel.mem.vis) || (sel.type === "edge" && !sel.edge.w) || (sel.type === "thread" && !sel.thread.recs.some(x => x.on)) || (sel.type === "area" && !sel.area.on) || (sel.type === "compare" && (!sel.a.n || !sel.b.n)))) { sel = null; focus = null; stack.length = 0; }
      // With more memories than the reader holds, an earlier day can only count among the newest it read.
      const shown = V.mems.filter(m => m.vis).length, part = V.memTotal > V.mems.length;
      const label = $("time-label"); if (label) label.textContent = end ? "Today · " + count(part ? V.memTotal : shown, "memory", "memories")
        : fmtDay(T) + " · " + (part ? shown + " of the newest " + count(V.mems.length, "memory", "memories") : count(shown, "memory", "memories"));
      const slider = $("time"); if (slider) slider.value = String(step);
      const bars = $("hist"); if (bars) Array.from(bars.children).forEach((bar, k) => bar.classList.toggle("sky-later", k > step));
      if (query) runQuery();
      paneDirty = true;
    }
    function showTest(s) {
      if (show === "lately") return !!s.last && T - s.last <= 45 * DAY;
      if (show === "quiet") return !!s.last && T - s.last >= 120 * DAY;
      if (show === "strong") return s.edges.some(e => V.strong.has(e));
      if (show === "start") return V.start.has(s);
      return true;
    }
    function lit(s) { return (!query || qStars.has(s)) && (show === "all" || showTest(s)); }
    function runQuery() {
      const q = query.toLowerCase(); qStars = new Set(); qMems = new Map();
      for (const s of V.stars) if (s.n && s.name.toLowerCase().includes(q)) qStars.add(s);
      for (const m of V.mems) if (m.vis) { const hit = m.cur.find(l => l.t.toLowerCase().includes(q)); if (hit || m.title.toLowerCase().includes(q)) { qMems.set(m, hit || m.cur[m.cur.length - 1]); if (m.star) qStars.add(m.star); } }
      qRecs = new Set(V.recs.filter(x => x.on && (x.title + " " + x.body).toLowerCase().includes(q)));
    }

/* ---------- camera ---------- */
function measure() {
  const dpr = Math.min(2, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
  W = stage.clientWidth; H = stage.clientHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  let w = W, h = H;
  if (!stage.classList.contains("sky-nopane")) { const r = pane.getBoundingClientRect(); if (r.height > H * .9) w = W - r.width; else h = H - r.height; }
  view = {w, h, cx: w / 2, cy: (58 + h - 84) / 2};
}
function frameFor(list, maxK, pad) {
  if (!list.length) return;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const s of list) { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); y0 = Math.min(y0, s.y); y1 = Math.max(y1, s.y); }
  pad = Math.min(pad, view.h * .12, view.w * .12);
  const extra = 0;
  const k = clamp(Math.min((view.w - pad * 2) / Math.max(40, x1 - x0), (view.h - 142 - extra - pad * 2) / Math.max(40, y1 - y0)), .05, maxK);
  return {x: (x0 + x1) / 2, y: (y0 + y1) / 2 + extra / 2 / k, k};
}
function fitAll(snap) { if (!V || !V.stars.length) return; const f = frameFor(everything(), 2.2, 70); if (!f) return; k0 = f.k; Object.assign(tgt, f); if (snap) Object.assign(cam, f); }
function flyTo(list, maxMul) { const f = frameFor(list, k0 * maxMul, 110); if (f) Object.assign(tgt, f); }
const sx = x => (x - cam.x) * cam.k + view.cx, sy = y => (y - cam.y) * cam.k + view.cy;
function zoomAt(mx, my, f) {
  const k = clamp(tgt.k * f, k0 * .5, k0 * 14), wx = tgt.x + (mx - view.cx) / tgt.k, wy = tgt.y + (my - view.cy) / tgt.k;
  tgt.k = k; tgt.x = wx - (mx - view.cx) / k; tgt.y = wy - (my - view.cy) / k;
}

/* ---------- drawing ---------- */
const sprites = new Map();
const rgba = (hex, a) => "rgba(" + parseInt(hex.slice(1, 3), 16) + "," + parseInt(hex.slice(3, 5), 16) + "," + parseInt(hex.slice(5, 7), 16) + "," + a + ")";
function sprite(col) {
  let c = sprites.get(col); if (c) return c;
  c = document.createElement("canvas"); c.width = c.height = 96; const g = c.getContext("2d"), gr = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  gr.addColorStop(0, rgba(col, 1)); gr.addColorStop(.1, rgba(col, .6)); gr.addColorStop(.38, rgba(col, .13)); gr.addColorStop(1, rgba(col, 0));
  g.fillStyle = gr; g.fillRect(0, 0, 96, 96); sprites.set(col, c); return c;
}
const dust = (() => { const r = rng(3), out = []; for (let l = 0; l < 3; l++) for (let i = 0; i < 130; i++) out.push({l, x: r(), y: r(), a: .15 + r() * .45, s: .6 + r() * .9}); return out; })();
const band = (() => {
  const c = document.createElement("canvas"); c.width = 720; c.height = 480; const g = c.getContext("2d"), r = rng(21); g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 560; i++) {
    const t = r(), spread = (r() + r() + r() - 1.5) * 92, x = t * 820 - 50, y = 430 - t * 380 + Math.sin(t * 5) * 30 + spread, big = r() < .12;
    const rad = big ? 40 + r() * 60 : 1 + r() * 2.2, col = r() < .2 ? "#d9c7a8" : r() < .5 ? "#9fb6d8" : "#c9d6e6";
    if (big) { g.globalAlpha = .05 + r() * .05; g.drawImage(sprite(col), x - rad, y - rad, rad * 2, rad * 2); } else { g.globalAlpha = .25 + r() * .5; g.fillStyle = col; g.fillRect(x, y, rad * .5, rad * .5); }
  }
  return c; })();
let meteor = null, nextMeteor = 7000;
function logoStar(x, y, r) {
  const v = r * 1.18, h = r * .92, c = r * .13;
  ctx.beginPath(); ctx.moveTo(x, y - v); ctx.quadraticCurveTo(x + c, y - c, x + h, y); ctx.quadraticCurveTo(x + c, y + c, x, y + v);
  ctx.quadraticCurveTo(x - c, y + c, x - h, y); ctx.quadraticCurveTo(x - c, y - c, x, y - v); ctx.closePath();
}
function starSize(s) { const z = cam.k / k0; return V.stars.length < 80 ? (1.05 + 1.5 * Math.sqrt(s.n)) * 1.5 * clamp(Math.min(view.w, view.h) / 560, .6, 1) * clamp(Math.pow(z, .45), .8, 2.6) : (1 + .8 * Math.sqrt(s.n)) * clamp(Math.pow(z, .5), .62, 2.2); }

function draw(now) {
  if (!running) return;
  // Sounds wait while a conversation runs (app.js decides): the Sound button and the sound follow that rule as it changes.
  if (sound) { const waiting = !sound.available(); if (waiting !== soundWaiting) { soundWaiting = waiting; sound.follow(); showSound(); bedFollow(); } }
  if (!V) { ctx.globalAlpha = 1; ctx.fillStyle = "#0f1920"; ctx.fillRect(0, 0, W, H); raf = requestAnimationFrame(draw); return; }
  const ease = RM ? 1 : .11;
  cam.x += (tgt.x - cam.x) * ease; cam.y += (tgt.y - cam.y) * ease; cam.k += (tgt.k - cam.k) * ease;
  const g = ctx.createRadialGradient(view.cx, view.cy, 0, view.cx, view.cy, Math.max(W, H) * .8);
  g.addColorStop(0, "#18262f"); g.addColorStop(.55, "#0f1920"); g.addColorStop(1, "#090f14");
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = .9; ctx.drawImage(band, -90 - clamp(cam.x * cam.k * .03, -70, 70), -70 - clamp(cam.y * cam.k * .03, -50, 50), W + 180, H + 140);
  // far dust, three depths
  const tile = 900; ctx.fillStyle = "#dfe8f2";
  for (const p of dust) {
    const f = .06 + p.l * .09, ox = ((p.x * tile - cam.x * cam.k * f) % tile + tile) % tile, oy = ((p.y * tile - cam.y * cam.k * f) % tile + tile) % tile;
    ctx.globalAlpha = p.a * (RM ? 1 : .8 + .2 * Math.sin(now / 1300 + p.x * 40));
    for (let x = ox; x < W; x += tile) for (let y = oy; y < H; y += tile) ctx.fillRect(x, y, p.s, p.s);
  }
  if (!RM) {
    if (!meteor && now > nextMeteor) { meteor = {t0: now, x: Math.random() * view.w * .8, y: Math.random() * view.h * .4, dx: 180 + Math.random() * 160, dy: 60 + Math.random() * 80}; nextMeteor = now + 14000 + Math.random() * 20000; }
    if (meteor) { const p = (now - meteor.t0) / 800;
      if (p >= 1) meteor = null;
      else { const hx = meteor.x + meteor.dx * p, hy = meteor.y + meteor.dy * p, tx = hx - meteor.dx * .28, ty = hy - meteor.dy * .28, gr = ctx.createLinearGradient(tx, ty, hx, hy);
        gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(1, "rgba(255,255,255," + (.8 * Math.sin(Math.PI * p)).toFixed(3) + ")");
        ctx.globalAlpha = 1; ctx.strokeStyle = gr; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke(); } }
  }
  const zr = cam.k / k0;
  // constellation haze and names
  areaRects = [];
  for (const a of V.areas) {
    a.av += ((a.on ? 1 : 0) - a.av) * (RM ? 1 : .08); if (a.av < .01) continue;
    const x = sx(a.x), y = sy(a.y), R = a.R * cam.k;
    if (x + R * 1.5 < 0 || x - R * 1.5 > W || y + R * 1.5 < 0 || y - R * 1.5 > H) continue;
    ctx.globalAlpha = .075 * a.av; ctx.drawImage(sprite(a.color), x - R * 1.5, y - R * 1.5, R * 3, R * 3);
    const fade = clamp(1 - (zr - 2.2) / 2.2, 0, 1), fs = clamp(R * .13, 12, 34);
    if (fade > .02 && V.areas.length > 1 && a.members.length > 1) {
      ctx.font = "600 " + fs + "px Bahnschrift, 'Segoe UI', sans-serif"; if ("letterSpacing" in ctx) ctx.letterSpacing = (fs * .3) + "px";
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.globalAlpha = .42 * fade * a.av; ctx.fillStyle = a.color;
      const label = a.name.toUpperCase(), ty = y - R + fs * .2; ctx.fillText(label, x, ty);
      const tw = ctx.measureText(label).width; areaRects.push({a, x0: x - tw / 2, x1: x + tw / 2, y0: ty - fs, y1: ty + 6});
      if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    }
  }
  // positions
  for (const s of V.stars) {
    s.av += ((s.n ? 1 : 0) - s.av) * (RM ? 1 : .09);
    const want = (lit(s) ? 1 : .11) * (focus && !focus.has(s) ? .42 : 1) * (whose === "pcs" && !sel && !V.resting.has(s) ? .3 : 1); s.dv += (want - s.dv) * (RM ? 1 : .14);
    const dx = RM ? 0 : 2.6 * Math.sin(now / 7000 + s.phase), dy = RM ? 0 : 2.6 * Math.cos(now / 8300 + s.phase * 1.3);
    s.px = sx(s.x + dx); s.py = sy(s.y + dy); s.rs = starSize(s) * (.4 + .6 * s.av);
  }
  // links
  drawn = []; ctx.lineCap = "round";
  const hot = sel && sel.type === "edge" ? sel.edge : null;
  for (const e of V.edges) {
    if (!e.w || e.a.av < .05 || e.b.av < .05) continue;
    const a = e.a, b = e.b, both = Math.min(a.av * a.dv, b.av * b.dv);
    let al = 0, strong = false;
    if (e === hot || e === hoverEdge) { al = .95; strong = true; }
    else if (focus && focus.has(a) && focus.has(b) && (sel.type !== "star" || a === sel.star || b === sel.star)) { al = .7; strong = true; }
    else if (hover && (a === hover || b === hover)) { al = .6; strong = true; }
    else if (show === "strong") al = V.strong.has(e) ? .6 * both : 0;
    else if (e.rest) al = .32 * both;
    else if (a.area !== b.area && e.w >= 3) al = .07 * both;
    if (al < .01) continue;
    if (Math.max(a.px, b.px) < 0 || Math.min(a.px, b.px) > W || Math.max(a.py, b.py) < 0 || Math.min(a.py, b.py) > H) continue;
    ctx.globalAlpha = al; ctx.strokeStyle = strong ? "#f5e8d2" : "#b9c8d6"; ctx.lineWidth = strong ? 1 + .35 * Math.min(4, e.w) : 1;
    ctx.beginPath(); ctx.moveTo(a.px, a.py); ctx.lineTo(b.px, b.py); ctx.stroke();
    drawn.push(e);
    if (strong && !RM) { const t = (now / 1700 + e.phase) % 1; ctx.globalAlpha = .95; ctx.fillStyle = "#fff6e2"; ctx.beginPath(); ctx.arc(a.px + (b.px - a.px) * t, a.py + (b.py - a.py) * t, 1.9, 0, 6.283); ctx.fill(); }
  }
  // stars
  ctx.globalCompositeOperation = "lighter";
  for (const s of V.stars) {
    if (s.av < .02 || s.px < -80 || s.px > W + 80 || s.py < -80 || s.py > H + 80) continue;
    const rec = Math.exp(-(T - s.last) / (75 * DAY)), tw = RM ? 1 : 1 + .13 * Math.sin(now / 900 + s.phase * 3);
    const chosen = sel && ((sel.type === "star" && sel.star === s) || (sel.type === "mem" && sel.mem.star === s) || (sel.type === "edge" && (sel.edge.a === s || sel.edge.b === s)));
    const col = chosen || mind.has(s) || ping.has(s) ? "#f5e8d2" : V.areas[s.area].color, a = s.av * s.dv * (.16 + .84 * rec) * tw, gl = s.rs * (chosen ? 9 : V.stars.length < 80 ? 6.5 : 4.2);
    ctx.globalAlpha = Math.min(1, a); ctx.drawImage(sprite(col), s.px - gl, s.py - gl, gl * 2, gl * 2);
    ctx.globalAlpha = Math.min(1, s.av * s.dv * (.34 + .66 * rec)); const hl = chosen || s === hover || mind.has(s) || ping.has(s) || (focus && focus.has(s) && s.dv > .5 && sel.type !== "area") || (hoverEdge && (hoverEdge.a === s || hoverEdge.b === s));
    if (hl) { ctx.globalAlpha = Math.min(1, s.av * Math.max(s.dv, .9)); ctx.fillStyle = "#fbefd9"; logoStar(s.px, s.py, Math.max(8, s.rs * 1.75) * (chosen || s === hover ? 1.3 : 1) * tw); ctx.fill(); }
    else { ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(s.px, s.py, Math.max(.8, s.rs * .5), 0, 6.283); ctx.fill(); }
    if (!hl && s.rs > 5.2) { ctx.globalAlpha = Math.min(1, a) * .4; ctx.strokeStyle = col; ctx.lineWidth = 1; const L = s.rs * 3.4; ctx.beginPath(); ctx.moveTo(s.px - L, s.py); ctx.lineTo(s.px + L, s.py); ctx.moveTo(s.px, s.py - L); ctx.lineTo(s.px, s.py + L); ctx.stroke(); }
  }
  ctx.globalCompositeOperation = "source-over";
  // rings: born, in mind, chosen, PCS's thought
  for (const s of V.stars) {
    if (s.av < .05) continue;
    const born = (now - s.flash) / 1500;
    if (born >= 0 && born < 1 && !RM) { ctx.globalAlpha = (1 - born) * .9; ctx.strokeStyle = "#fff6e2"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(s.px, s.py, s.rs + 46 * born, 0, 6.283); ctx.stroke(); }
    const beat = mind.get(s) || ping.get(s);
    if (beat) for (let i = 0; i < 2; i++) { const p = RM ? .5 : ((now - beat) / 1700 + i * .5) % 1; ctx.globalAlpha = (1 - p) * .85; ctx.strokeStyle = "#f5e8d2"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(s.px, s.py, s.rs + 6 + 30 * p, 0, 6.283); ctx.stroke(); }
  }
  // PCS's own thoughts: amber diamonds, a solid trail between the steps of a thread, a dashed line to each memory a thought rests on
  const selT = sel && sel.type === "thread" ? sel.thread : null, AMB = "#e7bd86";
  const recScale = 4.8 * clamp(Math.min(view.w, view.h) / 560, .6, 1) * clamp(Math.pow(zr, .45), .8, 2.2);
  for (const x of V.recs) {
    x.av += ((x.on && whose !== "yours" ? 1 : 0) - x.av) * (RM ? 1 : .09);
    const want = (query && !qRecs.has(x) ? .15 : 1) * (show !== "all" ? .25 : 1) * (selT ? (x.thread === selT ? 1 : .35) : sel && sel.type !== "page" && sel.type !== "tool" ? .5 : 1);
    x.dv += (want - x.dv) * (RM ? 1 : .14);
    x.px = sx(x.x + (RM ? 0 : 2 * Math.sin(now / 6000 + x.phase))); x.py = sy(x.y + (RM ? 0 : 2 * Math.cos(now / 7100 + x.phase))); x.rs = recScale * (.4 + .6 * x.av);
  }
  const o = V.ownArea;
  if (o) {
    o.av += ((whose !== "yours" && o.recs.some(x => x.on) ? 1 : 0) - o.av) * (RM ? 1 : .08);
    const fade = clamp(1 - (zr - 2.2) / 2.2, 0, 1), fs = clamp(o.top * cam.k * .22, 12, 26);
    if (o.av > .02 && fade > .02) { ctx.font = "600 " + fs + "px Bahnschrift, 'Segoe UI', sans-serif"; if ("letterSpacing" in ctx) ctx.letterSpacing = (fs * .3) + "px"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      ctx.globalAlpha = .5 * fade * o.av; ctx.fillStyle = AMB; ctx.fillText("PCS'S OWN", sx(o.x), sy(o.y - o.top)); if ("letterSpacing" in ctx) ctx.letterSpacing = "0px"; }
  }
  ctx.strokeStyle = AMB; ctx.setLineDash([3, 5]); ctx.lineWidth = 1;
  for (const x of V.recs) { if (x.av < .05) continue;
    for (const m of x.basis) { const st = m.star; if (!st || st.av < .05) continue;
      const strong = x.thread === selT || x === hoverRec || st === hover || (sel && ((sel.type === "star" && sel.star === st) || (sel.type === "mem" && sel.mem === m.mem)));
      ctx.globalAlpha = (strong ? .75 : whose === "pcs" ? .32 : .13) * x.av * (strong ? 1 : Math.min(1, x.dv + .1)); ctx.beginPath(); ctx.moveTo(x.px, x.py); ctx.lineTo(st.px, st.py); ctx.stroke(); } }
  ctx.setLineDash([]);
  for (const l of V.plinks) { const a = l.a, b = l.b, both = Math.min(a.av, b.av); if (both < .05) continue;
    const strong = a.thread === selT; ctx.globalAlpha = (strong ? .95 : (whose === "pcs" ? .6 : .34) * Math.min(a.dv, b.dv)) * both; ctx.lineWidth = strong ? 1.8 : 1.2;
    const ddx = b.px - a.px, ddy = b.py - a.py, bend = (l.phase > .5 ? .2 : -.2), qx = (a.px + b.px) / 2 - ddy * bend, qy = (a.py + b.py) / 2 + ddx * bend;
    const at = t => [(1 - t) * (1 - t) * a.px + 2 * (1 - t) * t * qx + t * t * b.px, (1 - t) * (1 - t) * a.py + 2 * (1 - t) * t * qy + t * t * b.py];
    ctx.beginPath(); ctx.moveTo(a.px, a.py); ctx.quadraticCurveTo(qx, qy, b.px, b.py); ctx.stroke();
    const m0 = at(.5), m1 = at(.56), ang = Math.atan2(m1[1] - m0[1], m1[0] - m0[0]), hs = strong ? 7 : 5;
    ctx.beginPath(); ctx.moveTo(m1[0] - hs * Math.cos(ang - .5), m1[1] - hs * Math.sin(ang - .5)); ctx.lineTo(m1[0], m1[1]); ctx.lineTo(m1[0] - hs * Math.cos(ang + .5), m1[1] - hs * Math.sin(ang + .5)); ctx.stroke();
    if (strong && !RM) { const q = at((now / 1900 + l.phase) % 1); ctx.fillStyle = "#fff0d4"; ctx.beginPath(); ctx.arc(q[0], q[1], 2.1, 0, 6.283); ctx.fill(); } }
  for (const x of V.recs) { if (x.av < .03) continue;
    const al = x.av * x.dv, gl = x.rs * 4.6, tw = RM ? 1 : 1 + .12 * Math.sin(now / 1000 + x.phase * 3);
    ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(1, al * .85 * tw); ctx.drawImage(sprite(AMB), x.px - gl, x.py - gl, gl * 2, gl * 2); ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = Math.min(1, al + .1); ctx.beginPath(); ctx.moveTo(x.px, x.py - x.rs); ctx.lineTo(x.px + x.rs, x.py); ctx.lineTo(x.px, x.py + x.rs); ctx.lineTo(x.px - x.rs, x.py); ctx.closePath();
    if (x.kind === "inquiry") { ctx.fillStyle = "#0d151b"; ctx.fill(); ctx.strokeStyle = "#ffe9c4"; ctx.lineWidth = 1.7; ctx.stroke(); } else { ctx.fillStyle = "#ffe9c4"; ctx.fill(); }
    if (sel && sel.rec === x) { ctx.globalAlpha = .9; ctx.strokeStyle = AMB; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x.px, x.py, x.rs + 6, 0, 6.283); ctx.stroke(); }
    const born = (now - x.flash) / 1500; if (born >= 0 && born < 1 && !RM) { ctx.globalAlpha = (1 - born) * .9; ctx.strokeStyle = AMB; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x.px, x.py, x.rs + 46 * born, 0, 6.283); ctx.stroke(); }
  }
  // names
  const few = V.stars.length < 80, thr = few ? 0 : 5.2, cand = [];
  const filtered = query || show !== "all";
  for (const s of V.stars) {
    if (s.av < .5 || s.px < -40 || s.px > W + 40 || s.py < 0 || s.py > H) continue;
    const forced = s === hover || (hoverEdge && (hoverEdge.a === s || hoverEdge.b === s)) || mind.has(s) || ping.has(s) || (focus && focus.has(s)) || (filtered && lit(s) && V.stars.length < 80);
    if (!forced && (s.dv < .5 || Math.sqrt(s.n) * zr < thr)) continue;
    cand.push({s, pr: (forced ? 1000 : 0) + (s === hover ? 500 : 0) + s.n, forced});
  }
  for (const x of V.recs) { if (x.av < .5 || !(x === hoverRec || (selT && x.thread === selT) || (whose === "pcs" && !sel))) continue;
    cand.push({s: x, pr: 900 + (x === hoverRec ? 700 : 0) + (sel && sel.rec === x ? 300 : 0), forced: true, rec: true, big: x === hoverRec || (sel && sel.rec === x)}); }
  cand.sort((p, q) => q.pr - p.pr);
  const placed = []; ctx.textAlign = "center"; ctx.textBaseline = "top";
  for (const c of cand) {
    if (placed.length > 140) break;
    const s = c.s, big = c.rec ? c.big : c.forced && (s === hover || (sel && focus && focus.has(s))), text = c.rec && s.name.length > 34 ? s.name.slice(0, 33) + "…" : s.name;
    ctx.font = (big ? "600 14px " : "13px ") + "'Segoe UI', Aptos, system-ui, sans-serif";
    const w = ctx.measureText(text).width, x0 = s.px - w / 2 - 4, y0 = s.py + (c.forced && !c.rec ? Math.max(s.rs + 6, Math.max(8, s.rs * 1.75) * 1.5 + 3) : s.rs + 6), x1 = x0 + w + 8, y1 = y0 + 18;
    if (placed.some(p => x0 < p.x1 && x1 > p.x0 && y0 < p.y1 && y1 > p.y0)) continue;
    placed.push({x0, x1, y0, y1});
    ctx.globalAlpha = Math.min(1, (c.forced ? 1 : .55 + .45 * Math.exp(-(T - s.last) / (75 * DAY))) * Math.max(s.dv, c.forced ? 1 : 0));
    ctx.lineJoin = "round"; ctx.lineWidth = 4; ctx.strokeStyle = "rgba(9,15,20,.9)"; ctx.strokeText(text, s.px, y0 + 1);
    ctx.fillStyle = c.rec ? "#f3d3a2" : big || mind.has(s) ? "#f5e8d2" : "#e3eaee"; ctx.fillText(text, s.px, y0 + 1);
  }
  ctx.globalAlpha = 1;
  if (opening) drawOpening(now);
  if (grow) stepGrow(now);
  // A redraw rebuilds the reader, so it waits while the owner is typing or choosing in it (a note, the scope words, Compare with…).
  if (paneDirty && now - lastPane > 140 && !typing()) renderPane();
  if (running) raf = requestAnimationFrame(draw);
}

/* ---------- picking ---------- */
function pick(mx, my) {
  if (!V) return {};
  let best = null, bd = Infinity;
  for (const s of V.stars) { if (s.av < .5 || s.dv < .2) continue; const d = Math.hypot(s.px - mx, s.py - my), lim = Math.max(s.rs + 5, 13); if (d < lim && d < bd) { bd = d; best = s; } }
  if (best) return {star: best};
  for (const x of V.recs) { if (x.av < .5) continue; const d = Math.hypot(x.px - mx, x.py - my); if (d < 14 && d < bd) { bd = d; best = x; } }
  if (best) return {rec: best};
  for (const e of drawn) {
    const ax = e.a.px, ay = e.a.py, bx = e.b.px, by = e.b.py, l2 = (bx - ax) ** 2 + (by - ay) ** 2; if (!l2) continue;
    const t = clamp(((mx - ax) * (bx - ax) + (my - ay) * (by - ay)) / l2, 0, 1);
    if (Math.hypot(ax + (bx - ax) * t - mx, ay + (by - ay) * t - my) < 6) return {edge: e};
  }
  for (const r of areaRects) if (mx >= r.x0 && mx <= r.x1 && my >= r.y0 && my <= r.y1) return {area: r.a};
  return {};
}
const pts = new Map(); let moved = 0, pinch = 0;
canvas.addEventListener("pointerdown", e => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, {x: e.offsetX, y: e.offsetY}); moved = 0; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } });
canvas.addEventListener("pointermove", e => {
  const p = pts.get(e.pointerId);
  if (!p) { const h = pick(e.offsetX, e.offsetY); hover = h.star || null; hoverEdge = h.edge || null; hoverRec = h.rec || null; litCard(); canvas.style.cursor = h.star || h.edge || h.area || h.rec ? "pointer" : "grab"; return; }
  const dx = e.offsetX - p.x, dy = e.offsetY - p.y; p.x = e.offsetX; p.y = e.offsetY; moved += Math.abs(dx) + Math.abs(dy);
  if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / pinch); pinch = d; cam.k = tgt.k; cam.x = tgt.x; cam.y = tgt.y; }
  else if (moved > 4) { tgt.x -= dx / cam.k; tgt.y -= dy / cam.k; cam.x = tgt.x; cam.y = tgt.y; canvas.style.cursor = "grabbing"; }
});
function up(e) {
  const had = pts.has(e.pointerId), n = pts.size; pts.delete(e.pointerId); pinch = 0;
  if (!had || n > 1 || moved > 5 || e.type === "pointercancel") return;
  const h = pick(e.offsetX, e.offsetY);
  if (h.star) select({type: "star", star: h.star});
  else if (h.rec) select({type: "thread", thread: h.rec.thread, rec: h.rec});
  else if (h.edge) select({type: "edge", edge: h.edge});
  else if (h.area) select({type: "area", area: h.area});
  else if (sel) { stack.length = 0; select(null, false); }
}
canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
canvas.addEventListener("pointerleave", () => { hover = null; hoverEdge = null; hoverRec = null; });
canvas.addEventListener("wheel", e => { e.preventDefault(); zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * .0016)); }, {passive: false});
canvas.addEventListener("keydown", e => {
  const step = 60 / cam.k;
  if (e.key === "ArrowLeft") tgt.x -= step; else if (e.key === "ArrowRight") tgt.x += step; else if (e.key === "ArrowUp") tgt.y -= step; else if (e.key === "ArrowDown") tgt.y += step;
  else if (e.key === "+" || e.key === "=") zoomAt(view.cx, view.cy, 1.3); else if (e.key === "-") zoomAt(view.cx, view.cy, 1 / 1.3); else if (e.key === "0") fitAll();
  else if (e.key === "Escape") { stack.length = 0; select(null, false); } else return;
  e.preventDefault();
});


    /* ---------- selection ---------- */
    function select(next, push) {
      if (push !== false && sel && next) stack.push(sel);
      sel = next; focus = null;
      if (sel) {
        if (sel.type === "page" || sel.type === "tool") focus = null;
        else if (sel.type === "compare") { sel.path = pathBetween(sel.a, sel.b); focus = new Set(sel.path.length ? sel.path : [sel.a, sel.b]); }
        else if (sel.type === "star") { focus = new Set([sel.star]); sel.star.edges.forEach(e => { if (e.w) { focus.add(e.a); focus.add(e.b); } }); }
        else if (sel.type === "edge") focus = new Set([sel.edge.a, sel.edge.b]);
        else if (sel.type === "thread") { focus = new Set(); sel.thread.recs.forEach(x => { if (x.on) x.basis.forEach(b => focus.add(b.star)); }); if (whose === "yours") setWhose("both", true); }
        else if (sel.type === "area") focus = new Set(sel.area.members.filter(s => s.n));
        else focus = new Set(sel.mem.stars.filter(s => s.n));
        if (stage.classList.contains("sky-nopane")) toggleReader();
        const frame = !focus ? [] : sel.type === "thread" ? [...focus, ...sel.thread.recs.filter(x => x.on)] : [...focus];
        if (frame.length) flyTo(frame, sel.type === "edge" ? 4.5 : sel.type === "area" ? 6 : 3.2);
        if ((sel.type === "star" || sel.type === "edge") && !sel.ev) evidence(sel, 0);
      }
      renderPane(true);
    }
    // The saved records behind a star or a link, as the Map's own evidence request returns them.
    async function evidence(target, offset) {
      if (!V || !V.snapshot || !V.filters) return;
      const bound = owner(), model = V; target.ev = Object.assign({records: [], next: null, total: 0}, target.ev, {loading: true, error: ""});
      try {
        const res = await ask("/api/continuity-map/inspect", {method: "POST", body: Object.assign({}, model.filters, {snapshot: model.snapshot,
          selection: {kind: target.type === "edge" ? "connection" : "theme", id: target.type === "edge" ? target.edge.id : target.star.id}, offset})}, bound);
        if (!current(bound) || V !== model) return;
        target.ev = {records: target.ev.records.concat(Array.isArray(res.records) ? res.records : []), next: Number.isInteger(res.next_offset) ? res.next_offset : null, total: Number.isInteger(res.total) ? res.total : 0, loading: false, error: ""};
      } catch (error) {
        if (!current(bound) || V !== model) return;
        if (error && error.status === 409) { stale = true; status("Saved records changed. Reading the sky again…"); load(); return; }
        target.ev = Object.assign({}, target.ev, {loading: false, error: (error && error.message) || "The saved records could not be read."});
      }
      if (sel === target) renderPane();
    }
    async function talk(target, record) {
      if (!V || !reviewSelection) return;
      const records = (Array.isArray(record) ? record : [record]).slice(0, 3); if (!records.length) return;
      const snapshot = V.snapshot, bodyData = Object.assign({origin: "map"}, V.filters, {snapshot, map_selection: {kind: target.type === "edge" ? "connection" : "theme", id: target.type === "edge" ? target.edge.id : target.star.id},
        selection: records.map(x => ({kind: x.kind, id: x.id, revision: x.revision}))});
      try { await reviewSelection(bodyData, () => !!V && V.snapshot === snapshot); } catch (error) { status((error && error.message) || "That could not be opened in Conversation."); }
    }
    async function talkAboutMemory(mem, from) {
      if (from) return talk(from.target, from.record);
      for (const star of mem.stars.slice(0, 4)) {
        const target = {type: "star", star}; await evidence(target, 0);
        const record = target.ev && target.ev.records.find(x => x.id === mem.id);
        if (record) return talk(target, record);
      }
      status("Open this memory from one of its stars to talk about it.");
    }

    /* ---------- the reader ---------- */
    function lights(el, what) { el.addEventListener("pointerenter", () => { hover = what.star || null; hoverEdge = what.edge || null; hoverRec = what.rec || null; }); return el; }
    function litCard() {
      const id = hover && hover.mem ? hover.mem.id : ""; if (id === litId) return; litId = id;
      for (const [key, el] of cards) el.classList.toggle("sky-lit", key === id);
    }
    function marked(parent, value, spans) {
      let at = 0;
      for (const sp of spans.slice().sort((a, b) => a.start - b.start)) { if (sp.start < at || sp.end <= sp.start || sp.end > value.length) continue; parent.append(value.slice(at, sp.start)); parent.append(h("mark", "", value.slice(sp.start, sp.end))); at = sp.end; }
      parent.append(value.slice(at)); return parent;
    }
    function markQuery(parent, value) { const i = query ? value.toLowerCase().indexOf(query.toLowerCase()) : -1; return marked(parent, value, i < 0 ? [] : [{start: i, end: i + query.length}]); }
    // A saved line with the names of its themes as links to their stars.
    function lineWithNames(parent, value, stars, strong) {
      const hits = [];
      for (const s of stars) { if (!s.n || s.name.length < 3) continue; const m = wordPattern(s.name).exec(value); if (m) hits.push({start: m.index + m[1].length, end: m.index + m[1].length + m[2].length, star: s}); }
      hits.sort((a, b) => a.start - b.start || b.end - a.end);
      let at = 0;
      for (const hit of hits) { if (hit.start < at) continue; parent.append(value.slice(at, hit.start));
        parent.append(lights(button("sky-name" + (strong && strong.has(hit.star) ? " sky-hit" : ""), value.slice(hit.start, hit.end), () => select({type: "star", star: hit.star})), {star: hit.star})); at = hit.end; }
      parent.append(value.slice(at)); return parent;
    }
    function chip(label, n, fn, color) { const b = button("sky-chip", "", fn); if (color) { const dot = h("i", "sky-dot"); dot.style.background = color; b.append(dot); } b.append(label); if (n !== null && n !== undefined) b.append(h("b", "", String(n))); return b; }
    function strip(counts, first, last) {
      const max = Math.max(1, ...counts); if (!counts.some(Boolean)) return null;
      const wrap = h("div", "sky-strip-wrap"), bars = h("div", "sky-strip"); bars.setAttribute("role", "img"); bars.setAttribute("aria-label", "When this was added to over the last twelve months");
      counts.forEach(c => { const bar = h("i", c ? "sky-on" : ""); if (c) bar.style.height = Math.round(8 + 26 * c / max) + "px"; bars.append(bar); });
      return add(wrap, bars, add(h("div", "sky-strip-ends"), h("span", "", first), h("span", "", last)));
    }
    const monthsStrip = counts => strip(counts.slice(0, month + 1).concat(new Array(11 - month).fill(0)), fmtMonth(V.monthEnds[0]), fmtMonth(V.monthEnds[11]));
    function memCounts(list) { const counts = new Array(12).fill(0); for (const m of list) for (const l of m.cur) { if (!l.d) continue; const k = V.monthEnds.findIndex(e => l.d <= e); if (k >= 0 && (k === 0 ? l.d > V.monthEnds[0] - 31 * DAY : true)) counts[k]++; } return counts; }
    function card(m, snippet) {
      const last = m.cur[m.cur.length - 1], b = button("sky-card", "", () => select({type: "mem", mem: m}));
      const top = h("span", "sky-card-top"), where = h("span", "sky-where");
      if (m.star) { const dot = h("i", "sky-dot"); dot.style.background = V.areas[m.star.area].color; where.append(dot); where.append(V.areas[m.star.area].name + " · "); }
      where.append(count(m.cur.length, "line", "lines"));
      add(top, where, h("span", "", ago(m.updated)));
      const clip = h("span", "sky-clip"); if (snippet) markQuery(clip, snippet); else clip.textContent = last ? last.t : "";
      const title = h("strong"); markQuery(title, m.title);
      add(b, top, title, clip); cards.set(m.id, b);
      return lights(b, {star: m.star});
    }
    const cardList = list => { const ul = h("div", "sky-cards"); list.forEach(m => ul.append(card(m, ""))); return ul; };
    function thoughtButton(x) { const b = button("sky-thought", "", () => select({type: "thread", thread: x.thread, rec: x})); add(b, h("span", "sky-eyebrow", (x.kind === "inquiry" ? "◇ " : "◆ ") + KIND[x.kind] + " · " + fmt(x.d)), h("p", "", x.title)); return lights(b, {rec: x}); }
    function restingBlock(list, what) { const live = whose === "yours" ? [] : (list || []).filter(x => x.on); if (!live.length) return null; const box = h("div"); box.append(h("h3", "sky-h3", "PCS's thoughts resting on " + what)); live.forEach(x => box.append(thoughtButton(x))); return box; }
    function threadInfo(t) { const cur = t.recs.filter(x => x.on), q = cur.filter(x => x.kind === "inquiry"); return {cur, title: (q[q.length - 1] || cur[0]).title, state: q.some(x => x.state === "active" || x.state === "tentative") ? "open" : q.some(x => x.state === "parked") ? "parked" : "settled"}; }
    const liveThreads = () => V.threads.filter(t => t.recs.some(x => x.on)).map(t => [t, threadInfo(t)]).sort((p, q) => q[1].cur[q[1].cur.length - 1].d - p[1].cur[p[1].cur.length - 1].d);
    function selLabel(x) { return x.type === "tool" ? TOOL_PAGES[x.tool].title : x.type === "page" ? PAGES[x.page] : x.type === "compare" ? x.a.name + " and " + x.b.name : x.type === "area" ? x.area.name : x.type === "star" ? x.star.name : x.type === "mem" ? x.mem.title : x.type === "edge" ? x.edge.a.name + " ↔ " + x.edge.b.name : x.thread.recs[0].title; }
    function trail() {
      if (!stack.length) return button("sky-back", "← All memories", () => select(null, false));
      const p = h("p", "sky-crumbs"), from = Math.max(0, stack.length - 3);
      p.append(button("", "All memories", () => { stack.length = 0; select(null, false); }));
      stack.slice(from).forEach((x, j) => { p.append(h("span", "", "›")); p.append(button("", selLabel(x), () => { const to = stack[from + j]; stack.length = from + j; select(to, false); })); });
      p.append(h("span", "", "›")); return p;
    }
    function door(eyebrow, title, line, fn, what, pcs) { const b = button("sky-door" + (pcs ? " sky-pcs" : ""), "", fn); add(b, h("span", "sky-eyebrow", eyebrow), h("strong", "", title), h("span", "sky-clip", line)); return lights(b, what); }
    function doors() {
      const wrap = h("div", "sky-doors"); let alive = null, an = 0;
      for (const s of V.stars) { if (!s.n || !s.monthly) continue; const c = month < 0 ? 0 : s.monthly[month] + (month ? s.monthly[month - 1] : 0); if (c > an) { an = c; alive = s; } }
      if (alive) wrap.append(door("Most alive", alive.name, count(an, "new line", "new lines") + " in the last two months", () => select({type: "star", star: alive}), {star: alive}));
      let cross = null; for (const e of V.edges) if (e.w && e.a.area !== e.b.area && (!cross || e.w > cross.w)) cross = e;
      if (cross) wrap.append(door("A link across your sky", cross.a.name + " ↔ " + cross.b.name, V.areas[cross.a.area].name + " meets " + V.areas[cross.b.area].name + " in " + count(cross.w, "saved record", "saved records"), () => select({type: "edge", edge: cross}), {edge: cross}));
      const quiet = V.mems.filter(m => m.vis && T - m.updated >= 120 * DAY).sort((a, b) => b.cur.length - a.cur.length)[0];
      if (quiet) wrap.append(door("Gone quiet", quiet.title, "Nothing new since " + fmt(quiet.updated), () => select({type: "mem", mem: quiet}), {star: quiet.star}));
      if (whose !== "yours") { const q = V.recs.filter(x => x.on && x.kind === "inquiry" && x.state !== "parked" && x.state !== "resolved").sort((a, b) => b.d - a.d)[0]; if (q) wrap.append(door("◇ PCS is wondering", q.title, q.next || q.body, () => select({type: "thread", thread: q.thread, rec: q}), {rec: q}, true)); }
      return wrap.children.length ? wrap : null;
    }
    function areaChips() {
      const list = V.areas.filter(a => a.on).map(a => [a, V.mems.filter(m => m.vis && m.star && m.star.area === a.i).length]).sort((p, q) => q[1] - p[1] || q[0].members.length - p[0].members.length);
      if (list.length < 2) return null;
      const wrap = h("div", "sky-chips sky-areas"); list.slice(0, 8).forEach(([a, n]) => wrap.append(chip(a.name, n || a.members.filter(s => s.n).length, () => select({type: "area", area: a}), a.color)));
      if (list.length > 8) wrap.append(h("span", "sky-rests", "and " + (list.length - 8) + " more on the sky")); return wrap;
    }
    function fold(name, n, kids) {
      const shut = folded.has(name), head = h("h3", "sky-group"), b = button("sky-fold", "", () => { if (folded.has(name)) folded.delete(name); else folded.add(name); prefs.folded = [...folded]; keep(); renderPane(); });
      b.setAttribute("aria-expanded", String(!shut)); add(b, h("span", "sky-chev", shut ? "▸" : "▾"), name, h("span", "sky-n", String(n))); head.append(b);
      return shut ? [head] : [head, kids()];
    }
    function home() {
      const out = [];
      if (mindMems.length) { const box = h("div", "sky-mind"); box.append(h("p", "sky-eyebrow", "In mind right now")); const row = h("div", "sky-chips"); mindMems.forEach(m => row.append(lights(chip(m.title, null, () => select({type: "mem", mem: m})), {star: m.star}))); box.append(row); out.push(box); }
      if (whose === "pcs" && !query) return out.concat(pcsHome());
      let list = V.mems.filter(m => m.vis && (!query || qMems.has(m)) && (show === "all" || (m.star && showTest(m.star)))).sort((p, q) => q.updated - p.updated);
      const nStars = V.stars.filter(s => s.n).length, nMem = V.mems.filter(m => m.vis).length;
      if (query) out.push(h("p", "sky-eyebrow", "Search"), h("h2", "", "“" + query + "”"), h("p", "sky-sub", count(list.length, "memory", "memories") + " · " + count([...qStars].filter(lit).length, "star lights", "stars light") + " up on the sky"));
      else if (show !== "all") out.push(h("p", "sky-eyebrow", "Showing"), h("h2", "", SHOWS[show][0]), h("p", "sky-sub", SHOWS[show][1]));
      else out.push(h("p", "sky-eyebrow", "Your memories"), h("h2", "", "Learned lately"), h("p", "sky-sub", count(nMem, "memory", "memories") + " · " + count(nStars, "theme", "themes") + " · newest first"));
      if (past()) out.push(h("p", "sky-key", "This is your sky as it stood at the end of that day (UTC). A theme appears with the first thing saved about it in these memories. A theme none of them mention follows the Map's monthly counts, which date each record by its latest save."));
      if (opts.query) out.push(h("p", "sky-key", "The sky is limited to records containing “" + opts.query + "” (Sky settings in More). This list still shows every memory."));
      if (!query && show === "all") { out.push(doors(), areaChips());
        if (P && P.notes.size) out.push(...fold("Your notes", P.notes.size, () => noteList(6))); if (whose !== "yours") { const ts = liveThreads(); if (ts.length) out.push(button("sky-linkish", "All of PCS's own thoughts (" + ts.reduce((a, q) => a + q[1].cur.length, 0) + ") →", () => setWhose("pcs"))); } }
      const cap = 60, shown = list.slice(0, cap);
      if (shown.length && query) { const ul = h("div", "sky-cards"); shown.forEach(m => ul.append(card(m, qMems.get(m) ? qMems.get(m).t : ""))); out.push(ul); }
      else if (shown.length) { const groups = new Map();
        for (const m of shown) { const n = (T - m.updated) / DAY, g = n <= 31 ? "In the last month" : n <= 120 ? "In the last few months" : "Longer ago"; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(m); }
        for (const [g, ms] of groups) out.push(...fold(g, ms.length, () => cardList(ms))); }
      else out.push(h("p", "sky-sub sky-gap", V.mems.length ? "Nothing saved matches this " + (past() ? "at this date." : "yet.") : "No memories are saved yet. When PCS learns something, it appears here and on the sky."));
      if (list.length > cap) out.push(h("p", "sky-key", "Showing the newest " + cap + " of " + list.length + "."));
      if (V.memTotal > V.mems.length) out.push(h("p", "sky-key", "This list holds the newest " + V.mems.length + " of your " + V.memTotal + " memories."));
      if (!query && showClassic) out.push(button("sky-linkish", V.memTotal > V.mems.length ? "Older memories, notebooks and every saved record →" : "Notebooks and every saved record, page by page →", () => tools("records")));
      if (query && whose !== "yours" && qRecs.size) { out.push(h("h3", "sky-h3", "PCS's own thoughts")); qRecs.forEach(x => out.push(thoughtButton(x))); }
      if (query && searchLibrary) out.push(button("sky-linkish", "Search everything saved for these words →", () => tools("search", query)));
      out.push(h("p", "sky-key", "A bigger star has more saved about it. A brighter star was added to more recently. A line joins two themes that appear in the same saved record. An amber diamond is a thought of PCS's own."));
      return out;
    }
    function pcsHome() {
      const ts = liveThreads(), n = ts.reduce((a, p) => a + p[1].cur.length, 0), out = [h("p", "sky-eyebrow sky-pcs-text", "PCS's own memories"), h("h2", "", "What PCS is thinking about"),
        h("p", "sky-sub", count(n, "thought", "thoughts") + " in " + count(ts.length, "thread", "threads") + ". These are PCS's views, not facts about you.")];
      if (openPerspective) out.push(button("sky-linkish", "Explore now, PCS Perspective's settings, and forgetting a thought →", () => openPerspective()));
      if (!ts.length) { out.push(h("p", "sky-sub sky-gap", past() ? "PCS had no thoughts of its own at this date." : V.perspectiveOn ? "PCS has no thoughts of its own yet." : "PCS has no thoughts of its own here. PCS Perspective may be turned off.")); return out; }
      for (const [t, i] of ts) { const b = button("sky-thought", "", () => select({type: "thread", thread: t})), last = i.cur[i.cur.length - 1];
        add(b, h("span", "sky-eyebrow", (i.cur.length === 1 ? "A single thought" : TSTATE[i.state] + " · " + i.cur.length + " steps") + " · " + ago(last.d)), add(h("p"), h("strong", "", i.title)), h("p", "sky-clip", last.body)); out.push(lights(b, {rec: last})); }
      out.push(h("p", "sky-key", "An amber diamond is one thought; a hollow one is a question. A curved amber line joins the steps of a thread. A dashed line shows which of your themes a thought rests on."));
      return out;
    }
    function evidenceBlock(target, strong) {
      const out = [], ev = target.ev || {records: [], loading: true}, chosen = target.chosen || (target.chosen = new Set());
      for (const record of ev.records) {
        const mem = record.kind === "memory" ? V.memById.get(record.id) : null, head = button("sky-memhead", "", () => { if (mem) select({type: "mem", mem, from: {target, record}}); else if (inspect) inspect({kind: record.kind, id: record.id, revision: record.revision}); });
        add(head, text(record.title) || "Saved record", h("span", "", record.kind === "notebook" ? "Open notebook →" : "Open memory →")); out.push(mem ? lights(head, {star: mem.star}) : head);
        const contexts = Array.isArray(record.match_contexts) ? record.match_contexts.filter(c => c && text(c.text)).slice(0, 3) : [];
        if (contexts.length) for (const c of contexts) { const q = h("div", "sky-quote"), p = h("p"); if (c.truncated_before) p.append("… "); marked(p, c.text, Array.isArray(c.spans) ? c.spans.filter(s => s && Number.isInteger(s.start) && Number.isInteger(s.end)) : []); if (c.truncated_after) p.append(" …"); q.append(p); out.push(q); }
        else if (text(record.excerpt)) out.push(add(h("div", "sky-quote"), h("p", "", record.excerpt)));
        const foot = h("p", "sky-more-lines"); foot.append((when(record.updated_at) ? "Saved " + fmt(when(record.updated_at)) + " · " : ""));
        if (reviewSelection) { foot.append(button("sky-inline", "Talk about this", () => talk(target, record)));
          const isIn = chosen.has(record), pickB = button("sky-inline", isIn ? "Chosen ✓" : "Choose", () => { if (chosen.has(record)) chosen.delete(record); else if (chosen.size < 3) chosen.add(record); renderPane(); });
          pickB.setAttribute("aria-pressed", String(isIn)); if (!isIn && chosen.size >= 3) pickB.disabled = true; foot.append(" · ", pickB); }
        out.push(foot);
        const previews = Array.isArray(record.source_previews) ? record.source_previews.filter(x => x && text(x.text)).slice(0, 2) : [];
        if (previews.length) { const d = h("details", "sky-sources"); d.append(h("summary", "", "Where this came from (" + count(previews.length, "excerpt", "excerpts") + ")"));
          for (const x of previews) d.append(h("p", "", x.text + (x.truncated ? " …" : "")), h("p", "sky-by", [x.role === "user" ? "You" : x.role === "assistant" ? "PCS" : text(x.role), when(x.created_at) ? fmt(when(x.created_at)) : ""].filter(Boolean).join(" · ")));
          out.push(d); }
      }
      if (reviewSelection && chosen.size) { const row = h("div", "sky-chips sky-gap"); row.append(button("sky-chip", "Talk about the " + count(chosen.size, "chosen record", "chosen records"), () => talk(target, [...chosen])), button("sky-chip", "Clear", () => { chosen.clear(); renderPane(); })); out.push(row); }
      if (ev.loading) out.push(h("p", "sky-sub sky-gap", "Reading what is saved…"));
      if (ev.error) out.push(h("p", "sky-sub sky-gap", ev.error));
      if (!ev.loading && !ev.error && !ev.records.length) out.push(h("p", "sky-sub sky-gap", "No saved records could be shown for this."));
      if (!ev.loading && ev.next !== null && ev.next !== undefined) out.push(button("sky-chip", "Show more (" + Math.max(0, ev.total - ev.records.length) + " left)", () => evidence(target, ev.next)));
      return out;
    }
    function starView() {
      const s = sel.star, out = [trail(), h("p", "sky-eyebrow", "Theme · " + V.areas[s.area].name), h("h2", "", s.name),
        h("p", "sky-sub", "In " + count(s.n, "saved line", "saved lines") + (s.last ? " · last added to " + ago(s.last) : ""))];
      if (s.monthly) out.push(monthsStrip(s.monthly));
      if (V.start.has(s)) out.push(h("span", "sky-badge", "PCS would be told about this at Start"));
      out.push(restingBlock(V.resting.get(s), "this"));
      const es = s.edges.filter(e => e.w).sort((p, q) => q.w - p.w);
      if (es.length) { out.push(h("h3", "sky-h3", "Linked with")); const row = h("div", "sky-chips"); es.slice(0, 14).forEach(e => { const o = e.a === s ? e.b : e.a; row.append(lights(chip(o.name, e.w, () => select({type: "edge", edge: e})), {edge: e})); }); out.push(row); }
      const acts = h("div", "sky-chips sky-gap"); acts.append(compareSelect(s));
      if (P) { const hide = button("sky-chip", "Hide this theme", () => changePresentation(n => { n.themes.add(s.id); }, "“" + s.name + "” is hidden. Hidden, in More, brings it back.")); hide.disabled = P.saving; acts.append(hide); }
      out.push(acts);
      out.push(h("h3", "sky-h3", "What is saved about it"));
      return out.concat(evidenceBlock(sel, new Set([s])), [h("p", "sky-key", s.basis === "saved_label" ? "This theme is a label saved with your records." : "This theme is wording that recurs in your saved records.")]);
    }
    function edgeView() {
      const e = sel.edge, out = [trail(), h("p", "sky-eyebrow", "Why these two are linked"), h("h2", "", e.a.name + " ↔ " + e.b.name), h("p", "sky-sub", "Together in " + count(e.w, "saved record", "saved records") + ".")];
      const row = h("div", "sky-chips sky-gap"); row.append(lights(chip("Open " + e.a.name, null, () => select({type: "star", star: e.a})), {star: e.a}), lights(chip("Open " + e.b.name, null, () => select({type: "star", star: e.b})), {star: e.b}));
      if (P) { const hide = button("sky-chip", "Hide this link", () => changePresentation(n => { n.links.add(e.id); }, "That link is hidden. Hidden, in More, brings it back.")); hide.disabled = P.saving; row.append(hide); }
      out.push(row, noteBox(e));
      return out.concat(evidenceBlock(sel, new Set([e.a, e.b])), [h("p", "sky-key", "A link means both themes appear in the same saved record. It does not mean they agree, or that one caused the other.")]);
    }
    function memView() {
      const m = sel.mem, dated = m.cur.filter(l => l.d), out = [trail(), h("p", "sky-eyebrow", "Memory" + (m.star ? " · " + V.areas[m.star.area].name : "")), h("h2", "", m.title),
        h("p", "sky-sub", "Last saved " + ago(m.updated) + (dated.length ? " · learned on " + count(new Set(dated.map(l => l.date)).size, "day", "days") : "") + " · " + count(m.cur.length, "line", "lines"))];
      out.push(monthsStrip(memCounts([m])));
      let day = null, list = null;
      for (const l of m.cur) { if (l.date !== day) { day = l.date; out.push(h("h3", "sky-day", l.date ? fmtDay(l.d) : "Saved")); list = h("ul", "sky-said"); out.push(list); } lineWithNames(list.appendChild(h("li")), l.t, m.stars); }
      out.push(restingBlock(V.restingMem.get(m), "this memory"));
      const acts = h("div", "sky-acts");
      if (reviewSelection && m.stars.length) acts.append(button("button primary", "Talk about this", () => talkAboutMemory(m, sel.from)));
      if (inspect) acts.append(button("button secondary", "Correct it, history and sources", () => inspect({kind: "memory", id: m.id, revision: m.revision})));
      out.push(acts);
      const mine = new Set(m.stars), near = V.mems.filter(o => o !== m && o.vis).map(o => [o, o.stars.filter(s => mine.has(s))]).filter(q => q[1].length).sort((a, b) => b[1].length - a[1].length).slice(0, 3);
      if (near.length) { out.push(h("h3", "sky-h3", "Keep wandering")); for (const [o, sh] of near) { const b = button("sky-memhead", "", () => select({type: "mem", mem: o})); add(b, o.title, h("span", "", "shares " + sh.slice(0, 2).map(s => s.name).join(", ") + (sh.length > 2 ? " +" + (sh.length - 2) : ""))); out.push(lights(b, {star: o.star})); } }
      return out;
    }
    function threadView() {
      const i = threadInfo(sel.thread), out = [trail(), h("p", "sky-eyebrow sky-pcs-text", "PCS's thread · " + (i.cur.length === 1 ? "a single thought" : TSTATE[i.state])), h("h2", "", i.title),
        h("p", "sky-sub", count(i.cur.length, "step", "steps") + " · started " + fmt(i.cur[0].d) + " · last " + ago(i.cur[i.cur.length - 1].d) + ". PCS's view, not a fact about you.")];
      let prev = "";
      for (const x of i.cur) {
        if (prev && x.by && x.by !== prev) out.push(h("p", "sky-handoff", x.by + " takes over")); if (x.by) prev = x.by;
        const step = h("div", "sky-step" + (sel.rec === x ? " sky-cur" : ""));
        step.append(h("p", "sky-eyebrow", (x.kind === "inquiry" ? "◇ " : "◆ ") + KIND[x.kind] + " · " + fmt(x.d) + (x.rel && x.rel.other.on ? " · " + REL[x.rel.kind] + " “" + x.rel.other.title + "”" : "")), h("h4", "", x.title));
        if (x.body) step.append(h("p", "", x.body));
        if (x.gen) step.append(h("span", "sky-badge", "PCS made this example up. It did not look it up."));
        if (x.review) step.append(h("span", "sky-badge", "Needs review: something it rested on has changed."));
        for (const [label, value] of [["Why", x.why], ["Not sure about", x.unsure], ["Next question", x.next]]) if (value) step.append(add(h("p", "sky-aside"), h("b", "", label), value));
        const rests = x.basisMems.length ? x.basisMems.map(m => lights(chip(m.title, null, () => select({type: "mem", mem: m})), {star: m.star})) : x.basis.map(b => lights(chip(b.star.name, null, () => select({type: "star", star: b.star})), {star: b.star}));
        if (rests.length) { const row = h("div", "sky-chips"); row.append(h("span", "sky-rests", "Rests on")); rests.forEach(c => row.append(c)); step.append(row); }
        const foot = h("p", "sky-by", (x.by ? "Written by " + x.by : "") + (x.state === "parked" ? " · parked" : x.state === "tentative" ? " · tentative" : x.state === "resolved" ? " · resolved" : ""));
        if (openThought) { if (foot.textContent) foot.append(" · "); foot.append(button("sky-inline", "Open in PCS Perspective", () => openThought(x.id))); }
        step.append(foot); out.push(lights(step, {rec: x}));
      }
      return out;
    }
    function areaView() {
      const a = sel.area, ms = V.mems.filter(m => m.vis && m.star && m.star.area === a.i).sort((p, q) => q.updated - p.updated), st = a.members.filter(x => x.n).sort((p, q) => q.n - p.n), touch = new Map();
      for (const x of st) for (const e of x.edges) { if (!e.w) continue; const o = e.a === x ? e.b : e.a; if (o.area !== a.i) touch.set(o.area, (touch.get(o.area) || 0) + e.w); }
      const eyebrow = h("p", "sky-eyebrow"), dot = h("i", "sky-dot"); dot.style.background = a.color; add(eyebrow, dot, "Constellation");
      const out = [trail(), eyebrow, h("h2", "", a.name), h("p", "sky-sub", count(st.length, "theme", "themes") + (ms.length ? " · " + count(ms.length, "memory", "memories") : ""))];
      const counts = new Array(12).fill(0); let any = false; for (const x of st) if (x.monthly) { any = true; x.monthly.forEach((c, k) => { counts[k] += c; }); } if (any) out.push(monthsStrip(counts));
      if (st.length) { out.push(h("h3", "sky-h3", "Brightest stars")); const row = h("div", "sky-chips"); st.slice(0, 10).forEach(x => row.append(lights(chip(x.name, x.n, () => select({type: "star", star: x})), {star: x}))); out.push(row); }
      if (touch.size) { out.push(h("h3", "sky-h3", "Touches")); const row = h("div", "sky-chips"); [...touch].sort((p, q) => q[1] - p[1]).slice(0, 6).forEach(([i, w]) => row.append(chip(V.areas[i].name, count(w, "shared record", "shared records"), () => select({type: "area", area: V.areas[i]}), V.areas[i].color))); out.push(row); }
      if (ms.length) { out.push(h("h3", "sky-h3", "Memories")); out.push(cardList(ms)); }
      return out;
    }
    function compareSelect(s) {
      const pick = h("select", "sky-select"); pick.setAttribute("aria-label", "Compare " + s.name + " with another theme");
      const first = h("option", "", "Compare with…"); first.value = ""; pick.append(first);
      for (const o of V.stars.filter(x => x !== s && x.n).sort((p, q) => p.name.localeCompare(q.name)).slice(0, 500)) { const op = h("option", "", o.name); op.value = o.id; pick.append(op); }
      pick.addEventListener("change", () => { const o = V.stars.find(x => x.id === pick.value); if (o) select({type: "compare", a: s, b: o}); });
      return pick;
    }
    function compareView() {
      // Worked out again on each showing: moving the month slider changes which links are shown.
      const a = sel.a, b = sel.b, path = sel.path = pathBetween(a, b), direct = a.edges.find(e => e.w && (e.a === b || e.b === b));
      const near = new Set(a.edges.filter(e => e.w).map(e => e.a === a ? e.b : e.a)), both = b.edges.filter(e => e.w).map(e => e.a === b ? e.b : e.a).filter(o => near.has(o));
      const out = [trail(), h("p", "sky-eyebrow", "Comparing two themes"), h("h2", "", a.name + " and " + b.name),
        h("p", "sky-sub", a.name + " is in " + count(a.n, "saved line", "saved lines") + ", " + b.name + " in " + b.n + ".")];
      const row = h("div", "sky-chips sky-gap"); row.append(lights(chip("Open " + a.name, null, () => select({type: "star", star: a})), {star: a}), lights(chip("Open " + b.name, null, () => select({type: "star", star: b})), {star: b})); out.push(row);
      out.push(h("h3", "sky-h3", "How they meet"));
      if (direct) out.push(lights(add(button("sky-memhead", "", () => select({type: "edge", edge: direct})), "Linked directly", h("span", "", "together in " + count(direct.w, "saved record", "saved records") + " →")), {edge: direct}));
      else if (path.length > 2) { out.push(h("p", "sky-sub", "They share no saved record. The shortest way between them:")); const steps = h("div", "sky-chips sky-gap"); path.forEach((x, i) => { if (i) steps.append(h("span", "sky-rests", "→")); steps.append(lights(chip(x.name, null, () => select({type: "star", star: x})), {star: x})); }); out.push(steps); }
      else out.push(h("p", "sky-sub", "Nothing saved joins these two, directly or through other themes."));
      if (both.length) { out.push(h("h3", "sky-h3", "Both are linked with")); const chips = h("div", "sky-chips"); both.slice(0, 20).forEach(o => chips.append(lights(chip(o.name, o.n, () => select({type: "star", star: o})), {star: o}))); out.push(chips); }
      return out;
    }
    // The presentation is saved whole. A change is shown only once the vault confirms it. Only what this page read
    // for the vault, page and controller it now has is saved on; a read that overlaps a save never replaces it (load()).
    let presQueue = Promise.resolve();
    function changePresentation(change, said) { const run = presQueue.then(() => saveChange(change, said)); presQueue = run.catch(() => {}); return run; }
    async function saveChange(change, said) {
      const mine = P; if (!mine || mine.saving || !V || !raw || !current(raw.owner)) return false;
      const bound = owner(), next = {themes: new Set(mine.themes), links: new Set(mine.links), notes: new Map(mine.notes)}; change(next);
      // The vault keeps at most 250 of each (continuity_map_layout.MAX_ITEMS); say so instead of sending a refused save.
      if (next.themes.size > 250 || next.links.size > 250 || next.notes.size > 250) { say(next.notes.size > 250 ? "Up to 250 notes can be kept. Delete one in Your notes first." : "Up to 250 themes and 250 links can be hidden. Show something again in Hidden first."); return false; }
      const payload = presentationPayload(mine.base, next), redraw = next.themes.size !== mine.themes.size || next.links.size !== mine.links.size;
      mine.saving = true; presTurn++; renderPane();
      try {
        const res = await ask("/api/continuity-map/layout/save", {method: "POST", body: payload}, bound);
        if (!res || res.saved !== true) throw new Error("The change was not confirmed.");
        if (P !== mine || !current(bound)) return false;
        P = Object.assign(next, {base: payload, saving: false});
        if (redraw && raw) { const was = describe(sel); apply(false); restore(was); }
        say(said); renderPane(); return true;
      } catch (error) {
        if (P !== mine) return false;
        mine.saving = false; say((error && error.message) || "That could not be saved."); renderPane(); return false;
      } finally { presTurn++; if (P === mine && mine.saving) { mine.saving = false; renderPane(); } }
    }
    const noteTitle = value => { const line = text(value).split("\n").find(l => l.trim()) || ""; return line.trim().slice(0, 80) || "A note"; };
    function noteBox(e) {
      if (!P) return null;
      const box = h("div", "sky-note"), saved = P.notes.get(e.id) || "", area = h("textarea"); area.rows = 3; area.maxLength = 1000; area.value = noteDrafts.has(e.id) ? noteDrafts.get(e.id) : saved;
      area.placeholder = "Why this link matters to you…"; area.setAttribute("aria-label", "Your note on this link");
      area.addEventListener("input", () => { noteDrafts.set(e.id, area.value); });
      const row = h("div", "sky-chips"), put = value => changePresentation(n => { if (value.trim()) n.notes.set(e.id, value); else n.notes.delete(e.id); }, value.trim() ? "Note saved." : "Note cleared.").then(done => { if (done) { noteDrafts.delete(e.id); renderPane(); } });
      const save = button("sky-chip", "Save note", () => put(area.value)); save.disabled = P.saving; row.append(save);
      if (saved) { const drop = button("sky-chip", "Clear note", () => put("")); drop.disabled = P.saving; row.append(drop); }
      return add(box, h("h3", "sky-h3", "Your note"), area, row, h("p", "sky-by", "Yours alone: saved in your vault, never put into a conversation. The first line is its title."));
    }
    function noteList(cap) {
      const wrap = h("div", "sky-cards"), all = [...P.notes];
      for (const [id, value] of all.slice(0, cap)) {
        const e = V.edgeById.get(id), ends = V.linkEnds.get(id), where = e ? e.a.name + " ↔ " + e.b.name : ends ? (V.names.get(ends[0]) || "A theme") + " ↔ " + (V.names.get(ends[1]) || "a theme") + " · hidden" : "Its link is not on the sky now";
        const b = button("sky-card", "", () => { if (e) select({type: "edge", edge: e}); else select({type: "page", page: "notes"}); });
        add(b, h("span", "sky-card-top", where), h("strong", "", noteTitle(value)), h("span", "sky-clip", value)); wrap.append(e ? lights(b, {edge: e}) : b);
      }
      if (all.length > cap) wrap.append(button("sky-linkish", "All " + all.length + " notes →", () => select({type: "page", page: "notes"})));
      return wrap;
    }
    function notesPage() {
      const out = [trail(), h("p", "sky-eyebrow", "Yours"), h("h2", "", "Your notes"), h("p", "sky-sub", "Notes you left on links between themes. Choose a line on the sky to add one.")];
      if (!P) { out.push(h("p", "sky-sub sky-gap", "Your notes could not be read. Use Refresh in More to try again.")); return out; }
      if (!P.notes.size) { out.push(h("p", "sky-sub sky-gap", "You have not left a note yet.")); return out; }
      out.push(noteList(250));
      const gone = [...P.notes.keys()].filter(id => !V.edgeById.has(id));
      if (gone.length) { out.push(h("h3", "sky-h3", "Notes whose link is not on the sky now")); for (const id of gone) { const row = h("div", "sky-row"); const drop = button("sky-chip", "Delete note", () => changePresentation(n => { n.notes.delete(id); }, "Note deleted.")); drop.disabled = P.saving; add(row, h("span", "", noteTitle(P.notes.get(id))), drop); out.push(row); } }
      return out;
    }
    function hiddenPage() {
      const out = [trail(), h("p", "sky-eyebrow", "Hidden"), h("h2", "", "Hidden from the sky"), h("p", "sky-sub", "Hiding changes what the sky shows. Nothing saved is removed.")];
      if (!P) { out.push(h("p", "sky-sub sky-gap", "What is hidden could not be read. Use Refresh in More to try again.")); return out; }
      if (!P.themes.size && !P.links.size) { out.push(h("p", "sky-sub sky-gap", "Nothing is hidden. To hide something, choose a star or a line and use Hide.")); return out; }
      const line = (label, undo) => { const row = h("div", "sky-row"), b = button("sky-chip", "Show again", undo); b.disabled = P.saving; out.push(add(row, h("span", "", label), b)); };
      for (const id of P.themes) line(V.names.get(id) || "A theme not in this view", () => changePresentation(n => { n.themes.delete(id); }, "Shown again."));
      for (const id of P.links) { const ends = V.linkEnds.get(id); line(ends ? (V.names.get(ends[0]) || "A theme") + " ↔ " + (V.names.get(ends[1]) || "a theme") : "A link not in this view", () => changePresentation(n => { n.links.delete(id); }, "Shown again.")); }
      const all = button("sky-chip", "Show everything again", () => changePresentation(n => { n.themes.clear(); n.links.clear(); }, "Everything is shown again.")); all.disabled = P.saving;
      out.push(add(h("div", "sky-chips sky-gap"), all));
      return out;
    }
    function starsPage() {
      const live = V.stars.filter(s => s.n), out = [trail(), h("p", "sky-eyebrow", "Every theme on the sky"), h("h2", "", "All stars"), h("p", "sky-sub", count(live.length, "theme", "themes") + ", by constellation. The number is how many saved lines a theme is in.")];
      let left = 600;
      for (const a of V.areas.filter(x => x.on).sort((p, q) => q.members.length - p.members.length)) {
        if (left <= 0) break;
        const ms = a.members.filter(x => x.n).sort((p, q) => q.n - p.n).slice(0, left); left -= ms.length;
        const head = h("h3", "sky-h3"), dot = h("i", "sky-dot"); dot.style.background = a.color; head.append(dot, button("sky-inline", a.name, () => select({type: "area", area: a}))); out.push(head);
        const row = h("div", "sky-chips"); ms.forEach(x => row.append(lights(chip(x.name, x.n, () => select({type: "star", star: x})), {star: x}))); out.push(row);
      }
      if (live.length > 600) out.push(h("p", "sky-key", "Showing 600 of " + live.length + ". Search finds the rest."));
      return out;
    }
    let scopeDraft = null;
    function field(label, control) { const l = h("label", "sky-field"); l.append(h("span", "", label), control); return l; }
    function choice(value, options, fn) { const el = h("select"); for (const [v, t] of options) { const o = h("option", "", t); o.value = v; el.append(o); } el.value = value; el.addEventListener("change", () => fn(el.value)); return el; }
    function tick(label, on, fn) { const l = h("label", "sky-check"), box = h("input"); box.type = "checkbox"; box.checked = on; box.addEventListener("change", () => fn(box.checked)); l.append(box, " " + label); return l; }
    function setOpt(key, value) { opts[key] = value; if (key === "sizeBy") { if (!raw) return; const was = describe(sel); apply(false); restore(was); renderPane(); } else { stale = true; load(); } }
    function settingsPage() {
      const f = V.filters || {}, base = usual(), out = [trail(), h("p", "sky-eyebrow", "Sky settings"), h("h2", "", "What the sky shows"), h("p", "sky-sub", "These choices change the sky, not what is saved. They go back to the usual sky when you lock PCS.")];
      out.push(field("Read from", choice(opts.kind, [["all", "Memories and notebooks"], ["memory", "Memories"], ["notebook", "Notebooks"]], v => setOpt("kind", v))));
      out.push(field("Themes from", choice(opts.themes, [["all", "Labels and repeated wording"], ["labels_first", "Labels, then wording for records without labels"], ["labels", "Saved labels only"]], v => setOpt("themes", v))));
      out.push(field("Size stars by", choice(opts.sizeBy, [["lines", "Saved lines"], ["records", "Saved records"]], v => setOpt("sizeBy", v))));
      out.push(tick("Show themes found only once", f.include_single === true, v => setOpt("single", v)));
      out.push(tick("Only links shared by two or more records", opts.strong, v => setOpt("strong", v)));
      const words = h("input"); words.type = "search"; words.maxLength = 300; words.autocomplete = "off"; words.value = scopeDraft === null ? opts.query : scopeDraft; words.placeholder = "Words in saved memories or notebooks…";
      const useWords = () => { const v = words.value.trim(); scopeDraft = null; setOpt("query", v); };
      words.addEventListener("input", () => { scopeDraft = words.value; }); words.addEventListener("keydown", e => { if (e.key === "Enter") useWords(); });
      out.push(field("Only records containing these words", words));
      const row = h("div", "sky-chips sky-gap"); row.append(button("sky-chip", "Apply words", useWords));
      if (Object.keys(base).some(k => opts[k] !== base[k])) row.append(button("sky-chip", "Back to the usual sky", () => { opts = usual(); scopeDraft = null; stale = true; load(); }));
      out.push(row);
      out.push(h("p", "sky-key", "Saved labels are the topics and tags stored with each record. Wording adds words that repeat across records, and the names of people, places and projects. A memory written by Local AI counts one line for each of its statements; other records count one."));
      return out;
    }
    async function buildIndex() {
      if (indexing || !V) return;
      const bound = owner(), job = indexing = {said: "Indexing…"}; indexNote = ""; renderPane();
      try {
        for (;;) {
          const result = await ask("/api/continuity-map/index", {method: "POST", body: {action: "build"}}, bound);
          if (indexing !== job) return;
          if (!result || typeof result.complete !== "boolean" || !Number.isInteger(result.indexed) || !Number.isInteger(result.memory_total)) throw new Error("The connection index result could not be checked.");
          job.said = "Indexed " + result.indexed.toLocaleString() + " of " + result.memory_total.toLocaleString() + " memories…"; renderPane();
          if (result.complete) break;
        }
        indexing = null; indexNote = "The whole archive is indexed."; stale = true; load();
      } catch (error) {
        if (indexing !== job) return;
        indexing = null; indexNote = ((error && error.message) || "Indexing stopped.") + " Press the button again to continue; finished batches are kept."; renderPane();
      }
    }
    function aboutPage() {
      const c = V.coverage && typeof V.coverage === "object" ? V.coverage : {}, int = v => Number.isInteger(v), out = [trail(), h("p", "sky-eyebrow", "About this sky"), h("h2", "", "How to read it")], ul = h("ul", "sky-about");
      for (const line of ["A star is a theme: a label or repeated wording from your current saved records. No AI writes or groups them. Looking at the sky changes no memory.",
        "A bigger star has more saved about it. A brighter star was added to more recently.",
        "A line means both themes appear in the same saved record. It does not mean they agree, or that one caused the other.",
        "Counts are saved records and lines, not separate events. Several records can come from one conversation.",
        "Dates are when a record was last saved or changed, not when you first had the thought.",
        "Colours, constellations and positions are for layout only. They are not categories of you.",
        "An amber diamond is a thought of PCS's own: its view, not a fact about you."]) ul.append(h("li", "", line));
      out.push(ul, h("h3", "sky-h3", "What was read"));
      const bits = [];
      if (int(c.memory_scanned) && int(c.memory_date_matching)) bits.push(c.memory_scanned < c.memory_date_matching ? "The newest " + c.memory_scanned.toLocaleString() + " of " + c.memory_date_matching.toLocaleString() + " memories were read." : count(c.memory_date_matching, "memory was", "memories were") + " read.");
      if (int(c.themes_shown)) bits.push(count(c.themes_shown, "theme is", "themes are") + " shown" + (int(c.candidate_themes) && c.candidate_themes > c.themes_shown ? " of " + c.candidate_themes.toLocaleString() + " found" : "") + ".");
      if (int(c.links_omitted) && c.links_omitted > 0) bits.push(count(c.links_omitted, "weaker link is", "weaker links are") + " left out.");
      if (P && (P.themes.size || P.links.size)) bits.push(count(P.themes.size + P.links.size, "item is", "items are") + " hidden by you.");
      if (opts.query) bits.push("Only records containing “" + opts.query + "” are read (Sky settings).");
      out.push(h("p", "sky-sub", bits.join(" ") || "The sky was read from your saved records."));
      const index = c.connection_index && typeof c.connection_index === "object" ? c.connection_index : null;
      if (index) {
        const unread = opts.kind !== "notebook" && int(c.memory_scanned) && int(c.memory_date_matching) && c.memory_scanned < c.memory_date_matching, pending = index.enabled === true && (index.worded_records > 0 || index.not_read > 0);
        if (pending || (index.enabled !== true && unread) || indexing || indexNote) {
          out.push(h("h3", "sky-h3", "Connection index"));
          if (pending) out.push(h("p", "sky-sub", ((index.worded_records || 0) + (index.not_read || 0)).toLocaleString() + " memories are not in the connection index yet, so the sky read them directly or left them out. Finish indexing to include them."));
          else if (index.enabled !== true && unread) out.push(h("p", "sky-sub", "Indexing the whole archive lets the sky read all of your memories (up to 50,000) and keeps the index current as memories are saved. It takes about a minute per 10,000 memories. Afterwards this vault needs PCS 0.9.107 or newer to open."));
          if (pending || (index.enabled !== true && unread)) { const b = button("button secondary", index.enabled === true ? "Finish indexing" : "Index the whole archive", () => { void buildIndex(); }); b.disabled = !!indexing; out.push(add(h("div", "sky-acts"), b)); }
          const said = indexing ? indexing.said : indexNote; if (said) { const p = h("p", "sky-sub sky-gap", said); p.setAttribute("role", "status"); out.push(p); }
        }
      }
      out.push(h("h3", "sky-h3", "Moving around"), h("p", "sky-sub", "Drag the sky to move it; scroll or pinch to zoom. With the sky chosen by keyboard, the arrow keys move it, plus and minus zoom, 0 shows the whole sky and Escape returns to all memories. All stars, in More, lists up to 600 themes so that each can be chosen without a pointer; search finds the rest."));
      out.push(h("p", "sky-key", "Looking at the sky makes no AI request. It is read on your PC."));
      return out;
    }
    const PAGE_VIEW = {stars: starsPage, notes: notesPage, hidden: hiddenPage, settings: settingsPage, about: aboutPage};
    let lent = null;
    function giveBack() {
      if (!lent) return; const was = lent; lent = null;
      if (String(was.node.tagName).toUpperCase() === "DETAILS") was.node.open = false;
      try { if (was.parent && typeof was.parent.insertBefore === "function") was.parent.insertBefore(was.node, was.next && was.next.parentNode === was.parent ? was.next : null); else if (was.parent) was.parent.append(was.node); } catch (error) { console.error(error); }
    }
    let toolHeading = null, landFocus = null;
    function toolView() {
      const page = TOOL_PAGES[sel.tool], node = document.getElementById(page.node), host = h("div", "sky-tool-host");
      if (node) {
        if (!lent || lent.tool !== sel.tool) { giveBack(); lent = {tool: sel.tool, node, parent: node.parentNode || null, next: node.nextSibling || null}; }
        if (String(node.tagName).toUpperCase() === "DETAILS") node.open = true;
        host.append(node);
      }
      toolHeading = h("h2", "", page.title); toolHeading.setAttribute("tabindex", "-1");
      return [trail(), h("p", "sky-eyebrow", "Search and memory tools"), toolHeading, h("p", "sky-sub", page.lede), host];
    }
    const focused = () => document.activeElement || null;
    const inside = (node, el) => Boolean(node && el && el !== node && typeof node.contains === "function" && node.contains(el));
    // A hand-off from another part of the page (Start a lesson, Work status) moves the panel into the reader, which
    // drops the focus it was given. Once the page has landed, focus goes back to that field, or to the page's heading.
    function land() {
      const want = landFocus;
      if (!want || want.waitLoad || !V || !sel || sel.type !== "tool" || sel.tool !== want.tool) return;
      landFocus = null;
      const target = want.el && lent && inside(lent.node, want.el) ? want.el : toolHeading;
      if (target && typeof target.focus === "function") target.focus();
    }
    function renderPane(top) {
      lastPane = typeof performance !== "undefined" ? performance.now() : 0; paneDirty = false; cards = new Map(); litId = "";
      // A field inside a lent panel keeps its focus when the reader is drawn again around it.
      const keep = lent && inside(lent.node, focused()) ? focused() : null;
      if (lent && !(V && sel && sel.type === "tool" && sel.tool === lent.tool)) giveBack();
      let kids;
      if (!V) kids = [h("p", "sky-eyebrow", "Your memories"), h("h2", "", "The sky"), h("p", "sky-sub sky-gap", message || (loading ? "Reading your saved themes…" : ""))];
      else kids = !sel ? home() : sel.type === "tool" ? toolView() : sel.type === "page" ? PAGE_VIEW[sel.page]() : sel.type === "compare" ? compareView() : sel.type === "star" ? starView() : sel.type === "edge" ? edgeView() : sel.type === "thread" ? threadView() : sel.type === "area" ? areaView() : memView();
      body.replaceChildren(...kids.filter(Boolean));
      if (top) { const cur = body.querySelector ? body.querySelector(".sky-step.sky-cur") : null; pane.scrollTop = cur ? Math.max(0, cur.offsetTop - 150) : 0; }
      if (landFocus) land();
      else if (keep && lent && inside(lent.node, keep) && focused() !== keep && typeof keep.focus === "function") keep.focus();
    }

    /* ---------- controls ---------- */
    function setWhose(v, quiet) { whose = v; const el = $("whose"); if (el) el.value = v; if (quiet) return; stack.length = 0; if (sel) select(null, false); else renderPane(true); fitAll(); }
    function toggleReader() {
      const off = stage.classList.toggle("sky-nopane"), b = $("reader-toggle"); if (b) { b.textContent = off ? "Show reader" : "Hide reader"; b.setAttribute("aria-pressed", String(off)); }
      prefs.reader = !off; keep(); const c = {x: cam.x, y: cam.y}; measure(); tgt.x = c.x; tgt.y = c.y; if (!sel) fitAll();
    }
    const past = () => !!V && step < V.steps.length - 1;
    function setMonth(m) { if (!V) return; step = clamp(Math.round(m), 0, V.steps.length - 1); asOf(typeof performance !== "undefined" ? performance.now() : 0); if (!grow) renderPane(); }
    function stopGrow() { if (grow) { grow = null; const b = $("play"); if (b) b.textContent = "▶ Watch it grow"; bedFollow(); } }
    // Watch it grow takes about sixteen seconds whatever the vault's age.
    const stepMs = () => clamp(16000 / V.steps.length, 150, 900);
    function stepGrow(now) { if (now - grow.at < stepMs()) return; grow.at = now; if (!past()) { stopGrow(); return; } setMonth(step + 1); }
    // From the opening the sky is already framed and reset under the cover (fitAll on today's sky, then the first step,
    // as 0.9.223's Watch it grow does), so it is not framed again on the first step's few stars and thoughts.
    function startGrow(framed = false) {
      stack.length = 0; select(null, false); if (!framed) fitAll(); if (!past()) setMonth(0);
      grow = {at: typeof performance !== "undefined" ? performance.now() : 0}; const b = $("play"); if (b) { b.textContent = "❚❚ Pause"; b.classList.add("sky-played"); }
      bedFollow();
    }
    function wire(name, type, fn) { const el = $(name); if (el) el.addEventListener(type, fn); return el; }
    wire("time", "input", e => { cancelOpening(); stopGrow(); setMonth(+e.target.value); });
    wire("play", "click", () => {
      if (!V) return;
      // A second press during the opening skips the rest of it; once the replay has started it pauses, as always.
      if (opening && !opening.released) { opening.skipping = true; if (opening.voice) opening.voice.hush(); return; }
      if (grow) { stopGrow(); return; }
      // From the finished sky the replay starts at the beginning, so the opening plays first; a resume does not.
      if (!past() && veilDraw) { beginOpening(); return; }
      if (sound) sound.wake();
      startGrow();
    });

    /* ---------- Watch it grow: the opening and its sound (0.9.224) ---------- */
    // Pressing Watch it grow on the finished sky first plays a "Big Bang". The cover (#sky-bang) lies over the sky's one
    // canvas, where stars, names and lines are all drawn, and under the controls, the time row and the reader, which come
    // later in the stage. Sequence: the cover turns fully opaque in the sky's own colour within 0.3 s; the sky is put back
    // to its first step underneath it; a point of light trembles while a crackle builds; the burst lands on the thump at
    // `build`; the replay starts at `release`; and the cover lifts only once the replay has started and every star,
    // thought and constellation that is not there yet has faded out (12 s at most, for a throttled page). With reduced
    // motion there is no burst, only a short fade, then the replay. Sound comes from space_sound.js, only after this click.
    const OPEN = {build: 1.5, release: 2.8, total: 4.0}, OPEN_REDUCED = {build: 0.5, release: 0.9, total: 1.4};
    const veil = $("bang"), veilDraw = veil && typeof veil.getContext === "function" ? veil.getContext("2d") : null;
    let opening = null, bedVoice = null, soundWaiting = false;
    const reducedNow = () => typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)").matches : RM;
    function beginOpening() {
      const reduced = reducedNow(), timing = reduced ? OPEN_REDUCED : OPEN;
      let voice = null;
      if (sound && sound.wake()) { voice = sound.play("opening", {build: timing.build, gate: true}); sound.reserve(timing.release + 0.03); }
      const look = typeof getComputedStyle === "function" ? getComputedStyle(stage) : null, colour = (name, fallback) => (look && String(look.getPropertyValue(name) || "").trim()) || fallback;
      opening = {timing, reduced, voice, start: 0, reset: false, resetAt: 0, released: false, liftAt: 0, skipping: false, cover: 0, W: 0, H: 0, dust: [], sparks: [],
        accent: colour("--accent", "#7fd1c7"), ink: colour("--sky-ink", "#0c141a")};
      sizeVeil(true); veil.hidden = false;
      const b = $("play"); if (b) b.classList.add("sky-played");
    }
    // The cover's pixels follow the stage (Full screen, the reader shown or hidden, a resized window): its faint dust is
    // made again for the new size; the sparks (directions and speeds only) are made once.
    function sizeVeil(first) {
      const o = opening, w = Math.max(1, stage.clientWidth || 0), hh = Math.max(1, stage.clientHeight || 0);
      if (!first && w === o.W && hh === o.H) return;
      const dpr = Math.min(2, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
      o.W = w; o.H = hh; veil.width = Math.round(w * dpr); veil.height = Math.round(hh * dpr); veilDraw.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Faint dust, so the cover reads as night sky, not as a black box. No stars, labels or lines.
      o.dust = Array.from({length: Math.round(w * hh / 7000)}, () => [Math.random() * w, Math.random() * hh, 0.3 + Math.random() * 0.7, 0.05 + Math.random() * 0.12]);
      if (!first) return;
      const palette = [o.accent, o.accent, "#eaf4ff", "#cfe3ff", "#f2c681"];
      o.sparks = o.reduced ? [] : Array.from({length: Math.round(Math.min(260, 90 + w * hh / 6000))}, () => {
        const a = Math.random() * Math.PI * 2, v = 0.25 + Math.pow(Math.random(), 1.6) * 0.75;
        return {a, v, r: 0.6 + Math.random() * 1.6, c: palette[Math.floor(Math.random() * palette.length)], tw: Math.random() * 6.28};
      });
    }
    // The sky's own state says when the cover may lift: everything not there at this step has faded out.
    function cleared() {
      if (!V) return true;
      for (const s of V.stars) if (!s.n && s.av >= .01) return false;
      for (const x of V.recs) if ((!x.on || whose === "yours") && x.av >= .01) return false;
      for (const a of V.areas) if (!a.on && a.av >= .01) return false;
      // The "PCS'S OWN" label fades with the thoughts in PCS's own area.
      const own = V.ownArea;
      if (own && own.av >= .01 && !(whose !== "yours" && own.recs.some(x => x.on))) return false;
      return true;
    }
    function drawOpening(now) {
      const o = opening, g = veilDraw, timing = o.timing;
      if (!o.start) o.start = now;
      const t = now - o.start, build = timing.build * 1000, release = timing.release * 1000, total = timing.total * 1000, IN = 300, LIFT = o.reduced ? 500 : total - release;
      // Put the sky back to its first step only while the cover is fully opaque.
      if (!o.reset && (t >= IN || o.skipping)) { o.reset = true; o.resetAt = now; stopGrow(); stack.length = 0; select(null, false); fitAll(); setMonth(0); }
      if (!o.released && o.reset && (t >= release || o.skipping)) { o.released = true; startGrow(true); }
      if (o.released && !o.liftAt && (cleared() || now - o.resetAt > 12000)) o.liftAt = now;
      const lift = o.skipping ? 300 : LIFT;
      const cover = !o.reset ? Math.min(1, t / IN) : !o.liftAt ? 1 : Math.max(0, 1 - (now - o.liftAt) / lift);
      o.cover = cover;
      if (o.liftAt && now - o.liftAt >= lift) { endOpening(); return; }
      sizeVeil(false);
      // The light and the burst come from the centre of the sky the person can see, the point fitAll() centres the
      // stars on (measure(): the stage less the reader beside or below it, and less the top bar and the time row).
      // The cover itself still spans the whole stage.
      // The ring and sparks reach 1.1 times the farthest corner from the origin: the same reach as a burst from the
      // stage's centre (0.55 of the diagonal), and still the whole stage when the origin sits off-centre.
      const W2 = o.W, H2 = o.H, [cx, cy] = openingOrigin();
      const reach = 1.1 * Math.max(Math.hypot(cx, cy), Math.hypot(W2 - cx, cy), Math.hypot(cx, H2 - cy), Math.hypot(W2 - cx, H2 - cy));
      g.clearRect(0, 0, W2, H2);
      g.globalAlpha = cover; g.fillStyle = o.ink; g.fillRect(0, 0, W2, H2);
      g.fillStyle = "#cfdcff";
      for (const [x, y, r, a] of o.dust) { g.globalAlpha = cover * a; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
      g.globalAlpha = 1;
      if (o.reduced || o.skipping) return;
      const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
      const fade = t < build + 600 ? 1 : Math.max(0, 1 - (t - build - 600) / (total - build - 600));
      if (t > 150 && t < build) {
        // held in: a small light that trembles and flickers harder as the crackle builds
        const p = (t - 150) / (build - 150), jit = 2.2 * p * p;
        const x = cx + (Math.random() - 0.5) * jit, y = cy + (Math.random() - 0.5) * jit;
        const core = 1.5 + 4 * p, flicker = 0.45 + 0.55 * (1 - p * Math.random());
        const glow = g.createRadialGradient(x, y, 0, x, y, core * 6);
        glow.addColorStop(0, "rgba(255,255,255," + (0.9 * flicker) + ")"); glow.addColorStop(0.2, tint(o.accent, 0.45 * flicker)); glow.addColorStop(1, tint(o.accent, 0));
        g.fillStyle = glow; g.beginPath(); g.arc(x, y, core * 6, 0, Math.PI * 2); g.fill();
      }
      if (t >= build && fade > 0) {
        // the release lands on the thump: a soft flash, a ring and the sparks going out
        const burst = ease((t - build) / 1300), core = 6 + burst * 40;
        const glow = g.createRadialGradient(cx, cy, 0, cx, cy, core * 6);
        glow.addColorStop(0, "rgba(255,255,255," + (0.9 * fade) + ")"); glow.addColorStop(0.18, tint(o.accent, 0.5 * fade)); glow.addColorStop(1, tint(o.accent, 0));
        g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, core * 6, 0, Math.PI * 2); g.fill();
        g.strokeStyle = tint(o.accent, 0.3 * (1 - burst)); g.lineWidth = 2 + 10 * (1 - burst);
        g.beginPath(); g.arc(cx, cy, burst * reach, 0, Math.PI * 2); g.stroke();
        for (const s of o.sparks) {
          const d = burst * reach * s.v, x = cx + Math.cos(s.a) * d, y = cy + Math.sin(s.a) * d;
          g.globalAlpha = Math.max(0, fade * (0.55 + 0.45 * Math.sin(s.tw + t / 140))); g.fillStyle = s.c;
          g.beginPath(); g.arc(x, y, s.r, 0, Math.PI * 2); g.fill();
        }
        g.globalAlpha = 1;
      }
    }
    // view is kept current by measure(), which runs on Show/Hide reader, the reader's width, resizes and Full screen.
    function openingOrigin() { return [view.cx, view.cy]; }
    function endOpening() {
      opening = null; if (!veil) return;
      veil.hidden = true;
      if (veilDraw) { veilDraw.setTransform(1, 0, 0, 1, 0, 0); veilDraw.clearRect(0, 0, veil.width || 0, veil.height || 0); }
    }
    // Lock, another page, a new read of the sky or the time slider end an opening at once; its sound fades in ~0.1 s.
    function cancelOpening() { if (!opening) return; if (opening.voice) opening.voice.hush(); endOpening(); }
    // A colour from the page (#rgb, #rrggbb or rgb()) at the given opacity.
    function tint(colourText, alpha) {
      const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(colourText).trim());
      if (m) {
        let hex = m[1]; if (hex.length === 3) hex = hex.split("").map(c => c + c).join("");
        const n = parseInt(hex, 16); return "rgba(" + (n >> 16 & 255) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + alpha + ")";
      }
      const rgb = /rgba?\(([^)]+)\)/.exec(String(colourText));
      if (rgb) { const [r, gg, b] = rgb[1].split(/[ ,/]+/).map(Number); return "rgba(" + r + "," + gg + "," + b + "," + alpha + ")"; }
      return "rgba(127,209,199," + alpha + ")";
    }
    // Notes for one replay step, from the points where its stars and PCS's thoughts first appear (asOf): at most two
    // memory notes and one thought, placed at random inside the step and kept apart, so they never arrive as a chord.
    function chimeStep(stars, thoughts) {
      if (!sound || !V) return;
      const interval = stepMs() / 1000;
      for (let i = 0, n = Math.min(stars, 2); i < n; i++) sound.play("star", {delay: interval * (i / 2 + Math.random() * 0.4), gap: 0.5});
      if (thoughts) sound.play("thought", {delay: interval * (0.3 + Math.random() * 0.5), gap: 0.7});
    }
    // A faint low bed runs under a replay while it plays and sounds are allowed.
    function bedFollow() {
      const want = !!grow && !!sound && sound.enabled() && sound.available();
      // A bed the sound stopped on its own (it went silent for a conversation) is no bed: start a new one when wanted.
      if (bedVoice && bedVoice.stopped) bedVoice = null;
      if (want && !bedVoice) bedVoice = sound.play("bed");
      if (!want && bedVoice) { bedVoice.stop(); bedVoice = null; }
    }
    // The Sound button beside Watch it grow: the one switch for PCS's sound theme, kept on this browser
    // (space_sound.js, its own "pcs.sound.v1" record). While sounds wait for a conversation to stop it shows as unavailable.
    const soundButton = $("sound");
    function showSound() {
      if (!soundButton) return;
      // Without Web Audio in this browser there is nothing to switch.
      soundButton.hidden = !sound || !sound.supported();
      if (soundButton.hidden) return;
      const on = sound.enabled(), waiting = !sound.available();
      const glyph = h("span", "sky-sound-glyph", "♪"), word = h("span", "sky-sound-word", on ? " Sound on" : " Sound off");
      glyph.setAttribute("aria-hidden", "true");
      soundButton.replaceChildren(glyph, word);
      soundButton.classList.toggle("sky-sound-off", !on);
      soundButton.classList.toggle("sky-sound-wait", waiting);
      // The name is the button's visible word, "Sound"; whether it is on is said by aria-pressed, and the title explains.
      soundButton.setAttribute("aria-label", "Sound");
      soundButton.setAttribute("aria-pressed", String(on));
      soundButton.setAttribute("aria-disabled", String(waiting));
      soundButton.title = waiting ? "Sound waits until the conversation is stopped"
        : on ? "Sound for Watch it grow is on (kept on this browser)" : "Sound for Watch it grow is off (kept on this browser)";
    }
    if (soundButton) soundButton.addEventListener("click", () => {
      if (!sound || !sound.available()) { showSound(); return; }
      const on = sound.setEnabled(!sound.enabled());
      // Turned on during the opening or a replay: this click may start the sound.
      if (on && (grow || opening)) sound.wake();
      showSound(); bedFollow();
    });
    if (sound) sound.watch(() => { showSound(); bedFollow(); });
    showSound();
    wire("search", "input", e => { query = e.target.value.trim(); if (!V) return; if (query) runQuery(); if (sel) { stack.length = 0; select(null, false); } else renderPane(true); });
    wire("search", "keydown", e => { if (e.key === "Enter" && V && query) { const hits = [...qStars].filter(lit); if (hits.length) flyTo(hits, 3); } });
    const scopeFrom = document.getElementById("saved-search-scope"), searchBox = $("search");
    let scopeChoice = null;
    if (useLibrary && searchBox && searchBox.parentNode && typeof searchBox.parentNode.insertBefore === "function" && scopeFrom && scopeFrom.options) {
      scopeChoice = h("select", "sky-scope"); scopeChoice.id = "sky-scope"; scopeChoice.setAttribute("aria-label", "Look in");
      const here = h("option", "", "Look in: the sky"); here.value = ""; scopeChoice.append(here);
      for (const o of Array.from(scopeFrom.options)) { const copy = h("option", "", "Look in: " + o.textContent); copy.value = o.value; scopeChoice.append(copy); }
      searchBox.parentNode.insertBefore(scopeChoice, searchBox.nextSibling);
      const elsewhere = () => { if (scopeChoice.value && searchBox.value.trim()) tools("search", searchBox.value.trim(), scopeChoice.value); };
      scopeChoice.addEventListener("change", elsewhere);
      searchBox.addEventListener("keydown", e => { if (e.key === "Enter") elsewhere(); });
    }
    wire("show", "change", e => { show = SHOWS[e.target.value] ? e.target.value : "all"; if (!V) return; if (sel) { stack.length = 0; select(null, false); } else renderPane(true); });
    wire("whose", "change", e => { if (V) setWhose(["yours", "pcs"].includes(e.target.value) ? e.target.value : "both"); });
    wire("fit", "click", () => fitAll());
    wire("zoom-in", "click", () => zoomAt(view.cx, view.cy, 1.4));
    wire("zoom-out", "click", () => zoomAt(view.cx, view.cy, 1 / 1.4));
    wire("reader-toggle", "click", toggleReader);
    const closeMore = () => { const m = $("more"), b = $("more-toggle"); if (m) m.hidden = true; if (b) b.setAttribute("aria-expanded", "false"); };
    wire("more-toggle", "click", () => { const m = $("more"), b = $("more-toggle"); if (!m) return; m.hidden = !m.hidden; b.setAttribute("aria-expanded", String(!m.hidden)); });
    wire("refresh", "click", () => { closeMore(); stale = true; load(); });
    // The reader's own pages (all stars, notes, hidden, settings, about), and the search and memory tools,
    // which open as a sheet in place of the sky with "Back to the sky" above them.
    function openPage(name) { closeMore(); if (!V || !PAGES[name]) return; stack.length = 0; select({type: "page", page: name}, false); }
    let pendingTool = null;
    function tools(which, words, scope) {
      // Asked for before the sky has been read (a button on another page): open it as soon as the sky is there.
      if (useLibrary && !V && TOOL_PAGES[which] && eligible() && !context().temporary) { closeMore(); pendingTool = [which, words, scope]; enter(); return; }
      if (useLibrary && V && TOOL_PAGES[which]) {
        closeMore(); useLibrary();
        if (stage.classList.contains("sky-nopane")) toggleReader();
        stack.length = 0; select({type: "tool", tool: which}, false);
        if (which === "search") {
          const box = document.getElementById("saved-search-query"), where = document.getElementById("saved-search-scope"), form = document.getElementById("saved-search-form");
          if (where && scope) where.value = scope;
          if (box && words) { box.value = words; if (form && typeof form.requestSubmit === "function") form.requestSubmit(); }
          else if (box && typeof box.focus === "function") box.focus();
        }
        return;
      }
      // The sky cannot be read (a conversation without saving): the Library's own page is shown in its place, with Back to the sky.
      // With the reader pages wired, the Library is asked for directly; asking through the app would come straight back here.
      closeMore(); leave();
      if (useLibrary) useLibrary(); else if (which === "search" && words && searchLibrary) searchLibrary(words); else if (showClassic) showClassic("library");
      const el = document.getElementById(TOOLS[which]); if (!el) return;
      if (el.tagName === "DETAILS") el.open = true;
      if (typeof el.scrollIntoView === "function") el.scrollIntoView({block: "start"});
      if (which === "search" && !words && typeof el.focus === "function") el.focus();
    }
    // Lessons and Recall are folding panels that other parts of the page open by themselves (a memory's "Start a lesson",
    // Work status). When one is opened while another tool page is showing, the reader shows the one that was asked for.
    for (const name of ["lessons", "recall"]) {
      const panel = document.getElementById(TOOL_PAGES[name].node);
      if (panel && typeof panel.addEventListener === "function") panel.addEventListener("toggle", () => {
        if (!panel.open || !useLibrary || !prefs.active) return;
        const was = focused(), field = inside(panel, was) ? was : null;
        if (!V && pendingTool) { pendingTool = [name]; landFocus = {tool: name, el: field, waitLoad: true}; }
        else if (V && sel && sel.type === "tool" && sel.tool !== name) { landFocus = {tool: name, el: field}; select({type: "tool", tool: name}, false); }
      });
    }
    for (const name of Object.keys(PAGES)) wire("open-" + name, "click", () => openPage(name));
    for (const name of Object.keys(TOOLS)) wire("tool-" + name, "click", () => tools(name));
    const fullButton = $("full"), isFull = () => document.fullscreenElement === stage;
    if (fullButton) {
      if (typeof stage.requestFullscreen !== "function" || typeof document.addEventListener !== "function") fullButton.hidden = true;
      else {
        fullButton.addEventListener("click", () => { if (isFull()) document.exitFullscreen(); else stage.requestFullscreen().catch(() => {}); });
        document.addEventListener("fullscreenchange", () => { const on = isFull(); fullButton.setAttribute("aria-pressed", String(on)); fullButton.setAttribute("aria-label", on ? "Leave full screen" : "Full screen"); fullButton.title = on ? "Leave full screen" : "Full screen"; });
      }
    }
    wire("return", "click", () => enter());
    pane.addEventListener("pointerleave", () => { hover = null; hoverEdge = null; hoverRec = null; });
    const grip = $("grip");
    function setWidth(w, save) {
      w = clamp(Math.round(w), 320, Math.max(320, Math.min(680, stage.clientWidth - 380))); stage.style.setProperty("--sky-pane-w", w + "px");
      const c = {x: tgt.x, y: tgt.y}; measure(); tgt.x = c.x; tgt.y = c.y; if (save) { prefs.width = w; keep(); }
    }
    if (grip) {
      grip.addEventListener("pointerdown", e => { grip.setPointerCapture(e.pointerId); grip.dataset.drag = "1"; e.preventDefault(); });
      grip.addEventListener("pointermove", e => { if (grip.dataset.drag) setWidth(stage.getBoundingClientRect().right - e.clientX, false); });
      for (const name of ["pointerup", "pointercancel"]) grip.addEventListener(name, () => { if (grip.dataset.drag) { delete grip.dataset.drag; setWidth(pane.getBoundingClientRect().width, true); if (!sel) fitAll(); } });
      grip.addEventListener("keydown", e => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { setWidth(pane.getBoundingClientRect().width + (e.key === "ArrowLeft" ? 24 : -24), true); if (!sel) fitAll(); e.preventDefault(); } });
    }
    // 0.9.224: the time row wraps when the sky is narrow (sky_reader.css); the zoom buttons above it follow its height.
    const timeRowEl = $("time-row");
    if (typeof ResizeObserver === "function" && timeRowEl) new ResizeObserver(() => { const rowH = Math.round(timeRowEl.offsetHeight || 0); if (rowH > 0) stage.style.setProperty("--sky-row-h", rowH + "px"); }).observe(timeRowEl);
    if (typeof ResizeObserver === "function") new ResizeObserver(() => { if (!running) return; const c = {x: tgt.x, y: tgt.y, k: tgt.k}, was = k0; measure(); const f = V && frameFor(V.stars, 2.2, 70); if (f) { k0 = f.k; tgt.k = c.k * k0 / was; cam.k = tgt.k; } }).observe(stage);

    /* ---------- loading and lifecycle ---------- */
    async function load() {
      if (loading) { again = true; return; }
      const c = context(); if (!eligible()) return;
      if (c.temporary) { cancelOpening(); stopGrow(); V = null; status("The sky is unavailable during a conversation without saving."); renderPane(true); return; }
      loading = true; stale = false; const bound = owner(); if (!V) { status("Reading your saved themes…"); renderPane(true); }
      try {
        const filters = {query: opts.query, days: 0, kind: opts.kind, strong_only: opts.strong, include_single: opts.single === null ? Number.isInteger(c.memoryTotal) && c.memoryTotal < 12 : opts.single, through: "", themes: opts.themes};
        const seen = await ask("/api/continuity-map/browse", {method: "POST", body: filters}, bound);
        if (!seen.filters || typeof seen.filters !== "object") seen.filters = filters;
        let persp = null; try { persp = await ask("/api/pcs-perspective", {}, bound); } catch (error) { if (error && error.stale) throw error; persp = null; }
        // What the owner has hidden and their notes on links. If it cannot be read, the sky shows everything and offers neither.
        const turn = presTurn; let pres = null; try { pres = await ask("/api/continuity-map/layout", {method: "POST", body: {}}, bound); } catch (error) { if (error && error.stale) throw error; pres = null; }
        const memories = []; let offset = 0, epoch = null, total = 0;
        for (let n = 0; n < 3 && offset !== null; n++) {
          const res = await ask("/api/memories/browse", {method: "POST", body: epoch === null ? {query: "", offset, limit: 200} : {query: "", offset, limit: 200, epoch}}, bound);
          memories.push(...(Array.isArray(res.memories) ? res.memories : [])); epoch = res.epoch; total = Number.isInteger(res.vault_total) ? res.vault_total : memories.length; offset = Number.isInteger(res.next_offset) ? res.next_offset : null;
        }
        if (!current(bound)) return;
        // A read after a save keeps what was open in the reader, when it is still there.
        const was = describe(sel), first = !V;
        // A hide or note saved, or still being saved, while this read was under way is newer than what it read: keep it.
        raw = {seen, persp, memories, total, owner: bound}; if (!(P && (P.saving || turn !== presTurn))) P = readPresentation(pres); failed = false; conflicts = 0;
        apply(first); restore(was);
        if (pendingSeek) { const waiting = pendingSeek; pendingSeek = ""; seek(waiting); }
        if (pendingTool) { const waiting = pendingTool; pendingTool = null; tools(...waiting); }
        status(V.stars.length ? "" : "Nothing is saved yet. When PCS learns something, its themes appear here as stars."); renderPane(true);
        if (landFocus && landFocus.waitLoad) { landFocus.waitLoad = false; land(); }
      } catch (error) {
        // A failed read waits for Refresh or a change of saved records instead of retrying on every page update;
        // records that changed between the pages of one read are read again, twice at most.
        if (current(bound)) { cancelOpening(); stopGrow(); V = null; if (error && error.status === 409 && conflicts < 2) { conflicts++; again = true; status("Saved records changed. Reading the sky again…"); } else { failed = true; status((error && error.message) || "The sky could not be read. Use Refresh in More to try again."); } renderPane(true); }
      } finally { loading = false; if (again) { again = false; load(); } }
    }
    // Builds the sky from what was last read, leaving out what the owner has hidden.
    function apply(snap) {
      measure();
      const seen = raw.seen, all = Array.isArray(seen.nodes) ? seen.nodes.filter(n => n && typeof n.id === "string") : [], links = Array.isArray(seen.edges) ? seen.edges.filter(e => e && typeof e.id === "string") : [];
      const hideT = P ? P.themes : new Set(), hideL = P ? P.links : new Set();
      const nodes = all.filter(n => !hideT.has(n.id)).map(n => opts.sizeBy === "records" && Number.isInteger(n.support_count) ? Object.assign({}, n, {observation_count: n.support_count}) : n);
      const edges = links.filter(e => !hideL.has(e.id) && !hideT.has(e.from) && !hideT.has(e.to));
      const model = buildModel(Object.assign({}, seen, {nodes, edges}), raw.persp, raw.memories, Date.now(), view.w / Math.max(1, view.h - 140));
      model.memTotal = raw.total; model.owner = raw.owner;
      model.names = new Map(all.map(n => [n.id, text(n.label) || "Theme"])); model.linkEnds = new Map(links.map(e => [e.id, [e.from, e.to]])); model.edgeById = new Map(model.edges.map(e => [e.id, e]));
      cancelOpening(); V = model; ready = false; sel = null; focus = null; hover = null; hoverEdge = null; hoverRec = null; stack.length = 0; mind.clear(); stopGrow(); month = 11; step = V.steps.length - 1;
      const slider = $("time"); if (slider) slider.max = String(step);
      const bars = $("hist"); if (bars) { const max = Math.max(1, ...V.growth); bars.replaceChildren(...V.growth.map(c => { const bar = h("i"); bar.style.height = (c ? Math.round(3 + 13 * c / max) : 2) + "px"; return bar; })); }
      const timeRow = $("time-row"); if (timeRow) timeRow.hidden = !V.mems.length;
      asOf(0); V.stars.forEach(s => { s.av = s.n ? 1 : 0; }); V.recs.forEach(x => { x.av = x.on && whose !== "yours" ? 1 : 0; });
      fitAll(snap); ready = true; applyMind();
    }
    function describe(x) {
      return !x ? null : x.type === "tool" ? {type: "tool", tool: x.tool} : x.type === "page" ? {type: "page", page: x.page} : x.type === "star" ? {type: "star", id: x.star.id} : x.type === "edge" ? {type: "edge", id: x.edge.id} : x.type === "mem" ? {type: "mem", id: x.mem.id}
        : x.type === "thread" ? {type: "thread", id: (x.rec || x.thread.recs[0]).id} : x.type === "compare" ? {type: "compare", id: x.a.id, other: x.b.id} : x.type === "area" && x.area.members[0] ? {type: "area", id: x.area.members[0].id} : null;
    }
    function restore(d) {
      if (!d || !V) return; const star = id => V.stars.find(s => s.id === id); let next = null;
      if (d.type === "tool") next = TOOL_PAGES[d.tool] ? {type: "tool", tool: d.tool} : null;
      else if (d.type === "page") next = {type: "page", page: d.page};
      else if (d.type === "star") { const s = star(d.id); if (s) next = {type: "star", star: s}; }
      else if (d.type === "edge") { const e = V.edgeById.get(d.id); if (e) next = {type: "edge", edge: e}; }
      else if (d.type === "mem") { const m = V.memById.get(d.id); if (m) next = {type: "mem", mem: m}; }
      else if (d.type === "thread") { const x = V.recs.find(q => q.id === d.id); if (x) next = {type: "thread", thread: x.thread, rec: x}; }
      else if (d.type === "compare") { const a = star(d.id), b = star(d.other); if (a && b) next = {type: "compare", a, b}; }
      else if (d.type === "area") { const s = star(d.id); if (s) next = {type: "area", area: V.areas[s.area]}; }
      if (next) select(next, false);
    }
    const visible = () => prefs.active && context().page === "memories" && eligible();
    function sync() {
      page.classList.toggle("sky-active", prefs.active);
      if (visible()) {
        if (!running) { running = true; measure(); raf = requestAnimationFrame(draw); }
        if (((!V && !failed) || stale) && !loading) load();
        showSound();
      } else {
        running = false; cancelOpening(); stopGrow(); unfull();
        // Leaving the sky (another page, Lock, Quit): its sound fades out in 0.1 s and the audio is suspended once the
        // echo has died away, so no note or tail rings on elsewhere. The next press of Watch it grow wakes it again.
        if (sound) sound.rest();
      }
    }
    // Full screen shows only the sky, so it ends whenever the sky is not shown: Lock, another page, the tools sheet.
    function unfull() { if (!isFull() || typeof document.exitFullscreen !== "function") return; const done = document.exitFullscreen(); if (done && typeof done.catch === "function") done.catch(() => {}); }
    // The drawing loop stops while the sky is not shown, so its last frame would stay on the canvas. After Lock, or when
    // what was read is dropped, paint an empty sky and empty the month row, so no saved name stays on screen.
    function wipe() {
      drawn = []; areaRects = []; hover = null; hoverEdge = null; hoverRec = null;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = "#0f1920"; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.restore();
      const bars = $("hist"); if (bars) bars.replaceChildren();
      const label = $("time-label"); if (label) label.textContent = "";
      const timeRow = $("time-row"); if (timeRow) timeRow.hidden = true;
    }
    function forget() { pendingSeek = ""; pendingTool = null; landFocus = null;ping.clear(); raw = null; P = null; opts = usual(); indexing = null; indexNote = ""; scopeDraft = null; noteDrafts.clear(); }
    function clear() { giveBack(); if (scopeChoice) scopeChoice.value = ""; if (!prefs.active) { prefs.active = true; if (hideClassic) hideClassic(); } forget(); V = null; sel = null; focus = null; stack.length = 0; mind.clear(); mindMems.length = 0; mindIds = []; stale = false; failed = false; conflicts = 0; cancelOpening(); stopGrow(); query = ""; const s = $("search"); if (s) s.value = ""; status("Unlock your vault to see your sky."); renderPane(true); sync(); wipe(); }
    // Leaving is for the search and memory tools sheet only, and is never remembered: Continuity always opens on the sky.
    function leave() { if (!prefs.active) return; if (sel && sel.type === "tool") { sel = null; focus = null; stack.length = 0; } giveBack(); prefs.active = false; closeMore(); sync(); }
    function enter() { if (prefs.active) return; prefs.active = true; if (hideClassic) hideClassic(); sync(); }
    // As the Map does: a conversation without saving, or another vault, page or controller, drops what was read.
    function follow() {
      // Continuity always comes back to the sky: after Lock, and after another page was shown.
      if (!prefs.active && (!eligible() || context().page !== "memories")) { prefs.active = true; if (hideClassic) hideClassic(); }
      if (!eligible()) { if (V || query || mindIds.length || loading) clear(); else sync(); return; }
      if (V && (context().temporary || !current(V.owner))) { forget(); V = null; sel = null; focus = null; stack.length = 0; mind.clear(); mindMems.length = 0; cancelOpening(); stopGrow(); stale = false; failed = false; status(""); renderPane(true); wipe(); }
      sync();
    }
    // Which saved memories the model was given just now (ids only, from the "In mind right now" event).
    let mindIds = [];
    function applyMind() {
      mind.clear(); mindMems.length = 0; if (!V) return;
      const now = typeof performance !== "undefined" ? performance.now() : 0;
      for (const id of mindIds) { const m = V.memById.get(id); if (!m || mindMems.includes(m)) continue; mindMems.push(m); for (const s of m.stars.slice(0, 6)) mind.set(s, now); }
      paneDirty = true;
    }
    // "Open your sky" on a kept thought: the themes its words name are lit and listed, nothing is searched or sent.
    let pendingSeek = "";
    function seek(words) {
      const said = text(words).slice(0, 2400); if (!said.trim()) return 0;
      if (!V) { pendingSeek = said; return 0; }
      const named = V.stars.filter(s => s.n && s.name.length >= 3 && wordPattern(s.name).test(said)).slice(0, 12), now = typeof performance !== "undefined" ? performance.now() : 0;
      ping.clear(); for (const s of named) ping.set(s, now);
      if (named.length) { stack.length = 0; if (sel) select(null, false); flyTo(named, 3); say("From your kept thought: " + named.map(s => s.name).join(", ") + "."); }
      else say("No theme on the sky is named in that kept thought.");
      return named.length;
    }
    function inMind(event) {
      if (!event || !Array.isArray(event.items)) { mindIds = []; applyMind(); return; }
      const ids = event.items.filter(x => x && typeof x.memory_id === "string" && x.state === "delivered").map(x => x.memory_id);
      mindIds = event.when === "tool" ? [...new Set(mindIds.concat(ids))].slice(-24) : [...new Set(ids)].slice(0, 24);
      applyMind();
    }

    // Choosing Continuity in the navigation shows the sky, also when a tools sheet is open on this page.
    if (typeof document.querySelector === "function") document.querySelector('[data-page="memories"]')?.addEventListener?.("click", () => enter());
    if (!prefs.reader) toggleReader();
    if (prefs.width) stage.style.setProperty("--sky-pane-w", clamp(prefs.width, 320, 680) + "px");
    status(message); renderPane(true); sync();
    return {active: () => prefs.active, enter, leave, clear, inMind, seek, tool: tools,
      pageChanged: follow, update: follow,
      invalidate: () => { stale = true; sync(); }};
  }
  const exported = {create, buildModel, starAsOf, starAt, titleOf, linesOf, pathBetween, readPresentation, presentationPayload};
  if (typeof module !== "undefined" && module.exports) module.exports = exported; else root.PCSSkyReader = exported;
})(typeof window !== "undefined" ? window : this);
