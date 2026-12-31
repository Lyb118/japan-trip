/* Multi-Trip Data Store, Migration, Templates & Cloud Sync Key Mapping (v28) */
(function(global){
  "use strict";

  var DEFAULT_TRIP_ID = "jp-2027-hokkaido-tokyo";
  var INDEX_KEY = "jp_trips_index_v1";
  var ACTIVE_KEY = "jp_active_trip_v1";
  var DOC_PREFIX = "jp_trip_doc_";
  var WEEKDAYS = ["周日","周一","周二","周三","周四","周五","周六"];

  function deepClone(obj){
    return JSON.parse(JSON.stringify(obj));
  }

  function nowSync(prev){
    if(typeof global.nextSyncTs === "function") return global.nextSyncTs(prev);
    return Math.max(Date.now(), (Number(prev) || 0) + 1);
  }

  function strVal(v, def){
    if(v === undefined || v === null) return def || "";
    return String(v);
  }

  /* Schema normalization: guarantees a renderable non-empty trip document
     no matter what old / partially corrupted / imported data looks like. */
  function normalizeTripDoc(doc, meta){
    meta = (meta && typeof meta === "object") ? meta : {};
    var src = (doc && typeof doc === "object" && !Array.isArray(doc)) ? doc : {};
    var defaultCity = strVal(meta.subtitle || meta.title || meta.countryName || "行程");
    var fallbackDates = buildDateSpan(meta.startDate, meta.endDate);
    var oldTripDates = Array.isArray(src.tripDates) ? src.tripDates.slice() : [];
    var rawDays = Array.isArray(src.days) ? src.days : [];
    var days = [];
    var usedIds = {};

    rawDays.forEach(function(d, i){
      if(!d || typeof d !== "object" || Array.isArray(d)) return;
      var iso = strVal(d.iso || oldTripDates[i] || (fallbackDates[i] && fallbackDates[i].iso) || "");
      var span = iso ? buildDateSpan(iso, iso) : [];
      var id = strVal(d.id) || ("d" + (i + 1));
      if(usedIds[id]){
        var suffix = 2;
        while(usedIds[id + "_" + suffix]) suffix++;
        id = id + "_" + suffix;
      }
      usedIds[id] = 1;

      var blocks = Array.isArray(d.blocks) ? d.blocks.filter(function(b){
        return b && typeof b === "object" && !Array.isArray(b);
      }).map(function(b){
        var nb = Object.assign({}, b);
        nb.t = strVal(b.t);
        nb.type = strVal(b.type);
        nb.tt = strVal(b.tt);
        nb.d = strVal(b.d);
        if(b.badge !== undefined && b.badge !== null) nb.badge = String(b.badge);
        if(b.map !== undefined && b.map !== null) nb.map = String(b.map);
        if(b.redline !== undefined && b.redline !== null) nb.redline = String(b.redline);
        if(b.photo !== undefined && b.photo !== null) nb.photo = String(b.photo);
        if(b.meal !== undefined && b.meal !== null) nb.meal = String(b.meal);
        if(b.list && typeof b.list === "object" && !Array.isArray(b.list)){
          nb.list = {
            h: strVal(b.list.h),
            rows: Array.isArray(b.list.rows) ? b.list.rows.filter(function(r){
              return r && typeof r === "object" && !Array.isArray(r);
            }).map(function(r){
              var nr = Object.assign({}, r);
              nr.time = strVal(r.time);
              nr.body = strVal(r.body);
              if(r.place !== undefined && r.place !== null) nr.place = String(r.place);
              return nr;
            }) : []
          };
        } else if(b.list !== undefined) {
          delete nb.list;
        }
        if(Array.isArray(b.opts)){
          nb.opts = b.opts.filter(function(o){
            return o && typeof o === "object" && !Array.isArray(o);
          }).map(function(o){
            var no = Object.assign({}, o);
            no.n = strVal(o.n);
            no.e = strVal(o.e);
            if(o.mapq !== undefined && o.mapq !== null) no.mapq = String(o.mapq);
            return no;
          });
        } else if(b.opts !== undefined) {
          delete nb.opts;
        }
        nb.warns = Array.isArray(b.warns) ? b.warns.filter(function(w){ return w !== undefined && w !== null; }) : [];
        return nb;
      }) : [];

      var warns = Array.isArray(d.warns)
        ? d.warns.filter(function(w){ return w !== undefined && w !== null; })
        : (typeof d.warns === "string" && d.warns ? [d.warns] : []);
      var latNum = (typeof d.lat === "number" && isFinite(d.lat)) ? d.lat : null;
      var lonNum = (typeof d.lon === "number" && isFinite(d.lon)) ? d.lon : null;
      days.push(Object.assign({}, d, {
        id: id,
        nav: strVal(d.nav) || ("D" + (i + 1)),
        date: strVal(d.date) || (span[0] ? span[0].date : ""),
        iso: iso,
        wk: strVal(d.wk) || (span[0] ? span[0].wk : ""),
        city: strVal(d.city) || defaultCity,
        cost: (d.cost === undefined || d.cost === null) ? "—" : String(d.cost),
        wake: strVal(d.wake),
        stay: strVal(d.stay),
        blocks: blocks,
        warns: warns,
        lat: latNum,
        lon: lonNum
      }));
    });

    if(!days.length){
      var spanList = fallbackDates.length ? fallbackDates : [{ iso: strVal(meta.startDate), date: "", wk: "" }];
      if(!spanList[0].iso) spanList = [{ iso: "", date: "Day 1", wk: "" }];
      spanList.forEach(function(sp, i){
        days.push({
          id: "d" + (i + 1),
          nav: "D" + (i + 1),
          date: sp.date || ("Day " + (i + 1)),
          iso: sp.iso || "",
          wk: sp.wk || "",
          city: defaultCity,
          cost: "—",
          wake: "",
          stay: "",
          lat: null,
          lon: null,
          blocks: [],
          warns: []
        });
      });
    }

    var tripDates = days.map(function(d, i){
      return d.iso || oldTripDates[i] || "";
    });

    var hotelsSrc = (src.hotels && typeof src.hotels === "object" && !Array.isArray(src.hotels)) ? src.hotels : {};
    var hotels = {};
    Object.keys(hotelsSrc).forEach(function(k){
      var hv = hotelsSrc[k];
      if(!hv || typeof hv !== "object" || Array.isArray(hv)) return;
      var nh = Object.assign({}, hv);
      ["jp", "cn", "addr", "tel", "sub", "mapQ", "bookingNo"].forEach(function(f){
        nh[f] = strVal(hv[f]);
      });
      if(!nh.cn) nh.cn = String(k);
      if(!nh.jp) nh.jp = String(k);
      hotels[String(k)] = nh;
    });
    var hotelMeta = Array.isArray(src.hotelMeta) ? src.hotelMeta.filter(function(m){
      return m && typeof m === "object" && !Array.isArray(m);
    }).map(function(m){
      return { stay: strVal(m.stay), days: strVal(m.days) || "住宿酒店" };
    }).filter(function(m){ return !!m.stay; }) : [];
    if(!hotelMeta.length && Object.keys(hotels).length){
      hotelMeta = Object.keys(hotels).map(function(k){ return { stay: k, days: "住宿酒店" }; });
    }

    var flights = Array.isArray(src.flights) ? src.flights.filter(function(f){
      return f && typeof f === "object" && !Array.isArray(f);
    }).map(function(f){
      var nf = Object.assign({}, f);
      nf.title = strVal(f.title) || "航班 / 车次";
      nf.day = strVal(f.day);
      nf.dayId = strVal(f.dayId);
      nf.dayIdx = (typeof f.dayIdx === "number" && isFinite(f.dayIdx)) ? f.dayIdx : 0;
      nf.foot = strVal(f.foot);
      nf.footTag = strVal(f.footTag);
      nf.footType = strVal(f.footType) || "info";
      nf.legs = Array.isArray(f.legs) ? f.legs.filter(function(l){
        return l && typeof l === "object" && !Array.isArray(l);
      }).map(function(l){
        var nl = Object.assign({}, l);
        if(l.transfer !== undefined && l.transfer !== null){
          nl.transfer = String(l.transfer);
          return nl;
        }
        ["depTime", "depCode", "depApt", "arrTime", "arrCode", "arrApt", "flightNo", "dur"].forEach(function(k){
          nl[k] = strVal(l[k]);
        });
        return nl;
      }) : [];
      return nf;
    }) : [];

    var packGroups = Array.isArray(src.packGroups) ? src.packGroups.filter(function(g){
      return g && typeof g === "object" && !Array.isArray(g);
    }).map(function(g, gi){
      var ng = Object.assign({}, g);
      ng.id = strVal(g.id) || ("g_" + (gi + 1));
      ng.title = strVal(g.title) || "行前清单";
      ng.items = Array.isArray(g.items) ? g.items.filter(function(it){
        return it && typeof it === "object" && !Array.isArray(it);
      }).map(function(it, ii){
        var ni = Object.assign({}, it);
        ni.id = strVal(it.id) || ("pc_" + gi + "_" + ii);
        ni.name = strVal(it.name) || "未命名物品";
        ni.note = strVal(it.note);
        if(it.tag !== undefined && it.tag !== null) ni.tag = String(it.tag);
        return ni;
      }) : [];
      return ng;
    }) : [];

    var phrases = Array.isArray(src.phrases) ? src.phrases.filter(function(g){
      return g && typeof g === "object" && !Array.isArray(g);
    }).map(function(g, gi){
      var ng = Object.assign({}, g);
      ng.g = strVal(g.g) || "当地短句";
      ng.items = Array.isArray(g.items) ? g.items.filter(function(it){
        return Array.isArray(it) && it.length >= 3;
      }).map(function(it){
        var arr = [strVal(it[0]), strVal(it[1]), strVal(it[2]), strVal(it[3])];
        if(it[4]) arr.push(1);
        return arr;
      }) : [];
      return ng;
    }) : [];

    var tips = Array.isArray(src.tips) ? src.tips.filter(function(t){
      return typeof t === "string" || typeof t === "number";
    }).map(function(t){ return String(t); }) : [];

    var emergencySrc = (src.emergency && typeof src.emergency === "object" && !Array.isArray(src.emergency)) ? src.emergency : {};
    var emergency = {
      urgent: Array.isArray(emergencySrc.urgent) ? emergencySrc.urgent.filter(function(x){ return x && typeof x === "object"; }) : [],
      list: Array.isArray(emergencySrc.list) ? emergencySrc.list.filter(function(x){ return x && typeof x === "object"; }) : []
    };
    var budgetSummary = Array.isArray(src.budgetSummary) ? src.budgetSummary.filter(function(r){ return r !== undefined && r !== null; }) : [];
    var xpBudget = (src.xpBudget && typeof src.xpBudget === "object" && !Array.isArray(src.xpBudget))
      ? src.xpBudget
      : { "餐饮":1500, "交通":600, "门票/玩乐":500, "购物":1000, "住宿":2000, "其他":0 };

    var out = Object.assign({}, src, {
      version: Number(src.version) || 1,
      updatedAt: Number(src.updatedAt) || 0,
      days: days,
      tripDates: tripDates,
      hotels: hotels,
      hotelMeta: hotelMeta,
      flights: flights,
      packGroups: packGroups,
      emergency: emergency,
      tips: tips,
      phrases: phrases,
      budgetSummary: budgetSummary,
      xpBudget: xpBudget
    });
    if(src._unhydrated) out._unhydrated = true;
    return out;
  }

  function formatDateRangeShort(startIso, endIso){
    var s = String(startIso || "").replace(/-/g, ".");
    var e = String(endIso || "").replace(/-/g, ".");
    if(!s) return "";
    if(!e || s === e) return s;
    if(s.slice(0, 7) === e.slice(0, 7)) return s + "–" + e.slice(8);
    if(s.slice(0, 4) === e.slice(0, 4)) return s + "–" + e.slice(5);
    return s + "–" + e;
  }

  function buildDateSpan(startIso, endIso){
    var m1 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(startIso || ""));
    var m2 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(endIso || ""));
    if(!m1) return [];
    var d1 = new Date(Date.UTC(parseInt(m1[1], 10), parseInt(m1[2], 10) - 1, parseInt(m1[3], 10)));
    var d2 = m2 ? new Date(Date.UTC(parseInt(m2[1], 10), parseInt(m2[2], 10) - 1, parseInt(m2[3], 10))) : d1;
    if(d2 < d1) d2 = d1;
    var out = [];
    var cur = new Date(d1.getTime());
    var guard = 0;
    while(cur <= d2 && guard < 45){
      var y = cur.getUTCFullYear();
      var mo = cur.getUTCMonth() + 1;
      var da = cur.getUTCDate();
      var iso = y + "-" + String(mo).padStart(2, "0") + "-" + String(da).padStart(2, "0");
      out.push({
        iso: iso,
        date: mo + "." + da,
        wk: WEEKDAYS[cur.getUTCDay()]
      });
      cur.setUTCDate(cur.getUTCDate() + 1);
      guard++;
    }
    return out;
  }

  function defaultJapanMeta(){
    return {
      id: DEFAULT_TRIP_ID,
      title: "日本行",
      subtitle: "北海道+东京九日",
      country: "JP",
      countryName: "日本",
      flag: "🇯🇵",
      startDate: "2027-01-16",
      endDate: "2027-01-24",
      currency: "JPY",
      currencyName: "日元",
      currencySymbol: "円",
      currencyPrefix: "¥",
      defaultRate: 24.1,
      speechLang: "ja-JP",
      travelers: ["我", "她"],
      archived: false,
      isDefaultJapan: true,
      updatedAt: 1
    };
  }

  function storageKeysForTrip(tripId){
    if(!tripId || tripId === DEFAULT_TRIP_ID){
      return {
        plan: "jp_trip_plan_v2",
        done: "jp_trip_done_v2",
        meal: "jp_trip_meal_pick_v1",
        pack: "jp_trip_pack_v1",
        exp: "jp_trip_expenses_v1",
        tax: "jp_trip_tax_v1",
        rate: "jp_trip_rate",
        rateTs: "jp_trip_rate_ts",
        rateManual: "jp_trip_rate_manual",
        lastDay: "jp_last_day",
        syncMeta: "jp_trip_sync_meta_v1",
        wx: "jp_trip_wx_v1",
        jma: "jp_trip_jma_v1"
      };
    }
    var p = "jp_t_" + tripId + "_";
    return {
      plan: p + "plan",
      done: p + "done",
      meal: p + "meal",
      pack: p + "pack",
      exp: p + "exp",
      tax: p + "tax",
      rate: p + "rate",
      rateTs: p + "rate_ts",
      rateManual: p + "rate_manual",
      lastDay: p + "last_day",
      syncMeta: p + "sync_meta",
      wx: p + "wx",
      jma: p + "jma"
    };
  }

  function syncRoomIdForCatalog(roomCode){
    return roomCode ? (roomCode + "::__trips__") : "";
  }

  function syncRoomIdForTrip(roomCode, tripId){
    if(!roomCode) return "";
    if(!tripId || tripId === DEFAULT_TRIP_ID) return roomCode;
    return roomCode + "::trip::" + tripId;
  }

  function loadIndex(){
    var fallback = { trips: [defaultJapanMeta()], deleted: {} };
    try{
      var raw = JSON.parse(localStorage.getItem(INDEX_KEY) || "null");
      if(!raw || !Array.isArray(raw.trips) || !raw.trips.length) return fallback;
      var trips = raw.trips.filter(function(t){ return t && t.id; });
      var hasDef = trips.some(function(t){ return t.id === DEFAULT_TRIP_ID; });
      if(!hasDef && !(raw.deleted && raw.deleted[DEFAULT_TRIP_ID])){
        trips.unshift(defaultJapanMeta());
      }
      return {
        trips: trips,
        deleted: (raw.deleted && typeof raw.deleted === "object") ? raw.deleted : {}
      };
    }catch(e){
      return fallback;
    }
  }

  function saveIndex(indexObj){
    try{ localStorage.setItem(INDEX_KEY, JSON.stringify(indexObj)); }catch(e){}
  }

  function getActiveTripId(){
    var idx = loadIndex();
    var saved = "";
    try{ saved = String(localStorage.getItem(ACTIVE_KEY) || "").trim(); }catch(e){}
    if(saved && idx.trips.some(function(t){ return t.id === saved; })) return saved;
    var firstActive = idx.trips.filter(function(t){ return !t.archived; })[0] || idx.trips[0];
    return firstActive ? firstActive.id : DEFAULT_TRIP_ID;
  }

  function setActiveTripId(tripId){
    try{ localStorage.setItem(ACTIVE_KEY, String(tripId || DEFAULT_TRIP_ID)); }catch(e){}
  }

  function getTripMeta(tripId){
    var idx = loadIndex();
    var id = tripId || getActiveTripId();
    for(var i=0;i<idx.trips.length;i++){
      if(idx.trips[i].id === id) return idx.trips[i];
    }
    return idx.trips[0] || defaultJapanMeta();
  }

  function loadTripDoc(tripId){
    try{
      var raw = JSON.parse(localStorage.getItem(DOC_PREFIX + tripId) || "null");
      if(!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
      return normalizeTripDoc(raw, getTripMeta(tripId));
    }catch(e){ return null; }
  }

  function saveTripDoc(tripId, doc){
    try{
      var normalized = normalizeTripDoc(doc, getTripMeta(tripId));
      localStorage.setItem(DOC_PREFIX + tripId, JSON.stringify(normalized));
    }catch(e){}
  }

  function removeTripStorage(tripId){
    if(!tripId || tripId === DEFAULT_TRIP_ID) return;
    try{ localStorage.removeItem(DOC_PREFIX + tripId); }catch(e){}
    var keys = storageKeysForTrip(tripId);
    Object.keys(keys).forEach(function(k){
      try{ localStorage.removeItem(keys[k]); }catch(e){}
    });
  }

  function createTripFromForm(opts){
    var preset = global.getCountryPreset ? global.getCountryPreset(opts.country) : {
      code:"OTHER", name:"境外", flag:"🌍", currency:"USD", currencyName:"外币",
      currencySymbol:"$", currencyPrefix:"$", defaultRate:0.14, speechLang:"en-US",
      isJapan:false, emergency:{ urgent:[], list:[] }, phrases:[]
    };
    var id = "trip_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
    var curCode = String(opts.currency || preset.currency || "USD").trim().toUpperCase().slice(0, 6) || "USD";
    var curSym = String(opts.currencySymbol || preset.currencySymbol || curCode).trim().slice(0, 4) || curCode;
    var curPrefix = curSym.length <= 2 ? curSym : (curCode + " ");
    var rate = Number(opts.defaultRate);
    if(!rate || rate <= 0) rate = (curCode === preset.currency) ? preset.defaultRate : 1;

    var startDate = opts.startDate || new Date().toISOString().slice(0, 10);
    var endDate = opts.endDate || startDate;
    var span = buildDateSpan(startDate, endDate);
    if(!span.length) span = [{ iso: startDate, date: startDate.slice(5).replace("-", "."), wk: "" }];

    var t1 = String((opts.travelers && opts.travelers[0]) || "我").trim() || "我";
    var t2 = String((opts.travelers && opts.travelers[1]) || "她").trim() || "她";
    var mainCity = String(opts.city || (preset.defaultCities && preset.defaultCities[0]) || preset.name).trim();
    var cityCoord = global.matchCityCoord ? global.matchCityCoord(mainCity) : null;

    var days = span.map(function(sp, i){
      var dayId = "d" + (i + 1);
      var blocks = [];
      if(i === 0){
        blocks.push({
          t: "14:00–16:00",
          type: "✈️ 抵达入住",
          tt: "抵达" + mainCity + " · 酒店入住",
          d: "点击右上角「编辑」可完善航班、机场交通、入住提醒与地图导航地址。",
          map: mainCity
        });
      }
      return {
        id: dayId,
        nav: "D" + (i + 1),
        date: sp.date,
        iso: sp.iso,
        wk: sp.wk,
        city: mainCity + " · 第 " + (i + 1) + " 天",
        cost: "—",
        wake: "",
        stay: "",
        lat: cityCoord ? cityCoord.lat : null,
        lon: cityCoord ? cityCoord.lon : null,
        blocks: blocks,
        warns: []
      };
    });

    var meta = {
      id: id,
      title: String(opts.title || (preset.name + "之旅")).trim().slice(0, 32),
      subtitle: mainCity,
      country: preset.code,
      countryName: preset.name,
      flag: preset.flag,
      startDate: span[0].iso,
      endDate: span[span.length - 1].iso,
      currency: curCode,
      currencyName: (curCode === preset.currency && preset.currencyName) ? preset.currencyName : curCode,
      currencySymbol: curSym,
      currencyPrefix: curPrefix,
      defaultRate: rate,
      speechLang: preset.speechLang || "en-US",
      travelers: [t1, t2],
      archived: false,
      isDefaultJapan: false,
      updatedAt: nowSync(0)
    };

    var doc = {
      version: 1,
      days: days,
      tripDates: span.map(function(s){ return s.iso; }),
      hotels: {},
      hotelMeta: [],
      flights: [],
      packGroups: opts.includeUniversalPack && global.UNIVERSAL_PACK_GROUPS ? deepClone(global.UNIVERSAL_PACK_GROUPS) : [],
      emergency: deepClone(preset.emergency || { urgent:[], list:[] }),
      tips: [
        "<b>护照与备份</b>：护照首页、签证、机票与酒店确认单提前存好离线截图。",
        "<b>地图与导航</b>：点击任意站点「导航 ↗」即可直达 Google / 苹果地图路线。"
      ],
      phrases: deepClone(preset.phrases || []),
      budgetSummary: [],
      xpBudget: { "餐饮":1500, "交通":600, "门票/玩乐":500, "购物":1000, "住宿":2000, "其他":0 },
      updatedAt: nowSync(0)
    };

    var idx = loadIndex();
    idx.trips.push(meta);
    saveIndex(idx);
    saveTripDoc(id, doc);
    return { meta: meta, doc: doc };
  }

  function cloneTripAsTemplate(sourceTripId, sourceDoc, newTitle){
    var srcMeta = getTripMeta(sourceTripId);
    var id = "trip_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
    var meta = deepClone(srcMeta);
    meta.id = id;
    meta.title = String(newTitle || (srcMeta.title + "（副本）")).trim().slice(0, 32);
    meta.archived = false;
    meta.isDefaultJapan = false;
    meta.updatedAt = nowSync(0);

    var doc = normalizeTripDoc(deepClone(sourceDoc), meta);
    doc.updatedAt = nowSync(Number(sourceDoc && sourceDoc.updatedAt) || 0);

    var idx = loadIndex();
    idx.trips.push(meta);
    saveIndex(idx);
    saveTripDoc(id, doc);
    return { meta: meta, doc: doc };
  }

  function updateTripMeta(tripId, patch){
    var idx = loadIndex();
    var found = null;
    for(var i=0;i<idx.trips.length;i++){
      if(idx.trips[i].id === tripId){
        idx.trips[i] = Object.assign({}, idx.trips[i], patch, { updatedAt: nowSync(idx.trips[i].updatedAt) });
        found = idx.trips[i];
        break;
      }
    }
    if(found) saveIndex(idx);
    return found;
  }

  function deleteTrip(tripId){
    if(!tripId || tripId === DEFAULT_TRIP_ID) return false;
    var idx = loadIndex();
    idx.trips = idx.trips.filter(function(t){ return t.id !== tripId; });
    if(!idx.deleted) idx.deleted = {};
    idx.deleted[tripId] = nowSync(idx.deleted[tripId] || 0);
    saveIndex(idx);
    removeTripStorage(tripId);
    if(getActiveTripId() === tripId){
      var next = idx.trips.filter(function(t){ return !t.archived; })[0] || idx.trips[0];
      setActiveTripId(next ? next.id : DEFAULT_TRIP_ID);
    }
    return true;
  }

  function mergeTripIndex(localIdx, remoteIdx){
    var lTrips = (localIdx && Array.isArray(localIdx.trips)) ? localIdx.trips : [defaultJapanMeta()];
    var rTrips = (remoteIdx && Array.isArray(remoteIdx.trips)) ? remoteIdx.trips : [];
    var lDel = (localIdx && localIdx.deleted && typeof localIdx.deleted === "object") ? localIdx.deleted : {};
    var rDel = (remoteIdx && remoteIdx.deleted && typeof remoteIdx.deleted === "object") ? remoteIdx.deleted : {};

    var mergedDel = {};
    Object.keys(lDel).forEach(function(k){ mergedDel[k] = Number(lDel[k]) || 0; });
    Object.keys(rDel).forEach(function(k){
      var v = Number(rDel[k]) || 0;
      if(!mergedDel[k] || v > mergedDel[k]) mergedDel[k] = v;
    });

    var byId = {};
    function ingest(arr){
      arr.forEach(function(t){
        if(!t || !t.id) return;
        var id = String(t.id);
        var ts = Number(t.updatedAt) || 1;
        if(id !== DEFAULT_TRIP_ID && mergedDel[id] && mergedDel[id] >= ts) return;
        if(!byId[id] || ts > (Number(byId[id].updatedAt) || 0)){
          byId[id] = t;
        }
      });
    }
    ingest(lTrips);
    ingest(rTrips);
    if(!byId[DEFAULT_TRIP_ID]) byId[DEFAULT_TRIP_ID] = defaultJapanMeta();

    var mergedTrips = Object.keys(byId).map(function(k){ return byId[k]; });
    mergedTrips.sort(function(a, b){
      if(a.id === DEFAULT_TRIP_ID) return -1;
      if(b.id === DEFAULT_TRIP_ID) return 1;
      return (a.startDate || "").localeCompare(b.startDate || "") || (a.id > b.id ? 1 : -1);
    });

    var merged = { trips: mergedTrips, deleted: mergedDel };
    var lJson = JSON.stringify({ trips: lTrips, deleted: lDel });
    var rJson = JSON.stringify({ trips: rTrips, deleted: rDel });
    var mJson = JSON.stringify(merged);
    return {
      index: merged,
      changedLocal: mJson !== lJson,
      needPush: (!remoteIdx || mJson !== rJson)
    };
  }

  function exportTripBundle(tripId, resolvedDoc){
    var meta = getTripMeta(tripId);
    var keys = storageKeysForTrip(tripId);
    function safeRead(k, def){
      try{
        var v = localStorage.getItem(k);
        return v ? JSON.parse(v) : def;
      }catch(e){ return def; }
    }
    return {
      schema: "trip-journal-v28",
      exportedAt: new Date().toISOString(),
      meta: deepClone(meta),
      doc: deepClone(resolvedDoc),
      state: {
        plan: safeRead(keys.plan, null),
        done: safeRead(keys.done, {}),
        meal: safeRead(keys.meal, {}),
        pack: safeRead(keys.pack, {}),
        exp: safeRead(keys.exp, []),
        tax: safeRead(keys.tax, [])
      }
    };
  }

  function importTripBundle(rawText){
    var parsed = JSON.parse(String(rawText || "").replace(/^\uFEFF/, ""));
    if(!parsed || typeof parsed !== "object" || !parsed.meta || typeof parsed.meta !== "object" || !parsed.doc || typeof parsed.doc !== "object"){
      throw new Error("无效的旅程 JSON 文件");
    }
    var id = "trip_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
    var meta = deepClone(parsed.meta);
    meta.id = id;
    meta.isDefaultJapan = false;
    meta.archived = false;
    meta.title = strVal(meta.title) || "导入的旅程";
    meta.country = strVal(meta.country) || "OTHER";
    meta.countryName = strVal(meta.countryName) || "境外";
    meta.flag = strVal(meta.flag) || "🌍";
    meta.currency = strVal(meta.currency) || "USD";
    meta.currencyName = strVal(meta.currencyName) || meta.currency;
    meta.currencySymbol = strVal(meta.currencySymbol) || meta.currency;
    meta.currencyPrefix = strVal(meta.currencyPrefix) || (meta.currency + " ");
    meta.defaultRate = Number(meta.defaultRate) > 0 ? Number(meta.defaultRate) : 1;
    meta.speechLang = strVal(meta.speechLang) || "en-US";
    meta.travelers = (Array.isArray(meta.travelers) && meta.travelers.length) ? meta.travelers.map(String).slice(0, 2) : ["我", "她"];
    if(meta.travelers.length < 2) meta.travelers.push("她");
    meta.startDate = strVal(meta.startDate);
    meta.endDate = strVal(meta.endDate) || meta.startDate;
    meta.updatedAt = nowSync(0);
    var doc = normalizeTripDoc(deepClone(parsed.doc), meta);
    doc.updatedAt = nowSync(Number(parsed.doc.updatedAt) || 0);

    var idx = loadIndex();
    idx.trips.push(meta);
    saveIndex(idx);
    saveTripDoc(id, doc);

    if(parsed.state && typeof parsed.state === "object"){
      var keys = storageKeysForTrip(id);
      try{
        if(parsed.state.plan) localStorage.setItem(keys.plan, JSON.stringify(parsed.state.plan));
        if(parsed.state.done) localStorage.setItem(keys.done, JSON.stringify(parsed.state.done));
        if(parsed.state.meal) localStorage.setItem(keys.meal, JSON.stringify(parsed.state.meal));
        if(parsed.state.pack) localStorage.setItem(keys.pack, JSON.stringify(parsed.state.pack));
        if(Array.isArray(parsed.state.exp)) localStorage.setItem(keys.exp, JSON.stringify(parsed.state.exp));
        if(Array.isArray(parsed.state.tax)) localStorage.setItem(keys.tax, JSON.stringify(parsed.state.tax));
      }catch(e){}
    }
    return { meta: meta, doc: doc };
  }

  global.TripStore = {
    DEFAULT_TRIP_ID: DEFAULT_TRIP_ID,
    deepClone: deepClone,
    normalizeTripDoc: normalizeTripDoc,
    nowSync: nowSync,
    formatDateRangeShort: formatDateRangeShort,
    buildDateSpan: buildDateSpan,
    defaultJapanMeta: defaultJapanMeta,
    storageKeysForTrip: storageKeysForTrip,
    syncRoomIdForCatalog: syncRoomIdForCatalog,
    syncRoomIdForTrip: syncRoomIdForTrip,
    loadIndex: loadIndex,
    saveIndex: saveIndex,
    getActiveTripId: getActiveTripId,
    setActiveTripId: setActiveTripId,
    getTripMeta: getTripMeta,
    loadTripDoc: loadTripDoc,
    saveTripDoc: saveTripDoc,
    removeTripStorage: removeTripStorage,
    createTripFromForm: createTripFromForm,
    cloneTripAsTemplate: cloneTripAsTemplate,
    updateTripMeta: updateTripMeta,
    deleteTrip: deleteTrip,
    mergeTripIndex: mergeTripIndex,
    exportTripBundle: exportTripBundle,
    importTripBundle: importTripBundle
  };
})(typeof window !== "undefined" ? window : globalThis);
