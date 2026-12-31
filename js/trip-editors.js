/* Multi-Trip Manager & Universal Full CRUD Editors (v28) */
(function(global){
  "use strict";

  var STOP_TYPES = [
    "📍 游玩",
    "🍜 午餐",
    "🍜 晚餐",
    "☕ 咖啡/甜点",
    "🚆 交通/铁路",
    "🚌 巴士/接驳",
    "✈️ 航班/抵达",
    "🏨 住宿/入住",
    "🛍️ 逛吃/购物",
    "📸 拍照/夜景",
    "⏰ 备忘/集合"
  ];

  function el(tag, cls, text){
    var node = document.createElement(tag);
    if(cls) node.className = cls;
    if(text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function openSheet(title, renderFn){
    var bg = document.getElementById("universalSheetBg");
    var ttl = document.getElementById("universalSheetTitle");
    var body = document.getElementById("universalSheetBody");
    if(!bg || !body) return;
    if(ttl) ttl.textContent = title || "编辑";
    body.textContent = "";
    renderFn(body, closeSheet);
    bg.classList.add("open");
    if(typeof global.syncBodyLock === "function") global.syncBodyLock();
  }

  function closeSheet(){
    var bg = document.getElementById("universalSheetBg");
    if(bg) bg.classList.remove("open");
    if(typeof global.syncBodyLock === "function") global.syncBodyLock();
  }

  function initUniversalSheet(){
    var bg = document.getElementById("universalSheetBg");
    var cl = document.getElementById("universalSheetClose");
    if(cl && !cl.dataset.bound){
      cl.dataset.bound = "1";
      cl.addEventListener("click", closeSheet);
    }
    if(bg && !bg.dataset.bound){
      bg.dataset.bound = "1";
      bg.addEventListener("click", function(ev){
        if(ev.target === bg) closeSheet();
      });
    }
    if(!document.documentElement.dataset.v28EscBound){
      document.documentElement.dataset.v28EscBound = "1";
      document.addEventListener("keydown", function(ev){
        if(ev.key === "Escape") closeSheet();
      });
    }
  }

  function fieldWrap(labelText, controlEl){
    var f = el("div", "crud-field");
    f.appendChild(el("label", "", labelText));
    f.appendChild(controlEl);
    return f;
  }

  function makeInput(type, val, placeholder){
    var i = document.createElement("input");
    i.className = "crud-in";
    i.type = type || "text";
    i.value = val !== undefined && val !== null ? String(val) : "";
    if(placeholder) i.placeholder = placeholder;
    return i;
  }

  function makeTextarea(val, placeholder){
    var t = document.createElement("textarea");
    t.className = "crud-ta";
    t.value = val !== undefined && val !== null ? String(val) : "";
    if(placeholder) t.placeholder = placeholder;
    return t;
  }

  function makeSelect(options, currentVal){
    var s = document.createElement("select");
    s.className = "crud-sel";
    options.forEach(function(opt){
      var o = document.createElement("option");
      if(Array.isArray(opt)){ o.value = opt[0]; o.textContent = opt[1]; }
      else { o.value = opt; o.textContent = opt; }
      if(o.value === String(currentVal)) o.selected = true;
      s.appendChild(o);
    });
    return s;
  }

  function stripTags(htmlStr){
    return String(htmlStr || "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "");
  }

  /* ==================== 1. TRIP MANAGER ==================== */
  function openTripManager(){
    var App = global.TripApp;
    var Store = global.TripStore;
    if(!App || !Store) return;

    openSheet("旅程管理 · 切换或新建出国行程", function(body, close){
      var topActs = el("div", "sheet-actions");
      topActs.style.paddingTop = "0";

      var newBtn = el("button", "sheet-btn primary", "＋ 新建出国行程");
      newBtn.type = "button";
      newBtn.addEventListener("click", function(){ openTripForm(null); });
      topActs.appendChild(newBtn);

      var impFile = document.createElement("input");
      impFile.type = "file";
      impFile.accept = ".json,application/json";
      impFile.style.display = "none";
      impFile.addEventListener("change", function(){
        if(!impFile.files || !impFile.files[0]) return;
        var reader = new FileReader();
        reader.onload = function(){
          try{
            var created = Store.importTripBundle(reader.result);
            App.markCatalogDirty();
            App.switchTrip(created.meta.id);
            close();
            App.toast("已导入旅程：" + created.meta.title + " ✓");
          }catch(e){
            App.toast("导入失败：" + (e.message || "JSON 格式无效"));
          }
          impFile.value = "";
        };
        reader.readAsText(impFile.files[0], "utf-8");
      });
      body.appendChild(impFile);

      var impBtn = el("button", "sheet-btn", "导入行程 JSON");
      impBtn.type = "button";
      impBtn.addEventListener("click", function(){ impFile.click(); });
      topActs.appendChild(impBtn);
      body.appendChild(topActs);

      var idx = Store.loadIndex();
      var activeId = Store.getActiveTripId();
      var ongoing = idx.trips.filter(function(t){ return !t.archived; });
      var archived = idx.trips.filter(function(t){ return !!t.archived; });

      function renderGroup(title, list){
        if(!list.length) return;
        body.appendChild(el("div", "tm-group-h", title + "（" + list.length + "）"));
        list.forEach(function(t){
          var isAct = (t.id === activeId);
          var card = el("div", "tm-card" + (isAct ? " active" : "") + (t.archived ? " archived" : ""));
          var top = el("div", "tm-card-top");
          var info = el("div", "tm-card-info");
          var ttlRow = el("div", "tm-card-title");
          ttlRow.appendChild(document.createTextNode((t.flag || "🌍") + " " + t.title));
          if(isAct) ttlRow.appendChild(el("span", "tm-active-pill", "当前"));
          info.appendChild(ttlRow);

          var metaRow = el("div", "tm-card-meta");
          var spanStr = Store.formatDateRangeShort(t.startDate, t.endDate);
          metaRow.appendChild(el("span", "", spanStr || "未设日期"));
          metaRow.appendChild(el("span", "trip-flag-badge", (t.countryName || t.country) + " · " + t.currency));
          if(t.travelers && t.travelers.length){
            metaRow.appendChild(el("span", "", t.travelers.join(" & ")));
          }
          info.appendChild(metaRow);
          info.addEventListener("click", function(){
            if(!isAct){
              App.switchTrip(t.id);
              App.toast("已切换至：" + t.title);
            }
            close();
          });
          top.appendChild(info);
          card.appendChild(top);

          var acts = el("div", "tm-card-acts");
          if(!isAct){
            var goBtn = el("button", "tm-act primary", "切换打开");
            goBtn.type = "button";
            goBtn.addEventListener("click", function(){
              App.switchTrip(t.id);
              App.toast("已切换至：" + t.title);
              close();
            });
            acts.appendChild(goBtn);
          }

          var edBtn = el("button", "tm-act", "编辑信息");
          edBtn.type = "button";
          edBtn.addEventListener("click", function(){ openTripForm(t.id); });
          acts.appendChild(edBtn);

          var dupBtn = el("button", "tm-act", "复制为模板");
          dupBtn.type = "button";
          dupBtn.addEventListener("click", function(){
            var doc = App.getResolvedDocForTrip(t.id);
            var created = Store.cloneTripAsTemplate(t.id, doc, t.title + "（模板副本）");
            App.markCatalogDirty();
            App.switchTrip(created.meta.id);
            App.toast("已复制并切换至新行程 ✓");
            close();
          });
          acts.appendChild(dupBtn);

          var expBtn = el("button", "tm-act", "导出 JSON");
          expBtn.type = "button";
          expBtn.addEventListener("click", function(){
            var doc = App.getResolvedDocForTrip(t.id);
            var bundle = Store.exportTripBundle(t.id, doc);
            var blob = new Blob([JSON.stringify(bundle, null, 2)], { type:"application/json" });
            var a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = "trip-" + t.id + ".json";
            a.click();
            setTimeout(function(){ URL.revokeObjectURL(a.href); }, 1000);
            App.toast("已导出整趟行程 JSON ✓");
          });
          acts.appendChild(expBtn);

          var arcBtn = el("button", "tm-act", t.archived ? "取消归档" : "归档");
          arcBtn.type = "button";
          arcBtn.addEventListener("click", function(){
            Store.updateTripMeta(t.id, { archived: !t.archived });
            App.markCatalogDirty();
            if(typeof App.syncNow === "function") App.syncNow(false);
            openTripManager();
          });
          acts.appendChild(arcBtn);

          if(!isAct && t.id !== Store.DEFAULT_TRIP_ID){
            var delBtn = el("button", "tm-act danger", "删除");
            delBtn.type = "button";
            delBtn.addEventListener("click", function(){
              if(!delBtn.dataset.arm){
                delBtn.dataset.arm = "1";
                delBtn.textContent = "再点确认删";
                setTimeout(function(){
                  if(delBtn.dataset.arm){ delete delBtn.dataset.arm; delBtn.textContent = "删除"; }
                }, 3000);
                return;
              }
              Store.deleteTrip(t.id);
              App.markCatalogDirty();
              if(typeof App.syncNow === "function") App.syncNow(false);
              App.toast("已删除行程：" + t.title);
              openTripManager();
            });
            acts.appendChild(delBtn);
          }

          card.appendChild(acts);
          body.appendChild(card);
        });
      }

      renderGroup("进行中 / 计划中", ongoing);
      renderGroup("已归档旅程", archived);
    });
  }

  /* ==================== 2. CREATE / EDIT TRIP FORM ==================== */
  function openTripForm(editTripId){
    var App = global.TripApp;
    var Store = global.TripStore;
    var isEdit = !!editTripId;
    var curMeta = isEdit ? Store.getTripMeta(editTripId) : null;

    openSheet(isEdit ? ("编辑旅程 · " + curMeta.title) : "新建出国行程", function(body, close){
      var form = el("form", "crud-form");
      var sec = el("div", "sheet-sec");

      var titleIn = makeInput("text", isEdit ? curMeta.title : "", "如：2027 曼谷清迈五日行");
      titleIn.required = true;
      titleIn.maxLength = 32;
      sec.appendChild(fieldWrap("旅程名称", titleIn));

      var presetOpts = Object.keys(global.COUNTRY_PRESETS).map(function(k){
        var p = global.COUNTRY_PRESETS[k];
        return [k, p.flag + " " + p.name + "（" + p.currency + "）"];
      });
      var countrySel = makeSelect(presetOpts, isEdit ? curMeta.country : "TH");
      var cityIn = makeInput("text", isEdit ? (curMeta.subtitle || "") : "曼谷", "主要城市（用于默认天气与行程标题）");
      var row1 = el("div", "crud-row");
      row1.appendChild(fieldWrap("目的地国家预设", countrySel));
      row1.appendChild(fieldWrap("主城市 / 副标题", cityIn));
      sec.appendChild(row1);

      var initPreset = global.getCountryPreset(countrySel.value);
      var curCodeIn = makeInput("text", isEdit ? curMeta.currency : initPreset.currency, "如 THB / EUR / USD");
      curCodeIn.maxLength = 6;
      var curSymIn = makeInput("text", isEdit ? curMeta.currencySymbol : initPreset.currencySymbol, "如 ฿ / € / $");
      curSymIn.maxLength = 4;
      var rateIn = makeInput("number", isEdit ? curMeta.defaultRate : initPreset.defaultRate, "1元折合外币");
      rateIn.step = "0.001";
      var rowCur = el("div", "crud-row three");
      rowCur.appendChild(fieldWrap("当地币种代码", curCodeIn));
      rowCur.appendChild(fieldWrap("币种符号", curSymIn));
      rowCur.appendChild(fieldWrap("默认汇率(1元≈)", rateIn));
      sec.appendChild(rowCur);

      countrySel.addEventListener("change", function(){
        var p = global.getCountryPreset(countrySel.value);
        curCodeIn.value = p.currency;
        curSymIn.value = p.currencySymbol;
        rateIn.value = String(p.defaultRate);
        if(!isEdit && p.defaultCities && p.defaultCities[0]) cityIn.value = p.defaultCities[0];
      });

      var todayIso = new Date().toISOString().slice(0, 10);
      var startIn = makeInput("date", isEdit ? curMeta.startDate : todayIso);
      var endDefault = isEdit ? curMeta.endDate : (function(){
        var d = new Date();
        d.setDate(d.getDate() + 4);
        return d.toISOString().slice(0, 10);
      })();
      var endIn = makeInput("date", endDefault);
      var rowDates = el("div", "crud-row");
      rowDates.appendChild(fieldWrap("出发日期", startIn));
      rowDates.appendChild(fieldWrap("返程日期", endIn));
      sec.appendChild(rowDates);

      var shiftDatesCb = null;
      if(isEdit){
        var shiftLbl = el("label", "crud-check");
        shiftDatesCb = document.createElement("input");
        shiftDatesCb.type = "checkbox";
        shiftDatesCb.checked = true;
        shiftLbl.appendChild(shiftDatesCb);
        shiftLbl.appendChild(el("span", "", "修改出发日时自动顺延各天日期（建议保持勾选）"));
        sec.appendChild(shiftLbl);
      }

      var t1In = makeInput("text", (isEdit && curMeta.travelers && curMeta.travelers[0]) || "我", "同行人 1");
      var t2In = makeInput("text", (isEdit && curMeta.travelers && curMeta.travelers[1]) || "她", "同行人 2");
      t1In.maxLength = 10; t2In.maxLength = 10;
      var rowTrav = el("div", "crud-row");
      rowTrav.appendChild(fieldWrap("记账人 1（默认我）", t1In));
      rowTrav.appendChild(fieldWrap("记账人 2（默认她）", t2In));
      sec.appendChild(rowTrav);

      var packCheck = null;
      if(!isEdit){
        var chkWrap = el("label", "crud-check");
        packCheck = document.createElement("input");
        packCheck.type = "checkbox";
        packCheck.checked = true;
        chkWrap.appendChild(packCheck);
        chkWrap.appendChild(el("span", "", "一键复用通用行前打包清单（护照/信用卡/流量卡/充电宝等）"));
        sec.appendChild(chkWrap);
      }

      form.appendChild(sec);

      var acts = el("div", "sheet-actions");
      var backBtn = el("button", "sheet-btn", "返回列表");
      backBtn.type = "button";
      backBtn.addEventListener("click", openTripManager);
      acts.appendChild(backBtn);

      var saveBtn = el("button", "sheet-btn primary", isEdit ? "保存旅程信息" : "创建并进入旅程 ✓");
      saveBtn.type = "submit";
      acts.appendChild(saveBtn);
      form.appendChild(acts);

      form.addEventListener("submit", function(ev){
        ev.preventDefault();
        var title = titleIn.value.trim();
        if(!title){ App.toast("请填写旅程名称"); return; }
        var p = global.getCountryPreset(countrySel.value);
        var curCode = (curCodeIn.value.trim().toUpperCase() || p.currency).slice(0, 6);
        var curSym = (curSymIn.value.trim() || p.currencySymbol).slice(0, 4);
        var rate = parseFloat(rateIn.value);
        if(isNaN(rate) || rate <= 0) rate = p.defaultRate;
        var travelers = [t1In.value.trim() || "我", t2In.value.trim() || "她"];

        if(isEdit){
          var oldStartIso = curMeta.startDate || "";
          var newStartIso = startIn.value || curMeta.startDate || "";
          var dateDelta = 0;
          var od = /^(\d{4})-(\d{2})-(\d{2})$/.test(oldStartIso) ? new Date(oldStartIso + "T00:00:00Z") : null;
          var nd = /^(\d{4})-(\d{2})-(\d{2})$/.test(newStartIso) ? new Date(newStartIso + "T00:00:00Z") : null;
          if(od && nd) dateDelta = Math.round((nd.getTime() - od.getTime()) / 86400000);
          Store.updateTripMeta(editTripId, {
            title: title,
            subtitle: cityIn.value.trim(),
            country: p.code,
            countryName: p.name,
            flag: p.flag,
            currency: curCode,
            currencyName: (curCode === p.currency && p.currencyName) ? p.currencyName : curCode,
            currencySymbol: curSym,
            currencyPrefix: curSym.length <= 2 ? curSym : (curCode + " "),
            defaultRate: rate,
            speechLang: p.speechLang,
            startDate: startIn.value || curMeta.startDate,
            endDate: endIn.value || curMeta.endDate,
            travelers: travelers
          });
          if(dateDelta !== 0 && (!shiftDatesCb || shiftDatesCb.checked) && typeof App.shiftTripDatesForMeta === "function"){
            App.shiftTripDatesForMeta(editTripId, dateDelta);
          }
          App.markCatalogDirty();
          if(Store.getActiveTripId() === editTripId){
            App.reloadActiveTrip();
          }else if(typeof App.syncNow === "function"){
            App.syncNow(false);
          }
          App.toast("旅程信息已更新 ✓");
          close();
        }else{
          var created = Store.createTripFromForm({
            title: title,
            country: p.code,
            city: cityIn.value.trim(),
            currency: curCode,
            currencySymbol: curSym,
            defaultRate: rate,
            startDate: startIn.value || todayIso,
            endDate: endIn.value || startIn.value || todayIso,
            travelers: travelers,
            includeUniversalPack: !!(packCheck && packCheck.checked)
          });
          App.markCatalogDirty();
          App.switchTrip(created.meta.id);
          App.toast("已创建新旅程：" + created.meta.title + " ✓");
          close();
        }
      });

      body.appendChild(form);
    });
  }

  /* ==================== 3. DAY ADD / EDIT ==================== */
  function openDayEditor(slotIdx){
    var App = global.TripApp;
    var Store = global.TripStore;
    var isNew = (slotIdx < 0);
    var doc = App.getEditableActiveDoc();
    var srcDay = isNew ? null : App.getSourceDayAtSlot(slotIdx);
    var dayIdx = -1;
    if(!isNew && srcDay){
      for(var i=0;i<doc.days.length;i++){
        if(doc.days[i].id === srcDay.id){ dayIdx = i; break; }
      }
    }
    var cur = dayIdx >= 0 ? doc.days[dayIdx] : null;

    openSheet(isNew ? "新增行程日" : ("编辑 " + cur.nav + " · " + cur.date), function(body, close){
      var form = el("form", "crud-form");
      var sec = el("div", "sheet-sec");

      var nextIso = "";
      if(isNew){
        var lastIso = (doc.tripDates && doc.tripDates.length) ? doc.tripDates[doc.tripDates.length - 1] : Store.getTripMeta().endDate;
        if(lastIso && /^\d{4}-\d{2}-\d{2}$/.test(lastIso)){
          var dt = new Date(lastIso + "T00:00:00Z");
          dt.setUTCDate(dt.getUTCDate() + 1);
          nextIso = dt.toISOString().slice(0, 10);
        }
      }
      var isoVal = isNew ? nextIso : (cur.iso || (doc.tripDates && doc.tripDates[dayIdx]) || "");
      var isoIn = makeInput("date", isoVal);
      var cityIn = makeInput("text", isNew ? "" : cur.city, "如：曼谷大皇宫 & 郑王庙一日");
      cityIn.required = true;
      var r1 = el("div", "crud-row");
      r1.appendChild(fieldWrap("日期", isoIn));
      r1.appendChild(fieldWrap("当日主题 / 城市", cityIn));
      sec.appendChild(r1);

      var wakeIn = makeInput("text", isNew ? "" : (cur.wake || ""), "如：08:00 起床 · 09:00 出门");
      var stayIn = makeInput("text", isNew ? "" : (cur.stay || ""), "如：曼谷素坤逸酒店");
      var r2 = el("div", "crud-row");
      r2.appendChild(fieldWrap("起床与出门提示（选填）", wakeIn));
      r2.appendChild(fieldWrap("当晚住宿（选填）", stayIn));
      sec.appendChild(r2);

      var costIn = makeInput("text", isNew ? "" : (cur.cost === "—" ? "" : (cur.cost || "")), "如：BTS 约 180 ฿ + 轮渡 40 ฿");
      sec.appendChild(fieldWrap("当日交通参考（选填）", costIn));

      var warnsText = (!isNew && Array.isArray(cur.warns))
        ? cur.warns.filter(function(w){ return typeof w === "string"; }).join("\n")
        : "";
      var warnsIn = makeTextarea(warnsText, "当日注意事项（每行一条）");
      sec.appendChild(fieldWrap("当日注意事项（选填，每行一条）", warnsIn));

      var latIn = makeInput("number", (!isNew && cur.lat != null) ? cur.lat : "", "自动按城市匹配");
      latIn.step = "0.001";
      var lonIn = makeInput("number", (!isNew && cur.lon != null) ? cur.lon : "", "自动按城市匹配");
      lonIn.step = "0.001";
      var r3 = el("div", "crud-row");
      r3.appendChild(fieldWrap("天气纬度 lat（留空自动匹配）", latIn));
      r3.appendChild(fieldWrap("天气经度 lon（留空自动匹配）", lonIn));
      sec.appendChild(r3);

      form.appendChild(sec);

      var acts = el("div", "sheet-actions");
      if(!isNew && doc.days.length > 1){
        var delBtn = el("button", "sheet-btn danger", "删除这天");
        delBtn.type = "button";
        delBtn.addEventListener("click", function(){
          if(!delBtn.dataset.arm){
            delBtn.dataset.arm = "1";
            delBtn.textContent = "再点确认删除";
            setTimeout(function(){ if(delBtn.dataset.arm){ delete delBtn.dataset.arm; delBtn.textContent = "删除这天"; } }, 3000);
            return;
          }
          if(typeof App.handleDayDelete === "function"){
            App.handleDayDelete(doc, dayIdx);
          }else{
            var oldDates = Array.isArray(doc.tripDates) ? doc.tripDates.slice() : doc.days.map(function(d){ return d.iso || ""; });
            doc.days.splice(dayIdx, 1);
            oldDates.splice(dayIdx, 1);
            doc.days.forEach(function(d, idx){
              d.nav = "D" + (idx + 1);
              if(!d.iso && oldDates[idx]) d.iso = oldDates[idx];
            });
            doc.tripDates = doc.days.map(function(d, idx){ return d.iso || oldDates[idx] || ""; });
          }
          App.commitActiveDoc(doc, { resetDayMap: true, jumpPage: Math.max(0, dayIdx - 1) });
          App.toast("已删除该行程日");
          close();
        });
        acts.appendChild(delBtn);
      }
      var saveBtn = el("button", "sheet-btn primary", isNew ? "添加这一天 ✓" : "保存当日信息 ✓");
      saveBtn.type = "submit";
      acts.appendChild(saveBtn);
      form.appendChild(acts);

      form.addEventListener("submit", function(ev){
        ev.preventDefault();
        var city = cityIn.value.trim();
        if(!city){ App.toast("请填写当日主题或城市"); return; }
        var iso = isoIn.value.trim();
        var span = iso ? Store.buildDateSpan(iso, iso) : [];
        var dateLbl = span.length ? span[0].date : (isNew ? ("Day " + (doc.days.length + 1)) : cur.date);
        var wkLbl = span.length ? span[0].wk : (isNew ? "" : cur.wk);
        var coord = global.matchCityCoord ? global.matchCityCoord(city) : null;
        var latVal = latIn.value.trim() !== "" ? parseFloat(latIn.value) : (coord ? coord.lat : null);
        var lonVal = lonIn.value.trim() !== "" ? parseFloat(lonIn.value) : (coord ? coord.lon : null);
        var warnsArr = warnsIn.value.split(/\r?\n/).map(function(x){ return x.trim(); }).filter(Boolean);

        if(isNew){
          var newId = "d" + (doc.days.length + 1) + "_" + Date.now().toString(36).slice(-3);
          doc.days.push({
            id: newId,
            nav: "D" + (doc.days.length + 1),
            date: dateLbl,
            iso: iso,
            wk: wkLbl,
            city: city,
            cost: costIn.value.trim() || "—",
            wake: wakeIn.value.trim(),
            stay: stayIn.value.trim(),
            lat: isNaN(latVal) ? null : latVal,
            lon: isNaN(lonVal) ? null : lonVal,
            blocks: [],
            warns: warnsArr
          });
          doc.tripDates = doc.days.map(function(d, idx){ return d.iso || (doc.tripDates && doc.tripDates[idx]) || ""; });
          if(iso){
            var m = Store.getTripMeta();
            if(!m.endDate || iso > m.endDate) Store.updateTripMeta(m.id, { endDate: iso });
            App.markCatalogDirty();
          }
          App.commitActiveDoc(doc, { resetDayMap: true, jumpPage: doc.days.length - 1 });
          App.toast("已新增 " + doc.days[doc.days.length - 1].nav + " ✓");
        }else{
          cur.city = city;
          cur.date = dateLbl;
          cur.wk = wkLbl;
          if(iso) cur.iso = iso;
          cur.wake = wakeIn.value.trim();
          cur.stay = stayIn.value.trim();
          cur.cost = costIn.value.trim() || "—";
          cur.warns = warnsArr;
          cur.lat = isNaN(latVal) ? null : latVal;
          cur.lon = isNaN(lonVal) ? null : lonVal;
          doc.tripDates = doc.days.map(function(d, idx){ return d.iso || (doc.tripDates && doc.tripDates[idx]) || ""; });
          App.commitActiveDoc(doc);
          App.toast("已保存当日信息 ✓");
        }
        close();
      });

      body.appendChild(form);
    });
  }

  /* ==================== 4. STOP FULL EDITOR (TIME / REDLINE / TRANSIT / MEALS / MAP) ==================== */
  function openStopEditor(srcDayId, entryKey, isCustom){
    var App = global.TripApp;
    var doc = App.getEditableActiveDoc();
    var dayIdx = -1;
    for(var i=0;i<doc.days.length;i++){
      if(doc.days[i].id === srcDayId){ dayIdx = i; break; }
    }
    if(dayIdx < 0) return;

    var isNew = (entryKey === null || entryKey === undefined);
    var curBlock = null;
    if(!isNew){
      if(isCustom){
        var plan = App.planLoad();
        curBlock = plan.days && plan.days[srcDayId] && plan.days[srcDayId].custom && plan.days[srcDayId].custom[entryKey];
      }else{
        var origIdx = parseInt(entryKey, 10);
        curBlock = doc.days[dayIdx].blocks[origIdx];
      }
    }
    if(!isNew && !curBlock) return;

    openSheet(isNew ? ("新增站点 · " + doc.days[dayIdx].nav) : ("编辑站点 · " + curBlock.tt), function(body, close){
      var form = el("form", "crud-form");

      /* Basic Info */
      var sec1 = el("div", "sheet-sec");
      sec1.appendChild(el("div", "sheet-sec-h", "基本信息与地图导航"));

      var tIn = makeInput("text", isNew ? "10:00–12:00" : (curBlock.t || ""), "如：10:00–12:00");
      var typeVal = isNew ? STOP_TYPES[0] : (curBlock.type || STOP_TYPES[0]);
      var typeOpts = STOP_TYPES.slice();
      if(typeOpts.indexOf(typeVal) < 0) typeOpts.unshift(typeVal);
      var typeSel = makeSelect(typeOpts, typeVal);
      var rBasic = el("div", "crud-row");
      rBasic.appendChild(fieldWrap("时间段", tIn));
      rBasic.appendChild(fieldWrap("类型", typeSel));
      sec1.appendChild(rBasic);

      var ttIn = makeInput("text", isNew ? "" : (curBlock.tt || ""), "地点或活动标题（必填）");
      ttIn.required = true;
      var badgeIn = makeInput("text", isNew ? "" : (curBlock.badge || ""), "如：21:00 打烊 / 需预约");
      var rTitle = el("div", "crud-row");
      rTitle.appendChild(fieldWrap("站点标题", ttIn));
      rTitle.appendChild(fieldWrap("醒目标签（选填）", badgeIn));
      sec1.appendChild(rTitle);

      var mapIn = makeInput("text", isNew ? "" : (curBlock.map || ""), "地名/地址，或直接粘贴 Google Maps 链接");
      sec1.appendChild(fieldWrap("Google / Apple 地图导航地点（选填）", mapIn));

      var redIn = makeTextarea(isNew ? "" : (curBlock.redline || ""), "如：末班车 22:30 / 需提前预约 / 仅收现金");
      redIn.style.minHeight = "56px";
      sec1.appendChild(fieldWrap("🚨 常显红线注意事项（选填）", redIn));

      var descIn = makeTextarea(isNew ? "" : stripTags(curBlock.d || ""), "详细攻略、路线说明或游玩建议");
      sec1.appendChild(fieldWrap("详细说明", descIn));

      var photoIn = makeInput("text", isNew ? "" : (curBlock.photo || ""), "可选：推荐机位 / 打卡看点");
      sec1.appendChild(fieldWrap("看点 / 机位备注（选填）", photoIn));
      form.appendChild(sec1);

      /* Transport Timetable Rows */
      var sec2 = el("div", "sheet-sec");
      sec2.appendChild(el("div", "sheet-sec-h", "🚆 交通班次 / 换乘节点（选填）"));
      var listTitleIn = makeInput("text", (!isNew && curBlock.list && curBlock.list.h) ? curBlock.list.h : "", "班次表标题，如：机场快线班次");
      sec2.appendChild(listTitleIn);
      var tRowsBox = el("div", "crud-sublist");
      sec2.appendChild(tRowsBox);

      function addTransitRow(r){
        var item = el("div", "crud-subitem");
        var top = el("div", "crud-subitem-top");
        var tm = makeInput("text", r && r.time || "", "时间/方式，如 11:56 → 12:40");
        tm.style.flex = "0 0 42%";
        var bd = makeInput("text", r && stripTags(r.body || "") || "", "说明/票价/换乘提示");
        bd.style.flex = "1";
        var del = el("button", "crud-del-x", "×");
        del.type = "button";
        del.addEventListener("click", function(){ item.remove(); });
        top.appendChild(tm);
        top.appendChild(bd);
        top.appendChild(del);
        item.appendChild(top);

        var recLbl = el("label", "crud-check");
        recLbl.style.padding = "4px 8px";
        recLbl.style.fontSize = "12px";
        var recCb = document.createElement("input");
        recCb.type = "checkbox";
        recCb.checked = !!(r && r.rec);
        recLbl.appendChild(recCb);
        recLbl.appendChild(el("span", "", "标为「推荐」班次"));
        item.appendChild(recLbl);
        item._refs = { tm: tm, bd: bd, rec: recCb, place: (r && r.place) ? String(r.place) : "" };
        tRowsBox.appendChild(item);
      }
      if(!isNew && curBlock.list && Array.isArray(curBlock.list.rows)){
        curBlock.list.rows.forEach(addTransitRow);
      }
      var addTRowBtn = el("button", "crud-add-inline", "+ 添加一条交通班次");
      addTRowBtn.type = "button";
      addTRowBtn.addEventListener("click", function(){ addTransitRow({}); });
      sec2.appendChild(addTRowBtn);
      form.appendChild(sec2);

      /* Dining Options */
      var sec3 = el("div", "sheet-sec");
      sec3.appendChild(el("div", "sheet-sec-h", "🍜 吃饭备选餐厅（选填）"));
      var mealTitleIn = makeInput("text", (!isNew && curBlock.meal) ? curBlock.meal : "", "如：午餐二选一 / 晚餐备选");
      sec3.appendChild(mealTitleIn);
      var mRowsBox = el("div", "crud-sublist");
      sec3.appendChild(mRowsBox);

      function addMealRow(o){
        var item = el("div", "crud-subitem");
        var top = el("div", "crud-subitem-top");
        var nm = makeInput("text", o && o.n || "", "餐厅名称");
        nm.style.flex = "1";
        var mq = makeInput("text", o && o.mapq || "", "地图搜索词/链接（选填）");
        mq.style.flex = "1";
        var del = el("button", "crud-del-x", "×");
        del.type = "button";
        del.addEventListener("click", function(){ item.remove(); });
        top.appendChild(nm);
        top.appendChild(mq);
        top.appendChild(del);
        item.appendChild(top);
        var exp = makeInput("text", o && o.e || "", "推荐菜、人均、营业时间或排队提醒");
        item.appendChild(exp);
        item._refs = { nm: nm, mq: mq, exp: exp };
        mRowsBox.appendChild(item);
      }
      if(!isNew && Array.isArray(curBlock.opts)){
        curBlock.opts.forEach(addMealRow);
      }
      var addMRowBtn = el("button", "crud-add-inline", "+ 添加一家备选餐厅");
      addMRowBtn.type = "button";
      addMRowBtn.addEventListener("click", function(){ addMealRow({}); });
      sec3.appendChild(addMRowBtn);
      form.appendChild(sec3);

      var acts = el("div", "sheet-actions");
      if(!isNew){
        var delStopBtn = el("button", "sheet-btn danger", "删除此站");
        delStopBtn.type = "button";
        delStopBtn.addEventListener("click", function(){
          if(!delStopBtn.dataset.arm){
            delStopBtn.dataset.arm = "1";
            delStopBtn.textContent = "再点确认删除";
            setTimeout(function(){ if(delStopBtn.dataset.arm){ delete delStopBtn.dataset.arm; delStopBtn.textContent = "删除此站"; } }, 3000);
            return;
          }
          if(isCustom){
            App.planDeleteCustom(srcDayId, entryKey);
          }else{
            var idx = parseInt(entryKey, 10);
            doc.days[dayIdx].blocks.splice(idx, 1);
            if(typeof App.shiftDayStateAfterDelete === "function"){
              App.shiftDayStateAfterDelete(srcDayId, idx);
            }
            App.commitActiveDoc(doc);
            App.toast("已删除该站点");
          }
          close();
        });
        acts.appendChild(delStopBtn);
      }
      var saveBtn = el("button", "sheet-btn primary", isNew ? "添加到当天行程 ✓" : "保存站点修改 ✓");
      saveBtn.type = "submit";
      acts.appendChild(saveBtn);
      form.appendChild(acts);

      form.addEventListener("submit", function(ev){
        ev.preventDefault();
        var tt = ttIn.value.trim();
        if(!tt){ App.toast("请填写站点标题"); return; }

        var tRows = [];
        Array.prototype.slice.call(tRowsBox.children).forEach(function(ch){
          if(!ch._refs) return;
          var tm = ch._refs.tm.value.trim();
          var bd = ch._refs.bd.value.trim();
          if(!tm && !bd) return;
          var r = { time: tm || "班次", body: bd };
          if(ch._refs.place) r.place = ch._refs.place;
          if(ch._refs.rec.checked) r.rec = 1;
          tRows.push(r);
        });

        var mOpts = [];
        Array.prototype.slice.call(mRowsBox.children).forEach(function(ch){
          if(!ch._refs) return;
          var nm = ch._refs.nm.value.trim();
          if(!nm) return;
          var opt = { n: nm, e: ch._refs.exp.value.trim() };
          var mq = ch._refs.mq.value.trim();
          if(mq) opt.mapq = mq;
          mOpts.push(opt);
        });

        var built = {
          t: tIn.value.trim() || "待定",
          type: typeSel.value,
          tt: tt,
          d: descIn.value.trim()
        };
        if(badgeIn.value.trim()) built.badge = badgeIn.value.trim();
        if(mapIn.value.trim()) built.map = mapIn.value.trim();
        if(redIn.value.trim()) built.redline = redIn.value.trim();
        if(photoIn.value.trim()) built.photo = photoIn.value.trim();
        if(tRows.length) built.list = { h: listTitleIn.value.trim() || "交通与衔接班次", rows: tRows };
        if(mOpts.length){
          built.meal = mealTitleIn.value.trim() || "备选餐厅";
          built.opts = mOpts;
        }
        /* Mark as plain-text edited so renderer safely uses textContent */
        built._plain = true;

        if(isNew){
          doc.days[dayIdx].blocks.push(built);
          App.commitActiveDoc(doc);
          App.toast("已添加站点：" + tt + " ✓");
        }else if(isCustom){
          built.id = entryKey;
          built.ts = (typeof global.nextSyncTs === "function") ? global.nextSyncTs(0) : Date.now();
          App.updateCustomStop(srcDayId, entryKey, built);
          App.toast("已保存临时站点修改 ✓");
        }else{
          var origIdx = parseInt(entryKey, 10);
          doc.days[dayIdx].blocks[origIdx] = built;
          App.commitActiveDoc(doc);
          App.toast("已保存站点修改 ✓");
        }
        close();
      });

      body.appendChild(form);
    });
  }

  /* ==================== 5. HOTEL ADDRESS CARD EDITOR ==================== */
  function openHotelEditor(editStayKey){
    var App = global.TripApp;
    var doc = App.getEditableActiveDoc();
    var isEdit = !!(editStayKey && doc.hotels && doc.hotels[editStayKey]);
    var cur = isEdit ? doc.hotels[editStayKey] : {};
    var curMeta = null;
    if(isEdit && Array.isArray(doc.hotelMeta)){
      for(var i=0;i<doc.hotelMeta.length;i++){
        if(doc.hotelMeta[i].stay === editStayKey){ curMeta = doc.hotelMeta[i]; break; }
      }
    }

    openSheet(isEdit ? ("编辑酒店卡 · " + editStayKey) : "新增酒店地址卡", function(body, close){
      var form = el("form", "crud-form");
      var sec = el("div", "sheet-sec");

      var stayIn = makeInput("text", isEdit ? editStayKey : "", "简短中文名，如：曼谷素坤逸万豪");
      stayIn.required = true;
      var daysIn = makeInput("text", (curMeta && curMeta.days) || "", "入住天数，如：D1–D3 · 3 晚");
      var r1 = el("div", "crud-row");
      r1.appendChild(fieldWrap("酒店简称", stayIn));
      r1.appendChild(fieldWrap("入住晚数标注", daysIn));
      sec.appendChild(r1);

      var localIn = makeInput("text", cur.jp || "", "当地语言/英文全名（大字出示给司机看）");
      localIn.required = true;
      sec.appendChild(fieldWrap("当地语言 / 英文酒店名（大字出示）", localIn));

      var addrIn = makeTextarea(cur.addr || "", "当地语言完整地址（出租车/问路出示）");
      addrIn.required = true;
      sec.appendChild(fieldWrap("详细地址", addrIn));

      var telIn = makeInput("text", cur.tel || "", "前台电话（如 +66-2-xxx-xxxx）");
      var mapIn = makeInput("text", cur.mapQ || "", "地图搜索词或 Google Maps 链接");
      var r2 = el("div", "crud-row");
      r2.appendChild(fieldWrap("前台电话", telIn));
      r2.appendChild(fieldWrap("导航地址 / 链接", mapIn));
      sec.appendChild(r2);

      var bookingIn = makeInput("text", cur.bookingNo || "", "酒店预订确认号 / 订单号（选填，卡片可一键复制）");
      sec.appendChild(fieldWrap("预订确认号（选填）", bookingIn));

      var subIn = makeInput("text", cur.sub || "", "周边地铁站、入住时间或寄存行李备注");
      sec.appendChild(fieldWrap("交通与入住备注", subIn));
      form.appendChild(sec);

      var acts = el("div", "sheet-actions");
      if(isEdit){
        var delBtn = el("button", "sheet-btn danger", "删除酒店卡");
        delBtn.type = "button";
        delBtn.addEventListener("click", function(){
          if(!delBtn.dataset.arm){
            delBtn.dataset.arm = "1"; delBtn.textContent = "再点确认删";
            setTimeout(function(){ if(delBtn.dataset.arm){ delete delBtn.dataset.arm; delBtn.textContent = "删除酒店卡"; } }, 3000);
            return;
          }
          delete doc.hotels[editStayKey];
          doc.hotelMeta = (doc.hotelMeta || []).filter(function(m){ return m.stay !== editStayKey; });
          App.commitActiveDoc(doc);
          App.toast("已删除酒店地址卡");
          close();
        });
        acts.appendChild(delBtn);
      }
      var saveBtn = el("button", "sheet-btn primary", "保存酒店地址卡 ✓");
      saveBtn.type = "submit";
      acts.appendChild(saveBtn);
      form.appendChild(acts);

      form.addEventListener("submit", function(ev){
        ev.preventDefault();
        var key = stayIn.value.trim();
        if(!key || !localIn.value.trim()){ App.toast("请填写酒店简称与当地名称"); return; }
        if(!doc.hotels) doc.hotels = {};
        if(!Array.isArray(doc.hotelMeta)) doc.hotelMeta = [];
        var prevHotel = (isEdit && doc.hotels[editStayKey]) ? doc.hotels[editStayKey] : {};
        if(isEdit && key !== editStayKey){
          delete doc.hotels[editStayKey];
          doc.hotelMeta = doc.hotelMeta.filter(function(m){ return m.stay !== editStayKey; });
        }
        doc.hotels[key] = Object.assign({}, prevHotel, {
          jp: localIn.value.trim(),
          cn: key,
          addr: addrIn.value.trim(),
          tel: telIn.value.trim(),
          sub: subIn.value.trim(),
          bookingNo: bookingIn.value.trim(),
          mapQ: mapIn.value.trim() || localIn.value.trim()
        });
        var found = false;
        for(var k=0;k<doc.hotelMeta.length;k++){
          if(doc.hotelMeta[k].stay === key){
            doc.hotelMeta[k].days = daysIn.value.trim() || "住宿酒店";
            found = true; break;
          }
        }
        if(!found) doc.hotelMeta.push({ stay: key, days: daysIn.value.trim() || "住宿酒店" });
        App.commitActiveDoc(doc);
        App.toast("已保存酒店地址卡 ✓");
        close();
      });

      body.appendChild(form);
    });
  }

  /* ==================== 6. FLIGHT / INTERCITY BOARDING PASS EDITOR ==================== */
  function openFlightEditor(flightIdx){
    var App = global.TripApp;
    var doc = App.getEditableActiveDoc();
    var isEdit = (flightIdx >= 0 && doc.flights && doc.flights[flightIdx]);
    var cur = isEdit ? doc.flights[flightIdx] : null;

    openSheet(isEdit ? "编辑航班 / 车次卡" : "新增航班 / 城际车次卡", function(body, close){
      var form = el("form", "crud-form");
      var sec = el("div", "sheet-sec");

      var dayOpts = doc.days.map(function(d){
        return [d.id, d.nav + " · " + d.date + " " + String(d.city || "").slice(0, 10)];
      });
      var daySel = makeSelect(dayOpts, (cur && cur.dayId) || (doc.days[0] && doc.days[0].id) || "d1");
      var titleIn = makeInput("text", cur ? cur.title : "", "如：去程 · 成都 → 曼谷");
      titleIn.required = true;
      var r1 = el("div", "crud-row");
      r1.appendChild(fieldWrap("关联行程日", daySel));
      r1.appendChild(fieldWrap("行程标题", titleIn));
      sec.appendChild(r1);

      sec.appendChild(el("div", "sheet-sec-h", "✈️ 航段 / 中转（支持多段联程与中转提示）"));
      var legsBox = el("div", "crud-sublist legs-box");
      sec.appendChild(legsBox);

      function addTransitHint(hintText){
        var item = el("div", "crud-subitem");
        var top = el("div", "crud-subitem-top");
        var tx = makeInput("text", hintText || "", "中转停留/换乘提示，如：香港 T1 中转 1h25m · 行李直挂");
        tx.style.flex = "1";
        var del = el("button", "crud-del-x", "×");
        del.type = "button";
        del.addEventListener("click", function(){ item.remove(); });
        top.appendChild(tx);
        top.appendChild(del);
        item.appendChild(top);
        item._refs = { transfer: tx };
        legsBox.appendChild(item);
      }

      function addLegRow(leg){
        leg = leg || {};
        var item = el("div", "crud-subitem leg-item");
        var depTimeIn = makeInput("text", leg.depTime || "", "出发时间 09:00");
        var depCodeIn = makeInput("text", leg.depCode || "", "代码如 CTU");
        var depAptIn = makeInput("text", leg.depApt || "", "出发航站楼/车站");
        var rDep = el("div", "crud-row three");
        rDep.appendChild(fieldWrap("出发时间", depTimeIn));
        rDep.appendChild(fieldWrap("出发代码", depCodeIn));
        rDep.appendChild(fieldWrap("出发机场/站", depAptIn));
        item.appendChild(rDep);

        var arrTimeIn = makeInput("text", leg.arrTime || "", "到达时间 12:30");
        var arrCodeIn = makeInput("text", leg.arrCode || "", "代码如 BKK");
        var arrAptIn = makeInput("text", leg.arrApt || "", "到达航站楼/车站");
        var rArr = el("div", "crud-row three");
        rArr.appendChild(fieldWrap("到达时间", arrTimeIn));
        rArr.appendChild(fieldWrap("到达代码", arrCodeIn));
        rArr.appendChild(fieldWrap("到达机场/站", arrAptIn));
        item.appendChild(rArr);

        var noIn = makeInput("text", leg.flightNo || "", "航班号/车次，如 CA471");
        var durIn = makeInput("text", leg.dur || "", "飞行/车程时长，如 3h10m");
        var rNo = el("div", "crud-row");
        rNo.appendChild(fieldWrap("航班号 / 车次", noIn));
        rNo.appendChild(fieldWrap("预计时长", durIn));
        item.appendChild(rNo);

        var del = el("button", "crud-del-x", "×");
        del.type = "button";
        del.addEventListener("click", function(){ item.remove(); });
        var foot = el("div", "crud-subitem-top");
        foot.style.justifyContent = "flex-end";
        foot.appendChild(el("span", "crud-subitem-top", "删除此航段"));
        foot.appendChild(del);
        item.appendChild(foot);

        item._refs = {
          depTime: depTimeIn, depCode: depCodeIn, depApt: depAptIn,
          arrTime: arrTimeIn, arrCode: arrCodeIn, arrApt: arrAptIn,
          flightNo: noIn, dur: durIn
        };
        legsBox.appendChild(item);
      }

      var initLegs = (cur && Array.isArray(cur.legs) && cur.legs.length) ? cur.legs : [{}];
      initLegs.forEach(function(l){
        if(l && l.transfer !== undefined && l.transfer !== null) addTransitHint(l.transfer);
        else addLegRow(l || {});
      });
      var legBtns = el("div", "sheet-actions");
      var addLegBtn = el("button", "crud-add-inline", "+ 添加一段航班 / 车次");
      addLegBtn.type = "button";
      addLegBtn.addEventListener("click", function(){ addLegRow({}); });
      legBtns.appendChild(addLegBtn);
      var addHintBtn = el("button", "crud-add-inline", "+ 添加一条中转提示");
      addHintBtn.type = "button";
      addHintBtn.addEventListener("click", function(){ addTransitHint(""); });
      legBtns.appendChild(addHintBtn);
      sec.appendChild(legBtns);

      var footTagIn = makeInput("text", cur ? (cur.footTag || "") : "出行提示", "如：值机提醒 / 转机红线");
      var footTypeSel = makeSelect([["info","普通提示"],["warn","重要红线"]], cur ? (cur.footType || "info") : "info");
      var rFt = el("div", "crud-row");
      rFt.appendChild(fieldWrap("底部标签", footTagIn));
      rFt.appendChild(fieldWrap("提醒级别", footTypeSel));
      sec.appendChild(rFt);

      var footIn = makeTextarea(cur ? (cur.foot || "") : "", "值机、行李直挂、机场交通或早起红线说明");
      sec.appendChild(fieldWrap("备注说明", footIn));
      form.appendChild(sec);

      var acts = el("div", "sheet-actions");
      if(isEdit){
        var delBtn = el("button", "sheet-btn danger", "删除此卡");
        delBtn.type = "button";
        delBtn.addEventListener("click", function(){
          if(!delBtn.dataset.arm){
            delBtn.dataset.arm = "1"; delBtn.textContent = "再点确认删";
            setTimeout(function(){ if(delBtn.dataset.arm){ delete delBtn.dataset.arm; delBtn.textContent = "删除此卡"; } }, 3000);
            return;
          }
          doc.flights.splice(flightIdx, 1);
          App.commitActiveDoc(doc);
          App.toast("已删除航班/车次卡");
          close();
        });
        acts.appendChild(delBtn);
      }
      var saveBtn = el("button", "sheet-btn primary", "保存登机牌卡 ✓");
      saveBtn.type = "submit";
      acts.appendChild(saveBtn);
      form.appendChild(acts);

      form.addEventListener("submit", function(ev){
        ev.preventDefault();
        var title = titleIn.value.trim();
        if(!title){ App.toast("请填写标题"); return; }
        var dayId = daySel.value;
        var dIdx = 0;
        var dayObj = doc.days[0];
        for(var k=0;k<doc.days.length;k++){
          if(doc.days[k].id === dayId){ dIdx = k; dayObj = doc.days[k]; break; }
        }
        var legs = [];
        Array.prototype.slice.call(legsBox.children).forEach(function(ch){
          if(!ch._refs) return;
          if(ch._refs.transfer){
            var tt = ch._refs.transfer.value.trim();
            if(tt) legs.push({ transfer: tt });
            return;
          }
          var r = ch._refs;
          var depTime = r.depTime.value.trim();
          var depCode = r.depCode.value.trim().toUpperCase();
          var depApt = r.depApt.value.trim();
          var arrTime = r.arrTime.value.trim();
          var arrCode = r.arrCode.value.trim().toUpperCase();
          var arrApt = r.arrApt.value.trim();
          var flightNo = r.flightNo.value.trim();
          var dur = r.dur.value.trim();
          if(!depTime && !depCode && !depApt && !arrTime && !arrCode && !arrApt && !flightNo && !dur) return;
          legs.push({
            depTime: depTime || "—",
            depCode: depCode || "DEP",
            depApt: depApt,
            arrTime: arrTime || "—",
            arrCode: arrCode || "ARR",
            arrApt: arrApt,
            flightNo: flightNo || "直达",
            dur: dur
          });
        });
        if(!legs.some(function(l){ return !l.transfer; })){
          App.toast("请至少填写一段航班 / 车次信息");
          return;
        }
        var built = {
          day: (dayObj ? (dayObj.nav + " · " + dayObj.date + (dayObj.wk ? (" " + dayObj.wk.replace("周", "")) : "")) : "D1"),
            dayId: dayId,
          dayIdx: dIdx,
          title: title,
          legs: legs,
          footType: footTypeSel.value,
          footTag: footTagIn.value.trim(),
          foot: footIn.value.trim()
        };
        if(!Array.isArray(doc.flights)) doc.flights = [];
        if(isEdit) doc.flights[flightIdx] = built;
        else doc.flights.push(built);
        App.commitActiveDoc(doc);
        App.toast("已保存航班/车次卡 ✓");
        close();
      });

      body.appendChild(form);
    });
  }

  /* ==================== 7. PACKING ITEM ADD ==================== */
  function openPackItemModal(){
    var App = global.TripApp;
    var doc = App.getEditableActiveDoc();

    openSheet("新增行前必带物品", function(body, close){
      var form = el("form", "crud-form");
      var sec = el("div", "sheet-sec");

      var grpOpts = (doc.packGroups || []).map(function(g){ return [g.id, g.title]; });
      grpOpts.push(["__new__", "＋ 新建分组…"]);
      var grpSel = makeSelect(grpOpts, grpOpts[0][0]);
      var newGrpIn = makeInput("text", "", "输入新分组名称，如：海岛防晒装备");
      newGrpIn.style.display = (grpSel.value === "__new__") ? "" : "none";
      grpSel.addEventListener("change", function(){
        newGrpIn.style.display = (grpSel.value === "__new__") ? "" : "none";
      });
      sec.appendChild(fieldWrap("所属分组", grpSel));
      sec.appendChild(newGrpIn);

      var nameIn = makeInput("text", "", "物品名称，如：驾照翻译件 / 转换插头");
      nameIn.required = true;
      var tagSel = makeSelect([["","无标签"],["必带","必带"],["红线","红线"]], "");
      var r1 = el("div", "crud-row");
      r1.appendChild(fieldWrap("物品名称", nameIn));
      r1.appendChild(fieldWrap("重要标签", tagSel));
      sec.appendChild(r1);

      var noteIn = makeInput("text", "", "备注说明（选填）");
      sec.appendChild(fieldWrap("备注（选填）", noteIn));
      form.appendChild(sec);

      var acts = el("div", "sheet-actions");
      var saveBtn = el("button", "sheet-btn primary", "加入行前清单 ✓");
      saveBtn.type = "submit";
      acts.appendChild(saveBtn);
      form.appendChild(acts);

      form.addEventListener("submit", function(ev){
        ev.preventDefault();
        var nm = nameIn.value.trim();
        if(!nm){ App.toast("请填写物品名称"); return; }
        if(!Array.isArray(doc.packGroups)) doc.packGroups = [];
        var gid = grpSel.value;
        var targetGrp = null;
        if(gid === "__new__"){
          var gTitle = newGrpIn.value.trim() || "自定义物品";
          targetGrp = { id: "g_" + Date.now().toString(36), title: gTitle, items: [] };
          doc.packGroups.push(targetGrp);
        }else{
          for(var i=0;i<doc.packGroups.length;i++){
            if(doc.packGroups[i].id === gid){ targetGrp = doc.packGroups[i]; break; }
          }
          if(!targetGrp){
            targetGrp = { id: "g_custom", title: "自定义物品", items: [] };
            doc.packGroups.push(targetGrp);
          }
        }
        var item = { id: "pc_" + Date.now().toString(36) + "_" + Math.floor(Math.random()*100), name: nm, note: noteIn.value.trim() };
        if(tagSel.value) item.tag = tagSel.value;
        targetGrp.items.push(item);
        App.commitActiveDoc(doc);
        App.toast("已添加到行前清单 ✓");
        close();
      });

      body.appendChild(form);
    });
  }

  /* ==================== 8. PHRASEBOOK ADD ==================== */
  function openPhraseAddModal(){
    var App = global.TripApp;
    var doc = App.getEditableActiveDoc();

    openSheet("新增当地常用短句", function(body, close){
      var form = el("form", "crud-form");
      var sec = el("div", "sheet-sec");

      var grpOpts = (doc.phrases || []).map(function(g, idx){ return [String(idx), g.g]; });
      grpOpts.push(["__new__", "＋ 自定义短句分组"]);
      var grpSel = makeSelect(grpOpts, grpOpts[0][0]);
      sec.appendChild(fieldWrap("短句分类", grpSel));

      var localIn = makeInput("text", "", "当地语言原文（用于朗读与全屏大字出示）");
      localIn.required = true;
      sec.appendChild(fieldWrap("当地语言短句", localIn));

      var cnIn = makeInput("text", "", "中文含义，如：不要香菜，谢谢");
      cnIn.required = true;
      var romIn = makeInput("text", "", "读音 / 谐音提示（选填）");
      var r1 = el("div", "crud-row");
      r1.appendChild(fieldWrap("中文含义", cnIn));
      r1.appendChild(fieldWrap("读音 / 备注（选填）", romIn));
      sec.appendChild(r1);

      var enIn = makeInput("text", "", "英文对照（选填）");
      sec.appendChild(fieldWrap("英文对照（选填）", enIn));
      form.appendChild(sec);

      var acts = el("div", "sheet-actions");
      var saveBtn = el("button", "sheet-btn primary", "保存短句 ✓");
      saveBtn.type = "submit";
      acts.appendChild(saveBtn);
      form.appendChild(acts);

      form.addEventListener("submit", function(ev){
        ev.preventDefault();
        if(!localIn.value.trim() || !cnIn.value.trim()){ App.toast("请填写当地语言短句与中文含义"); return; }
        if(!Array.isArray(doc.phrases)) doc.phrases = [];
        var entry = [localIn.value.trim(), romIn.value.trim() || "直接大字出示", cnIn.value.trim(), enIn.value.trim(), 1];
        if(grpSel.value === "__new__" || !doc.phrases[parseInt(grpSel.value, 10)]){
          doc.phrases.push({ g: "✨ 自定义短句", custom: true, items: [entry] });
        }else{
          doc.phrases[parseInt(grpSel.value, 10)].items.unshift(entry);
        }
        App.commitActiveDoc(doc);
        App.toast("已新增当地短句 ✓");
        close();
      });

      body.appendChild(form);
    });
  }

  function openPhraseEditModal(groupIdx, itemIdx){
    var App = global.TripApp;
    var doc = App.getEditableActiveDoc();
    var grp = (Array.isArray(doc.phrases) && doc.phrases[groupIdx]) ? doc.phrases[groupIdx] : null;
    var cur = (grp && Array.isArray(grp.items)) ? grp.items[itemIdx] : null;
    if(!cur) return;

    openSheet("编辑自定义短句", function(body, close){
      var form = el("form", "crud-form");
      var sec = el("div", "sheet-sec");
      sec.appendChild(el("div", "sheet-sec-h", "分类：" + (grp.g || "自定义短句")));

      var localIn = makeInput("text", cur[0] || "", "当地语言原文");
      localIn.required = true;
      sec.appendChild(fieldWrap("当地语言短句", localIn));

      var cnIn = makeInput("text", cur[2] || "", "中文含义");
      cnIn.required = true;
      var romIn = makeInput("text", cur[1] || "", "读音 / 备注（选填）");
      var r1 = el("div", "crud-row");
      r1.appendChild(fieldWrap("中文含义", cnIn));
      r1.appendChild(fieldWrap("读音 / 备注（选填）", romIn));
      sec.appendChild(r1);

      var enIn = makeInput("text", cur[3] || "", "英文对照（选填）");
      sec.appendChild(fieldWrap("英文对照（选填）", enIn));
      form.appendChild(sec);

      var acts = el("div", "sheet-actions");
      var delBtn = el("button", "sheet-btn danger", "删除短句");
      delBtn.type = "button";
      delBtn.addEventListener("click", function(){
        removePhraseItem(groupIdx, itemIdx);
        close();
      });
      acts.appendChild(delBtn);
      var saveBtn = el("button", "sheet-btn primary", "保存短句 ✓");
      saveBtn.type = "submit";
      acts.appendChild(saveBtn);
      form.appendChild(acts);

      form.addEventListener("submit", function(ev){
        ev.preventDefault();
        if(!localIn.value.trim() || !cnIn.value.trim()){ App.toast("请填写当地语言短句与中文含义"); return; }
        cur[0] = localIn.value.trim();
        cur[1] = romIn.value.trim() || "直接大字出示";
        cur[2] = cnIn.value.trim();
        cur[3] = enIn.value.trim();
        cur[4] = 1;
        App.commitActiveDoc(doc);
        App.toast("已保存短句修改 ✓");
        close();
      });

      body.appendChild(form);
    });
  }

  function removePhraseItem(groupIdx, itemIdx){
    var App = global.TripApp;
    var doc = App.getEditableActiveDoc();
    var grp = (Array.isArray(doc.phrases) && doc.phrases[groupIdx]) ? doc.phrases[groupIdx] : null;
    if(!grp || !Array.isArray(grp.items)) return;
    grp.items.splice(itemIdx, 1);
    if((grp.custom || /自定义/.test(grp.g || "")) && !grp.items.length){
      doc.phrases.splice(groupIdx, 1);
    }
    App.commitActiveDoc(doc);
    App.toast("已删除该短句");
  }

  function deletePhraseItem(groupIdx, itemIdx){
    removePhraseItem(groupIdx, itemIdx);
  }

  /* ==================== 9. TIPS ADD / EDIT ==================== */
  function openTipEditor(tipIdx){
    var App = global.TripApp;
    var doc = App.getEditableActiveDoc();
    var isEdit = (tipIdx >= 0 && doc.tips && doc.tips[tipIdx] !== undefined);
    var curText = isEdit ? stripTags(doc.tips[tipIdx]) : "";

    openSheet(isEdit ? "编辑通用提醒" : "新增全程通用提醒", function(body, close){
      var form = el("form", "crud-form");
      var sec = el("div", "sheet-sec");
      var ta = makeTextarea(curText, "如：提前下载 Google 离线地图、带好转换插头与适量现金");
      ta.required = true;
      sec.appendChild(fieldWrap("注意事项内容", ta));
      form.appendChild(sec);

      var acts = el("div", "sheet-actions");
      if(isEdit){
        var delBtn = el("button", "sheet-btn danger", "删除");
        delBtn.type = "button";
        delBtn.addEventListener("click", function(){
          doc.tips.splice(tipIdx, 1);
          App.commitActiveDoc(doc);
          App.toast("已删除提醒");
          close();
        });
        acts.appendChild(delBtn);
      }
      var saveBtn = el("button", "sheet-btn primary", "保存提醒 ✓");
      saveBtn.type = "submit";
      acts.appendChild(saveBtn);
      form.appendChild(acts);

      form.addEventListener("submit", function(ev){
        ev.preventDefault();
        var v = ta.value.trim();
        if(!v){ App.toast("请输入提醒内容"); return; }
        if(!Array.isArray(doc.tips)) doc.tips = [];
        if(isEdit) doc.tips[tipIdx] = v;
        else doc.tips.push(v);
        App.commitActiveDoc(doc);
        App.toast("已保存全程提醒 ✓");
        close();
      });

      body.appendChild(form);
    });
  }

  /* ==================== 10. BUDGET EDITOR ==================== */
  function openBudgetEditor(){
    var App = global.TripApp;
    var doc = App.getEditableActiveDoc();
    var curBud = Object.assign({}, doc.xpBudget || App.getCurrentBudget());

    openSheet("设置本趟旅程分类预算（人均人民币）", function(body, close){
      var form = el("form", "crud-form");
      var sec = el("div", "sheet-sec");
      var preview = el("div", "sync-scope", "");
      var inputs = {};

      function refreshPreview(){
        var sum = 0;
        Object.keys(inputs).forEach(function(c){
          var v = parseFloat(inputs[c].value);
          if(!isNaN(v) && v > 0) sum += v;
        });
        preview.textContent = "人均预算合计：￥" + Math.round(sum).toLocaleString("zh-CN") + " ｜ 双人总预算：￥" + Math.round(sum * 2).toLocaleString("zh-CN");
      }

      var grid = el("div", "crud-row");
      (global.XP_CATS || ["餐饮","交通","门票/玩乐","购物","住宿","其他"]).forEach(function(cat){
        var inp = makeInput("number", curBud[cat] || 0, "0");
        inp.min = "0"; inp.step = "50";
        inp.addEventListener("input", refreshPreview);
        inputs[cat] = inp;
        grid.appendChild(fieldWrap(cat + "（人均 ￥）", inp));
      });
      sec.appendChild(grid);
      sec.appendChild(preview);
      refreshPreview();
      form.appendChild(sec);

      var acts = el("div", "sheet-actions");
      var saveBtn = el("button", "sheet-btn primary", "保存预算设置 ✓");
      saveBtn.type = "submit";
      acts.appendChild(saveBtn);
      form.appendChild(acts);

      form.addEventListener("submit", function(ev){
        ev.preventDefault();
        var next = {};
        Object.keys(inputs).forEach(function(c){
          var v = parseFloat(inputs[c].value);
          next[c] = (!isNaN(v) && v >= 0) ? Math.round(v) : 0;
        });
        doc.xpBudget = next;
        App.commitActiveDoc(doc);
        App.toast("分类预算已更新 ✓");
        close();
      });

      body.appendChild(form);
    });
  }

  global.TripEditors = {
    initUniversalSheet: initUniversalSheet,
    closeSheet: closeSheet,
    openTripManager: openTripManager,
    openTripForm: openTripForm,
    openDayEditor: openDayEditor,
    openStopEditor: openStopEditor,
    openHotelEditor: openHotelEditor,
    openFlightEditor: openFlightEditor,
    openPackItemModal: openPackItemModal,
    openPhraseAddModal: openPhraseAddModal,
    openPhraseEditModal: openPhraseEditModal,
    deletePhraseItem: deletePhraseItem,
    openTipEditor: openTipEditor,
    openBudgetEditor: openBudgetEditor
  };
})(typeof window !== "undefined" ? window : globalThis);
