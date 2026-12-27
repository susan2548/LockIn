/* Civil dates are keys, not 24-hour durations. No network or browser dependencies. */
(function(root) {
  'use strict';
  const ranks = ['E','D','C','B','A','S'];
  const forms = ['เงาแรก','นักวิ่งเงา','ผู้เรียกอีกา','ผู้เรียกอัศวินเงา','แม่ทัพเงา','ราชาเงา'];
  const bosses = [
    {name:'หมาป่าจันทรา', hp:180, heal:10, level:2, need:2, limit:0},
    {name:'อีกานิลกาฬ', hp:270, heal:20, level:5, need:4, limit:0},
    {name:'อัศวินเงา', hp:300, heal:30, level:10, need:5, limit:0},
    {name:'ยักษ์ลาวา', hp:400, heal:40, level:18, need:5, limit:8},
    {name:'ราชาสุริยคราส', hp:500, heal:50, level:28, need:6, limit:7}
  ];
  const stats = ['ปัญญา','พละกำลัง','วินัย','สมาธิ','ความสงบ','ความอึด'];
  const pads = v => ('0'+v).slice(-2);
  const local = d => d.getFullYear()+'-'+pads(d.getMonth()+1)+'-'+pads(d.getDate());
  const civil = day => new Date(day+'T00:00:00Z');
  function shift(day,n) {
    const d = civil(day);
    d.setUTCDate(d.getUTCDate()+n);
    return d.toISOString().slice(0,10);
  }
  const diff = (a,b) => Math.round((civil(b)-civil(a))/86400000);
  const weekday = d => civil(d).getUTCDay() || 7;
  const week = d => shift(d,1-weekday(d));
  const scheduled = (g,d) => g.schedule.indexOf(weekday(d))>=0;
  function nextQuest(g,d) {
    for(let i=1;i<=7;i++) if(scheduled(g,shift(d,i))) return shift(d,i);
    return shift(d,1);
  }
  function create(name,main,schedule,d) {
    return {version:1,name,main,schedule,started:d,date:d,rank:0,logs:[],xp:0,
      stats:[0,0,0,0,0,0],plan:null,trial:null,challenge:null,history:[],wins:[],taskPaid:{},
      levels:[], medals:[],recent:[],refusals:{}};
  }
  // Program rows contain habit IDs. Keep a snapshot on the current day so
  // editing a future schedule never changes a settled hit or its boss damage.
  function dayRow(g,d) {
    const p=g.program;
    return p && p.week[weekday(d)-1];
  }
  function applyProgram(g,state,program) {
    const valid=new Set(state.habits.filter(x=>x.period==='day').map(x=>x.id));
    if(program.week.length!==7 || !program.week.some(row=>row.length) ||
       program.week.some(row=>row.some(id=>!valid.has(id))))return false;
    g.program=program;
    g.schedule=program.week.flatMap((row,i)=>row.length?[i+1]:[]);
    g.main=program.week.find(row=>row.length)[0];
    return true;
  }
  function recommend(profile) {
    const {goal,minutes,bar,dumbbell,push,pull,social,days}=profile;
    const strength=[...(push>0?[1]:[]),8,...(bar&&pull>0?[6]:[]),7,...(dumbbell?[12]:[]),10,9];
    const endurance=[15,5,16,15,5,16,5];
    const mix=[push>0?1:10,3,bar&&pull>0?6:8,15,0,dumbbell?12:9,4];
    const cycle={strength,endurance,study:[0,3,4,3,0],mix}[goal]||mix;
    const goals=catalog.map(t=>t.target);
    goals[1]=Math.max(1,Math.round(push*.7));
    goals[6]=Math.max(1,Math.round(pull*.7));
    const budget=social&&minutes>=15?Math.floor((minutes-(minutes>=30?5:0))/2):Math.max(5,minutes-5);
    goals[3]=Math.min(25,budget);
    goals[0]=Math.min(15,budget);
    goals[5]=Math.min(15,budget);
    goals[15]=budget<15?.5:budget<30?1:2;
    let next=0;
    const week=Array.from({length:7},(_,d)=>{
      if(!days.includes(d+1))return [];
      const n=next++,first=cycle[n%cycle.length];
      const extra=goal==='strength'?strength[(n+1)%strength.length]:goal==='study'?4:17;
      const options=[first];
      if(minutes>=15)options.push(social?3:extra);
      if(minutes>=30)options.push(extra,4);
      return [...new Set(options)].slice(0,minutes>=30?3:2);
    });
    return {week,goals};
  }
  function adjustment(game) {
    const q=game.now.primary, g=game.g;
    if(!q||!game.now.hit||!q.done||g.refusals[q.id]===q.goal||q.goal>=99999)return null;
    const recent=g.logs.filter(r=>r.eligible&&r.main===q.id).slice(-4);
    if(recent.length<4||recent.some(r=>!r.hit||r.target!=null&&r.target!==q.goal))return null;
    const step=q.timed?5:q.unit==='กม.'?.25:q.unit==='วินาที'?5:q.unit==='เมตร'?25:Math.max(1,Math.floor(q.goal*.2));
    if(!q.timed&&![1,5].includes(q.art))return null;
    return Math.min(99999,Math.round((q.goal+step)*100)/100);
  }

  // Receipts are keyed by quest date and victory, independent of how often
  // the dashboard is opened. A second tap cannot reroll a claimed reward.
  function collect(g,now,w) {
    if(!g.deck&&!now.hit&&!w.won&&!g.rank)return;
    const deck=g.deck||(g.deck={pending:[],owned:{},dust:0,frames:[],rank:0});
    // Only an unopened ticket issued on the day being scored is reversible.
    // Once drawn, keep the receipt so correcting and redoing cannot reroll it.
    function reconcile(field,key,earned,ticket){
      if(earned){
        if(deck[field]!==key){
          deck.pending.push(ticket);
          deck[field]=key;
        }
      }else if(deck[field]===key){
        const i=deck.pending.findIndex(t=>t.date===now.d && t.type===ticket.type && t.id===ticket.id);
        if(i>=0){
          deck.pending.splice(i,1);
          delete deck[field];
        }
      }
    }
    reconcile('day',now.d,now.hit,{type:'main',date:now.d});
    reconcile('all',now.d,now.hit && now.total===now.done,{type:'clear',date:now.d});
    reconcile('week',w.start,w.won,{type:'boss',id:11,date:now.d});
    while(deck.rank<g.rank){
      deck.pending.push({type:'boss',id:6+deck.rank,date:now.d});deck.rank++;
    }
  }
  // Keep ordinary draws in earned order. The boss shortcut takes the newest
  // rank victory first, falling back to a weekly boss when none are pending.
  function cardOffer(g,mode='one') {
    const pending=g.deck?.pending;
    if(!pending?.length)return null;
    let index=0,count=1;
    if(mode==='boss'){
      index=-1;
      for(let i=pending.length-1;i>=0;i--){
        const t=pending[i];
        if(t.type!=='boss')continue;
        if(index<0)index=i;
        if(t.id!==11){index=i;break}
      }
      if(index<0)return null;
    }else if(mode==='batch'){
      if(pending.length<2)return null;
      count=Math.min(10,pending.length);
    }else if(mode!=='one')return null;
    const key=mode+'|'+pending.slice(index,index+count).map(t=>t.type+t.date+':'+(t.id??'')).join('|');
    return {index,count,key,first:pending[index]};
  }
  function revealCard(deck,ticket,random) {
    const odds=ticket.type==='clear'?[.12,.38,.62,.82,.96,1]:[.4,.65,.83,.94,.99,1];
    const roll=random();
    const id=ticket.id??odds.findIndex(n=>roll<n);
    const duplicate=!!deck.owned[id];
    deck.owned[id]=(deck.owned[id]||0)+1;
    const dust=duplicate?(id>=6?3:1):0;
    deck.dust+=dust;
    return {id,dust,ticket};
  }
  function drawCards(g,mode,key,random=Math.random){
    // Recheck what was displayed. A delayed tap must not consume the next batch.
    const offer=cardOffer(g,mode);
    if(!offer||offer.key!==key)return [];
    return g.deck.pending.splice(offer.index,offer.count).map(t=>revealCard(g.deck,t,random));
  }
  function drawCard(g,random=Math.random){
    const ticket=g.deck?.pending.shift();
    return ticket?revealCard(g.deck,ticket,random):null;
  }
  function buyFrame(g,id){
    const deck=g.deck,price=[3,6,9][id];
    if(!deck||!price)return false;
    if(!deck.frames.includes(id)){
      if(deck.dust<price)return false;
      deck.frames.push(id);deck.dust-=price;
    }
    deck.frame=deck.frame===id?null:id;
    return true;
  }
  function skillTier(n){return [1,5,12].filter(cost=>n>=cost).length;}
  function splitSets(total,count,fractional=false) {
    if(!Number.isFinite(total)||total<=0||!Number.isInteger(count)||count<1||count>20)return [];
    const scale=Number.isInteger(total)&&!fractional?1:1000000;
    const full=Math.round(total*scale);
    count=Math.min(count,full);
    return Array.from({length:count},(_,i)=>(Math.floor(full/count)+Number(i<full%count))/scale);
  }
  function trainingRecord(state,x,date) {
    const sums={},prev=shift(date,-13),cut=shift(date,-6);
    for(const e of state.events){
      if(e.id!==x.id||(e.unit&&e.unit!==x.unit)||!(e.type==='habit'||(timedUnit(x.unit)&&e.type==='focus')))continue;
      const d=e.day||local(new Date(e.at));
      if(d>date)continue;
      sums[d]=(sums[d]||0)+Number(e.value)/(e.type==='focus'?60:1);
    }
    let best=0,last=0,week=0;
    for(const [day,n] of Object.entries(sums)){
      best=Math.max(best,n);
      if(day>=cut)week+=n;
      else if(day>=prev)last+=n;
    }
    return {best,last,week};
  }
  function freshPlan(g,state,d) {
    const row=dayRow(g,d);
    if(row){
      const live=state.habits.filter(x=>x.period==='day');
      const ids=row.filter(id=>live.some(x=>x.id===id));
      const off=g.program.managed.filter(id=>!ids.includes(id));
      return {main:ids[0]||'',scheduled:!!ids.length,off,
        goals:{},hidden:[],keep:{}};
    }
    const main = state.habits.find(x=>x.id===g.main && x.period==='day') ||
      state.habits.find(x=>x.period==='day');
    return {main:main?main.id:'',scheduled:!!main && scheduled(g,d),goals:{},hidden:[],keep:{}};
  }
  // Stable catalog indices are used by onboarding and the library. Artwork has
  // its own index so a new pose never creates a new player stat or XP bucket.
  const catalog=[
    {title:'อ่านหนังสือ',unit:'นาที',target:15,stat:0,tile:0},
    {title:'วิดพื้น',unit:'ครั้ง',target:10,stat:1,tile:1,story:100,match:/วิดพื้น|วิทพื้น|ดันพื้น|\bpush[ -]?ups?\b/i},
    {title:'ดื่มน้ำ',unit:'แก้ว',target:6,stat:2,tile:2},
    {title:'ทำงานแบบโฟกัส',unit:'นาที',target:25,stat:3,tile:3},
    {title:'ฝึกสมาธิ',unit:'นาที',target:5,stat:4,tile:4},
    {title:'เดินเล่น',unit:'นาที',target:15,stat:5,tile:15,match:/เดิน|\bwalk(?:ing)?\b/i},
    {title:'ดึงข้อ',unit:'ครั้ง',target:3,stat:1,tile:6,match:/ดึงข้อ|โหนบาร์|\b(?:pull|chin)[ -]?ups?\b/i},
    {title:'ซิตอัป',unit:'ครั้ง',target:10,stat:1,tile:7,story:100,match:/ซิ[ตท]\s*อั[ปพ]|\bsit[ -]?ups?\b/i},
    {title:'สควอต',unit:'ครั้ง',target:10,stat:1,tile:8,story:100,match:/สคว[อ็า]+[ตท]|สกว[อ็า]+[ตท]|\bsquats?\b/i},
    {title:'แพลงก์',unit:'วินาที',target:20,stat:1,tile:9,match:/แพลงก|แพลงค์|\bplanks?\b/i},
    {title:'ลันจ์สลับขา',unit:'ครั้ง',target:10,stat:1,tile:10,match:/ลันจ|\blunges?\b/i},
    {title:'กระโดดเชือก',unit:'ครั้ง',target:30,stat:5,tile:11,match:/กระโดดเชือก|\bjump rope\b/i},
    {title:'ยกดัมเบลฝึกหน้าแขน',unit:'ครั้ง',target:10,stat:1,tile:12,match:/ดัมเบล|\bbicep[s]? curl/i},
    {title:'ปั่นจักรยาน',unit:'กม.',target:3,stat:5,tile:13,match:/ปั่นจักรยาน|ปั่นเสือ|\b(cycling|biking|bicycle)\b/i},
    {title:'ว่ายน้ำ',unit:'เมตร',target:100,stat:5,tile:14,match:/ว่ายน้ำ|\bswim(?:ming)?\b/i},
    {title:'วิ่ง',unit:'กม.',target:1,stat:5,tile:5,story:10,match:/วิ่ง|จ๊อก|\b(run|running|jogging)\b/i},
    {title:'เดินขึ้นบันได',unit:'ชั้น',target:3,stat:5,tile:16,match:/ขึ้นบันได|\bstairs?\b/i},
    {title:'ยืดหลังต้นขา',unit:'วินาที',target:20,stat:1,tile:17,match:/ยืด.*(?:ขา|แฮมสตริง)|hamstring stretch/i}
  ];
  function movement(title) {
    // Specific activities such as stairs precede the generic walking match.
    return catalog.find(t=>t.tile!==15 && t.match?.test(title)) ||
      (catalog[5].match.test(title)?catalog[5]:null);
  }
  function picture(x) {
    return movement(x.title||'')?.tile ?? genre(x);
  }
  function genre(x) {
    const title = x.title || '';
    const explicit = {read:0,exercise:1,water:2,sleep:4,run:5,food:2};
    if(x.icon && explicit[x.icon]!=null) return explicit[x.icon];
    const move=movement(title);
    if(move)return move.stat;
    if(/อ่าน|เรียน|ศัพท์|ทบทวน|read|book|study/i.test(title)) return 0;
    if(/น้ำ|water|drink/i.test(title)) return 2;
    if(/วิ่ง|เดิน|walk|run/i.test(title)) return 5;
    if(/สมาธิ|พักผ่อน|นอน|หายใจ|meditat|sleep/i.test(title)) return 4;
    if(/วิดพื้น|ออกกำลัง|กาย|กำลัง|โยคะ|เวท|push|gym|fitness/i.test(title)) return 1;
    return 3;
  }
  const timedUnit=unit=>/^(นาที|min|minutes?)$/i.test(unit);
  // The journal gets a read-only view. Synthetic minutes never enter the event store.
  function withMinutes(state) {
    const timed=new Map(state.habits.filter(x=>timedUnit(x.unit)).map(x=>[x.id,x]));
    const events=[];
    for(const e of state.events) {
      events.push(e);
      const x=timed.get(e.id);
      if(x && e.type==='focus' && e.value>0)events.push(Object.assign({},e,{
        type:'habit',unit:x.unit,value:e.value/60,icon:x.icon,title:x.title,derived:true
      }));
    }
    return Object.assign({},state,{events});
  }
  function indexEvents(events) {
    const map = Object.create(null);
    events.forEach(e=>{
      if(e.derived || !e.id || !['habit','task','focus'].includes(e.type)) return;
      const d = e.day || local(new Date(e.at));
      (map[d] || (map[d]=[])).push(e);
    });
    return map;
  }
  // At midnight an ongoing session has no stored event yet. Account only for
  // its finished calendar days before sealing them. Store writes the split
  // events on completion, and already-closed days aren't processed again.
  function splitPending(index,f,d) {
    if(!f || f.recorded || !f.taskId)return;
    const until=Math.min(f.end,new Date(d+'T00:00:00').getTime());
    for(let at=f.start;at<until;){
      const day=local(new Date(at)),midnight=new Date(at);
      midnight.setHours(24,0,0,0);
      const end=Math.min(midnight.getTime(),until);
      (index[day]||(index[day]=[])).push({type:'focus',id:f.taskId,value:(end-at)/1000,day,at});
      at=end;
    }
  }
  // A receipt is keyed by the logical task or habit-day, never the append sequence.
  function score(g,state,index,d) {
    const plan = g.plan, events = index[d] || [], items = [], earned = [0,0,0,0,0,0];
    const used = Object.create(null), tasks = [];
    let xp=0;
    function add(x,kind) {
      if(used[x.id]) return;
      used[x.id]=true;
      const isTask=kind==='task', main=!isTask && x.id===plan.main, art=genre(x);
      const goal = isTask?1:Number(plan.goals[x.id] || x.goal);
      let amount=0;
      const timed = !isTask && timedUnit(x.unit);
      for(const e of events) {
        if(e.id!==x.id) continue;
        if(isTask && e.type==='task') amount=1;
        if(!isTask && e.type==='habit' && (!e.unit||e.unit===x.unit)) amount+=Number(e.value);
        if(timed && e.type==='focus') amount+=Number(e.value)/60;
      }
      amount = Math.round(amount*1000000)/1000000;
      const done = amount>=goal, reward=isTask?(g.taskPaid[x.id]?0:10):main?20:art===2?10:15;
      if(done) {
        if(!isTask || !g.taskPaid[x.id]) {
          xp+=reward; earned[art]++; if(isTask)tasks.push(x.id);
        }
        if(!plan.keep[x.id]) plan.keep[x.id]={item:x,kind};
      } else if(plan.keep[x.id]) delete plan.keep[x.id];
      if(!done && plan.hidden.includes(x.id))return;
      items.push({id:x.id,title:x.title,art,picture:picture(x),kind,main,amount,goal,timed,done,reward,unit:isTask?'งาน':x.unit});
    }
    state.habits.filter(x=>x.period==='day' && !plan.off?.includes(x.id)).forEach(x=>add(x,'habit'));
    state.tasks.filter(x=>(!x.done && (!x.date||x.date<=d)) ||
      events.some(e=>e.type==='task' && e.id===x.id)).forEach(x=>add(x,'task'));
    Object.values(plan.keep).forEach(x=>add(x.item,x.kind));
    items.sort((a,b)=>Number(b.main)-Number(a.main)||Number(a.done)-Number(b.done)||b.reward-a.reward);
    const primary=items.find(x=>x.main);
    const eligible=plan.scheduled;
    return {d,xp,earned,tasks,items,primary,eligible,hit:!!(eligible && primary && primary.done),
      main:plan.main,done:items.filter(x=>x.done).length,total:items.length};
  }
  function weekStatus(g,now) {
    const start=week(now.d);
    const days=g.logs.slice(-6).filter(x=>x.d>=start && x.eligible);
    let scheduledDays=days.length+Number(now.eligible);
    for(let i=1;weekday(now.d)+i<=7;i++) if(scheduled(g,shift(now.d,i))) scheduledDays++;
    const max=Math.min(5,Math.ceil(scheduledDays*0.8));
    const hits=days.filter(x=>x.hit).length+Number(now.hit);
    const won=g.wins.includes(start) || (max>0 && hits>=max);
    return {start,hits,max,won,bonus:won&&!g.wins.includes(start)?40:0};
  }
  // Only unfinished days are mutable. A missed day heals once, even after a long offline interval.
  function history(g,now) {
    const recent=g.recent.concat(now.eligible?[now]:[]).slice(-7);
    let streak=0;
    const series=g.logs.concat([now]);
    for(let i=series.length-1;i>=0;i--) {
      if(!series[i].eligible)continue;
      if(series[i].hit) streak++;
      else if(series[i].d!==now.d) break;
    }
    return {streak,success:recent.filter(x=>x.hit).length};
  }
  function drawMissions(q,rank) {
    const a=q.art, unit=q.unit;
    const summary=['สรุปสิ่งที่อ่าน 3 ข้อ','บันทึกจังหวะที่ทำได้ดี 2 ข้อ','บันทึกเวลาที่ช่วยให้ทำตามแผนได้','สรุปผลงานและขั้นต่อไป','จดสิ่งที่ช่วยให้ใจสงบ 2 ข้อ','บันทึกเส้นทางและสิ่งที่พบ'];
    const surprise=[
      ['วาดแผนผังความคิด 3 กิ่ง','เล่าบทที่อ่านจากความจำ 1 นาที','เขียนคำถามทบทวน 3 ข้อ'],
      ['ออกแบบท่าอุ่นเครื่องของตัวเอง','ลองยืดเหยียดเบา ๆ ตามที่สบาย','เขียนบันทึกการฝึกด้วยมือ'],
      ['วางแก้วไว้ข้างสิ่งที่ใช้ทุกเช้า','ทำสัญลักษณ์เตือนบนขวดน้ำ','วางแผนจุดเติมน้ำในวันพรุ่งนี้'],
      ['ร่างแผนงานบนกระดาษ 3 ขั้น','ลองอธิบายงานใน 3 ประโยค','จัดโต๊ะสำหรับงานชิ้นถัดไป'],
      ['เขียนคำขอบคุณตัวเอง 3 บรรทัด','ลองสังเกตเสียงรอบตัว 2 นาที','พักสายตาแล้ววาดสิ่งที่นึกถึง'],
      ['สังเกตและจดสิ่งใหม่รอบตัว 3 อย่าง','วาดแผนที่เส้นทางจากความจำ','วางแผนเส้นทางใหม่สำหรับครั้งหน้า']
    ][a];
    const extra=q.timed?Math.min(10, Math.max(1,Math.ceil(q.goal/3))):0;
    const challenge=(a===1||a===5)?q.title+'ต่อ':['อ่านต่อ','ฝึกท่าช้า ๆ','วางแผนกิจวัตร','โฟกัสต่อ','ฝึกสมาธิต่อ','เดินต่อ'][a];
    return [
      {type:'ตามเป้าหมาย',text:summary[a],kind:'note'},
      extra && a!==2 ? {type:'เพิ่มความท้าทาย',text:challenge+'อีก '+extra+' '+unit,kind:'time',minutes:extra}:
      {type:'เพิ่มความท้าทาย',text:a===1?'ทบทวนท่า'+q.title+' แล้วจดจุดที่อยากปรับ 1 ข้อ':a===2?'บันทึกและทบทวนพฤติกรรมตลอดวัน 3 ช่วง':'ทบทวนและปรับแผนอีก '+(rank+2)+' นาที',kind:'confirm'},
      {type:'ภารกิจสุ่ม',text:surprise[Math.floor(Math.random()*surprise.length)],kind:'confirm'}
    ];
  }
  // Equipment is cosmetic. Entitlements come from the existing rank and weekly wins,
  // so upgrading an old profile requires neither a reset nor replaying a boss.
  const slots=['aura','frame','companion'];
  function hasShadow(game,id) {
    return Number.isInteger(id) && ((id>=-1 && id<=Math.min(5,game.g.rank)) ||
      (id===6 && (game.week.won || game.g.wins.length>0)));
  }
  function outfit(game) {
    const result={}, saved=game.g.outfit || {};
    for(const slot of slots)result[slot]=hasShadow(game,saved[slot])?saved[slot]:0;
    return result;
  }
  function equip(game,draft) {
    if(!draft || slots.some(slot=>!hasShadow(game,draft[slot])))return false;
    const {aura,frame,companion}=draft;
    game.g.outfit={aura,frame,companion};
    return true;
  }

  // Only snapshot the actual change in HP after clamping it. The current day is a
  // projection until closeDay settles it or the final quest is unlocked.
  function battle(t) {
    return {start:t.start,used:t.used,hp:t.hp,unlocked:t.unlocked,turns:t.turns||[]};
  }
  function weekReport(game,start) {
    const {g,now,week:w}=game;
    const current=start===w.start;
    if(!current && !g.wins.includes(start))return null;
    const end=current?now.d:shift(start,6);
    const days=g.logs.filter(row=>row.d>=start && row.d<=end);
    if(current)days.push(now);
    const seal=days.find(row=>row.victoryTarget);
    const target=seal?seal.victoryTarget:current?w.max:null;
    const won=current?w.won:true;
    const hits=days.filter(row=>row.hit);
    const turns=hits.slice(0,seal?target:hits.length).map(row=>({
      d:row.d,title:row.title || row.primary?.title || ''
    }));
    const previous=g.logs.filter(row=>row.d>=shift(start,-7) && row.d<=shift(end,-7));
    return {start,end,won,target,turns,hits:hits.length,trained:days.filter(row=>row.eligible).length,
      previous:previous.length?{hits:previous.filter(row=>row.hit).length,trained:previous.filter(row=>row.eligible).length}:null};
  }
  function trialView(g,now,closing) {
    const t=g.trial;
    if(!t || t.stage!=='fight' || now.d<t.start || !now.eligible)return t;
    const boss=bosses[g.rank], step=now.hit || closing;
    const hp=Math.min(boss.hp,Math.max(0,t.hp+(now.hit?-100:closing?boss.heal:0)));
    const used=t.used+Number(step);
    const turns=step?(t.turns||[]).concat([{d:now.d,hp,delta:hp-t.hp,
      title:now.primary?.title||''}]):t.turns;
    if(hp===0) {
      const pending=t.pending && t.pending.day===now.d?t.pending:null;
      return Object.assign({},t,{stage:'final',hp,used,turns,unlocked:now.d,due:nextQuest(g,now.d),
        previousHp:t.hp,
        choices:pending?pending.choices:drawMissions(now.primary,g.rank),pick:pending?pending.pick:null});
    }
    const lost=boss.limit>0 && used>=boss.limit;
    return Object.assign({},t,{hp,used,turns,stage:lost?'lost':'fight',lostOn:lost?now.d:undefined});
  }
  function newTrial(g,now) {
    if(g.rank>=5 || (g.trial && g.trial.stage!=='lost'))return false;
    const boss=bosses[g.rank], levels=summary(g,now);
    if(!g.trial && (levels.level<boss.level || levels.success<boss.need))return false;
    // A quest already spent before accepting a trial cannot hit the newly opened boss.
    const start=now.hit || !now.eligible?nextQuest(g,now.d):now.d;
    if(g.trial){
      const t=g.trial;
      g.defeats=(g.defeats||[]).concat([{rank:g.rank,d:t.lostOn||t.due||now.d,battle:battle(t)}]).slice(-20);
    }
    g.trial={start,stage:'fight',hp:boss.hp,used:0,turns:[],id:'trial-'+now.d+'-'+g.rank+'-'+Date.now()};
    return true;
  }
  function finish(g,index,note) {
    const t=g.trial;
    if(!t || t.stage!=='final' || t.pick===null || !t.choices[t.pick] || g.date>t.due)return false;
    const mission=t.choices[t.pick];
    if(mission.kind==='note' && !String(note||'').trim())return false;
    if(mission.kind==='time' && finalMinutes(t,index)<mission.minutes)return false;
    g.levels.push({d:g.date,boss:bosses[g.rank].name,mission:mission.text,note:note||'',battle:battle(t)});
    g.rank++;g.trial=null;
    return true;
  }
  function finalMinutes(t,index) {
    let secs=0;
    for(let d=t.unlocked; d<=t.due; d=shift(d,1)) {
      for(const e of index[d] || []) if(e.type==='focus' && e.id===t.id) secs+=e.value;
    }
    return Math.floor(secs/60);
  }
  function beginChallenge(g,mode,now) {
    if(g.challenge || !['normal','hard'].includes(mode))return false;
    g.challenge={mode,start:now.d,age:0,planned:0,hits:0,xp:0,attempt:1,rank:g.rank};
    return true;
  }
  function challengeAfter(g,now) {
    if(!g.challenge)return null;
    const c=Object.assign({},g.challenge);
    if(c.mode==='hard' && !now.eligible)return c;
    if(c.mode==='hard' && !now.hit) {
      return {mode:'hard',start:shift(now.d,1),age:0,planned:0,hits:0,xp:0,attempt:c.attempt+1,rank:g.rank};
    }
    c.age++; c.planned+=Number(now.eligible); c.hits+=Number(now.hit); c.xp+=now.xp;
    return c;
  }
  function closeDay(g,now) {
    const w=weekStatus(g,now);
    collect(g,now,w);
    if(w.bonus)g.wins.push(w.start);
    g.xp+=now.xp+w.bonus;
    now.earned.forEach((n,i)=>{g.stats[i]+=n});
    for(const task of now.tasks)g.taskPaid[task]=now.d;
    g.trial=trialView(g,now,true);
    if(g.trial && g.trial.stage==='final' && now.d>=g.trial.due){
      g.trial.stage='lost';g.trial.lostOn=now.d;
    }
    g.challenge=challengeAfter(g,now);
    if(g.challenge && g.challenge.age>=66) {
      const c=g.challenge, percent=c.planned?Math.round(100*c.hits/c.planned):0;
      const badge=c.mode==='hard'?'มงกุฎนิรันดร์':percent>=90?'ปีกดารา':percent>=70?'ขนนกคราม':'ผู้เดินทาง';
      g.history.push(Object.assign({},c,{end:now.d,percent,badge,finalRank:g.rank}));
      g.challenge=null;
    }
    const row={d:now.d,eligible:now.eligible,hit:now.hit,main:now.main,xp:now.xp+w.bonus,done:now.done,total:now.total};
    if(now.hit){row.title=now.primary.title;row.target=now.primary.goal;}
    if(w.bonus)row.victoryTarget=w.max;
    if(now.hit && now.done===now.total)g.medals.push({d:now.d,art:now.primary.art,rank:g.rank});
    g.logs.push(row);
    if(row.eligible) g.recent=g.recent.concat([row]).slice(-7);
    g.date=shift(g.date,1);g.plan=null;
  }
  function summary(g,now) {
    const w=weekStatus(g,now),xp=g.xp+now.xp+w.bonus;
    return Object.assign({week:w,xp,level:1+Math.floor(xp/100),stats:g.stats.map((n,i)=>n+now.earned[i])},history(g,now));
  }
  function sync(state,d) {
    const g=state.realm;
    if(!g)return null;
    const index=indexEvents(state.events);
    if(g.date<d)splitPending(index,state.focus,d);
    while(g.date<d) {
      if(!g.plan)g.plan=freshPlan(g,state,g.date);
      closeDay(g,score(g,state,index,g.date));
    }
    if(!g.plan || ((!g.program || g.plan.main) && !g.plan.keep[g.plan.main] && !state.habits.some(x=>x.id===g.plan.main && x.period==='day'))) {
      const plan=freshPlan(g,state,g.date);
      if(g.plan) {
        plan.hidden=g.plan.hidden.filter(id=>id!==plan.main);plan.goals=g.plan.goals;plan.keep=g.plan.keep;
      }
      g.plan=plan;
    }
    const now=score(g,state,index,g.date);
    // A correction before claiming a same-day unlock must undo that hit.
    const open=g.trial;
    if(open && open.stage==='final' && open.unlocked===g.date && open.previousHp && !now.hit){
      g.trial={id:open.id,start:open.start,stage:'fight',hp:open.previousHp,used:open.used-1,
        turns:(open.turns||[]).filter(turn=>turn.d!==now.d),
        pending:{choices:open.choices,pick:open.pick,day:g.date}};
    }
    const trial=trialView(g,now,false);
    if(trial && trial.stage!==g.trial.stage)g.trial=trial;
    collect(g,now,weekStatus(g,now));
    if(g.training&&g.training.date!==now.d)delete g.training;
    const q=now.primary;
    g.gate=q && q.timed && now.eligible && !q.done ?
      {day:g.date,id:q.id,title:q.title,minutes:Math.min(240,Math.ceil(q.goal-q.amount))}:null;
    return Object.assign({g,now,index,trial},summary(g,now));
  }
  const api={freshPlan,applyProgram,recommend,adjustment,cardOffer,drawCards,drawCard,buyFrame,skillTier,splitSets,trainingRecord,catalog,picture,ranks,forms,bosses,stats,local,shift,weekday,diff,week,scheduled,nextQuest,create,genre,
    slots,hasShadow,outfit,equip,weekReport,sync,newTrial,finish,finalMinutes,beginChallenge,challengeAfter,withMinutes,timedUnit};
  if(typeof module==='object' && module.exports)module.exports=api;
  else root.Shadow=api;
})(typeof window==='object'?window:null);
