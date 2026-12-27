(function () {
  "use strict";
  var page = document.getElementById("page"), overlay = document.getElementById("modal"), tab = "quests", filter = "now", modal = "", detail = "", journalRoute = "", toastTimer = 0, bridge = window.Native;
  var state, appList = [], appSearch = "", previousButton = null;
  function el(id) {
    return document.getElementById(id);
  }
  function h(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;"
      }[c];
    });
  }
  function parse(s, fallback) {
    try {
      return JSON.parse(s);
    } catch (e) {
      return fallback;
    }
  }
  function pad(n) {
    return String(n).padStart(2, "0");
  }
  function key(d) {
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function today() {
    return key(new Date());
  }
  function fmtDay(d, opts) {
    return d.toLocaleDateString("th-TH", opts || {
      weekday: "long",
      day: "numeric",
      month: "long"
    });
  }
  function shownDate(k) {
    if (!k)
      return "";
    return fmtDay(new Date(k + "T12:00:00"), {
      day: "numeric",
      month: "short"
    });
  }
  function icon(n) {
    return "<span aria-hidden=\"true\" data-icon=\"" + h(n) + "\">" + iconPath(n) + "</span>";
  }
  function id() {
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 9);
  }
  var paths = {
    player: "M12 3a4 4 0 1 0 .01 0M4 21v-2a6 6 0 0 1 6-5h4a6 6 0 0 1 6 5v2z",
    flame: "M13 2c2 5-1 6 2 9l3-4c6 8 1 15-6 15C4 22 2 14 6 9l2 3c3-2 5-6 5-10Z M9 19l3-5 3 5",
    bolt: "M14 2L4 14h7l-1 8 10-12h-7Z",
    edit: "M12 5H4v15h15v-8M10 14l1-4 8-8 3 3-8 8Z",
    crown: "M3 6l5 4 4-7 4 7 5-4-3 12H6zM7 21h10",
    settings: "M4 6h16 M4 12h16 M4 18h16 M9 3v6 M16 9v6 M8 15v6",
    plus: "M12 5v14 M5 12h14",
    sun: "M3 16h18 M4 20h16 M6 16a6 6 0 0 1 12 0 M12 3v3 M4.2 7.5l2.2 2 M19.8 7.5l-2.2 2",
    journal: "M6 3.5h11a2 2 0 0 1 2 2v15H7a2.5 2.5 0 0 1-2.5-2.5V6A2.5 2.5 0 0 1 7 3.5 M8 4v13 M5 18a2 2 0 0 1 2-1h12 M11 8h5 M11 11h4",
    shield: "M12 2.5l8 3.5v5.5c0 4.3-3.1 7.8-8 10-4.9-2.2-8-5.7-8-10V6z M8.5 12l2.5 2.5 4.8-5.1",
    play: "M8 4.8l11 7.2-11 7.2z",
    right: "M9 5l7 7-7 7",
    close: "M6 6l12 12 M18 6L6 18",
    leaf: "M4.5 17C3 9 9 5 20 4c-.6 11.5-5.3 17-11 15.1 M4 21l11-11",
    task: "M8.5 4H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2.5 M9 2.8h6v4H9z M8 13l2.5 2.5 5-5",
    clock: "M12 3a9 9 0 1 0 .01 0 M12 6.5v6l3.8 1.8",
    chevron: "M5 9l7 7 7-7",
    check: "M4 12l5 5L20 6",
    note: "M5 19l3.8-.8L19 7l-3.3-3.1L5.6 15z M14 6l3.2 3.2",
    calendar: "M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z M4 10h16 M8 3v4 M16 3v4"
  };
  // A currentColor SVG follows tab selection without a computed-style read
  // and a new canvas for every button on every render.
  function iconPath(n) {
    return paths[n]?'<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[n]+'"/></svg>':"";
  }
  function paintIcons(root) {
    pickers.orphan();
    pickers.enhance(root || document);
    (root || document).querySelectorAll("[data-icon]:empty").forEach(function (span) {
      span.innerHTML=iconPath(span.dataset.icon);
    });
  }
  function seed() {
    return {
      tasks: [],
      habits: [
        {
          id: "water",
          title: "ดื่มน้ำ",
          unit: "แก้ว",
          goal: 6,
          period: "day",
          time: ""
        },
        {
          id: "exercise",
          title: "ดึงข้อ",
          unit: "ครั้ง",
          goal: 2,
          period: "week",
          time: ""
        }
      ],
      rules: {
        apps: {},
        breakMinutes: 5,
        dailyTime: "22:30",
        quietStart: "",
        quietEnd: ""
      },
      focus: null,
      events: []
    };
  }
  function read() {
    if (bridge) {
      state = parse(bridge.getState(), null) || seed();
    } else {
      try {
        state = parse(localStorage.getItem("pordee-demo"), null) || seed();
      } catch (e) {
        state = state || seed();
      }
    }
    state.events = state.events || [];
    if (!bridge && state.focus && Date.now() >= state.focus.end && !state.focus.recorded) {
      recordLocalFocus(state.focus);
      saveLocal();
    }
    state.rules = state.rules || seed().rules;
    state.rules.apps = state.rules.apps || {};
    return state;
  }
  // Match only the original, untouched starter. Never relabel old activity.
  function updateStarter() {
    var x=getHabit("exercise");
    if(!x || x.title!=="ออกกำลังกาย" || x.period!=="week" || x.goal!==2 || x.unit!=="ครั้ง" ||
       x.time!=="" || "icon" in x || state.events.some(e=>e.id===x.id) ||
       state.habits.some(h=>h.title==="ดึงข้อ"))return;
    put("habits",state.habits.map(h=>h===x?Object.assign({},h,{title:"ดึงข้อ"}):h));
  }
  function saveLocal() {
    if (!bridge)
      try {
        localStorage.setItem("pordee-demo", JSON.stringify(state));
      } catch (e) {
      }
  }
  function put(k, v) {
    if (bridge) {
      bridge.put(k, JSON.stringify(v));
      read();
      return;
    }
    if (k === "tasks") {
      v.forEach(function (t) {
        var prev = state.tasks.find(function (x) {
          return x.id === t.id;
        });
        if (t.done && (!prev || !prev.done))
          state.events.push({
            type: "task",
            at: Date.now(),
            title: t.title,
            id: t.id,
            value: 1
          });
        if (!t.done && prev && prev.done)
          state.events = state.events.filter(function (e) {
            return !(e.type === "task" && e.id === t.id);
          });
        if (t.note && (!prev || t.note !== prev.note))
          state.events.push({
            type: "note",
            at: Date.now(),
            id: t.id,
            title: t.title,
            note: t.note
          });
      });
    }
    state[k] = v;
    saveLocal();
  }
  function addEvent(e) {
    e.at = e.at || Date.now();
    if (bridge) {
      bridge.addEvent(JSON.stringify(e));
    } else {
      state.events.push(e);
      saveLocal();
    }
  }
  function toast(msg) {
    var box = el("toast");
    box.textContent = msg;
    box.className = "show";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      box.className = "";
    }, 2400);
  }
  function go(dest, route) {
    closeSheet();
    tab = dest;
    journalRoute = route || "";
    render();
    window.scrollTo(0, 0);
  }
  function closeSheet() {
    if (!modal)
      return;
    overlay.hidden = true;
    overlay.innerHTML = "";
    document.body.classList.remove("modal-open");
    amountForm=null;
    modal = "";
    detail = "";
    if (previousButton && document.contains(previousButton))
      previousButton.focus({ preventScroll: true });
  }
  function sheet(name, title, html, ref) {
    if (!modal)
      previousButton = document.activeElement;
    modal = name;
    detail = ref || "";
    overlay.hidden = false;
    document.body.classList.add("modal-open");
    var content=typeof html==="string"?html:"";
    overlay.innerHTML = "<section class=\"sheet\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"sheet-title\"><div class=\"grip\"></div><div class=\"sheet-head\"><h2 id=\"sheet-title\">" + h(title) + "</h2><button class=\"icon-button\" data-act=\"close\" aria-label=\"ปิด\">" + icon("close") + "</button></div>" + content + "</section>";
    if(typeof html!=="string")overlay.firstElementChild.appendChild(html);
    paintIcons(overlay);
    var head = overlay.querySelector(".sheet-head button");
    if (head)
      head.focus({ preventScroll: true });
  }
  function btn(act, label, cl, ref, ico) {
    return "<button type=\"button\" class=\"" + (cl || "secondary") + "\" data-act=\"" + h(act) + "\"" + (ref ? " data-id=\"" + h(ref) + "\"" : "") + ">" + (ico ? icon(ico) : "") + h(label) + "</button>";
  }
  function getTask(ref) {
    return state.tasks.find(function (x) {
      return x.id === ref;
    });
  }
  function getHabit(ref) {
    return state.habits.find(function (x) {
      return x.id === ref;
    });
  }
  function defineFocus(ref, title, minutes) {
    if (bridge) {
      bridge.startFocus(ref || "", title, minutes);
      read();
    } else {
      var now = Date.now();
      state.focus = {
        taskId: ref || "",
        title: title,
        start: now,
        end: now + minutes * 60000
      };
      saveLocal();
    }
  }
  function recordLocalFocus(f) {
    if (f.recorded) return;
    var until = Math.min(Date.now(), f.end);
    for (var cursor=f.start;cursor<until;) {
      var midnight=new Date(cursor);
      midnight.setHours(24,0,0,0);
      var end=Math.min(midnight.getTime(),until);
      state.events.push({type:"focus",at:cursor,day:key(new Date(cursor)),session:String(f.start),
        title:f.title,id:f.taskId,value:(end-cursor)/1000});
      cursor=end;
    }
    f.recorded=true;
  }
  function endFocus() {
    if (bridge) {
      bridge.finishFocus();
      read();
    } else if (state.focus) {
      recordLocalFocus(state.focus);
      state.focus = null;
      saveLocal();
    }
  }
  // A finished round stays available for its summary and +5, but is not a lock.
  // read() records it once before an explicit start replaces it on either store.
  function resumeRunningFocus(ref) {
    var focus = read().focus;
    if (!focus || !remaining()) return false;
    showFocus();
    if (focus.taskId !== (ref || "")) toast("มีรอบโฟกัสอยู่ จบรอบนี้ก่อนเริ่มรอบใหม่");
    return true;
  }
  function begin(ref, minutes, title) {
    if (resumeRunningFocus(ref)) return;
    var task = getTask(ref);
    defineFocus(ref, title || (task ? task.title : "โฟกัสอิสระ"), minutes);
    render();
    showFocus();
  }
  function finish(ref, done, note) {
    var t = getTask(ref);
    if (t) {
      var changed = Object.assign({}, t, {
        done: done || t.done,
        note: note || t.note || ""
      });
      put("tasks", state.tasks.map(function (x) {
        return x.id === ref ? changed : x;
      }));
    } else if (note) {
      addEvent({
        type: "note",
        title: state.focus ? state.focus.title : "โฟกัสอิสระ",
        note: note
      });
    }
    endFocus();
    closeSheet();
    render();
    toast(done ? "บันทึกว่างานเสร็จแล้ว" : "บันทึกรอบโฟกัสแล้ว");
  }
  function remaining() {
    var f = state.focus;
    return f ? Math.max(0, Math.ceil((f.end - Date.now()) / 1000)) : 0;
  }
  function asClock(n) {
    return pad(Math.floor(n / 60)) + ":" + pad(n % 60);
  }
  function habitCount(x) {
    var now = new Date(), start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (x.period === "week")
      start.setDate(start.getDate() - (start.getDay() + 6) % 7);
    return state.events.filter(function (e) {
      return e.id === x.id && e.at >= start.getTime() && e.at <= now.getTime() &&
        ((e.type==="habit" && (!e.unit || e.unit===x.unit)) ||
         (e.type==="focus" && window.Shadow.timedUnit(x.unit)));
    }).reduce(function (s, e) {
      return s + (Number(e.value) || 0)/(e.type==="focus"?60:1);
    }, 0);
  }
  var amountForm = null;
  var quantityFamilies = [
    [{label:"มล.",preferred:true,aliases:["มล","มิลลิลิตร","ml"],size:1,presets:[250,500,750]}, {label:"ลิตร",aliases:["ลิตร","ล","l","liter","litre"],size:1000,presets:[0.25,0.5,1]}],
    [{label:"กม.",aliases:["กม","กิโลเมตร","km"],size:1000,presets:[0.5,1,2]}, {label:"เมตร",aliases:["เมตร","ม","m"],size:1,presets:[100,500,1000]}],
    [{label:"นาที",preferred:true,aliases:["นาที","min"],size:1,presets:[5,15,30]}, {label:"ชั่วโมง",aliases:["ชั่วโมง","ชม","h","hr"],size:60,presets:[0.25,0.5,1]}],
    [{label:"กรัม",aliases:["กรัม","ก","g"],size:1,presets:[100,250,500]}, {label:"กก.",aliases:["กก","กิโลกรัม","kg"],size:1000,presets:[0.25,0.5,1]}]
  ];
  function quantityUnits(unit) {
    var key=unit.toLowerCase().replace(/[.\s]/g,"");
    for (var family of quantityFamilies) {
      var base=family.find(function(u){return u.aliases.includes(key);});
      if (base) return {base:base,choices:family};
    }
    var single={label:unit,size:1,presets:unit==="วินาที"?[10,20,30]:unit==="ครั้ง"?[1,5,10]:[1,2,5]};
    return {base:single,choices:[single]};
  }
  function quantityText(value) {
    return value.toLocaleString("th-TH",{maximumFractionDigits:6});
  }
  function lastHabitEntry(x) {
    for (var i=state.events.length-1;i>=0;i--) {
      var e=state.events[i];
      if(e.type==="habit" && e.id===x.id && (e.unit||x.unit)===x.unit && (e.day||key(new Date(e.at)))===today()){
        return {event:e,index:i};
      }
    }
    return null;
  }
  function showHabitAmount(ref,editing) {
    // The dashboard already holds the displayed snapshot. Revalidate on save.
    var x=getHabit(ref);
    if(!x)return;
    var units=quantityUnits(x.unit),latest=lastHabitEntry(x);
    var previous=editing&&latest?latest:null;
    var initial=units.choices.find(function(u){return u.preferred;})||units.base;
    amountForm={ref:ref,unit:x.unit,units:units,display:initial,previous:previous,day:today()};
    var unitField=units.choices.length===1?'<span class="amount-unit">'+h(x.unit)+'</span>':
      '<label class="field">หน่วย<select id="amount-unit">'+units.choices.map(function(u,i){
        return '<option value="'+i+'"'+(u===initial?' selected':'')+'>'+h(u.label)+'</option>';
      }).join('')+'</select></label>';
    var amount=previous?Number((previous.event.value*units.base.size/initial.size).toPrecision(12)):"";
    var correction=!previous&&latest?btn("edit-last-amount","แก้รายการล่าสุดของวันนี้ · "+quantityText(latest.event.value)+" "+x.unit,"subtle-button",ref):"";
    sheet("habit-amount",previous?"แก้ปริมาณครั้งล่าสุด":"บันทึกปริมาณ",'<p class="time-context">'+h(x.title)+'</p><div class="amount-fields">'+
      inputField("habit-amount","ปริมาณ"+(previous?"ที่ถูกต้อง":"ครั้งนี้"),"text",amount,'inputmode="decimal" autocomplete="off" placeholder="0"')+
      unitField+'</div><div class="time-shortcuts" id="amount-presets"></div><p class="caption" id="amount-preview" aria-live="polite"></p>'+
      footer("save-amount",previous?"บันทึกการแก้ไข":"บันทึก",null,ref)+correction,ref);
    paintAmountPresets();
    previewAmount();
  }
  function entryAmount() {
    var raw=v("habit-amount").replace(/[๐-๙]/g,function(c){return c.charCodeAt(0)-3664;});
    if(!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw))return NaN;
    var f=amountForm, n=Number(raw)*f.display.size/f.units.base.size;
    return isFinite(n)&&n>=0.000001&&n<=Number.MAX_SAFE_INTEGER?n:NaN;
  }
  // A one-day quest adjustment does not change the underlying habit in the planner.
  function amountTargets(x){
    var g=state.realm, normal=Number(x.goal);
    var daily=x.period==="day" && g?.date===today() ? Number(g.plan?.goals?.[x.id]||normal) : normal;
    if(daily===normal)return {goal:normal,hint:""};
    if(tab==="quests"||tab==="player")
      return {goal:daily,hint:"เป้าปกติ "+quantityText(normal)+" "+x.unit};
    return {goal:normal,hint:"เป้าเควสวันนี้ "+quantityText(daily)+" "+x.unit};
  }
  function paintAmountPresets(){
    var f=amountForm,u=f.display,presets=el("amount-presets");
    presets.innerHTML=u.presets.map(function(n){
      return btn("preset-amount",quantityText(n)+" "+u.label,"time-chip",String(n));
    }).join("");
    var x=getHabit(f.ref);
    if(!x||f.previous)return;
    var goal=amountTargets(x).goal;
    if(goal===Number(x.goal))return;
    // Keep all standard choices. Only offer a remainder the selected unit can express.
    var left=Math.round((goal-habitCount(x))*1e6)/1e6;
    var n=Number((left*f.units.base.size/u.size).toFixed(6));
    if(n<=0||u.presets.includes(n)||Math.abs(n*u.size/f.units.base.size-left)>1e-9)return;
    presets.insertAdjacentHTML("beforeend",btn("preset-amount","ครบเป้าวันนี้ · "+quantityText(n)+" "+u.label,"time-chip",String(n)));
    presets.lastElementChild.style.gridColumn="1 / -1";
  }
  function previewAmount(){
    var f=amountForm,x=getHabit(f.ref),n=entryAmount();
    if(!x)return;
    var total=habitCount(x),target=amountTargets(x);
    if(isFinite(n))total+=n-(f.previous?f.previous.event.value:0);
    el("amount-preview").textContent=(isFinite(n)?"หลังบันทึก ":"ยอดปัจจุบัน ")+quantityText(total)+
      " / "+quantityText(target.goal)+" "+x.unit+(target.hint?" · "+target.hint:"");
    el("form-error").textContent="";
  }
  function saveHabitAmount(ref){
    if(modal!=="habit-amount"||!amountForm||amountForm.ref!==ref)return;
    if(amountForm.day!==today())return render();
    var f=amountForm,n=entryAmount();
    if(!isFinite(n))return invalid("ใส่ปริมาณที่มากกว่า 0 เช่น 0.5 หรือ 500","habit-amount");
    read();
    var x=getHabit(ref);
    if(!x||x.unit!==f.unit){closeSheet();render();toast("กิจวัตรเปลี่ยนแล้ว กรุณาเปิดรายการอีกครั้ง");return;}
    if(f.previous){
      var old=f.previous.event,current=lastHabitEntry(x);
      if(!current||current.event.at!==old.at||current.event.value!==old.value||
        (bridge?current.event.seq!==old.seq:current.index!==f.previous.index))
        return invalid("รายการล่าสุดเปลี่ยนแล้ว กรุณาปิดแล้วเปิดใหม่");
      if(bridge){
        if(!bridge.reviseHabit(old.seq,ref,old.value,n))return invalid("รายการเปลี่ยนแล้ว กรุณาปิดแล้วเปิดใหม่");
      }else{current.event.value=n;saveLocal();}
    }else{
      addEvent({type:"habit",id:ref,title:x.title,unit:x.unit,icon:x.icon||"",value:n});
    }
    closeSheet();
    render();
    toast(x.title+(f.previous?" แก้เป็น ":" +")+quantityText(n)+" "+x.unit);
  }
  function taskSort(a, b) {
    return (a.date || "9999").localeCompare(b.date || "9999") || (a.time || "99").localeCompare(b.time || "99") || a.title.localeCompare(b.title);
  }
  function planned() {
    var now = today();
    return state.tasks.filter(function (t) {
      return !t.done && (!t.date || t.date <= now);
    }).sort(taskSort);
  }
  function taskMeta(t) {
    var p = [];
    if (t.date)
      p.push((t.date === today() ? "วันนี้" : shownDate(t.date)) + (t.time ? " " + t.time : ""));
    if (t.due)
      p.push("ส่ง " + shownDate(t.due));
    return p.join(" · ") || "ยังไม่ได้กำหนดเวลา";
  }
  function taskRow(t) {
    return "<div class=\"task-row\"><button class=\"check-action " + (t.done ? "checked" : "") + "\" data-act=\"toggle-task\" data-id=\"" + h(t.id) + "\" aria-label=\"" + h((t.done ? "เปิดงานอีกครั้ง " : "ทำเสร็จ ") + t.title) + "\"></button><button class=\"row-main " + (t.done ? "done" : "") + "\" data-act=\"task-detail\" data-id=\"" + h(t.id) + "\"><strong>" + h(t.title) + "</strong><small>" + h(taskMeta(t)) + "</small></button><button class=\"row-control\" data-act=\"edit-task\" data-id=\"" + h(t.id) + "\" aria-label=\"แก้ไขงาน\">" + icon("note") + "</button></div>";
  }
  function habitRow(x) {
    var n = habitCount(x);
    var kind = LockInIcons.resolve(x.title, x.icon);
    return "<div class=\"habit-row\"><span class=\"icon-soft " + (kind.key === "exercise" ? "peach" : "") + "\">" + LockInIcons.glyph(kind, 24) + "</span><button class=\"row-main\" data-act=\"edit-habit\" data-id=\"" + h(x.id) + "\"><strong>" + h(x.title) + "</strong><small>" + quantityText(n) + " / " + h(x.goal) + " " + h(x.unit) + (x.period === "week" ? " สัปดาห์นี้" : " วันนี้") + "</small><span class=\"mini-progress\"><i style=\"width:" + Math.min(100, 100 * n / x.goal) + "%\"></i></span></button><button data-act=\"habit-plus\" data-id=\"" + h(x.id) + "\" class=\"round-step\" aria-label=\"" + h("บันทึกปริมาณ " + x.title) + "\">" + icon("plus") + "</button></div>";
  }
  function streakPanel() {
    var totals = Object.create(null);
    state.events.forEach(function (event) {
      if (event.type !== "focus" || !(event.value > 0)) return;
      var date = event.day || key(new Date(event.at));
      totals[date] = (totals[date] || 0) + Number(event.value);
    });
    var now = new Date(), todayKey = key(now);
    var cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
    if (!(totals[todayKey] >= 300)) cursor.setDate(cursor.getDate() - 1);
    var streak = 0;
    while (totals[key(cursor)] >= 300) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7, 12);
    var weekdays = ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."];
    var week = weekdays.map(function (day) {
      var date = key(cursor), done = totals[date] >= 300;
      var label = fmtDay(cursor, {weekday:"long", day:"numeric", month:"short"}) + (done ? " ถึงเป้าหมาย" : date === todayKey ? " วันนี้" : "");
      var cell = '<li class="' + (done ? "hit " : "") + (date === todayKey ? "current" : "") + '" aria-label="' + h(label) + '"><span>' + day + '</span><b>' + (done ? "✓" : cursor.getDate()) + '</b></li>';
      cursor.setDate(cursor.getDate() + 1);
      return cell;
    }).join("");
    return '<section class="streak-panel" aria-label="สถิติโฟกัสต่อเนื่อง"><div class="streak-title"><h2>โฟกัสต่อเนื่อง</h2><strong>' + streak + ' วัน</strong></div><ol class="streak-week">' + week + '</ol><p>สะสมโฟกัสให้ครบ 5 นาทีต่อวัน นับจากรอบที่จบแล้ว</p></section>';
  }
  function todayPage() {
    var tasks = planned(), f = state.focus, heroTask = tasks[0], selected = filter === "now" ? tasks : state.tasks.filter(function (t) {
        return filter === "later" ? !t.done && t.date > today() : t.done;
      }).sort(taskSort);
    var hero;
    if (f) {
      var left = remaining();
      hero = '<div class="hero-kicker">' + (left ? 'กำลังโฟกัส' : 'จบรอบโฟกัส') + '</div><h2>' + h(f.title) + '</h2>' +
        (left ? '<p class="hero-detail">เหลือ <b id="hero-clock">' + asClock(left) + '</b> นาที</p>' : '') +
        '<div class="hero-actions">' + btn("focus", left ? "ดูรอบโฟกัส" : "ดูผลรอบล่าสุด", "hero-button", null, "clock") +
        (left ? '' : btn("duration", "เริ่มรอบใหม่", "hero-secondary")) + '</div>';
    } else hero = heroTask ? "<div class=\"hero-kicker\">งานถัดไป</div><h2>" + h(heroTask.title) + "</h2><p class=\"hero-detail\">" + h(heroTask.note || taskMeta(heroTask)) + "</p><div class=\"hero-actions\">" + btn("quick-5", "เริ่ม 5 นาที", "hero-button", heroTask.id, "play") + btn("duration", "เลือกระยะเวลา", "hero-secondary", heroTask.id) + "</div>" : "<div class=\"hero-kicker\">รอบโฟกัส</div><h2>เริ่มทีละ 5 นาที</h2><p class=\"hero-detail\">จับเวลาอ่านหนังสือหรือทำงานของคุณ</p><div class=\"hero-actions\">" + btn("quick-5", "เริ่มโฟกัส", "hero-button", null, "play") + btn("duration", "เลือกระยะเวลา", "hero-secondary") + "</div>";
    return "<div class=\"title-line\"><div><p class=\"eyebrow\">" + h(fmtDay(new Date(), {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    })) + "</p><h1 class=\"page-title\">วันนี้</h1></div></div><section class=\"hero\"><div class=\"hero-copy\">" + hero + "</div><span class=\"atlas activity-art\" style=\"background-position:0 100%\" aria-hidden=\"true\"></span></section>" + streakPanel() + "<section class=\"section\"><div class=\"section-head\"><h2>รายการงาน</h2>" + btn("new-task", "เพิ่มงาน", "subtle-button", null, "plus") + "</div><div class=\"plain-group\" style=\"margin-bottom:10px\">" + [
      "now",
      "later",
      "done"
    ].map(function (value, i) {
      return btn("filter", [
        "วันนี้",
        "ถัดไป",
        "เสร็จแล้ว"
      ][i], "pill " + (filter === value ? "active" : ""), value);
    }).join("") + "</div><div class=\"task-list\">" + (selected.length ? selected.map(taskRow).join("") : "<p class=\"empty-line\">" + (filter === "now" ? "ยังไม่มีงานที่ต้องทำวันนี้" : filter === "later" ? "ยังไม่มีงานที่กำหนดไว้ล่วงหน้า" : "งานที่ทำเสร็จจะอยู่ที่นี่") + "</p>") + "</div></section><section class=\"section\"><div class=\"section-head\"><h2>กิจวัตร</h2>" + btn("new-habit", "เพิ่มกิจวัตร", "subtle-button", null, "plus") + "</div><div class=\"task-list\">" + (state.habits.map(habitRow).join("") || "<p class=\"empty-line\">เพิ่มกิจวัตรที่อยากทำเป็นประจำ</p>") + "</div></section><button class=\"history-link\" data-act=\"nav-journal\">ดูบันทึกประจำวัน " + icon("right") + "</button>";
  }
  function inputField(name, label, type, value, extra) {
    if (type === "time") {
      return '<div class="time-field"><span id="' + name + '-label">' + h(label) + '</span>' +
        '<input type="hidden" id="' + name + '" value="' + h(value || "") + '">' +
        '<button type="button" class="time-trigger" data-act="pick-time" data-id="' + name +
        '" aria-haspopup="dialog" aria-labelledby="' + name + '-label ' + name + '-value">' +
        icon("clock") + '<b id="' + name + '-value">' + h(value || "เลือกเวลา") + '</b>' + icon("chevron") + '</button></div>';
    }
    return "<label class=\"field\">" + h(label) + "<input id=\"" + h(name) + "\" type=\"" + h(type) + "\" value=\"" + h(value) + "\" " + (extra || "") + "></label>";
  }
  function openTimePicker(name) {
    var field = el(name), parent = overlay.querySelector(".sheet");
    if (!field || !parent || el("time-picker")) return;
    var now = new Date();
    var parts = (field.value || pad(now.getHours()) + ":" + pad(now.getMinutes())).split(":");
    var editor = document.createElement("section");
    editor.className = "sheet time-sheet";
    editor.id = "time-picker";
    editor.dataset.field = name;
    editor.setAttribute("role", "dialog");
    editor.setAttribute("aria-modal", "true");
    editor.setAttribute("aria-labelledby", "time-title");
    function digits(id, label, value) {
      return '<label class="clock-part"><span>' + label + '</span><input id="' + id +
        '" inputmode="numeric" type="text" maxlength="2" autocomplete="off" value="' + h(value) + '"></label>';
    }
    editor.innerHTML = '<div class="grip"></div><div class="sheet-head"><h2 id="time-title">เลือกเวลา</h2>' +
      '<button class="icon-button" data-act="cancel-time" aria-label="ยกเลิก">' + icon("close") + '</button></div>' +
      '<p class="time-context">' + h(el(name + "-label").textContent) + ' · 24 ชั่วโมง</p>' +
      '<div class="clock-editor">' + digits("clock-hour", "ชั่วโมง", parts[0]) + '<b aria-hidden="true">:</b>' +
      digits("clock-minute", "นาที", parts[1]) + '</div><div class="time-shortcuts">' +
      ["07:00","12:00","18:00","21:00"].map(function (v) {return btn("preset-time", v, "time-chip", v);}).join("") +
      '</div><p class="error" id="clock-error" role="alert"></p><div class="choice-footer">' +
      btn("clear-time", "ล้างเวลา", "subtle-button") + btn("apply-time", "ใช้เวลานี้", "primary") + '</div>';
    parent.hidden = true;
    overlay.appendChild(editor);
    markTimePreset();
    paintIcons(editor);
    editor.querySelector(".icon-button").focus({preventScroll:true});
  }
  function markTimePreset() {
    var hour = v("clock-hour"), minute = v("clock-minute");
    var value = hour && minute ? pad(Number(hour)) + ":" + pad(Number(minute)) : "";
    el("time-picker").querySelectorAll("[data-act=preset-time]").forEach(function (chip) {
      chip.setAttribute("aria-pressed", chip.dataset.id === value);
    });
  }
  function closeTimePicker(save, value) {
    var editor = el("time-picker");
    if (!editor) return false;
    var name = editor.dataset.field;
    if (save) {
      el(name).value = value;
      el(name + "-value").textContent = value || "เลือกเวลา";
      if (name === "daily-time") el("daily-on").checked = Boolean(value);
    }
    editor.remove();
    overlay.querySelector(".sheet").hidden = false;
    overlay.querySelector('[data-act="pick-time"][data-id="' + name + '"]').focus({preventScroll:true});
    return true;
  }
  function applyTime() {
    var hour = v("clock-hour"), minute = v("clock-minute");
    function valid(value, max) {return /^[0-9]{1,2}$/.test(value) && Number(value) <= max;}
    if (!valid(hour, 23) || !valid(minute, 59)) {
      el("clock-error").textContent = "ใส่ชั่วโมง 0–23 และนาที 0–59";
      el(valid(hour, 23) ? "clock-minute" : "clock-hour").focus();
      return;
    }
    closeTimePicker(true, pad(Number(hour)) + ":" + pad(Number(minute)));
  }
  function noteField(value) {
    return "<label class=\"field\">บันทึกว่าทำถึงไหน<textarea id=\"task-note\" maxlength=\"600\" placeholder=\"เช่น ครั้งหน้าเริ่มข้อ 3\">" + h(value || "") + "</textarea></label>";
  }
  function footer(save, label, del, ref) {
    return "<div class=\"actions\">" + btn(save, label, "primary", ref) + (del ? btn(del, "ลบ", "danger", ref) : "") + "</div><p class=\"error\" id=\"form-error\" role=\"alert\"></p>";
  }
  function invalid(msg, field) {
    var error = el("form-error");
    if (error)
      error.textContent = msg;
    else
      toast(msg);
    if (field) {
      var control = overlay.querySelector('[data-picker="' + field + '"], [data-act="pick-time"][data-id="' + field + '"]') || el(field);
      if (control) control.focus();
    }
    return false;
  }
  function v(k) {
    return el(k) ? el(k).value.trim() : "";
  }
  function taskEditor(ref) {
    var x = getTask(ref) || {
      title: "",
      date: today(),
      time: "",
      due: "",
      note: ""
    };
    sheet("task-editor", ref ? "แก้ไขงาน" : "เพิ่มงาน", inputField("task-title", "ชื่องาน", "text", x.title, "maxlength=\"160\" placeholder=\"เช่น ทำโจทย์สถิติข้อ 1–3\"") + "<div class=\"fields-2\">" + inputField("task-date", "วันที่จะทำ", "date", x.date) + inputField("task-time", "เวลาเตือน", "time", x.time) + "</div>" + inputField("task-due", "กำหนดส่ง (ถ้ามี)", "date", x.due) + noteField(x.note) + footer("save-task", "บันทึกงาน", ref ? "delete-task" : null, ref), ref);
  }
  function saveTask(ref) {
    var title = v("task-title"), date = v("task-date"), time = v("task-time");
    if (!title)
      return invalid("ใส่ชื่องานก่อนบันทึก", "task-title");
    if (time && !date)
      return invalid("เลือกวันที่สำหรับเวลาเตือน", "task-date");
    read();
    var prev = getTask(ref), x = Object.assign({}, prev || {
        id: id(),
        done: false
      }, {
        title: title,
        date: date,
        time: time,
        due: v("task-due"),
        note: v("task-note")
      });
    put("tasks", prev ? state.tasks.map(function (t) {
      return t.id === ref ? x : t;
    }) : state.tasks.concat([x]));
    closeSheet();
    if (tab === "today")
      filter = x.done ? "done" : date > today() ? "later" : "now";
    render();
    toast("บันทึกงานแล้ว");
    if (time)
      offerReminderPermission();
  }
  function taskDetail(ref) {
    var t = getTask(ref);
    if (!t)
      return;
    sheet("task-detail", "รายละเอียดงาน", "<h3>" + h(t.title) + "</h3><p class=\"small-spaced\">" + h(taskMeta(t)) + "</p>" + (t.note ? "<div class=\"status-box\"><h3>บันทึกที่ค้างไว้</h3><p>" + h(t.note) + "</p></div>" : "") + "<div class=\"actions\">" + (!t.done ? btn("duration", "เริ่มรอบโฟกัส", "primary", ref, "play") : "") + btn("edit-task", "แก้ไขงาน", "secondary", ref) + btn("toggle-task", t.done ? "เปิดงานอีกครั้ง" : "ทำเสร็จแล้ว", "secondary", ref) + "</div>", ref);
  }
  function toggleTask(ref) {
    read();
    var x = getTask(ref);
    if (!x)
      return;
    put("tasks", state.tasks.map(function (t) {
      return t.id === ref ? Object.assign({}, t, { done: !t.done }) : t;
    }));
    closeSheet();
    render();
    toast(x.done ? "เปิดงานอีกครั้งแล้ว" : "บันทึกว่างานเสร็จแล้ว");
  }
  function habitPeriod(period) {
    function choice(value, text) {
      return '<label><input type="radio" name="habit-period" value="' + value + '"' + (value === period ? ' checked' : '') +
        '><span>' + text + '</span></label>';
    }
    return '<fieldset class="period-field"><legend>รอบเป้าหมาย</legend><div class="segments">' +
      choice("day", "รายวัน") + choice("week", "รายสัปดาห์") + '</div><p id="period-help" aria-live="polite">' +
      periodHelp(period) + '</p></fieldset>';
  }
  function periodHelp(period) {
    return period === "week" ? "สะสมยอดตั้งแต่จันทร์ถึงอาทิตย์ เริ่มนับใหม่ทุกวันจันทร์" : "สะสมยอดภายในวันเดียว เริ่มนับใหม่ตอนเที่ยงคืน";
  }
  function habitIconField(x) {
    var type = LockInIcons.resolve(x.title, x.icon);
    var choices = '<option value="">อัตโนมัติตามชื่อ</option>' + LockInIcons.types.map(function (t) {
      return '<option value="' + t.key + '"' + (t.key === x.icon ? ' selected' : '') + '>' + t.label + '</option>';
    }).join("");
    return '<label class="field">ไอคอนกิจวัตร<span class="habit-icon-field"><span class="icon-soft" id="habit-icon-preview">' +
      LockInIcons.glyph(type, 22) + '</span><select id="habit-icon">' + choices + '</select></span></label>';
  }
  function previewHabitIcon() {
    var type = LockInIcons.resolve(v("habit-title"), v("habit-icon"));
    el("habit-icon-preview").innerHTML = LockInIcons.glyph(type, 22);
  }
  function habitEditor(ref) {
    var x = getHabit(ref) || {
      title: "",
      goal: 1,
      period: "day",
      unit: "ครั้ง",
      time: ""
    };
    sheet("habit-editor", ref ? "แก้ไขกิจวัตร" : "เพิ่มกิจวัตร", inputField("habit-title", "ชื่อกิจวัตร", "text", x.title, "maxlength=\"100\" placeholder=\"เช่น เดินหลังเลิกเรียน\"") + habitIconField(x) + "<div class=\"fields-2\">" + inputField("habit-goal", "เป้าหมาย", "number", x.goal, "min=\"0.000001\" step=\"any\" inputmode=\"decimal\"") + inputField("habit-unit", "หน่วย", "text", x.unit, "maxlength=\"22\"") + "</div>" + habitPeriod(x.period === "week" ? "week" : "day") + inputField("habit-time", "เวลาเตือนในวันที่ยังไม่ครบเป้า (ถ้ามี)", "time", x.time) + footer("save-habit", "บันทึกกิจวัตร", ref ? "delete-habit" : null, ref), ref);
  }
  function saveHabit(ref) {
    var title = v("habit-title"), unit = v("habit-unit"), goal = Number(v("habit-goal"));
    if (!title)
      return invalid("ใส่ชื่อกิจวัตร", "habit-title");
    if (!isFinite(goal) || goal < 0.000001 || goal > Number.MAX_SAFE_INTEGER)
      return invalid("ใส่เป้าหมายที่มากกว่า 0 เช่น 2.5 หรือ 1500", "habit-goal");
    if (!unit)
      return invalid("ใส่หน่วย เช่น ครั้ง หรือ แก้ว", "habit-unit");
    read();
    var prev = getHabit(ref), x = {
        id: ref || id(),
        title: title,
        unit: unit,
        icon: v("habit-icon"),
        goal: goal,
        period: overlay.querySelector('input[name="habit-period"]:checked').value,
        time: v("habit-time")
      };
    put("habits", prev ? state.habits.map(function (t) {
      return t.id === ref ? x : t;
    }) : state.habits.concat([x]));
    closeSheet();
    render();
    toast("บันทึกกิจวัตรแล้ว");
    if (x.time)
      offerReminderPermission();
  }
  function removeItem(kind, ref) {
    var collection = kind === "task" ? "tasks" : "habits", x = kind === "task" ? getTask(ref) : getHabit(ref);
    if (!x)
      return;
    sheet("delete-confirm", "ลบ" + (kind === "task" ? "งาน" : "กิจวัตร") + "นี้?", "<p>" + h(x.title) + "</p><p class=\"small-spaced\">ประวัติที่บันทึกไว้จะยังดูย้อนหลังได้</p><div class=\"actions\">" + btn("confirm-delete-" + kind, "ยืนยันลบ", "primary", ref) + btn("close", "ยกเลิก", "secondary") + "</div>", ref);
  }
  function showDuration(ref) {
    if (resumeRunningFocus(ref)) return;
    var t = getTask(ref);
    sheet("duration", "เวลาโฟกัส", '<p class="time-context">' + h(t ? t.title : "โฟกัสอิสระ") +
      '</p>' + durationFields("focus-minutes", 25, 240, [5,15,25,50]) + footer("start-custom", "เริ่มโฟกัส", null, ref), ref);
  }
  function durationFields(field, value, max, presets) {
    return '<div class="duration-field">' + inputField(field, "กำหนดระยะเวลา (นาที)", "number", value,
      'inputmode="numeric" min="1" max="' + max + '" step="1"') + '<div class="time-shortcuts">' +
      presets.map(function (minutes) {
        return '<button class="time-chip" data-act="set-minutes" data-id="' + minutes + '" aria-pressed="' +
          (minutes === value) + '">' + minutes + ' นาที</button>';
      }).join("") + '</div><p class="time-context">เลือกได้ 1–' + max + ' นาที</p></div>';
  }
  function markDuration(field) {
    field.closest(".duration-field").querySelectorAll(".time-chip").forEach(function (chip) {
      chip.setAttribute("aria-pressed", Number(chip.dataset.id) === Number(field.value));
    });
  }
  // Reflect the existing timer without scheduling any extra ticks.
  function paintClock(seconds) {
    var clock = el("focus-clock"), f = state.focus;
    if (!clock || !f) return;
    var label = asClock(seconds);
    if (clock.textContent !== label) clock.textContent = label;
    var duration = Math.max(1, (f.end - f.start) / 1000);
    clock.style.setProperty("--left", Math.min(1, seconds / duration) + "turn");
    clock.classList.toggle("finished", seconds === 0);
  }
  function showFocus() {
    var f = state.focus;
    if (!f) {
      closeSheet();
      render();
      return;
    }
    var expired = remaining() === 0;
    var status = expired ? "ครบเวลาที่ตั้งไว้แล้ว" : "วางมือถือแล้วกลับมาดูเวลาที่เหลือได้";
    if (!expired && Object.keys(state.rules.apps).length && guardOn())
      status = "เวลาพักดูยังนับเป็นเวลาโฟกัส";
    sheet("focus", expired ? "จบรอบโฟกัส" : "รอบโฟกัส", "<p class=\"focus-title\">" + h(f.title) + "</p><div class=\"clock\" id=\"focus-clock\" role=\"timer\">" + asClock(remaining()) + "</div><p class=\"caption center\" id=\"focus-status\">" + status + "</p><div class=\"actions center\">" + btn("end-options", expired ? "บันทึกรอบนี้" : "จบรอบนี้", "primary") + btn("extend", "เพิ่ม 5 นาที", "secondary") + "</div>");
    paintClock(remaining());
  }
  function endOptions() {
    var f = state.focus;
    if (!f)
      return;
    var t = getTask(f.taskId);
    sheet("end", "บันทึกรอบโฟกัส", "<h3>" + h(f.title) + "</h3>" + noteField(t ? t.note : "") + "<div class=\"actions\">" + (t ? btn("finish-done", "งานเสร็จแล้ว", "primary", f.taskId) : "") + btn("finish-keep", t ? "เก็บไว้ทำต่อ" : "บันทึกรอบนี้", t ? "secondary" : "primary", f.taskId) + btn("focus", "กลับไปจับเวลา", "secondary") + "</div>", f.taskId);
  }
  function guardOn() {
    return bridge ? !!bridge.guardEnabled() : false;
  }
  function notifsOn() {
    return bridge ? !!bridge.notificationsEnabled() : false;
  }
  function appNames() {
    if (bridge)
      return parse(bridge.getApps(), "") || [];
    return [
      {
        pkg: "com.zhiliaoapp.musically",
        name: "TikTok"
      },
      {
        pkg: "com.facebook.katana",
        name: "Facebook"
      },
      {
        pkg: "com.instagram.android",
        name: "Instagram"
      },
      {
        pkg: "com.twitter.android",
        name: "X"
      }
    ];
  }
  function appRuleRow(pkg, record) {
    var mode = record.mode === "focus" ? "เฉพาะโฟกัส" : "คั่นทุกครั้ง";
    return '<div class="list-row rule-app">' + LockInIcons.app(pkg, record.name) + '<span class="row-main"><strong>' +
      h(record.name || pkg) + '</strong></span><button class="rule-mode" aria-haspopup="dialog" data-act="edit-rule" data-id="' +
      h(pkg) + '" aria-label="' + h((record.name || pkg) + " · " + mode) + '">' + mode + icon("chevron") + '</button></div>';
  }
  function editRule(pkg) {
    var app = state.rules.apps[pkg];
    if (!app) return;
    function option(value, title, description, glyph) {
      var selected = app.mode === value;
      return '<button class="mode-option" data-act="use-rule" data-id="' + value + '" aria-pressed="' + selected + '">' +
        '<span class="mode-glyph">' + icon(glyph) + '</span><span class="row-main"><strong>' + title + '</strong><small>' +
        description + '</small></span><span class="choice-dot" aria-hidden="true">' + (selected ? '✓' : '') + '</span></button>';
    }
    var name = app.name || pkg;
    sheet("rule", "ตั้งหน้าคั่น", '<div class="rule-identity">' + LockInIcons.app(pkg, name) + '<b>' + h(name) + '</b></div><div class="mode-options">' +
      option("always", "คั่นทุกครั้ง", "คั่นเมื่อเปิดแอป ยกเว้นช่วงพักที่คุณเลือก", "shield") +
      option("focus", "เฉพาะตอนโฟกัส", "ใช้งานได้ตามปกตินอกรอบโฟกัส", "clock") + '</div>' +
      btn("remove-rule", "เอาออกจากรายการคั่น", "remove-rule"), pkg);
  }
  function offerReminderPermission() {
    if (!bridge || notifsOn() || state.rules.reminderPromptShown)
      return;
    put("rules", Object.assign({}, state.rules, { reminderPromptShown: true }));
    bridge.requestNotifications();
  }
  function guardStatus(enabled) {
    var description = enabled ? "ปิดหน้าคั่นก่อนเปิดแอปธนาคารหรือ TrueMoney ที่แจ้งเตือนเรื่องการช่วยเหลือพิเศษ ตัวจับเวลาและบันทึกยังใช้ได้" :
      "คุณใช้ตัวจับเวลาและบันทึกได้ หากต้องการคั่นแอปที่เลือก ให้เปิดบริการ Lock In ในการตั้งค่าการช่วยเหลือพิเศษ";
    return '<div class="status-box"><h3>' + (enabled ? "หน้าคั่นเปิดอยู่" : "หน้าคั่นปิดอยู่") + '</h3><p>' + description + '</p>' +
      (enabled ? btn("guard-stop", "ปิดหน้าคั่นเพื่อใช้แอปการเงิน", "secondary") : btn("guard-settings", "เปิดหน้าคั่นในการตั้งค่า Android", "secondary")) + '</div>';
  }
  function stopGuard(button) {
    if (!bridge || !bridge.stopGuard) {
      if (bridge) bridge.openGuardSettings();
      return;
    }
    button.disabled = true;
    button.textContent = "กำลังปิดหน้าคั่น…";
    bridge.stopGuard();
    var attempts = 0;
    function check() {
      if (!guardOn()) {
        if (tab === "rules") render();
        toast("ปิดหน้าคั่นแล้ว");
      } else if (++attempts < 10) {
        setTimeout(check, 250);
      } else if (tab === "rules") {
        render();
        sheet("guard-stop-help", "ตรวจสถานะหน้าคั่น", "<p>Android ยังแสดงว่าบริการเปิดอยู่ ไปที่การช่วยเหลือพิเศษ เลือก Lock In แล้วปิดบริการ</p>" + btn("guard-settings", "เปิดการตั้งค่า Android", "secondary"));
      }
    }
    setTimeout(check, 200);
  }
  function rulesPage() {
    var rules = state.rules, apps = Object.keys(rules.apps), enabled = guardOn();
    return "<div class=\"title-line\"><div><h1 class=\"page-title\">กฎแอป</h1><p class=\"small-spaced\">เลือกแอปที่อยากหยุดคิดสักนิดก่อนเปิด</p></div></div>" + guardStatus(enabled) + "<div class=\"section\"><div class=\"section-head\"><h2>แอปที่อยากลด <span class=\"mini-count\">" + apps.length + "</span></h2>" + btn("apps", "เลือกแอป", "subtle-button", null, "plus") + "</div><div class=\"task-list\">" + (apps.length ? apps.map(function (p) {
      return appRuleRow(p, rules.apps[p]);
    }).join("") : "<p class=\"empty-line\">ยังไม่ได้เลือกแอป · เพิ่ม TikTok, Facebook, IG หรือแอปอื่นบนเครื่องได้</p>") + "</div></div><div class=\"section\"><div class=\"section-head\"><h2>เวลาพักดู</h2></div><button class=\"option fill\" data-act=\"break-settings\"><span class=\"icon-soft peach\">" + icon("clock") + "</span><span class=\"row-main\"><strong>" + h(rules.breakMinutes || 5) + " นาทีเป็นค่าเริ่มต้น</strong><small>ปรับระยะเวลาของแต่ละรอบได้ที่หน้าคั่น</small></span>" + icon("right") + "</button></div>";
  }
  function appsPicker() {
    appList = appNames().slice().sort(function (a, b) {
      return a.name.localeCompare(b.name, "th");
    });
    appSearch = "";
    sheet("apps", "เลือกแอปในเครื่อง", "<label class=\"field\"><input class=\"field-input\" type=\"search\" id=\"app-search\" placeholder=\"ค้นหาชื่อแอป\" aria-label=\"ค้นหาแอป\"></label><div class=\"picker-list\" id=\"app-picker-list\"></div><div class=\"actions\">" + btn("close", "เสร็จแล้ว", "primary") + "</div>");
    paintPicker();
  }
  function paintPicker() {
    var root = el("app-picker-list");
    if (!root)
      return;
    var entries = appList.filter(function (a) {
      return (a.name + " " + a.pkg).toLowerCase().includes(appSearch.toLowerCase());
    });
    root.innerHTML = entries.length ? entries.map(function (a) {
      var checked = !!state.rules.apps[a.pkg];
      return "<button class=\"picker-item\" data-act=\"pick-app\" data-id=\"" + h(a.pkg) + "\" aria-pressed=\"" + checked + "\">" + LockInIcons.app(a.pkg, a.name) + "<span class=\"row-main\">" + h(a.name) + "</span><span class=\"mark\">" + (checked ? "เลือกแล้ว" : "เพิ่ม") + "</span></button>";
    }).join("") : "<p class=\"empty-line\">ไม่พบแอปที่ตรงกับการค้นหา</p>";
  }
  function updateMode(pkg, mode, name) {
    read();
    var apps = Object.assign({}, state.rules.apps);
    if (mode === "remove")
      delete apps[pkg];
    else
      apps[pkg] = {
        name: name || apps[pkg] && apps[pkg].name || pkg,
        mode: mode
      };
    put("rules", Object.assign({}, state.rules, { apps: apps }));
  }
  function showBreak() {
    sheet("break", "เวลาพักเริ่มต้น", '<p class="time-context">นอกรอบโฟกัส แอปที่คั่นใช้เวลาพักร่วมกัน</p>' +
      '<p class="time-context">ระหว่างโฟกัส พักได้เฉพาะแอปที่เปิดและไม่เกินเวลาที่เหลือ ตัวจับเวลาโฟกัสยังเดินต่อ</p>' +
      durationFields("break-min", Number(state.rules.breakMinutes) || 5, 120, [5,10,15,30]) + footer("save-break", "บันทึก"));
  }
  function settings() {
    var rules = state.rules, n = notifsOn();
    sheet("settings", "การแจ้งเตือน", "<div class=\"setting-group\"><h3>การแจ้งเตือนของเครื่อง</h3><p class=\"small\">" + (n ? "เปิดรับการแจ้งเตือนแล้ว" : "อนุญาตให้ Lock In เตือนงาน กิจวัตร และสรุปบันทึก") + "</p>" + (n ? "" : btn("notifications", "อนุญาตการแจ้งเตือน", "secondary")) + "</div>" + inputField("daily-time", "เวลาแจ้งสรุปวัน และสรุปเดือนเมื่อขึ้นเดือนใหม่", "time", rules.dailyTime) + "<label class=\"line-toggle\"><input type=\"checkbox\" id=\"daily-on\" " + (rules.dailyTime ? "checked" : "") + ">แจ้งเตือนสรุป</label><div class=\"fields-2\">" + inputField("quiet-start", "เงียบตั้งแต่", "time", rules.quietStart) + inputField("quiet-end", "จนถึง", "time", rules.quietEnd) + "</div><p class=\"caption\">ช่วงเงียบใช้กับการเตือนงานและกิจวัตร</p>" + footer("save-settings", "บันทึกการตั้งค่า"));
  }
  function showDashboard(html) {
    // Only the quest tab is a passive dashboard (no editable fields).
    // On updates retain the portrait, effects and unchanged quest cards.
    var hero=page.querySelector(".r-hero");
    if(!hero || tab!=="quests"){page.innerHTML=html;return;}
    var next=document.createElement("template");
    next.innerHTML=html;
    var nextHero=next.content.querySelector(".r-hero");
    if(!nextHero){page.innerHTML=html;return;}
    if(hero.dataset.look!==nextHero.dataset.look)hero.replaceWith(nextHero);
    else {
      for(const sel of [".r-tools",".r-profile"]){
        const old=hero.querySelector(sel), fresh=nextHero.querySelector(sel);
        if(!old.isEqualNode(fresh))old.replaceWith(fresh);
      }
    }
    var body=page.querySelector(".quest-inner"), freshBody=next.content.querySelector(".quest-inner");
    var existing=new Map(Array.from(body.querySelectorAll(".mission"),m=>[m.dataset.quest,m]));
    var cursor=body.firstElementChild;
    for(const element of Array.from(freshBody.children)){
      const isCard=element.matches(".mission");
      const candidate=isCard?existing.get(element.dataset.quest):cursor;
      const row=candidate && candidate.isEqualNode(element)?candidate:element;
      if(row!==cursor){
        if(cursor && candidate===cursor)cursor.replaceWith(row);
        else body.insertBefore(row,cursor);
      }
      cursor=row.nextElementSibling;
    }
    while(cursor){const old=cursor;cursor=cursor.nextElementSibling;old.remove();}
  }
  var widgetCache="";
  function updateWidget(){
    if(!bridge||!bridge.updateWidget)return;
    const json=JSON.stringify(shadow.widget()||{});
    if(widgetCache!==json){bridge.updateWidget(json);widgetCache=json;}
  }
  function render(fresh=false) {
    if(fresh!==true)read();
    if(modal==="habit-amount" && amountForm?.day!==today()){
      closeSheet();
      toast("เริ่มวันใหม่แล้ว เปิดบันทึกอีกครั้งเพื่อใช้เป้าของวันนี้");
    }
    var game = shadow.refresh(state);
    var rpg = tab === "quests" || tab === "player";
    document.body.dataset.tab = tab;
    document.body.classList.toggle("shadow", rpg);
    document.body.classList.toggle("welcome", rpg && !game);
    document.querySelectorAll(".tabbar button").forEach(function (b) {
      if (b.dataset.tab === tab)
        b.setAttribute("aria-current", "page");
      else
        b.removeAttribute("aria-current");
    });
    if (rpg) {
      showDashboard(shadow.screen(tab));
    } else if (tab === "journal") {
      if (!el("journal-content"))
        page.innerHTML = "<section id=\"journal-content\"></section>";
      var journalData=window.Shadow.withMinutes(state);
      if (typeof window.renderJournal === "function")
        window.renderJournal(el("journal-content"), journalData, journalRoute);
      else if (window.PordeeJournal)
        window.PordeeJournal.render(el("journal-content"), journalData, journalRoute);
    } else {
      page.innerHTML = tab === "rules" ? rulesPage() : todayPage();
    }
    paintIcons(document);
    updateWidget();
  }
  function routeNative(route) {
    if (!route)
      return false;
    var at = route.indexOf(":"), ref = at >= 0 ? route.slice(at + 1) : "";
    if(route==="widget"||route==="widget-train"||route==="widget-player"||route.startsWith("widget-item:")){
      go(route==="widget-player"&&state.realm?"player":"quests");
      if(!state.realm)return true;
      if(route==="widget-train")shadow.action("plus-train");
      if(route.startsWith("widget-item:")){
        const item=shadow.widget().items.find(x=>x.id===ref);
        if(item)handle(item.timed?"rpg-time":"habit-plus",ref);
      }
      return true;
    }
    if (route === "focus") {
      go(state.realm ? "quests" : "today");
      if (state.focus)
        showFocus();
      return true;
    }
    if (route.startsWith("trial:")) {
      go("quests");
      var trial = state.realm && state.realm.trial;
      if (trial && trial.id===ref && trial.stage==="final") shadow.action("trial");
      return true;
    }
    if (route.startsWith("start:")) {
      go("today");
      var t = getTask(ref);
      if (t && !t.done) {
        begin(t.id, 25);
      }
      return true;
    }
    if (route.startsWith("habit-log:")) {
      go("today");
      if (getHabit(ref)) showHabitAmount(ref,false);
      return true;
    }
    if (route.startsWith("habit:")) {
      go("today");
      if (getHabit(ref))
        habitEditor(ref);
      return true;
    }
    if (route.startsWith("journal:") || route.startsWith("month:") || route === "journal") {
      go("journal", route === "journal" ? "" : route);
      return true;
    }
    if (route === "rules" || route === "today") {
      go(route);
      return true;
    }
    return false;
  }
  function onResume() {
    read();
    updateStarter();
    var route = bridge ? bridge.takeRoute() : "";
    if (routeNative(route))
      return;
    render(true);
    if (modal === "focus") {
      showFocus();
    } else if (modal === "apps") {
      paintPicker();
    } else if (modal === "settings") {
      var action = overlay.querySelector("[data-act=\"notifications\"]");
      if (action && notifsOn()) {
        action.parentNode.querySelector(".small").textContent = "เปิดรับการแจ้งเตือนแล้ว";
        action.textContent = "เปิดใช้งานแล้ว";
        action.disabled = true;
      }
    }
  }
  function addMenu() {
    sheet("add", "เพิ่มในวันนี้", "<div class=\"options\"><button class=\"option\" data-act=\"new-task\"><span class=\"icon-soft\">" + icon("task") + "</span><span class=\"row-main\"><strong>งาน</strong><small>สิ่งที่ต้องทำให้เสร็จ เช่น อ่านบทที่ 3</small></span>" + icon("right") + "</button><button class=\"option\" data-act=\"new-habit\"><span class=\"icon-soft peach\">" + icon("leaf") + "</span><span class=\"row-main\"><strong>กิจวัตร</strong><small>สิ่งที่ทำซ้ำ เช่น ดื่มน้ำหรือออกกำลังกาย</small></span>" + icon("right") + "</button></div>");
  }
  function handle(action, ref) {
    if (action === "nav-quests" || action === "nav-player") return go(action.substring(4));
    if (action.indexOf("rpg-") === 0) return shadow.action(action.substring(4),ref);
    switch (action) {
    case "pick-time":
      openTimePicker(ref);
      break;
    case "preset-time":
      el("clock-hour").value = ref.slice(0, 2);
      el("clock-minute").value = ref.slice(3);
      el("clock-error").textContent = "";
      markTimePreset();
      break;
    case "apply-time":
      applyTime();
      break;
    case "clear-time":
      closeTimePicker(true, "");
      break;
    case "cancel-time":
      closeTimePicker(false);
      break;
    case "edit-rule":
      editRule(ref);
      break;
    case "use-rule":
    case "remove-rule":
      updateMode(detail, action === "use-rule" ? ref : "remove");
      closeSheet();
      render();
      toast(action === "use-rule" ? "บันทึกกฎแล้ว" : "เอาแอปออกจากรายการแล้ว");
      break;
    case "nav-today":
      go("today");
      break;
    case "nav-journal":
      go("journal");
      break;
    case "nav-rules":
      go("rules");
      break;
    case "close":
      closeSheet();
      break;
    case "add":
      addMenu();
      break;
    case "filter":
      filter = ref;
      render();
      break;
    case "new-task":
      taskEditor("");
      break;
    case "edit-task":
      taskEditor(ref);
      break;
    case "save-task":
      saveTask(ref);
      break;
    case "toggle-task":
      toggleTask(ref);
      break;
    case "task-detail":
      taskDetail(ref);
      break;
    case "new-habit":
      habitEditor("");
      break;
    case "edit-habit":
      habitEditor(ref);
      break;
    case "save-habit":
      saveHabit(ref);
      break;
    case "habit-plus":
    case "edit-last-amount":
      showHabitAmount(ref,action==="edit-last-amount");
      break;
    case "preset-amount":
      el("habit-amount").value=ref;
      previewAmount();
      break;
    case "save-amount":
      saveHabitAmount(ref);
      break;
    case "delete-task":
      removeItem("task", ref);
      break;
    case "delete-habit":
      removeItem("habit", ref);
      break;
    case "confirm-delete-task":
    case "confirm-delete-habit":
      var prop = action.endsWith("-task") ? "tasks" : "habits";
      read();
      put(prop, state[prop].filter(function (x) {
        return x.id !== ref;
      }));
      closeSheet();
      render();
      toast("ลบแล้ว");
      break;
    case "quick-5":
      begin(ref, 5);
      break;
    case "duration":
      showDuration(ref);
      break;
    case "start-custom":
      var minutes = Number(v("focus-minutes"));
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 240) {
        invalid("เลือกระยะเวลา 1–240 นาที", "focus-minutes");
        break;
      }
      begin(ref, minutes);
      break;
    case "set-minutes":
      var amount = overlay.querySelector(".duration-field input");
      amount.value = ref;
      markDuration(amount);
      break;
    case "focus":
      showFocus();
      break;
    case "end-options":
      endOptions();
      break;
    case "finish-done":
    case "finish-keep":
      finish(ref, action === "finish-done", v("task-note"));
      break;
    case "extend":
      if (bridge) {
        bridge.extendFocus(5);
        read();
      } else if (state.focus) {
        var extendAt = Date.now();
        if (extendAt >= state.focus.end) {
          recordLocalFocus(state.focus);
          state.focus.start=extendAt;
          state.focus.recorded=false;
        }
        state.focus.end = Math.max(extendAt, state.focus.end) + 300000;
        saveLocal();
      }
      render();
      showFocus();
      break;
    case "guard-stop":
      var stopButton = document.querySelector('[data-act="guard-stop"]');
      if (stopButton && !stopButton.disabled) stopGuard(stopButton);
      break;
    case "guard-settings":
      if (modal === "guard-stop-help") closeSheet();
      if (bridge)
        bridge.openGuardSettings();
      else
        toast("เปิดสิทธิ์นี้จากแอปบน Android");
      break;
    case "apps":
      appsPicker();
      break;
    case "pick-app":
      var a = appList.find(function (x) {
        return x.pkg === ref;
      });
      if (a) {
        updateMode(ref, state.rules.apps[ref] ? "remove" : "always", a.name);
        render();
        paintPicker();
      }
      break;
    case "break-settings":
      showBreak();
      break;
    case "save-break":
      var n = Number(v("break-min"));
      if (!Number.isInteger(n) || n < 1 || n > 120) {
        invalid("ระบุระยะพัก 1–120 นาที", "break-min");
        break;
      }
      read();
      put("rules", Object.assign({}, state.rules, { breakMinutes: n }));
      closeSheet();
      render();
      toast("ปรับเวลาพักแล้ว");
      break;
    case "settings":
      settings();
      break;
    case "notifications":
      if (bridge) {
        if (notifsOn()) {
          toast("เปิดรับการแจ้งเตือนแล้ว");
        } else
          bridge.requestNotifications();
      } else
        toast("เปิดสิทธิ์นี้จากแอปบน Android");
      break;
    case "save-settings":
      var daily = v("daily-time"), quietStart = v("quiet-start"), quietEnd = v("quiet-end");
      if (el("daily-on").checked && !daily) {
        invalid("เลือกเวลาสรุปประจำวัน", "daily-time");
        break;
      }
      if (!!quietStart !== !!quietEnd) {
        invalid("กรอกทั้งเวลาเริ่มและเวลาสิ้นสุดช่วงเงียบ", quietStart ? "quiet-end" : "quiet-start");
        break;
      }
      if (quietStart && quietStart === quietEnd) {
        invalid("เลือกเวลาเริ่มและสิ้นสุดให้ต่างกัน หรือล้างเวลาทั้งคู่เพื่อปิดช่วงเงียบ", "quiet-end");
        break;
      }
      read();
      put("rules", Object.assign({}, state.rules, {
        dailyTime: el("daily-on").checked ? daily : "",
        quietStart: quietStart,
        quietEnd: quietEnd
      }));
      closeSheet();
      render();
      toast("บันทึกการตั้งค่าแล้ว");
      break;
    }
  }
  document.addEventListener("click", function (e) {
    if (e.target === overlay) {
      if (!closeTimePicker(false)) closeSheet();
      return;
    }
    var b = e.target.closest("[data-act]");
    if (b) {
      handle(b.dataset.act, b.dataset.id || "");
    }
  });
  document.addEventListener("input", function (e) {
    if(e.target.id==="habit-amount")previewAmount();
    if (e.target.id === "habit-title") previewHabitIcon();
    if (e.target.id === "clock-hour" || e.target.id === "clock-minute") {
      el("clock-error").textContent = "";
      markTimePreset();
    }
    if (e.target.matches(".duration-field input")) markDuration(e.target);
    if (e.target.id === "app-search") {
      appSearch = e.target.value;
      paintPicker();
    }
  });
  document.addEventListener("change", function (e) {
    if(e.target.id==="use-existing") {
      var cards=document.querySelector(".preset-grid");
      if(cards)cards.classList.toggle("using-existing",!!e.target.value);
    }
    if(e.target.id==="amount-unit"){
      var f=amountForm;
      f.display=f.units.choices[e.target.value];
      paintAmountPresets();previewAmount();
    }
    if (e.target.id === "habit-icon") previewHabitIcon();
    if (e.target.name === "habit-period") el("period-help").textContent = periodHelp(e.target.value);
  });
  function selectClockDigits(e) {
    if (e.target.id === "clock-hour" || e.target.id === "clock-minute") e.target.select();
  }
  overlay.addEventListener("focusin", selectClockDigits);
  function back() {
    if (pickers.back()) return true;
    if (closeTimePicker(false)) return true;
    if (window.PordeeJournal && window.PordeeJournal.closeDialog && window.PordeeJournal.closeDialog())
      return true;
    if (modal) {
      closeSheet();
      return true;
    }
    if (tab !== "quests") {
      go("quests");
      return true;
    }
    return false;
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && (e.target.id === "clock-hour" || e.target.id === "clock-minute")) { e.preventDefault(); applyTime(); }
    if (e.key === "Escape" && back())
      e.preventDefault();
    if (e.key === "Tab" && modal) {
      var nodes = overlay.querySelector(".sheet:not([hidden])").querySelectorAll("button:not([disabled]),input:not([hidden]):not([type=hidden]):not([disabled]),textarea,select:not([hidden])");
      if (!nodes.length)
        return;
      var first = nodes[0], last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
  var prevSec = -1, lastDate = today();
  setInterval(function () {
    if (document.hidden)
      return;
    var nowDay = today();
    if (nowDay !== lastDate) {
      lastDate = nowDay;
      render();
    }
    shadow.tick();
    if (!state || !state.focus) {
      prevSec = -1;
      return;
    }
    var sec = remaining();
    if (el("hero-clock"))
      el("hero-clock").textContent = asClock(sec);
    paintClock(sec);
    if (sec === 0 && prevSec !== 0) {
      if (bridge) read();
      render();
      if (modal === "focus")
        showFocus();
    }
    prevSec = sec;
  }, 500);
  var pickers = window.createLockInPickers({h:h,state:function(){return state;},today:today});
  var shadow = window.createShadowView({
    h, el, icon, btn, toast, put, read, sheet, closeSheet, id, today, fmtDay, render, go,
    getHabit, taskDetail, habitEditor, taskEditor, showHabitAmount, inputField, quantityText,
    begin, showFocus, asClock, remaining, handle, invalid, offerReminderPermission,
    state: function(){return state;},
    updatePlan: function(game,habits){
      if(bridge)bridge.savePlan(JSON.stringify(game),JSON.stringify(habits));
      else {state.realm=game;state.habits=habits;saveLocal();}
    },
    recordSet: function(game,event){
      if(bridge)return bridge.recordSet(JSON.stringify(game),JSON.stringify(event));
      const stored=parse(localStorage.getItem("pordee-demo"),null);
      if(stored?.realm?.training?.token!==event.session)return false;
      stored.events.push(event);stored.realm=game;state=stored;saveLocal();
      return true;
    },
    save: function(game){
      if (bridge) bridge.put("realm", JSON.stringify(game));
      else {state.realm=game;saveLocal();}
    }
  });
  window.Pordee = { toast: toast, enhance: pickers.enhance };
  window.onNativeResume = onResume;
  window.onNativeBack = back;
  onResume();
}());
