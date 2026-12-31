/* Zero-dependency automated smoke tests for japan-trip v29
   Run with: node tests/smoke.test.mjs   OR   node --test tests/smoke.test.mjs */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function readRoot(rel){
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function createLocalStorage(){
  const map = new Map();
  return {
    getItem(k){ k = String(k); return map.has(k) ? map.get(k) : null; },
    setItem(k, v){ map.set(String(k), String(v)); },
    removeItem(k){ map.delete(String(k)); },
    clear(){ map.clear(); },
    key(i){ return Array.from(map.keys())[i] ?? null; },
    get length(){ return map.size; },
    _map: map
  };
}

function createFakeDocument(){
  const allCreated = [];
  const byId = new Map();

  class FakeNode {
    constructor(nodeType, doc){
      this.nodeType = nodeType;
      this.ownerDocument = doc;
      this.childNodes = [];
      this.parentNode = null;
    }
    appendChild(n){
      if(!n) return n;
      if(n.parentNode) n.parentNode.removeChild(n);
      n.parentNode = this;
      this.childNodes.push(n);
      return n;
    }
    removeChild(n){
      const i = this.childNodes.indexOf(n);
      if(i >= 0){ this.childNodes.splice(i, 1); n.parentNode = null; }
      return n;
    }
    remove(){ if(this.parentNode) this.parentNode.removeChild(this); }
    get children(){ return this.childNodes.filter(n => n.nodeType === 1); }
    get textContent(){ return this.childNodes.map(n => n.textContent).join(""); }
    set textContent(v){
      this.childNodes.forEach(n => { n.parentNode = null; });
      this.childNodes = [];
      const s = (v === undefined || v === null) ? "" : String(v);
      if(s) this.appendChild(new FakeText(s, this.ownerDocument));
    }
  }

  class FakeText extends FakeNode {
    constructor(text, doc){
      super(3, doc);
      this._text = String(text);
    }
    get textContent(){ return this._text; }
    set textContent(v){ this._text = String(v); }
  }

  function matchSingle(el, sel){
    sel = String(sel || "").trim();
    if(!sel) return false;
    let attrMatch = null;
    sel = sel.replace(/\[([^\]=]+)(?:=["']?([^\]"']*)["']?)?\]/g, (m, k, v) => {
      attrMatch = { k: String(k).trim(), v: v };
      return "";
    });
    const parts = sel.match(/^([a-zA-Z0-9_-]*)?((?:\.[a-zA-Z0-9_-]+)*)(?:#([a-zA-Z0-9_-]+))?((?:\.[a-zA-Z0-9_-]+)*)$/);
    if(!parts) return el.tagName.toLowerCase() === sel.toLowerCase();
    const tag = parts[1];
    const classes = ((parts[2] || "") + (parts[4] || "")).split(".").filter(Boolean);
    const id = parts[3];
    if(tag && el.tagName.toLowerCase() !== tag.toLowerCase()) return false;
    if(id && el.id !== id) return false;
    for(const c of classes){ if(!el.classList.contains(c)) return false; }
    if(attrMatch){
      let val;
      if(attrMatch.k === "type") val = el.type;
      else if(attrMatch.k === "id") val = el.id;
      else if(attrMatch.k === "class") val = el.className;
      else val = el._attrs[attrMatch.k];
      if(val === undefined) return false;
      if(attrMatch.v !== undefined && String(val) !== String(attrMatch.v)) return false;
    }
    return true;
  }
  function matchSelector(el, selector){
    return String(selector || "").split(",").some(part => matchSingle(el, part));
  }

  class FakeElement extends FakeNode {
    constructor(tag, doc){
      super(1, doc);
      this.tagName = String(tag).toUpperCase();
      this._id = "";
      this.className = "";
      this._attrs = {};
      this._listeners = {};
      this._innerHTML = "";
      this.dataset = {};
      this.value = "";
      this.checked = false;
      this.disabled = false;
      this.scrollWidth = 0;
      this.clientWidth = 0;
      this.scrollLeft = 0;
      this.tabIndex = -1;
      this.title = "";
      this.placeholder = "";
      this.type = "";
      this.href = "";
      this.target = "";
      this.rel = "";
      this.required = false;
      this.maxLength = 0;
      this.min = 0;
      this.step = "";
      const self = this;
      this.style = {
        _vars: {},
        setProperty(k, v){ this[k] = v; this._vars[k] = v; },
        removeProperty(k){ delete this[k]; delete this._vars[k]; }
      };
      this.classList = {
        add(...cls){
          const set = new Set((self.className || "").split(/\s+/).filter(Boolean));
          cls.forEach(c => set.add(c));
          self.className = Array.from(set).join(" ");
        },
        remove(...cls){
          const set = new Set((self.className || "").split(/\s+/).filter(Boolean));
          cls.forEach(c => set.delete(c));
          self.className = Array.from(set).join(" ");
        },
        toggle(c, force){
          const set = new Set((self.className || "").split(/\s+/).filter(Boolean));
          const has = set.has(c);
          const want = (force === undefined) ? !has : !!force;
          if(want) set.add(c); else set.delete(c);
          self.className = Array.from(set).join(" ");
          return want;
        },
        contains(c){ return (self.className || "").split(/\s+/).includes(c); }
      };
    }
    set id(v){
      this._id = String(v || "");
      if(this._id) this.ownerDocument._byId.set(this._id, this);
    }
    get id(){ return this._id; }
    set innerHTML(v){
      this.childNodes.forEach(n => { n.parentNode = null; });
      this.childNodes = [];
      this._innerHTML = String(v === undefined || v === null ? "" : v);
      if(this._innerHTML) this.childNodes.push(new FakeText(this._innerHTML, this.ownerDocument));
    }
    get innerHTML(){ return this._innerHTML; }
    setAttribute(k, v){
      this._attrs[k] = String(v);
      if(k === "id") this.id = v;
      else if(k === "class") this.className = String(v);
      else if(k === "type") this.type = String(v);
      else if(k === "href") this.href = String(v);
    }
    getAttribute(k){
      if(k === "id") return this.id;
      if(k === "class") return this.className;
      return this._attrs[k] !== undefined ? this._attrs[k] : null;
    }
    removeAttribute(k){
      delete this._attrs[k];
      if(k === "href") this.href = "";
    }
    addEventListener(type, fn){
      if(!this._listeners[type]) this._listeners[type] = [];
      this._listeners[type].push(fn);
    }
    removeEventListener(type, fn){
      if(this._listeners[type]) this._listeners[type] = this._listeners[type].filter(x => x !== fn);
    }
    matches(selector){ return matchSelector(this, selector); }
    closest(selector){
      let n = this;
      while(n && n.nodeType === 1){
        if(n.matches(selector)) return n;
        n = n.parentNode;
      }
      return null;
    }
    querySelector(selector){ return this.querySelectorAll(selector)[0] || null; }
    querySelectorAll(selector){
      const out = [];
      const walk = (node) => {
        node.childNodes.forEach(ch => {
          if(ch.nodeType === 1){
            if(ch.matches(selector)) out.push(ch);
            walk(ch);
          }
        });
      };
      walk(this);
      return out;
    }
    focus(){}
    select(){}
    scrollIntoView(){}
    getBoundingClientRect(){ return { top:0, bottom:0, left:0, right:0, width:0, height:0 }; }
    contains(n){
      let p = n;
      while(p){ if(p === this) return true; p = p.parentNode; }
      return false;
    }
    trigger(type, ev){
      const list = this._listeners[type] || [];
      const event = Object.assign({ type, target: this, preventDefault(){}, stopPropagation(){}, cancelable: true }, ev || {});
      let out;
      list.forEach(fn => { out = fn.call(this, event); });
      return out;
    }
  }

  const doc = {
    nodeType: 9,
    title: "",
    hidden: false,
    visibilityState: "visible",
    _allCreated: allCreated,
    _byId: byId,
    _listeners: {},
    createElement(tag){
      const el = new FakeElement(tag, doc);
      allCreated.push(el);
      return el;
    },
    createTextNode(text){ return new FakeText(text, doc); },
    getElementById(id){
      const key = String(id);
      if(byId.has(key)) return byId.get(key);
      for(let i = allCreated.length - 1; i >= 0; i--){
        if(allCreated[i].id === key) return allCreated[i];
      }
      const el = new FakeElement("div", doc);
      el.id = key;
      allCreated.push(el);
      return el;
    },
    querySelectorAll(selector){
      const seen = new Set();
      const out = [];
      const consider = (el) => {
        if(!el || el.nodeType !== 1 || seen.has(el)) return;
        seen.add(el);
        if(matchSelector(el, selector)) out.push(el);
      };
      byId.forEach(consider);
      allCreated.forEach(consider);
      if(doc.documentElement) consider(doc.documentElement);
      if(doc.body) consider(doc.body);
      return out;
    },
    querySelector(selector){ return doc.querySelectorAll(selector)[0] || null; },
    addEventListener(type, fn){
      if(!doc._listeners[type]) doc._listeners[type] = [];
      doc._listeners[type].push(fn);
    },
    removeEventListener(type, fn){
      if(doc._listeners[type]) doc._listeners[type] = doc._listeners[type].filter(x => x !== fn);
    },
    dispatch(type, ev){
      const list = doc._listeners[type] || [];
      const event = Object.assign({ type, preventDefault(){}, stopPropagation(){}, cancelable: true }, ev || {});
      list.forEach(fn => fn.call(doc, event));
    }
  };
  doc.documentElement = new FakeElement("html", doc);
  doc.body = new FakeElement("body", doc);
  allCreated.push(doc.documentElement, doc.body);
  return doc;
}

function createSandbox(opts = {}){
  const doc = createFakeDocument();
  const storage = createLocalStorage();
  const historyCalls = [];
  const sandbox = {
    console,
    document: doc,
    localStorage: storage,
    location: {
      href: "https://example.test/index.html",
      origin: "https://example.test",
      pathname: "/index.html",
      search: "",
      hash: opts.hash || ""
    },
    history: {
      replaceState(state, title, url){
        historyCalls.push(String(url || ""));
        if(url !== undefined && url !== null){
          const s = String(url);
          const hi = s.indexOf("#");
          sandbox.location.hash = hi >= 0 ? s.slice(hi) : "";
        }
      },
      _calls: historyCalls
    },
    navigator: {
      onLine: opts.onLine === true,
      language: "zh-CN",
      clipboard: null
    },
    innerHeight: 800,
    innerWidth: 390,
    scrollY: 0,
    scrollX: 0,
    scrollTo(){},
    scrollBy(){},
    alert(){},
    confirm: opts.confirm || (() => true),
    setTimeout(fn, ms){
      const t = setTimeout(() => {
        try { fn(); } catch (e) {}
      }, Math.min(Math.max(0, Number(ms) || 0), 1000));
      if(t && typeof t.unref === "function") t.unref();
      return t;
    },
    clearTimeout(t){ clearTimeout(t); },
    setInterval(){ return 1; },
    clearInterval(){},
    requestAnimationFrame(){ return 0; },
    cancelAnimationFrame(){},
    fetch: opts.fetch || (() => Promise.reject(new Error("fetch not available in test"))),
    URL,
    URLSearchParams,
    TextDecoder,
    TextEncoder,
    crypto: {
      getRandomValues(arr){
        for(let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
        return arr;
      }
    },
    visualViewport: {
      height: 800,
      width: 390,
      offsetTop: 0,
      offsetLeft: 0,
      addEventListener(){},
      removeEventListener(){}
    }
  };
  sandbox._listeners = {};
  sandbox.addEventListener = function(type, fn){
    if(!this._listeners[type]) this._listeners[type] = [];
    this._listeners[type].push(fn);
  };
  sandbox.removeEventListener = function(type, fn){
    if(this._listeners[type]) this._listeners[type] = this._listeners[type].filter(x => x !== fn);
  };
  sandbox.dispatch = function(type, ev){
    const list = this._listeners[type] || [];
    const event = Object.assign({ type, preventDefault(){}, stopPropagation(){}, cancelable: true }, ev || {});
    list.forEach(fn => fn.call(sandbox, event));
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.top = sandbox;
  sandbox.parent = sandbox;

  const context = vm.createContext(sandbox);
  vm.runInContext(readRoot("js/country-presets.js"), context, { filename: "js/country-presets.js" });
  vm.runInContext(readRoot("js/trip-store.js"), context, { filename: "js/trip-store.js" });
  vm.runInContext(readRoot("js/trip-editors.js"), context, { filename: "js/trip-editors.js" });
  const html = readRoot("index.html");
  const m = html.match(/<script>\s*\n?([\s\S]*?)<\/script>/);
  if(!m) throw new Error("inline script not found in index.html");
  vm.runInContext(m[1], context, { filename: "index-inline.js" });
  sandbox.__historyCalls = historyCalls;
  return sandbox;
}

function makeResponse(status, body, extraHeaders = {}){
  const headers = {
    get(name){
      const key = Object.keys(extraHeaders).find(k => k.toLowerCase() === String(name).toLowerCase());
      return key ? extraHeaders[key] : null;
    }
  };
  return {
    ok: status >= 200 && status < 300,
    status,
    headers,
    async json(){ return body; },
    async text(){ return typeof body === "string" ? body : JSON.stringify(body); },
    clone(){ return makeResponse(status, body, extraHeaders); }
  };
}

function createFakeServer(initialRows = {}){
  const rows = new Map(Object.entries(initialRows));
  const calls = [];
  let hook = null;
  async function fetchImpl(url, opts = {}){
    const u = new URL(String(url));
    const method = String(opts.method || "GET").toUpperCase();
    const roomParam = u.searchParams.get("room_id") || "";
    const roomId = roomParam.startsWith("eq.") ? decodeURIComponent(roomParam.slice(3)) : null;
    let body = null;
    try { body = opts.body ? JSON.parse(opts.body) : null; } catch (e) { body = null; }
    const bodyRoomId = (Array.isArray(body) && body[0] && body[0].room_id) ? String(body[0].room_id) : null;
    const info = {
      url: String(url), method, roomId: roomId || bodyRoomId, body,
      headers: opts.headers || {},
      searchParams: u.searchParams,
      opts
    };
    calls.push(info);
    if(hook){
      const hooked = await hook(info);
      if(hooked) return hooked;
    }
    if(method === "GET"){
      const row = roomId ? rows.get(roomId) : null;
      return makeResponse(200, row ? [row] : [], { date: new Date().toUTCString() });
    }
    if(method === "POST"){
      const arr = Array.isArray(body) ? body : [body];
      const r = arr[0] || {};
      const existing = rows.get(r.room_id);
      if(u.searchParams.get("on_conflict")){
        rows.set(r.room_id, { room_id: r.room_id, payload: r.payload, updated_at: r.updated_at });
        return makeResponse(201, null, { date: new Date().toUTCString() });
      }
      if(existing){
        return makeResponse(409, { code: "23505", message: "duplicate key" }, { date: new Date().toUTCString() });
      }
      rows.set(r.room_id, { room_id: r.room_id, payload: r.payload, updated_at: r.updated_at });
      return makeResponse(201, null, { date: new Date().toUTCString() });
    }
    if(method === "PATCH"){
      /* PostgREST PATCH rejects JSON arrays with HTTP 400 (PGRST102) */
      if(Array.isArray(body)){
        return makeResponse(400, { code: "PGRST102", message: "Expected a single JSON object, not an array" }, { date: new Date().toUTCString() });
      }
      const updatedEq = u.searchParams.get("updated_at") || "";
      const prev = updatedEq.startsWith("eq.") ? decodeURIComponent(updatedEq.slice(3)) : null;
      const r = body || {};
      const existing = rows.get(roomId);
      if(!existing || (prev && existing.updated_at !== prev)){
        return makeResponse(200, [], { date: new Date().toUTCString() });
      }
      existing.payload = r.payload;
      existing.updated_at = r.updated_at;
      return makeResponse(200, [existing], { date: new Date().toUTCString() });
    }
    return makeResponse(404, {}, { date: new Date().toUTCString() });
  }
  fetchImpl.rows = rows;
  fetchImpl.calls = calls;
  fetchImpl.setHook = (fn) => { hook = fn; };
  return fetchImpl;
}

function tick(ms = 15){
  return new Promise(resolve => setTimeout(resolve, ms));
}

/* ==================== 1. Cross-trip switch & in-flight sync isolation ==================== */
test("1. cross-trip switch isolates in-flight cloud sync and backfills dirty non-active trips", async () => {
  const server = createFakeServer();
  const app = createSandbox({ onLine: false, fetch: server });
  const Store = app.TripStore;
  const tripB = Store.createTripFromForm({
    title: "曼谷行", country: "TH", city: "曼谷", currency: "THB", currencySymbol: "฿",
    defaultRate: 4.7, startDate: "2027-03-01", endDate: "2027-03-03", travelers: ["我", "她"]
  });
  const tripC = Store.createTripFromForm({
    title: "首尔行", country: "KR", city: "首尔", currency: "KRW", currencySymbol: "₩",
    defaultRate: 195, startDate: "2027-05-01", endDate: "2027-05-02", travelers: ["我", "她"]
  });
  const keysA = Store.storageKeysForTrip(Store.DEFAULT_TRIP_ID);
  const keysB = Store.storageKeysForTrip(tripB.meta.id);
  const keysC = Store.storageKeysForTrip(tripC.meta.id);

  /* Mark trip C as an offline dirty non-active trip */
  const metaC = {
    ts: { plan: 555, done: 0, meal: 0, pack: 0, exp: 0, tax: 0, content: 0 },
    keyTs: { done:{}, meal:{}, pack:{} },
    planMeta: { dayMapTs:0, dayTs:{}, customTs:{}, deletedCustom:{} },
    deleted: { exp:{}, tax:{} },
    contentSubTs: { days:0, hotels:0, flights:0, packGroups:0, phrases:0, tips:0, xpBudget:0 },
    hydrated: true,
    dirty: true
  };
  app.localStorage.setItem(keysC.syncMeta, JSON.stringify(metaC));
  app.localStorage.setItem("jp_trip_sync_room_v1", "test-room-1234");

  /* Remote row for trip A with a done item; delay its GET to simulate in-flight race */
  const remoteA = {
    v: 3,
    plan: { ts: 10, data: { dayMap: app.TripStore.loadTripDoc(Store.DEFAULT_TRIP_ID)?.days?.map(d => d.id) || ["d1","d2","d3","d4","d5","d6","d7","d8","d9"], days: {} }, planMeta: { dayMapTs:0, dayTs:{}, customTs:{}, deletedCustom:{} } },
    done: { ts: 100, data: { d1_0: 1 }, keyTs: { d1_0: 100 } },
    meal: { ts: 0, data: {}, keyTs: {} },
    pack: { ts: 0, data: {}, keyTs: {} },
    exp: { ts: 0, items: [], deleted: {} },
    tax: { ts: 0, items: [], deleted: {} },
    content: { ts: 0, data: null }
  };
  server.rows.set("test-room-1234", { room_id: "test-room-1234", payload: remoteA, updated_at: "2026-01-01T00:00:00.000Z" });

  let releaseGate;
  const gate = new Promise(resolve => { releaseGate = resolve; });
  let gated = false;
  server.setHook(async (info) => {
    if(info.method === "GET" && info.roomId === "test-room-1234" && !gated){
      gated = true;
      await gate;
    }
    return null;
  });

  app.navigator.onLine = true;

  /* markCatalogDirty must only flag dirty, never trigger sync for the old trip by itself */
  const callsBeforeMark = server.calls.length;
  app.TripApp.markCatalogDirty();
  await tick(30);
  assert.equal(server.calls.length, callsBeforeMark, "markCatalogDirty must not trigger cloudSyncNow by itself");

  const inFlight = app.cloudSyncNow(false);
  await tick(30);
  assert.equal(gated, true, "trip A pull should be in flight");

  /* Switch to trip B while trip A's merge callback is still pending */
  app.TripApp.switchTrip(tripB.meta.id);
  assert.equal(app.ACTIVE_TRIP.id, tripB.meta.id);
  assert.equal(app.localStorage.getItem("jp_active_trip_v1"), tripB.meta.id);

  releaseGate();
  await inFlight;
  /* Switching while a sync was in flight queues a follow-up sync for the new active trip */
  await tick(450);

  /* Trip A's remote merge must land on trip A keys, never trip B keys */
  const doneA = JSON.parse(app.localStorage.getItem(keysA.done) || "{}");
  const doneB = JSON.parse(app.localStorage.getItem(keysB.done) || "{}");
  assert.equal(doneA.d1_0, 1, "remote A done item merged into trip A storage");
  assert.equal(doneB.d1_0, undefined, "trip B storage must not be polluted by trip A async callback");

  /* Dirty non-active trip C must be backfilled to <room>::trip::<id> */
  const roomC = "test-room-1234::trip::" + tripC.meta.id;
  assert.ok(server.rows.has(roomC), "dirty non-active trip C should be backfilled to its own cloud room");
  assert.ok(server.calls.some(c => c.roomId === roomC && (c.method === "POST" || c.method === "PATCH")), "backfill write request for C");

  /* Requests for trip payloads used room-scoped ids */
  const tripGetRooms = server.calls.filter(c => c.method === "GET" && c.roomId && c.roomId.startsWith("test-room-1234")).map(c => c.roomId);
  assert.ok(tripGetRooms.includes("test-room-1234"), "trip A GET used default room id");
  assert.ok(tripGetRooms.includes("test-room-1234::trip::" + tripB.meta.id), "trip B GET used trip-scoped room id");
});

/* ==================== 2. Monotonic clock, sub-domain merge, unhydrated guard ==================== */
test("2a. monotonic logical timestamp prevents slow-clock rollback", () => {
  const app = createSandbox({ onLine: false });
  const prev = Date.now() + 650000;
  assert.ok(app.nextSyncTs(prev) >= prev + 1, "nextSyncTs must always exceed previous ts");
  const futureMeta = {
    ts: { plan:0, done:0, meal:0, pack:0, exp:0, tax:0, content: prev },
    keyTs: { done:{}, meal:{}, pack:{} },
    planMeta: { dayMapTs:0, dayTs:{}, customTs:{}, deletedCustom:{} },
    deleted: { exp:{}, tax:{} },
    contentSubTs: { days: prev, hotels:0, flights:0, packGroups:0, phrases:0, tips:0, xpBudget:0 },
    hydrated: true,
    dirty: false
  };
  app.localStorage.setItem("jp_trip_sync_meta_v1", JSON.stringify(futureMeta));
  app.cloudMarkDirty("content", null, { domains: ["days"] });
  const m1 = JSON.parse(app.localStorage.getItem("jp_trip_sync_meta_v1"));
  assert.ok(m1.ts.content > prev, "content section ts must be greater than prior future ts");
  assert.ok(m1.contentSubTs.days > prev, "sub-domain ts must be greater than prior future ts");
  app.cloudMarkDirty("content", null, { domains: ["days"] });
  const m2 = JSON.parse(app.localStorage.getItem("jp_trip_sync_meta_v1"));
  assert.ok(m2.ts.content > m1.ts.content, "consecutive dirty writes must keep increasing");
  assert.ok(m2.contentSubTs.days > m1.contentSubTs.days, "consecutive domain writes must keep increasing");
});

test("2b. content sub-domain merge keeps local day edits and applies remote hotel edits", async () => {
  const server = createFakeServer();
  const app = createSandbox({ onLine: false, fetch: server });
  const Store = app.TripStore;
  const room = "subroom-1234";
  app.localStorage.setItem("jp_trip_sync_room_v1", room);

  /* Local edit only in days domain */
  const doc = app.TripApp.getEditableActiveDoc();
  doc.days[0].city = "本地日程·札幌雪祭";
  app.TripApp.commitActiveDoc(doc);
  assert.equal(Store.loadTripDoc(Store.DEFAULT_TRIP_ID).days[0].city, "本地日程·札幌雪祭");

  /* Remote row: very new hotels domain, stale days domain */
  const remoteHotelsTs = Date.now() + 5000000;
  const remoteContent = {
    ts: remoteHotelsTs,
    subTs: { days: 100, hotels: remoteHotelsTs, flights: 0, packGroups: 0, phrases: 0, tips: 0, xpBudget: 0 },
    data: {
      days: [{ id: "d1", nav: "D1", date: "1.16", wk: "周六", city: "云端旧日程", blocks: [], warns: [] }],
      tripDates: ["2027-01-16"],
      hotels: { "云端酒店": { jp: "クラウドホテル", cn: "云端酒店", addr: "東京", tel: "", sub: "", mapQ: "云端酒店" } },
      hotelMeta: [{ stay: "云端酒店", days: "1 晚" }],
      flights: [], packGroups: [], phrases: [], tips: [], budgetSummary: [], xpBudget: {}
    }
  };
  server.rows.set(room, {
    room_id: room,
    updated_at: "2026-01-02T00:00:00.000Z",
    payload: {
      v: 4,
      plan: { ts: 1, data: { dayMap: doc.days.map(d => d.id), days: {} }, planMeta: { dayMapTs:0, dayTs:{}, customTs:{}, deletedCustom:{} } },
      done: { ts: 0, data: {}, keyTs: {} },
      meal: { ts: 0, data: {}, keyTs: {} },
      pack: { ts: 0, data: {}, keyTs: {} },
      exp: { ts: 0, items: [], deleted: {} },
      tax: { ts: 0, items: [], deleted: {} },
      content: remoteContent
    }
  });

  app.navigator.onLine = true;
  await app.cloudSyncNow(true);

  const mergedDoc = Store.loadTripDoc(Store.DEFAULT_TRIP_ID);
  assert.equal(mergedDoc.days[0].city, "本地日程·札幌雪祭", "local days change must survive remote stale days domain");
  assert.ok(mergedDoc.hotels["云端酒店"], "remote hotels domain must be merged in");
  assert.equal(mergedDoc.hotels["云端酒店"].jp, "クラウドホテル");

  /* Pushed payload PATCH must use optimistic updated_at filter and keep per-domain timestamps */
  const patchCall = server.calls.find(c => c.method === "PATCH" && c.roomId === room);
  assert.ok(patchCall, "existing row update must use PATCH");
  assert.ok(patchCall.url.includes("updated_at=eq." + encodeURIComponent("2026-01-02T00:00:00.000Z")), "PATCH must carry optimistic updated_at filter");
  assert.equal(String(patchCall.headers.Prefer || "").includes("return=representation"), true, "PATCH must ask return=representation");
  assert.equal(Array.isArray(patchCall.body), false, "PATCH body must be a single object, not an array");
  assert.equal(patchCall.body.payload.content.subTs.hotels, remoteHotelsTs);
  assert.ok(patchCall.body.payload.content.subTs.days > 100, "local days timestamp should be retained and pushed");
  assert.equal(patchCall.body.payload.content.data.days[0].city, "本地日程·札幌雪祭");
});

test("2c. unhydrated 1-day shell never overwrites non-empty cloud content", async () => {
  const server = createFakeServer();
  const app = createSandbox({ onLine: false, fetch: server });
  const Store = app.TripStore;
  const created = Store.createTripFromForm({
    title: "大阪行", country: "JP", city: "大阪", currency: "JPY", currencySymbol: "円",
    defaultRate: 24.1, startDate: "2027-04-01", endDate: "2027-04-03", travelers: ["我", "她"]
  });
  const tripId = created.meta.id;
  app.localStorage.removeItem("jp_trip_doc_" + tripId);
  app.localStorage.setItem("jp_trip_sync_room_v1", "unhyd-1234");
  app.TripApp.switchTrip(tripId);
  assert.equal(app.DAYS.length, 1, "non-default trip without local doc falls back to 1-day shell");
  const shellDoc = app.TripApp.getResolvedDocForTrip(tripId);
  assert.equal(shellDoc._unhydrated, true);

  const roomId = "unhyd-1234::trip::" + tripId;
  server.rows.set(roomId, {
    room_id: roomId,
    updated_at: "2026-01-03T00:00:00.000Z",
    payload: {
      v: 4,
      plan: { ts: 1, data: { dayMap: ["d1"], days: {} }, planMeta: { dayMapTs:0, dayTs:{}, customTs:{}, deletedCustom:{} } },
      done: { ts: 0, data: {}, keyTs: {} },
      meal: { ts: 0, data: {}, keyTs: {} },
      pack: { ts: 0, data: {}, keyTs: {} },
      exp: { ts: 0, items: [], deleted: {} },
      tax: { ts: 0, items: [], deleted: {} },
      content: {
        ts: 123456,
        subTs: { days: 123456, hotels: 123456, flights: 123456, packGroups: 123456, phrases: 123456, tips: 123456, xpBudget: 123456 },
        data: {
          days: [{ id: "d1", nav: "D1", date: "4.1", iso: "2027-04-01", wk: "周四", city: "云端大阪城", blocks: [], warns: [] }],
          tripDates: ["2027-04-01"],
          hotels: {}, hotelMeta: [], flights: [], packGroups: [], phrases: [], tips: [], budgetSummary: [], xpBudget: {}
        }
      }
    }
  });

  app.navigator.onLine = true;
  await app.cloudSyncNow(true);

  const saved = Store.loadTripDoc(tripId);
  assert.equal(saved.days[0].city, "云端大阪城", "cloud content must hydrate the local doc");
  assert.equal(saved._unhydrated, undefined, "unhydrated marker must be cleared after hydration");
  const pushed = server.calls.find(c => (c.method === "PATCH" || c.method === "POST") && c.body && c.body[0] && c.body[0].room_id === roomId);
  if(pushed){
    const cdata = pushed.body[0].payload.content && pushed.body[0].payload.content.data;
    if(cdata && cdata.days){
      assert.notEqual(cdata.days[0].city, created.doc.days[0].city, "unhydrated shell must not be uploaded over cloud");
    }
  }
});

test("2d. pristine default Japan seed is never emptied on first sync with only a ledger entry", async () => {
  const server = createFakeServer();
  const app = createSandbox({ onLine: false, fetch: server });
  const Store = app.TripStore;
  const room = "p0-1-room";
  app.localStorage.setItem("jp_trip_sync_room_v1", room);
  assert.equal(app.localStorage.getItem("jp_trip_doc_" + Store.DEFAULT_TRIP_ID), null, "precondition: no persisted default doc yet");
  assert.equal(app.DAYS[0].blocks.length, 3, "precondition: built-in seed day has 3 blocks");
  const hotelCount = Object.keys(app.HOTEL_CARDS).length;
  const flightCount = app.FLIGHTS.length;
  const tipCount = app.TIPS.length;
  const packCount = app.PACK_GROUPS.length;
  const phraseCount = app.PHRASES.length;

  app.xpAdd("d1", "餐饮", 500, "JPY", "首笔记账", "me", "aa");
  app.navigator.onLine = true;
  await app.cloudSyncNow(true);

  assert.equal(app.DAYS[0].blocks.length, 3, "built-in seed day blocks preserved after sync");
  assert.equal(Object.keys(app.HOTEL_CARDS).length, hotelCount, "hotels preserved");
  assert.equal(app.FLIGHTS.length, flightCount, "flights preserved");
  assert.equal(app.TIPS.length, tipCount, "tips preserved");
  assert.equal(app.PACK_GROUPS.length, packCount, "pack groups preserved");
  assert.equal(app.PHRASES.length, phraseCount, "phrases preserved");
  assert.equal(app.localStorage.getItem("jp_trip_doc_" + Store.DEFAULT_TRIP_ID), null, "no empty shell doc written to localStorage");
});

test("2e. unhydrated shell with empty cloud never uploads a 1-day shell nor sets hydrated", async () => {
  const server = createFakeServer();
  const app = createSandbox({ onLine: false, fetch: server });
  const Store = app.TripStore;
  const created = Store.createTripFromForm({
    title: "名古屋行", country: "JP", city: "名古屋", currency: "JPY", currencySymbol: "円",
    defaultRate: 24.1, startDate: "2027-04-01", endDate: "2027-04-02", travelers: ["我", "她"]
  });
  const tripId = created.meta.id;
  const keys = Store.storageKeysForTrip(tripId);
  app.localStorage.removeItem("jp_trip_doc_" + tripId);
  app.localStorage.setItem("jp_trip_sync_room_v1", "unhyd-empty");
  app.TripApp.switchTrip(tripId);
  assert.equal(app.DAYS.length, 1, "shell is 1-day");
  assert.equal(app.TripApp.getResolvedDocForTrip(tripId)._unhydrated, true);

  app.xpAdd("d1", "餐饮", 100, "JPY", "设备B记账", "me", "aa");
  app.navigator.onLine = true;
  await app.cloudSyncNow(true);

  const roomId = "unhyd-empty::trip::" + tripId;
  const pushed = server.calls.find(c => (c.method === "POST" || c.method === "PATCH") && c.roomId === roomId);
  assert.ok(pushed, "expense should still be pushed even without real content");
  const payload = Array.isArray(pushed.body) ? pushed.body[0].payload : pushed.body.payload;
  assert.equal(payload.content && payload.content.data, null, "content.data must stay null (no 1-day shell upload)");
  assert.equal(payload.content && payload.content.ts, 0, "content.ts must stay 0 (no shell)");
  const meta = app.cloudLoadMetaByKey(keys.syncMeta);
  assert.equal(meta.hydrated, false, "meta.hydrated must remain false without real content");
});

test("2f. background flush is reentry-safe: hidden+pagehide fire exactly one keepalive sync", async () => {
  const server = createFakeServer();
  const app = createSandbox({ onLine: true, fetch: server });
  const room = "bg-flush-room";
  app.localStorage.setItem("jp_trip_sync_room_v1", room);
  const meta = app.cloudLoadMeta();
  meta.dirty = true;
  app.cloudSaveMeta(meta);

  app.document.hidden = true;
  app.document.dispatch("visibilitychange");
  app.dispatch("pagehide");

  await tick(600);

  const catRoomId = room + "::__trips__";
  const catalogGets = server.calls.filter(c => c.method === "GET" && c.roomId === catRoomId);
  assert.equal(catalogGets.length, 1, "back-to-back hidden+pagehide must produce only one catalog pull (no follow-up sync)");
  assert.equal(catalogGets[0].opts.keepalive, true, "background flush must be keepalive");
  const nonKeepaliveGets = server.calls.filter(c => c.method === "GET" && c.roomId === catRoomId && (!c.opts || c.opts.keepalive !== true));
  assert.equal(nonKeepaliveGets.length, 0, "no non-keepalive background request");
});

test("2g. single default trip catalog edit (archive) still syncs to <room>::__trips__", async () => {
  const server = createFakeServer();
  const app = createSandbox({ onLine: false, fetch: server });
  const Store = app.TripStore;
  const room = "catalog-room";
  app.localStorage.setItem("jp_trip_sync_room_v1", room);
  Store.updateTripMeta(Store.DEFAULT_TRIP_ID, { archived: true });
  app.TripApp.markCatalogDirty();
  app.navigator.onLine = true;
  await app.cloudSyncNow(true);

  const catRoomId = room + "::__trips__";
  const write = server.calls.find(c => c.method === "POST" && c.roomId === catRoomId);
  assert.ok(write, "single default trip catalog change must upload <room>::__trips__");
  assert.equal(write.body[0].payload.trips.some(t => t.id === Store.DEFAULT_TRIP_ID && t.archived === true), true, "archived flag persisted in catalog row");
  assert.ok(server.rows.has(catRoomId), "catalog row persisted on server");
});

/* ==================== 3. XSS whitelist sanitizer ==================== */
test("3. appendSafeRichText only keeps attribute-less <b> and <br>, all other markup becomes text", () => {
  const app = createSandbox({ onLine: false });
  const box = app.document.createElement("div");
  app.appendSafeRichText(box, '<b>安全加粗</b><br><img src=x onerror=alert(1)><script>alert(2)</script><b onclick="evil()">带属性</b>');
  const els = box.childNodes.filter(n => n.nodeType === 1);
  assert.equal(els.some(e => e.tagName === "IMG" || e.tagName === "SCRIPT"), false, "no img/script elements may be created");
  assert.equal(els.some(e => e.tagName === "B" && Object.keys(e._attrs).length > 0), false, "no attribute-bearing element may be created");
  assert.equal(els[0].tagName, "B");
  assert.equal(els[0].textContent, "安全加粗");
  assert.equal(els[1].tagName, "BR");
  const literal = box.textContent;
  assert.ok(literal.includes("<img src=x onerror=alert(1)>"), "dangerous img tag must be literal text");
  assert.ok(literal.includes("<script>alert(2)</script>"), "script tag must be literal text");
  assert.ok(literal.includes('<b onclick="evil()">带属性</b>'), "attribute-bearing b tag must be literal text");

  const plain = app.document.createElement("p");
  app.appendSafeRichText(plain, "A &amp; B &lt;tag&gt;");
  assert.equal(plain.textContent, "A & B <tag>");
});

/* ==================== 4. Malformed JSON import, normalization & fallback ==================== */
test("4. malformed JSON import normalizes schema and broken trip fallback never bricks app", () => {
  const app = createSandbox({ onLine: false });
  const Store = app.TripStore;
  const imported = Store.importTripBundle(JSON.stringify({
    meta: { title: "残缺行程", country: "JP" },
    doc: {
      days: [{ id: "x", city: 123, blocks: "oops", warns: "not-array" }],
      hotels: null,
      flights: "bad",
      packGroups: [{ title: "分组", items: "oops" }],
      phrases: [{ g: "短句", items: [["ありがとう", "a", "谢谢", "Thanks"]] }],
      tips: "bad",
      xpBudget: null
    }
  }));
  assert.ok(imported.meta.id);
  assert.ok(Array.isArray(imported.doc.days) && imported.doc.days.length >= 1);
  assert.equal(typeof imported.doc.days[0].city, "string");
  assert.ok(Array.isArray(imported.doc.days[0].blocks));
  assert.ok(Array.isArray(imported.doc.days[0].warns));
  assert.ok(Array.isArray(imported.doc.flights));
  assert.ok(Array.isArray(imported.doc.packGroups));
  assert.ok(Array.isArray(imported.doc.phrases));
  assert.ok(Array.isArray(imported.doc.tips));
  assert.ok(imported.doc.xpBudget && typeof imported.doc.xpBudget === "object");
  assert.equal(imported.doc.hotels && typeof imported.doc.hotels, "object");

  assert.throws(() => Store.importTripBundle("{bad json"), /./);
  assert.throws(() => Store.importTripBundle(JSON.stringify({ meta: { title: "no doc" } })), /无效/);

  /* Corrupt local default doc must be normalized on read, not white-screen */
  app.localStorage.setItem("jp_trip_doc_" + Store.DEFAULT_TRIP_ID, JSON.stringify({ days: "corrupt", hotels: 5, flights: 9 }));
  app.TripApp.reloadActiveTrip();
  assert.ok(Array.isArray(app.DAYS) && app.DAYS.length > 0);
  assert.equal(typeof app.DAYS[0].city, "string");

  /* Exception during core render falls back to DEFAULT_TRIP_ID and persists it */
  const broken = Store.createTripFromForm({
    title: "会崩的行程", country: "TH", city: "曼谷", currency: "THB", currencySymbol: "฿",
    defaultRate: 4.7, startDate: "2027-06-01", endDate: "2027-06-02", travelers: ["我", "她"]
  });
  const toasts = [];
  app.showToast = (msg) => { toasts.push(String(msg)); };
  const origRenderDays = app.renderDays;
  let thrownOnce = false;
  app.renderDays = function(){
    if(!thrownOnce && app.ACTIVE_TRIP && app.ACTIVE_TRIP.id === broken.meta.id){
      thrownOnce = true;
      throw new Error("boom render");
    }
    return origRenderDays.apply(this, arguments);
  };
  app.TripApp.switchTrip(broken.meta.id);
  assert.equal(thrownOnce, true);
  assert.equal(app.ACTIVE_TRIP.id, Store.DEFAULT_TRIP_ID, "failed trip must fall back to default Japan trip");
  assert.equal(app.localStorage.getItem("jp_active_trip_v1"), Store.DEFAULT_TRIP_ID);
  assert.ok(toasts.some(t => t.includes("回退")), "fallback toast should be shown");
  app.renderDays = origRenderDays;
});

/* ==================== 5. CRUD delete stop/day alignment, r.place, multi-leg flights ==================== */
test("5a. deleting a stop shifts done/meal/plan/order indices without dropping user order", () => {
  const app = createSandbox({ onLine: false });
  const Store = app.TripStore;
  const days = Store.loadTripDoc(Store.DEFAULT_TRIP_ID)?.days || app.TripApp.getResolvedDocForTrip(Store.DEFAULT_TRIP_ID).days;
  const dayMap = days.map(d => d.id);
  app.localStorage.setItem("jp_trip_plan_v2", JSON.stringify({
    dayMap,
    days: { d1: { order: ["0", "1", "2"], skipped: { "2": 1 }, custom: {}, times: { "2": "10:00" } } }
  }));
  app.localStorage.setItem("jp_trip_done_v2", JSON.stringify({ d1_0: 11, d1_1: 22, d1_2: 33, d2_0: 44 }));
  app.localStorage.setItem("jp_trip_meal_pick_v1", JSON.stringify({ d1_1: 0, d1_2: 1 }));

  app.TripApp.shiftDayStateAfterDelete("d1", 1);

  const plan = JSON.parse(app.localStorage.getItem("jp_trip_plan_v2"));
  assert.deepEqual(plan.days.d1.order, ["0", "1"], "order keeps original relative positions and shifts later indices");
  assert.equal(plan.days.d1.skipped["2"], undefined);
  assert.equal(plan.days.d1.skipped["1"], 1);
  assert.equal(plan.days.d1.times["2"], undefined);
  assert.equal(plan.days.d1.times["1"], "10:00");
  const done = JSON.parse(app.localStorage.getItem("jp_trip_done_v2"));
  assert.equal(done.d1_0, 11);
  assert.equal(done.d1_1, 33, "old index 2 done value moved to index 1");
  assert.equal(done.d1_2, undefined, "stale highest index removed");
  assert.equal(done.d2_0, 44, "other days untouched");
  const meal = JSON.parse(app.localStorage.getItem("jp_trip_meal_pick_v1"));
  assert.equal(meal.d1_1, 1);
  assert.equal(meal.d1_2, undefined);
});

test("5b. deleting a day aligns remaining dates, meta bounds, flight indices and merges orphan bills", () => {
  const app = createSandbox({ onLine: false });
  const Store = app.TripStore;
  const doc = app.TripApp.getEditableActiveDoc();
  doc.days[1].iso = "2027-01-17";
  doc.days[1].date = "1.17";
  doc.flights.push({
    day: "D2 · 1.17", dayId: doc.days[1].id, dayIdx: 1, title: "被删日航班",
    legs: [{ depTime: "10:00", depCode: "AAA", arrTime: "11:00", arrCode: "BBB", flightNo: "X1", dur: "1h" }],
    footType: "info", footTag: "", foot: ""
  });
  doc.flights.push({
    day: "D3 · 1.18", dayId: doc.days[2].id, dayIdx: 2, title: "后移日航班",
    legs: [{ depTime: "12:00", depCode: "CCC", arrTime: "13:00", arrCode: "DDD", flightNo: "X2", dur: "1h" }],
    footType: "info", footTag: "", foot: ""
  });
  app.xpAdd("d2", "餐饮", 100, "JPY", "被删日账单", "me", "aa");
  app.xpAdd("d1", "交通", 200, "JPY", "保留日账单", "her", "aa");

  app.TripApp.handleDayDelete(doc, 1);

  assert.equal(doc.days.length, 8);
  assert.equal(doc.days[0].id, "d1");
  assert.equal(doc.days[0].date, "1.16");
  assert.equal(doc.days[1].id, "d3");
  assert.equal(doc.days[1].nav, "D2");
  assert.equal(doc.days[1].date, "1.18");
  assert.equal(doc.days[1].iso, "2027-01-18");
  assert.equal(doc.tripDates[1], "2027-01-18");
  assert.equal(doc.days[7].date, "1.24");

  const movedFlight = doc.flights.find(f => f.title === "后移日航班");
  assert.equal(movedFlight.dayIdx, 1, "flight dayIdx remapped to remaining day index");
  assert.ok(movedFlight.day.startsWith("D2"));
  assert.equal(doc.flights.some(f => f.title === "被删日航班"), false, "flight attached to deleted day removed");

  const exps = app.xpLoad();
  const movedBill = exps.find(e => e.note === "被删日账单");
  assert.equal(movedBill.day, "d1", "orphan bill merged into safe neighboring day");
  assert.equal(movedBill.origDate, "1.17");
  const keptBill = exps.find(e => e.note === "保留日账单");
  assert.equal(keptBill.day, "d1");
  app.renderExp();
  const expText = app.document.getElementById("explist").textContent;
  assert.equal(expText.includes("? · 餐饮"), false, "no '? · 餐饮' orphan label after day delete");
  assert.ok(expText.includes("原 1.17 账单已归并"));

  /* Meta start/end bounds follow remaining days */
  assert.equal(Store.getTripMeta(Store.DEFAULT_TRIP_ID).startDate, "2027-01-16");
  assert.equal(Store.getTripMeta(Store.DEFAULT_TRIP_ID).endDate, "2027-01-24");
  app.TripApp.handleDayDelete(doc, doc.days.length - 1);
  assert.equal(doc.days.length, 7);
  assert.equal(Store.getTripMeta(Store.DEFAULT_TRIP_ID).endDate, "2027-01-23");
});

test("5d. orphan bill migration bumps ts so a stale remote record cannot roll it back", () => {
  const app = createSandbox({ onLine: false });
  const doc = app.TripApp.getEditableActiveDoc();
  doc.days[1].iso = "2027-01-17";
  doc.days[1].date = "1.17";
  app.xpAdd("d2", "餐饮", 100, "JPY", "被删日账单", "me", "aa");
  const before = app.xpLoad().find(e => e.note === "被删日账单");
  const oldTs = before.ts;
  app.TripApp.handleDayDelete(doc, 1);

  const local = app.xpLoad().find(e => e.note === "被删日账单");
  assert.equal(local.day, "d1", "orphan bill moved to neighbor day");
  assert.equal(local.origDate, "1.17");
  assert.ok(local.ts > oldTs, "migrated bill must get a fresh ts");

  const remoteSec = {
    ts: oldTs,
    items: [{ id: before.id, day: "d2", cat: "餐饮", amt: 100, cur: "JPY", note: "被删日账单", payer: "me", split: "aa", ts: oldTs }],
    deleted: {}
  };
  const localSec = { ts: local.ts, items: app.xpLoad(), deleted: {} };
  const merged = app.cloudMergeItemLists(localSec, remoteSec, false);
  const winner = merged.items.find(e => e.id === before.id);
  assert.equal(winner.day, "d1", "stale remote record must not roll back the migrated day");
  assert.equal(winner.origDate, "1.17", "origDate preserved after merge");
});

test("5c. stop editor preserves r.place and flight editor supports multi-leg add/edit", () => {
  const app = createSandbox({ onLine: false });
  const Store = app.TripStore;

  /* --- stop editor r.place preservation --- */
  const doc = app.TripApp.getEditableActiveDoc();
  const idx = doc.days[0].blocks.length;
  doc.days[0].blocks.push({
    t: "10:00–11:00", type: "📍 游玩", tt: "测试导航站", d: "说明",
    _plain: true, list: { h: "班次", rows: [{ time: "10:00", body: "原班次说明", place: "京都站" }] }
  });
  app.TripApp.commitActiveDoc(doc);
  const beforeForms = app.document._allCreated.filter(el => el.tagName === "FORM").length;
  app.TripEditors.openStopEditor("d1", String(idx), false);
  const forms1 = app.document._allCreated.filter(el => el.tagName === "FORM");
  assert.ok(forms1.length > beforeForms);
  const stopForm = forms1[forms1.length - 1];
  const sublists = app.document._allCreated.filter(el => el.className === "crud-sublist");
  const transitBox = sublists.find(box => box.children.length && box.children[0]._refs && box.children[0]._refs.tm);
  assert.ok(transitBox, "transit rows box rendered with existing rows");
  const transitItem = transitBox.children[0];
  assert.equal(transitItem._refs.place, "京都站", "existing r.place must be preserved on the row");
  transitItem._refs.bd.value = "改后班次说明";
  stopForm._listeners.submit[0]({ preventDefault(){} });
  const saved = Store.loadTripDoc(Store.DEFAULT_TRIP_ID);
  const savedBlock = saved.days[0].blocks.find(b => b.tt === "测试导航站");
  assert.equal(savedBlock.list.rows[0].place, "京都站", "r.place preserved after saving stop editor");
  assert.equal(savedBlock.list.rows[0].body, "改后班次说明");

  /* --- flight editor multi-leg read/edit/add --- */
  app.TripEditors.openFlightEditor(0);
  const forms2 = app.document._allCreated.filter(el => el.tagName === "FORM");
  const flightForm = forms2[forms2.length - 1];
  const legsBox = app.document._allCreated.filter(el => el.className && /\blegs-box\b/.test(el.className)).pop();
  assert.ok(legsBox, "legs editor container rendered");
  assert.equal(legsBox.children.length, 3, "default D1 flight shows 2 legs + 1 transfer row");
  const transferItem = legsBox.children.find(ch => ch._refs && ch._refs.transfer);
  assert.ok(transferItem, "transfer row is editable/visible");
  const thirdLeg = legsBox.children[2];
  assert.equal(thirdLeg._refs.depCode.value, "HKG");
  assert.equal(thirdLeg._refs.arrCode.value, "CTS");
  thirdLeg._refs.arrTime.value = "18:10";
  thirdLeg._refs.flightNo.value = "CX999";
  const addLegBtn = app.document._allCreated.find(el => el.tagName === "BUTTON" && el.textContent.includes("添加一段航班"));
  assert.ok(addLegBtn, "dynamic add-leg button exists");
  addLegBtn.trigger("click");
  assert.equal(legsBox.children.length, 4, "new leg row appended dynamically");
  const newLeg = legsBox.children[3];
  newLeg._refs.depTime.value = "09:00";
  newLeg._refs.depCode.value = "CTS";
  newLeg._refs.arrTime.value = "10:00";
  newLeg._refs.arrCode.value = "HND";
  newLeg._refs.flightNo.value = "NH054";
  flightForm._listeners.submit[0]({ preventDefault(){} });
  const savedFlightDoc = Store.loadTripDoc(Store.DEFAULT_TRIP_ID);
  const flight = savedFlightDoc.flights[0];
  assert.equal(flight.legs.length, 4);
  assert.equal(flight.legs.filter(l => !l.transfer).length, 3);
  assert.ok(flight.legs.some(l => l.transfer && l.transfer.includes("行李直挂")));
  assert.equal(flight.legs[2].arrTime, "18:10");
  assert.equal(flight.legs[2].flightNo, "CX999");
  assert.equal(flight.legs[3].flightNo, "NH054");
});

/* ==================== 6. Two-person AA settlement & legacy compatibility ==================== */
test("6. AA net settlement handles splits and legacy shared/who=both bills", () => {
  const app = createSandbox({ onLine: false });
  const list = [
    { id: "a", cur: "CNY", amt: 100, payer: "me", split: "me" },
    { id: "b", cur: "CNY", amt: 80, payer: "her", split: "aa" },
    { id: "c", cur: "CNY", amt: 60, payer: "shared", split: "aa" },
    { id: "d", cur: "CNY", amt: 40, who: "both" }
  ];
  const aa = app.expAaNet(list);
  assert.equal(aa.net, -40, "me paid 150 vs owed 190 => I should transfer 40 to her");
  assert.ok(aa.text.includes("我应转给她"));
  assert.ok(aa.text.includes("40"));
  assert.equal(Math.round(aa.mePaid), 150);
  assert.equal(Math.round(aa.herPaid), 130);

  const even = app.expAaNet([
    { id: "e1", cur: "CNY", amt: 100, payer: "me", split: "aa" },
    { id: "e2", cur: "CNY", amt: 100, payer: "her", split: "aa" }
  ]);
  assert.equal(even.net, 0);
  assert.equal(even.text, "双人账目已平 ✓");

  const sheOwes = app.expAaNet([{ id: "f", cur: "CNY", amt: 100, payer: "me", split: "aa" }]);
  assert.equal(sheOwes.net, 50);
  assert.ok(sheOwes.text.includes("她应转给我"));

  /* renderExp wires the settlement text into the stats area */
  app.localStorage.setItem("jp_trip_expenses_v1", JSON.stringify([{ id: "g", day: "d1", cat: "餐饮", amt: 1000, cur: "JPY", payer: "me", split: "aa", ts: 1 }]));
  app.renderExp();
  const statsText = app.document.getElementById("expstats").textContent;
  assert.ok(statsText.includes("AA 结清"), "settlement card rendered in expense stats");
});

/* ==================== 7. Maps dictionary restricted to default Japan trip ==================== */
test("7. map dictionary is strict to isDefaultJapan, generic nav fallback, Apple multi-waypoints & URL fallback", () => {
  const app = createSandbox({ onLine: false });
  assert.ok(app.matchAll("旭川站").length > 0, "default Japan trip uses built-in Hokkaido dictionary");

  const osaka = app.TripStore.createTripFromForm({
    title: "大阪京都行", country: "JP", city: "大阪", currency: "JPY", currencySymbol: "円",
    defaultRate: 24.1, startDate: "2027-04-01", endDate: "2027-04-03", travelers: ["我", "她"]
  });
  app.TripApp.switchTrip(osaka.meta.id);
  assert.equal(app.tripCur().isDefaultJapan, false);
  assert.equal(app.matchAll("旭川站").length, 0, "self-created Japan trip must not use Hokkaido/Tokyo dictionary");
  const station = app.mapItems({ tt: "京都站", type: "🚆 交通" }, "京都");
  assert.equal(station.length, 1);
  assert.ok(String(station[0].q).includes("京都站"));

  const urlDoc = app.TripApp.getEditableActiveDoc();
  urlDoc.days[0].blocks = [
    { t: "10:00–12:00", type: "📍 游玩", tt: "环球影城", map: "https://maps.google.com/?q=usj", d: "", warns: [] }
  ];
  app.TripApp.commitActiveDoc(urlDoc);
  app.MAP_PROVIDER = "apple";
  const stops = app.planRouteStops(app.DAYS[0], app.planLoad());
  assert.ok(stops.some(s => s.includes("环球影城") && s.includes("大阪")), "URL map falls back to stop title + city in day route");
  assert.equal(stops.some(s => /^https?:\/\//i.test(s)), false);

  app.MAP_PROVIDER = "apple";
  const appleRoute = app.dayRouteHref(["环球影城 大阪", "大阪站", "京都站"], "transit");
  assert.ok(appleRoute.startsWith("https://maps.apple.com/?saddr="));
  assert.equal((appleRoute.match(/&daddr=/g) || []).length, 2, "Apple all-day route chains all intermediate waypoints");

  /* default trip _plain stop uses title + city fallback, not dictionary exact place */
  app.TripApp.switchTrip(app.TripStore.DEFAULT_TRIP_ID);
  assert.equal(app.tripCur().isDefaultJapan, true);
  const plain = app.mapItems({ tt: "旭川站", type: "🚆 交通", _plain: true }, "札幌");
  assert.equal(plain.length, 1);
  assert.ok(plain[0].q.includes("旭川站") && plain[0].q.includes("札幌"), "default trip _plain stop falls back to title + city");
  const airport = app.mapItems({ tt: "新千岁机场", type: "✈️ 航班/抵达" }, "札幌");
  assert.ok(airport.length > 0, "airport/station transit hub keeps navigation button");
});

/* ==================== 8. Built-in 2027 itinerary errata ==================== */
test("8. built-in 2027 Hokkaido+Tokyo data errata are all present", () => {
  const app = createSandbox({ onLine: false });
  const tips = JSON.stringify(app.TIPS);
  assert.equal(tips.includes("雪之美术馆"), false, "closed museum removed from TIPS");
  assert.equal(JSON.stringify(app.MAP_PLACES).includes("雪之美术馆"), false);
  assert.ok(app.TIPS[0].includes("Suica") && app.TIPS[0].includes("锁卡"), "Suica lock-card redline in TIPS[0]");
  assert.ok(!app.TIPS[1].includes("免费拿") && app.TIPS[1].includes("Ekinet"), "TIPS[1] uses Ekinet instead of free seat reservation");
  assert.ok(!app.TIPS[2].includes("雪之美术馆"));

  assert.ok(app.BUDGET[0][1].includes("成都飞札幌"));
  assert.equal(app.BUDGET[0][1].includes("成都飞旭川"), false);

  const tels = Object.values(app.HOTEL_CARDS).map(h => h.tel);
  assert.ok(tels.every(t => /^\+81-/.test(t)), "all built-in hotel phones use +81 international format");
  assert.ok(tels.includes("+81-11-212-1256"));
  assert.ok(tels.includes("+81-166-24-8888"));
  assert.ok(tels.includes("+81-3-6837-6863"));

  const suica = app.PACK_GROUPS.flatMap(g => g.items).find(it => it.id === "p_suica");
  assert.ok(suica && suica.tag === "红线");
  assert.ok(suica.note.includes("旭川/美瑛巴士全线不可刷 Suica"));
  assert.ok(suica.note.includes("富良野线") && suica.note.includes("锁卡"));

  const d1 = app.DAYS[0];
  assert.ok(d1.blocks[0].d.includes("10h45m"));
  const garaku = d1.blocks.find(b => b.tt.includes("Garaku"));
  assert.ok(garaku && garaku.d.includes("20:30"));
  const d2 = app.DAYS[1];
  const shrine = d2.blocks.find(b => b.tt.includes("北海道神宫"));
  assert.ok(shrine && shrine.redline.includes("16:00") && shrine.badge.includes("16:00"));
  const d4 = app.DAYS[3];
  const d4First = d4.blocks[0];
  assert.ok(d4First.redline.includes("Ekinet"));
  assert.equal(d4First.redline.includes("免费预约"), false);
  const d5 = app.DAYS[4];
  assert.ok(d5.blocks[0].redline.includes("Suica") && d5.blocks[0].redline.includes("锁卡"));
  const tower = d5.blocks.find(b => b.tt.includes("四季之塔"));
  assert.ok(tower && tower.d.includes("16:30") && tower.d.includes("停止入场"));
  assert.equal(tower.t, "14:00–16:15");
  const d6 = app.DAYS[5];
  const flight738 = app.FLIGHTS[1];
  assert.equal(flight738.legs[0].flightNo, "ADO84 / NH4784");
  const d9 = app.DAYS[8];
  assert.ok(d9.blocks[0].d.includes("520"));
  assert.equal(app.WX_DAY_CFG.d6.jr, false, "D6 is a cross-city flight day: JR disruption tag disabled");
});

/* ==================== 9. CSS order, SW CORE_ASSETS consistency & hardening markers ==================== */
test("9. CSS load order and sw.js CORE_ASSETS consistency", () => {
  const html = readRoot("index.html");
  const styleClose = html.indexOf("</style>");
  const cssLink = html.indexOf('href="css/v28-multitrip.css"');
  assert.ok(styleClose > 0 && cssLink > styleClose, "v28-multitrip.css must load after inline </style>");
  assert.equal((html.match(/href="css\/v28-multitrip\.css"/g) || []).length, 1, "stylesheet linked exactly once");
  assert.equal(html.includes("body.body-locked{overflow:hidden;touch-action:none}"), false);
  const exCss = readRoot("css/v28-multitrip.css");
  assert.ok(exCss.includes("right:auto!important"));
  assert.ok(exCss.includes("flex-wrap:wrap"));
  assert.ok(exCss.includes(".phr-toast{bottom:88px!important}"), "desktop .phr-toast overrides inline style");
  assert.ok(html.includes("--kb-inset"));
  assert.ok(html.includes("replaceState"));
  assert.ok(html.includes("keepalive: true"));

  const sw = readRoot("sw.js");
  assert.ok(/const CACHE_NAME\s*=\s*"japan-trip-v29"/.test(sw));
  const m = sw.match(/const CORE_ASSETS\s*=\s*\[([\s\S]*?)\];/);
  assert.ok(m, "CORE_ASSETS array present");
  const assets = Array.from(m[1].matchAll(/"([^"]+)"/g)).map(x => x[1]);
  assert.ok(assets.length > 0);
  for(const asset of assets){
    const clean = asset.replace(/^\.\//, "").split("?")[0];
    if(clean === "" || clean === "./") continue;
    const fp = path.join(ROOT, clean);
    assert.ok(fs.existsSync(fp), "CORE_ASSETS entry must exist: " + asset);
  }
  for(const core of ["index.html", "css/v28-multitrip.css", "js/country-presets.js", "js/trip-store.js", "js/trip-editors.js"]){
    assert.ok(assets.some(a => a.replace(/^\.\//, "").split("?")[0] === core), "CORE_ASSETS covers " + core);
  }
  assert.equal(assets.some(a => a.includes("icon-512-v4.png")), false, "big icon is soft-prewarmed, not blocking install");
  assert.ok(sw.includes("SOFT_ASSETS") && sw.includes("icon-512-v4.png"));
  assert.ok(sw.includes('cache: "reload"'), "install uses cache reload to bypass GitHub Pages HTTP cache");
  assert.ok(sw.includes("ignoreSearch: false"), "JS/CSS match must not ignore query string");
  assert.ok(sw.includes('status: 504') && sw.includes('statusText: "Offline"'), "offline fallback returns 504 Response, never undefined");
  assert.equal(sw.includes("resolve(undefined)"), false);
  assert.ok(sw.includes("CORE_CODE_ASSETS"), "unified core code group list present");
});

/* ==================== 10. P2 polish regressions ==================== */
test("10a. AA settlement text follows custom traveler names", () => {
  const app = createSandbox({ onLine: false });
  const trip = app.TripStore.createTripFromForm({
    title: "曼谷双人行", country: "TH", city: "曼谷", currency: "THB", currencySymbol: "฿",
    defaultRate: 4.7, startDate: "2027-03-01", endDate: "2027-03-03", travelers: ["小明", "小红"]
  });
  app.TripApp.switchTrip(trip.meta.id);
  const aa = app.expAaNet([{ id: "a", cur: "CNY", amt: 100, payer: "me", split: "aa" }]);
  assert.ok(aa.text.includes("小红应转给小明"), "AA text uses custom traveler names");
  assert.equal(aa.text.includes("她应转给我"), false, "no hardcoded 她/我 in AA text");
  app.localStorage.setItem(app.XP_KEY, JSON.stringify([{ id: "g", day: "d1", cat: "餐饮", amt: 100, cur: "CNY", payer: "me", split: "aa", ts: 1 }]));
  app.renderExp();
  const statsText = app.document.getElementById("expstats").textContent;
  assert.ok(statsText.includes("小明垫付"), "stats card uses custom traveler name");
});

test("10b. shiftTripDatesForMeta refreshes flight day text and flights sub-domain ts", () => {
  const app = createSandbox({ onLine: false });
  const Store = app.TripStore;
  const doc = app.TripApp.getEditableActiveDoc();
  assert.equal(doc.days[5].id, "d6");
  app.TripApp.shiftTripDatesForMeta(Store.DEFAULT_TRIP_ID, 1);
  const saved = Store.loadTripDoc(Store.DEFAULT_TRIP_ID);
  const flight = saved.flights.find(f => f.dayId === "d6");
  const newDay = saved.days.find(d => d.id === "d6");
  assert.ok(flight, "d6 flight exists");
  assert.equal(flight.dayIdx, 5, "flight dayIdx unchanged");
  assert.ok(flight.day.startsWith("D6 · "), "flight day nav preserved");
  assert.ok(flight.day.includes(newDay.date), "flight day text reflects shifted date");
  const keys = Store.storageKeysForTrip(Store.DEFAULT_TRIP_ID);
  const meta = app.cloudLoadMetaByKey(keys.syncMeta);
  assert.ok(Number(meta.contentSubTs.flights) > 0, "flights sub-domain ts bumped when flights exist");
});

test("10c. third-currency handling: preserve on edit, fall back to active currency on new entry", () => {
  const app = createSandbox({ onLine: false });

  /* Editing an existing third-currency bill keeps that currency */
  app.openQuickExpSheet(null, null, { id: "x", day: "d1", cat: "餐饮", amt: 10, cur: "USD", note: "", payer: "me", split: "aa" });
  const curSelEdit = app.document.getElementById("qexpCur");
  assert.equal(curSelEdit.value, "USD", "third currency kept as selected on edit");
  assert.ok(curSelEdit.children.some(o => o.value === "USD"), "third currency option appended to select");

  /* New entry with a stale pref currency (JPY) while on a THB trip must not leak JPY */
  const thai = app.TripStore.createTripFromForm({
    title: "曼谷行", country: "TH", city: "曼谷", currency: "THB", currencySymbol: "฿",
    defaultRate: 4.7, startDate: "2027-03-01", endDate: "2027-03-03", travelers: ["我", "她"]
  });
  app.localStorage.setItem("jp_local_qexp_pref_v1", JSON.stringify({ cur: "JPY" }));
  app.TripApp.switchTrip(thai.meta.id);
  app.openQuickExpSheet("", "");
  const curSelNew = app.document.getElementById("qexpCur");
  assert.equal(curSelNew.value, "THB", "new entry falls back to active trip currency");
  assert.equal(curSelNew.children.some(o => o.value === "JPY"), false, "stale JPY option must not be added for a new entry");
});

test("10d. syncBodyLock resets --kb-inset to 0 when no sheet is open", () => {
  const app = createSandbox({ onLine: false });
  app.document.documentElement.style.setProperty("--kb-inset", "300px");
  app.syncBodyLock();
  assert.equal(app.document.documentElement.style["--kb-inset"], "0px", "--kb-inset reset after sheets close");
});
