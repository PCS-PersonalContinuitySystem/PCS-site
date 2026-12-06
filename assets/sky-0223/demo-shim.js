"use strict";
// PCS website sky demo: stands in for the PCS server and app shell around the unmodified
// PCS 0.9.224 sky, reader and sound (sky_reader_ui.js, space_sound.js). It answers the sky's
// requests from answers recorded with PCS's own code on an invented vault (recorded with 0.9.223;
// the code behind them is unchanged in 0.9.224), keeps what you hide and the notes you leave in
// memory for this visit only, and makes no request except for this site's own data file. The one
// thing kept on this browser is the Sound on/off choice, in the page's local storage, as PCS keeps
// it ("pcs.sound.v1"). No cookies, analytics or AI requests. Website demo code, GPL-3.0-only.
(() => {
  const DATA = "data/sky-demo.json?v=0223-dan6";
  const LOAD_FAILED = "The demo could not load its records. Reload the page; if it still fails, the site may be missing files.";
  const NOT_IN_DEMO = "Not part of this demo: ";
  const MAP = "/api/continuity-map/";
  // The day the invented records were read. The sky takes "now" from Date.now(), so the demo's
  // clock starts there and runs on from the moment this page opened.
  const RECORDED = Date.UTC(2026, 11, 5, 12, 0, 0);
  const MEMORY_TOTAL = 140;
  const realNow = Date.now.bind(Date), opened = realNow();
  Date.now = () => RECORDED + (realNow() - opened);

  const notice = document.getElementById("demo-notice");
  let noticeTimer = null;
  function standIn(text) {
    if (!notice) return;
    notice.textContent = NOT_IN_DEMO + text;
    notice.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { notice.hidden = true; notice.textContent = ""; }, 8000);
  }

  let data = null;
  const ready = fetch(DATA, {credentials: "omit", cache: "force-cache"})
    .then(response => { if (!response.ok) throw new Error(LOAD_FAILED); return response.json(); })
    .then(value => { if (!value || value.version !== "0223-dan6" || Date.parse(value.recorded_now) !== RECORDED) throw new Error(LOAD_FAILED); data = value; })
    .catch(() => { throw new Error(LOAD_FAILED); });
  ready.catch(() => {}); // The sky reports a failure through its own first request; see api().

  // Values shared between answers are stored once and referenced as "\u0000" + base-36 index.
  const memo = new Map();
  function decode(value) {
    if (typeof value === "string") {
      if (value.charCodeAt(0) !== 0) return value;
      const index = parseInt(value.slice(1), 36);
      if (!memo.has(index)) memo.set(index, decode(data.table[index]));
      return memo.get(index);
    }
    if (Array.isArray(value)) return value.map(decode);
    if (value && typeof value === "object") { const out = {}; for (const key of Object.keys(value)) out[key] = decode(value[key]); return out; }
    return value;
  }
  // Each answer is a fresh copy, as a server response would be.
  const answer = value => JSON.parse(JSON.stringify(decode(value)));
  const copy = value => JSON.parse(JSON.stringify(value));
  const setKey = body => JSON.stringify(data.key_order.map(key => body ? body[key] : undefined));
  const stale = message => Object.assign(new Error(message), {status: 409});

  // What the owner hides and the notes they leave are kept for this visit only, never in storage.
  let presentation = null;
  const presentationBytes = value => new TextEncoder().encode(JSON.stringify(value)).length;
  async function api(path, options = {}) {
    if (options.signal && options.signal.aborted) throw new Error("The operation took too long. Check its status before trying again; it may have completed.");
    await ready;
    const body = options.body;
    if (path === "/api/pcs-perspective") return answer(data.perspective);
    if (path === "/api/memories/browse") {
      if (!body || (typeof body.query === "string" && body.query.trim())) throw new Error(NOT_IN_DEMO + "searching memories here.");
      const page = data.memories.find(p => p.offset === (body.offset || 0));
      if (!page) throw new Error("Memories changed or were locked. Refresh before continuing.");
      return answer(page.answer);
    }
    if (path === MAP + "layout") {
      if (!body || Object.keys(body).length) throw new Error("Request the current map layout with an empty object.");
      if (!presentation) presentation = answer(data.layout);
      return copy(presentation);
    }
    if (path === MAP + "layout/save") {
      if (!body || typeof body !== "object" || presentationBytes(body) > 256000) throw new Error("Map names, notes, views and preferences share 256 KB of capacity.");
      presentation = copy(body);
      return {saved: true};
    }
    if (path === MAP + "browse" || path === MAP + "inspect") {
      if (body && typeof body.query === "string" && body.query.trim()) {
        // The sky cannot be read with words the demo did not record; put the usual sky back.
        setTimeout(() => { if (sky) sky.clear(); }, 60);
        throw new Error(NOT_IN_DEMO + "limiting the sky to saved words. The sky is back to its usual settings.");
      }
      const set = body && !body.days && !body.through ? data.sets[setKey(body)] : null;
      if (!set) throw new Error(NOT_IN_DEMO + "these sky settings were not recorded. Choose Back to the usual sky in Sky settings.");
      if (path.endsWith("browse")) return answer(set.browse);
      if (body.snapshot !== decode(set.browse.snapshot)) throw stale("Saved records or the current page changed. Refresh the map before inspecting it.");
      const recorded = set.inspect[`${body.selection && body.selection.kind}|${body.selection && body.selection.id}|${body.offset}`];
      if (!recorded) throw stale("Choose a visible theme or connection from a refreshed map.");
      return answer(recorded);
    }
    if (path === MAP + "index") throw new Error(NOT_IN_DEMO + "this invented vault is small, so it has no connection index to build.");
    throw new Error(NOT_IN_DEMO + "this part of PCS is not included.");
  }

  // The app shell's state: an unlocked vault on the Continuity page.
  const context = () => ({generation: 1, session: 1, temporaryGeneration: 0, controller: "website-demo",
    unlocked: true, locking: false, closed: false, temporary: false, page: "memories", memoryTotal: MEMORY_TOTAL});
  // Page choices (reader shown, its width, folded groups) last for this visit only.
  const kept = new Map();
  const storage = {getItem: key => kept.has(key) ? kept.get(key) : null, setItem: (key, value) => { kept.set(key, String(value)); }};

  // Buttons that open other parts of PCS say what they do there.
  const elsewhere = {
    "sky-tool-search": "in PCS, Search everything saved opens in the reader and looks through memories, notebooks, recent conversation, web pages, notes, Calendar and kept thoughts.",
    "sky-tool-records": "in PCS, Notebooks and all records opens in the reader, page by page.",
    "sky-tool-lessons": "in PCS, Lessons opens in the reader: short stories you name, with what they taught you.",
    "sky-tool-recall": "in PCS, Recall and upkeep opens in the reader, to ask your memory model to recall something or look after memory search."
  };
  document.addEventListener("click", event => {
    const target = event.target && event.target.closest ? event.target.closest("button") : null;
    if (!target || !elsewhere[target.id]) return;
    event.preventDefault(); event.stopPropagation();
    const more = document.getElementById("sky-more"), toggle = document.getElementById("sky-more-toggle");
    if (more) more.hidden = true;
    if (toggle) toggle.setAttribute("aria-expanded", "false");
    standIn(elsewhere[target.id]);
  }, true);

  // Sky settings: limiting the sky to saved words needs PCS itself, so that one field is switched off here.
  const pane = document.getElementById("sky-pane-body");
  if (pane && typeof MutationObserver === "function") new MutationObserver(() => {
    const words = pane.querySelector(".sky-field input[type=search]");
    if (!words || words.disabled) return;
    words.disabled = true;
    words.placeholder = "Not part of this demo";
    words.title = "Limiting the sky to saved words is not part of this demo.";
    for (const button of pane.querySelectorAll("button")) if (button.textContent === "Apply words") button.disabled = true;
  }).observe(pane, {childList: true, subtree: true});

  // PCS's sound theme, handed to the sky as app.js does. Here nothing makes sounds wait (there is no
  // conversation), and the on/off choice is kept in this page's local storage when the browser allows it.
  let soundStorage = null;
  try { soundStorage = window.localStorage; } catch (_) { soundStorage = null; }
  let sound = null;
  try { sound = window.PCSSpaceSound ? window.PCSSpaceSound.create({window, storage: soundStorage, mustWait: () => false}) : null; } catch (_) { sound = null; }

  const sky = window.PCSSkyReader && window.PCSSkyReader.create({document, api, context, storage, sound,
    authorize: async () => {},
    inspect: async record => standIn(record && record.kind === "notebook"
      ? "in PCS, this opens the notebook with its pages, goal and sources."
      : "in PCS, this opens the memory with its history and the passages it came from. There you can correct it or forget it."),
    reviewSelection: async () => standIn("in PCS, this puts the chosen records into a Conversation draft. You read it before anything is sent."),
    openThought: () => standIn("in PCS, this opens the thought in PCS Perspective, with what it rests on and its history."),
    openPerspective: () => standIn("in PCS, this opens PCS Perspective: Explore now, its settings, and forgetting a thought.")
  });
  window.PCSSkyDemoStarted = !!sky; // read by the frame's fallback message
})();
