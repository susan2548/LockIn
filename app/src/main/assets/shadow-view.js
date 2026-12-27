/* Presentation / commands for the quest & character tabs. Reuse the same
   editor, timer, event store, journal and system back stack as the planner. */
window.createShadowView = function(ui) {
  "use strict";
  const S=window.Shadow;
  const {h,el,icon,btn,sheet,toast,today,quantityText:num}=ui;
  const {catalog}=S;
  const tags=['read','exercise','water','leaf','leaf','run'];
  const themes=['เก็บความรู้','แข็งแรงขึ้น','สร้างวินัย','ทำงานลื่นไหล','ฝึกใจให้สงบ','ขยับร่างกาย'];
  const dayNames=['จ','อ','พ','พฤ','ศ','ส','อา'];
  const rank=i=>S.ranks[i];
  const name=i=>S.forms[i];
  const controller=(action,label,cl,ref,ico)=>btn('rpg-'+action,label,cl,ref,ico);
  const shortDate=d=>ui.fmtDay(new Date(d+'T12:00:00'),{day:'numeric',month:'short'});
  let current,order='all',selection='0';
  function atlas(type,i,cls='') {
    if(type==='activity-art'){
      type=['activity-art','training-art','cardio-art'][Math.floor(i/6)];
      i%=6;
    }
    return `<span aria-hidden="true" class="atlas ${type} ${cls}" style="background-position:${i%3*50}% ${i>=3?100:0}%"></span>`;
  }
  function meter(n,max,color='') {
    return `<span class="xp-track ${color}" role="progressbar" aria-label="ความคืบหน้า" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${Math.min(max,n)}"><span style="width:${Math.max(0,Math.min(100,n*100/(max||1)))}%"></span></span>`;
  }
  const pill=(t,cl='')=>' <span class="r-tag '+cl+'">'+h(t)+'</span>';
  const small=t=>'<p class="r-muted">'+t+'</p>';
  const group=s=>'<div class="r-list">'+s+'</div>';
  const row=(act,title,text,ref='',glyph='right')=>`<button class="r-row" data-act="rpg-${act}" data-id="${h(ref)}"><span><b>${h(title)}</b>${text?'<small>'+h(text)+'</small>':''}</span>${icon(glyph)}</button>`;
  const confirm=(act,label,ref)=>controller(act,label,'r-main',ref);
  function rewardMotion(old,game) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Start the reward once the new progress is visible.
    requestAnimationFrame(()=>{
      if (game!==current) return;
      const bar=document.querySelector('.r-profile .xp-track>span,.p-caption .xp-track>span');
      if(bar && bar.animate){
        const from={width:(old.xp%100)+'%'},to={width:(game.xp%100)+'%'};
        const level=game.level>old.level;
        bar.animate(level?[from,{width:'100%',offset:.48},{width:'0%',offset:.5},to]:[from,to],
          {duration:level?860:550,easing:'ease-out'});
      }
      const completed=new Set(game.now.items.filter(q=>q.done).map(q=>q.id));
      old.now.items.forEach(q=>{if(q.done)completed.delete(q.id)});
      document.querySelectorAll('.mission.complete .q-title').forEach(b=>{
        if(completed.has(b.dataset.id))b.closest('.mission').classList.add('rewarded');
      });
      const friend=document.querySelector('.r-hero .spirit-friend');
      if(friend){
        friend.classList.add('cheering');
        friend.addEventListener('animationend',()=>friend.classList.remove('cheering'),{once:true});
      }
      if(game.week.hits>old.week.hits)document.querySelector('.weekly')?.classList.add('rewarded');
      if(game.trial && old.trial && game.trial.hp<old.trial.hp)
        document.querySelector('.r-trial-bar')?.classList.add('rewarded');
    });
  }
  function refresh(state) {
    const before=JSON.stringify(state.realm);
    const prior=current;
    current=S.sync(state,today());
    if(current && JSON.stringify(state.realm)!==before)ui.save(state.realm);
    if(current && prior && current.xp>prior.xp && current.now.d===prior.now.d){
      const n=current.xp-prior.xp;
      const notice=document.createElement('div');
      rewardMotion(prior,current);
      notice.className=current.level>prior.level?'gained level-up':'gained';
      notice.setAttribute('role','status');
      notice.textContent='+'+n+' XP'+(current.level>prior.level?'   •   LV. '+current.level:'');
      document.body.appendChild(notice);
      setTimeout(()=>notice.remove(),2100);
    }
    if(current&&!library&&!warming){
      warming=true;
      const warm=()=>{
        warming=false;
        if(!current)return;
        if(!library)prepareLibrary();
        // The portable preview already embeds these images in its stylesheet.
        if(!document.querySelector('link[href="shadow.css"]'))return;
        for(const file of ['training.png','cardio.png']){
          const img=new Image();
          img.src=file;
          img.decode?.().catch(()=>{});
        }
      };
      if(window.requestIdleCallback)requestIdleCallback(warm,{timeout:1500});
      else setTimeout(warm,350);
    }
    return current;
  }
  function commit(dest) {
    ui.save(current.g);
    order='all';
    ui.closeSheet();
    if(dest)ui.go(dest);else ui.render();
  }
  function weekPicker(days) {
    return `<fieldset class="r-week"><legend>วันทำเควสหลัก</legend>${dayNames.map((n,i)=>`<label><input type="checkbox" name="questDay" value="${i+1}" ${days.includes(i+1)?'checked':''}><span>${n}</span></label>`).join('')}</fieldset>`;
  }
  function getDays(){return Array.from(document.querySelectorAll('input[name=questDay]:checked')).map(x=>Number(x.value));}
  function template(i,goal=catalog[i].target) {
    const {title,unit,stat}=catalog[i];
    return {id:ui.id(),title,unit,period:'day',icon:tags[stat],time:'',goal};
  }
  // A custom “อ่านหนังสือ” in pages cannot stand in for a timed reading quest.
  function existingTemplate(i,habits=ui.state().habits) {
    const t=catalog[i];
    return habits.find(x=>x.period==='day' && x.title===t.title && x.unit===t.unit);
  }
  const sections={all:'ทั้งหมด',strength:'ท่าฝึก',cardio:'คาร์ดิโอ',daily:'กิจวัตร'};
  const section=t=>t.stat===1?'strength':t.stat===5?'cardio':'daily';
  // Show the four original training goals first, then extra exercises and daily habits.
  const libraryOrder=[1,7,8,15,6,9,10,11,12,13,14,5,16,17,0,2,3,4];
  let libraryTab='all',libraryScroll=0,library=null,libraryData='',warming=false;
  function filterLibrary(key,opening=false){
    if(!Object.prototype.hasOwnProperty.call(sections,key))return;
    libraryTab=key;
    const panel=library;
    panel.querySelectorAll('[data-act=rpg-category]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===key)));
    let total=0;
    panel.querySelectorAll('[data-group]').forEach(b=>{
      b.hidden=key!=='all'&&b.dataset.group!==key;
      if(!b.hidden)total++;
    });
    panel.querySelector('.library-count').textContent=total+' เควส';
    if(!opening)panel.querySelector('.quick-list').scrollTop=0;
  }
  function prepareLibrary() {
    const data=JSON.stringify([ui.state().habits,current.g.plan.hidden,current.g.plan.off]);
    if(library&&libraryData===data)return;
    libraryData=data;
    library=document.createElement('div');
    library.className='r-popup';
    const templates=libraryOrder.map(i=>{
      const t=catalog[i],x=existingTemplate(i),hidden=x&&(current.g.plan.hidden.includes(x.id)||current.g.plan.off?.includes(x.id));
      const caption=x?num(x.goal)+' '+h(x.unit)+(hidden?' · แสดงอีกครั้ง':' · ในแผน'):t.target+' '+t.unit;
      return `<button data-act="rpg-template" data-id="${i}" data-group="${section(t)}" class="${x&&!hidden?'in-plan':''}">
        ${atlas('activity-art',t.tile)}<span><b>${t.title}</b><small>${caption}</small></span>
        ${icon(x&&!hidden?'right':'plus')}</button>`;
    }).join('');
    library.innerHTML=`<div class="quest-library">
      <div class="custom-choices">${btn('new-habit','สร้างกิจวัตรเอง','secondary',null,'leaf')}
      ${btn('new-task','เพิ่มงาน','secondary',null,'task')}</div>
      <h3>คลังเควสรายวัน <small class="library-count" aria-live="polite"></small></h3>
      <div class="quest-categories" role="group" aria-label="หมวดเควส">${Object.entries(sections).map(([k,v])=>
        `<button data-act="rpg-category" data-id="${k}">${v}</button>`).join('')}</div>
      <div class="quick-list">${templates}</div></div>`;
  }
  function chooseQuest(back=false) {
    if(!back){libraryTab='all';libraryScroll=0;}
    prepareLibrary();
    filterLibrary(libraryTab,true);
    sheet('realm','เพิ่มเควส',library);
    if(libraryScroll)library.querySelector('.quick-list').scrollTop=libraryScroll;
  }
  function chooseTemplate(i) {
    const t=catalog[i];
    if(!t)return;
    libraryScroll=document.querySelector('.quick-list')?.scrollTop||0;
    const existing=existingTemplate(i);
    if(existing) {
      if(current.g.plan.hidden.includes(existing.id)||current.g.plan.off?.includes(existing.id)){
        if(current.g.plan.off)current.g.plan.off=current.g.plan.off.filter(id=>id!==existing.id);
        current.g.plan.hidden=current.g.plan.hidden.filter(id=>id!==existing.id);commit();return toast('แสดงเควสวันนี้แล้ว');
      }
      return item(current.now.items.find(q=>q.id===existing.id));
    }
    popup('กำหนดเควส',detail(t.tile,'activity-art',t.title,sections[section(t)]+' · '+S.stats[t.stat])+
      `<label class="r-field">เป้าต่อวัน (${t.unit})<input type="number" step="any" min="0.01" max="99999" id="new-target" value="${t.target}" inputmode="decimal"></label>
      ${t.story?`<div class="quest-targets"><button data-act="rpg-target" data-id="${t.target}">เริ่มต้น · ${t.target} ${t.unit}</button>
      <button data-act="rpg-target" data-id="${t.story}">ตามเรื่อง · ${t.story} ${t.unit}</button></div>`:''}
      <label class="r-check"><input type="checkbox" id="as-main"> เลือกเป็นเควสหลัก${current.now.hit?'ตั้งแต่พรุ่งนี้':''}</label>`+
      (current.g.program?small('การตั้งเป็นเควสหลักจะเปลี่ยนเป็นตารางคงที่'):'')+
      confirm('create-template','เพิ่มลงในแผน',String(i))+controller('back-library','กลับไปที่คลังเควส','r-link'));
  }
  function addTemplate(i) {
    if(!el('new-target'))return;
    const v=Number(el('new-target').value);
    if(!(v>=0.01&&v<=99999))return toast('ระบุเป้าหมาย 0.01 ถึง 99,999');
    const x=template(i,v);
    const {g,now}=current;
    if(el('as-main').checked||(!now.primary&&!g.program)) {
      g.main=x.id;
      delete g.program;
      if(!now.hit){delete g.plan.off;g.plan.main=x.id;g.plan.scheduled=S.scheduled(g,g.date)}
    }
    ui.put('habits',ui.state().habits.concat(x));
    commit();
    toast('เพิ่ม '+x.title+' แล้ว');
  }
  function bossArt(i,title,subtitle) {
    return `<div class="arena">${atlas('boss-art',i)}<div><span>${h(subtitle)}</span><h3>${h(title)}</h3></div></div>`;
  }
  function challengeGrid(c) {
    const g=current.g,now=current.now;
    const log=g.logs.slice(-Math.max(1,S.diff(c.start,g.date))).filter(x=>x.d>=c.start).concat(now);
    const cells=log.filter(x=>c.mode!=='hard'||x.eligible).map(x=>x.d===g.date&&!x.hit?'pending':!x.eligible?'rest':x.hit?'hit':'missed');
    return `<div class="challenge-grid" aria-hidden="true">${Array.from({length:66},(_,i)=>`<i class="${cells[i]||''}">${cells[i]==='hit'?'✓':cells[i]==='rest'?'–':cells[i]==='missed'?'×':i+1}</i>`).join('')}</div>`;
  }
  // The preview and Start share the same picks. Allocate persistent IDs only on Start.
  function starterPlan(existing,extras,make) {
    const list=ui.state().habits.slice();
    const ensure=i=>{
      let x=existingTemplate(i,list);
      if(!x){x=make(i);list.push(x)}
      return x;
    };
    const main=list.find(x=>x.period==='day'&&x.id===existing)||ensure(Number(selection));
    if(extras)for(const i of [1,2,0,4]) {
      if(list.filter(x=>x.period==='day').length>=3)break;
      ensure(i);
    }
    return {list,main};
  }
  function starterPreview(existing,extras,days) {
    const {list,main}=starterPlan(existing,extras,i=>({...catalog[i],goal:catalog[i].target,period:'day'}));
    const daily=[main,...list.filter(x=>x.period==='day'&&x!==main)];
    const schedule=!days.length?'เลือกวันฝึก':days.length===7?'ทุกวัน':
      (days.includes(S.weekday(today()))?'':'วันนี้พัก · ')+days.length+' วัน/สัปดาห์';
    const rows=daily.map(x=>{
      const old=ui.state().habits.includes(x);
      const kind=x===main?(old?'หลักเดิม':'หลัก'):old?'เดิม':'เสริม';
      return `<li><span>${kind}</span><b>${h(x.title)}</b><strong>${num(x.goal)} ${h(x.unit)}</strong></li>`;
    }).join('');
    return `<div class="starter-caption"><b>${daily.length} กิจวัตร</b>
      <button data-act="rpg-starter-days" aria-label="ปรับวันฝึก ${schedule}">${icon('calendar')}${schedule}${icon('edit')}</button></div>
      <ul class="starter-list" aria-label="กิจวัตรที่จะได้รับ">${rows}</ul>`;
  }
  function refreshStarter(){
    const box=el('starter-preview');
    if(!box)return;
    const existing=el('use-existing')?.value;
    document.querySelectorAll('[data-act="rpg-preset"]').forEach(x=>x.setAttribute('aria-pressed',String(!existing&&x.dataset.id===selection)));
    box.innerHTML=starterPreview(existing,el('starter').checked,getDays());
  }
  document.addEventListener('change',e=>{
    if(e.target.matches('.intro #use-existing,.intro #starter,.intro [name=questDay]'))refreshStarter();
  });
  // The keyboard can shrink the scroll area after the browser has focused the name.
  window.addEventListener('resize',()=>{
    if(document.activeElement?.matches('.intro #player-name'))document.activeElement.scrollIntoView({block:'center'});
  });
  function intro() {
    const habits=ui.state().habits.filter(x=>x.period==='day');
    const days=[1,2,3,4,5,6,7];
    return `<section class="intro"><div class="intro-scroll">
    <div class="opening">${atlas('rank-art',3)}<div class="opening-fade"></div><div class="intro-logo">LOCK IN</div>
    <div class="intro-copy"><span>SHADOW SYSTEM</span><h1>ปลุกพลัง<br>ในตัวคุณ</h1></div></div>
    <div class="setup"><h2>เลือกเควสหลักของคุณ</h2>
    <div class="preset-grid">${[0,1,3,4].map(i=>`<button data-act="rpg-preset" data-id="${i}" aria-pressed="${selection===String(i)}">${atlas('activity-art',i)}<b>${themes[i]}</b><small>${i===3?'โฟกัส':catalog[i].title} ${num(existingTemplate(i,habits)?.goal??catalog[i].target)} ${catalog[i].unit}</small></button>`).join('')}</div>
    ${habits.length?'<label class="r-field">หรือใช้กิจวัตรเดิม<select id="use-existing"><option value="">ใช้เป้าหมายที่เลือกด้านบน</option>'+habits.map(x=>'<option value="'+h(x.id)+'">'+h(x.title)+' · '+num(x.goal)+' '+h(x.unit)+'</option>').join('')+'</select></label>':''}
    <label class="r-field">ชื่อผู้เล่น<input id="player-name" maxlength="24" placeholder="ผู้พิทักษ์ไร้นาม" autocomplete="off"></label>
    ${weekPicker(days)}
    <label class="r-check"><input id="starter" type="checkbox" checked> เพิ่มเควสเสริมให้ครบ 3 กิจวัตร</label>
    ${controller('plus-profile','จัดแผน 7 วันให้ฉัน','secondary sx-wide',null,'calendar')}
    <button class="r-link" data-act="nav-today">ไปที่แผนงานเดิม</button>
    </div></div>
    <footer class="starter-dock">
      <div id="starter-preview" aria-live="polite" aria-atomic="true">${starterPreview('',true,days)}</div>
      ${confirm('start','เริ่มต้นที่แรงก์ E')}
    </footer></section>`;
  }
  function start() {
    if(!el('player-name'))return;
    const days=getDays();
    if(!days.length)return toast('เลือกวันทำเควสอย่างน้อยหนึ่งวัน');
    const {list,main}=starterPlan(el('use-existing')?.value,el('starter').checked,template);
    const g=S.create(el('player-name').value.trim()||'ผู้พิทักษ์ไร้นาม',main.id,days,today());
    ui.put('habits',list);
    ui.save(g);
    ui.go('quests');
  }
  function hero() {
    const {g,level,xp,streak}=current;
    const scene=plus.living();
    return `<section class="r-hero tier-${rank(g.rank)}" data-look="${scene.key}-${g.deck?.frame}-${g.skillAura}-${g.skillName}-${g.rank}-${Object.values(S.outfit(current)).join(',')}">
      ${scene.art}<div class="r-shade"></div>${collection.effects()}${plus.effects()}
      <div class="r-tools"><span class="r-fire">${icon('flame')} ${streak} วัน</span>
        <button class="r-cog" aria-label="ตั้งค่าผู้เล่น" data-act="rpg-settings">${icon('settings')}</button>
      </div>
      <div class="r-logo">LOCK IN</div>
      ${scene.label||plus.title()?'<span class="sx-mood">'+h(scene.label||plus.title())+'</span>':''}
      <button class="r-profile" data-act="nav-player" aria-label="ดูข้อมูลตัวละคร แรงก์ ${rank(g.rank)}">
        <span class="r-rank"><i></i> RANK ${rank(g.rank)}</span>
        <span class="r-level">LV.<b>${String(level).padStart(2,'0')}</b></span>
        ${meter(xp%100,100)}<span class="r-xp">${xp%100} / 100 XP</span>
      </button></section>`;
  }
  function card(q) {
    const f=ui.state().focus, running=f && f.taskId===q.id && ui.remaining()>0;
    const locked=q.main&&!current.now.eligible;
    let act=q.kind==='task'?'task-detail':q.timed?'rpg-time':'habit-plus';
    let label=q.kind==='task'?'ดูงาน':q.timed?'เริ่มโฟกัส':'บันทึก';
    if(q.timed && q.amount>0)label='ต่ออีก '+num(Math.min(240,Math.ceil(q.goal-q.amount)))+' นาที';
    if(q.done){act='rpg-item';label='สำเร็จแล้ว';}
    if(running){act='focus';label='ดูเวลา';}
    return `<article data-quest="${h(q.id)}" class="mission frame ${q.main?'main-mission':''} ${q.done?'complete':''}"><div class="frame-body">
      ${atlas('activity-art',q.picture,'q-pic')}
      <div class="q-body">
        <button data-act="rpg-item" data-id="${h(q.id)}" class="q-title"><span class="quest-label">${h(q.title)}</span> ${icon('right')}</button>
        <div class="q-line"><b>+${q.reward} XP</b>${q.main?pill(locked?'วันพัก':'เควสหลัก'):''}</div>
        ${q.kind==='task'?small(q.done?'ปิดงานแล้ว':'งานจากแผนงาน'):`<div class="q-numbers">${num(Math.floor(q.amount*100)/100)} / ${num(q.goal)} ${h(q.unit)}</div>${q.main?meter(q.amount,q.goal):''}`}
      </div>
      <button class="q-action ${q.main?'':'square'}" aria-label="${label} ${h(q.title)}" data-act="${act}" data-id="${h(q.id)}">${icon(q.done?'check':q.timed?'play':q.kind==='task'?'right':'plus')}${q.main?label:''}</button>
      </div></article>`;
  }
  function activeFocus() {
    const f=ui.state().focus;
    if(!f)return '';
    const left=ui.remaining();
    const status=left?`<strong id="hero-clock">${ui.asClock(left)}</strong>`:'<strong>ดูผลรอบล่าสุด</strong>';
    return `<button class="r-focusing" data-act="focus">${icon('clock')}<b>${h(f.title)}</b>${status}${icon('right')}</button>`;
  }
  function weekBar() {
    const w=current.week;
    return `<button class="weekly frame" data-act="rpg-week"><span class="frame-body">${atlas('boss-art',5)}
      <span><b>บอสประจำสัปดาห์</b><small>${w.won?'ชนะแล้ว · +40 XP':w.max?'มังกรเหมันต์ · '+Math.min(w.hits,w.max)+'/'+w.max+' วัน':'รอวันทำเควส'}</small></span>
      <span class="r-segments">${Array.from({length:w.max},(_,i)=>'<i class="'+(w.won||i<w.hits?'filled':'')+'"></i>').join('')}</span>
      ${icon('right')}</span></button>`;
  }
  function canFight() {
    const b=S.bosses[current.g.rank];
    return b && current.level>=b.level && current.success>=b.need;
  }
  function trialBar() {
    const {trial:t,g}=current;
    if(!t && !canFight())return '';
    const b=S.bosses[g.rank], text=!t?'เปิดบททดสอบใหม่':t.stage==='lost'?'ท้าซ้ำได้ทันที':t.stage==='final'?'ภารกิจปิดฉาก · ถึง '+shortDate(t.due):t.hp+' / '+b.hp+' HP';
    return `<button class="r-trial-bar frame" data-act="rpg-trial"><span class="frame-body">${atlas('boss-art',g.rank)}<span><b>${b.name} · ${rank(g.rank)} → ${rank(g.rank+1)}</b><small>${text}</small></span>${icon('right')}</span></button>`;
  }
  function challengeLabel() {
    const c=current.g.challenge;
    return c ? (c.mode==='hard'?'Hardcore':'Challenge')+(c.mode==='hard'&&!current.now.eligible?' · วันพัก · '+c.age:' · วันที่ '+(c.age+1))+'/66' : 'Challenge 66 วัน';
  }
  function questScreen() {
    const {now:n,g}=current;
    const quests=n.items.filter(x=>order==='done'?x.done:order==='open'?!x.done:true);
    const list=quests.map(card);
    if(order==='all')list.splice(3,0,weekBar());
    return hero()+`<div class="quest-inner">${plus.shortcuts()}
      ${activeFocus()}${trialBar()}
      ${perfectDay()?controller('recap','ครบทุกเควส · ดูภาพสะสมวันนี้','challenge-line',null,'crown'):''}
      ${g.challenge?controller('challenge',challengeLabel(),'challenge-line',null,'bolt'):''}
      <div class="quest-head"><h1>เควสวันนี้</h1><i></i>
      <button data-act="rpg-filter" class="q-count" aria-label="กรองเควส">${order==='all'?n.done+' / '+n.total:order==='done'?'สำเร็จ':'ยังไม่เสร็จ'} ${icon('chevron')}</button>
      <button data-act="rpg-add" class="q-add" aria-label="เพิ่มเควส">${icon('plus')}</button></div>
      ${!n.eligible?small(n.primary||g.program?'วันนี้พักตามแผน · ทำเควสเสริมเพื่อเก็บ XP ได้':'เพิ่มกิจวัตรรายวันเพื่อเลือกเควสหลัก'):''}
      ${!quests.length?'<div class="r-empty">'+(order==='all'?'เพิ่มเควสแรกของคุณ':'ไม่มีเควสในหมวดนี้')+'</div>':''}
      ${list.join('')}
      ${suggestion()}
      ${group(row('trial','บททดสอบแรงก์',g.rank===5?'ราชาเงา':rank(g.rank)+' → '+rank(g.rank+1),'','crown')+(!g.challenge?row('challenge',challengeLabel(),'ปกติ / Hardcore','','bolt'):'')+row('schedule','แผนเควสของฉัน','เป้าหมายหลักและวันพัก','','calendar'))}
      </div>`;
  }
  function suggestion() {
    const {now:n,g}=current;
    const q=n.primary;
    const target=S.adjustment(current);
    if(!target||q.goal!==ui.getHabit(q.id)?.goal)return '';
    return group(row('increase','พร้อมเพิ่มเป้าหมายไหม?',q.title+' · '+num(q.goal)+' → '+num(target)+' '+q.unit,q.id,'bolt'));
  }
  function ribbon(xp) {
    return `<div class="rank-strip">${S.ranks.map((r,i)=>`<button class="${i===xp?'selected':''} ${i>current.g.rank?'future':''}" data-act="rpg-look" data-id="${i}"><i>${r}</i><span>${i<=current.g.rank?'◆':'◇'}</span></button>`).join('')}</div>`;
  }
  function playerScreen() {
    const {g,stats,xp,level,streak}=current;
    return `<div class="r-player">
    <div class="player-image tier-${rank(g.rank)}">${atlas('rank-art',g.rank)}${collection.effects()}${plus.effects()}
    <button class="r-cog" data-act="rpg-settings" aria-label="ตั้งค่าผู้เล่น">${icon('settings')}</button>
    <div class="p-caption"><div class="r-rank"><i></i> RANK ${rank(g.rank)} · LV. ${level}</div><h1>${h(g.name)}</h1><span>${plus.title()||name(g.rank)}</span>${meter(xp%100,100)}<strong>${xp%100} / 100 XP</strong></div></div>
    <div class="quest-inner">
    <div class="p-figures"><div><b>${xp}</b>XP สะสม</div><div><b>${streak}</b>วันต่อเนื่อง</div><div><b>${g.rank}/5</b>ผลึกเงา</div></div>
    ${collection.shortcuts()}${plus.player()}
    <h2>เส้นทางราชาเงา</h2>${ribbon(g.rank)}
    ${confirm('trial',g.rank===5?'ดูความสำเร็จ':'บททดสอบ · '+rank(g.rank)+' → '+rank(g.rank+1))}
    <h2>ค่าสถานะ</h2><section class="p-stats">${stats.map((s,i)=>`<div><span>${S.stats[i]}</span>${meter(s,Math.max(10,Math.ceil(Math.max(...stats)/10)*10),i%2?'violet':'')}<b>${s}</b></div>`).join('')}</section>
    ${small('ทำเควสสำเร็จเพื่อเพิ่มค่าสถานะตามประเภทกิจกรรม')}
    ${group(row('recap','สรุปการฝึก','7 วันล่าสุด · ภาพสะสม','','calendar')+row('trophies','คลังรางวัล','บอส · ผลึก · ฉายา','','crown')+row('challenge',challengeLabel(),'ดูประวัติการท้าทาย','','bolt')+row('schedule','เป้าหมายและวันพัก','จัดตารางฝึกของคุณ','','calendar'))}
    </div></div>`;
  }
  function screen(tab) {
    if(!current)return intro();
    return tab==='player'?playerScreen():questScreen();
  }

  const popup=(title,html)=>sheet('realm',title,'<div class="r-popup">'+html+'</div>');
  const collection=window.createShadowCollection(ui,{popup,controller,small,shortDate,bossArt,atlas,commit,game:()=>current});
  const detail=(i,type,title,subtitle)=>`<div class="feature">${atlas(type,i)}<div><h3>${h(title)}</h3>${small(h(subtitle))}</div></div>`;
  const plus=window.createShadowPlus(ui,{popup,controller,small,group,row,atlas,template,existingTemplate,weekPicker,detail,game:()=>current});
  function schedule(target) {
    const {g,now}=current;
    const choices=ui.state().habits.filter(x=>x.period==='day');
    const select=choices.map(x=>`<option value="${h(x.id)}" ${x.id===(target||now.main)?'selected':''}>${h(x.title)} · ${num(x.goal)} ${h(x.unit)}</option>`).join('');
    popup('แผนเควสของฉัน',!select?small('สร้างกิจวัตรรายวันเพื่อใช้เป็นเควสหลัก')+btn('new-habit','สร้างกิจวัตร','r-main'):
      `<label class="r-field">เควสหลัก<select id="r-target">${select}</select></label>${weekPicker(g.schedule)}`+
      small('วันพักไม่ตัดสตรีกและไม่นับเวลาสู้บอส เมื่อชนะเควสหลักแล้ว การเปลี่ยนแผนจะเริ่มพรุ่งนี้')+
      (g.program?small('การบันทึกแบบคงที่จะยกเลิกตารางสลับท่าเดิม และแสดงกิจวัตรรายวันทั้งหมด'):'')+
      confirm('apply-plan','บันทึกแผน')+controller('plus-plan','แผนฝึก 7 วัน','r-link')+
      (g.plan.hidden.length?controller('restore','แสดงเควสที่ซ่อนไว้วันนี้','r-link'):''));
  }
  function item(q) {
    if(!q)return;
    if(q.kind==='task')return ui.taskDetail(q.id);
    const x=ui.getHabit(q.id);
    popup('รายละเอียดเควส',detail(q.picture,'activity-art',q.title,num(q.amount)+' / '+num(q.goal)+' '+q.unit+' · '+S.stats[q.art])+
      (!x?small('ลบกิจวัตรแล้ว บันทึกวันนี้ยังอยู่ในประวัติ'):
      (plus.canTrain(q)?confirm('plus-config','ฝึกแบบแบ่งเซต',q.id):'')+
      (q.timed && !q.done?confirm('time','เริ่มจับเวลา',q.id):'')+
      group(row('amount','บันทึกปริมาณ','เพิ่มหรือแก้รายการล่าสุดของวันนี้',q.id,'plus')+
        (!q.done?row('adjust','ปรับเป้าเฉพาะวันนี้',num(q.goal)+' '+q.unit,q.id,'edit'):'')+
        row('edit','แก้ไขกิจวัตร','ชื่อ เป้าหมาย เวลาเตือน หรือลบ',q.id,'calendar')+
        row('schedule',q.main?'เปลี่ยนเควสหลัก':'ตั้งเป็นเควสหลัก','เลือกกิจวัตรและวันทำเควส',q.id)+
        (!q.done&&!q.main?row('hide','ซ่อนเฉพาะวันนี้','เรียกคืนได้ที่แผนเควสของฉัน',q.id,'close'):''))));
  }
  function run(id,title,minutes) {
    ui.begin(id,Math.min(240,Math.max(1,Math.ceil(minutes))),title);
  }
  function weekly() {
    const w=current.week;
    popup('บอสประจำสัปดาห์',bossArt(5,'มังกรเหมันต์',shortDate(w.start)+' – '+shortDate(S.shift(w.start,6)))+
      meter(w.hits,w.max)+small(w.won?'ปราบสำเร็จ · ได้รับ 40 XP':w.max?'ทำเควสหลักสำเร็จ '+w.hits+' / '+w.max+' วัน · รางวัล 40 XP':'เริ่มรอบใหม่วันจันทร์')+
      small('ทำเควสหลักในวันฝึกเพื่อโจมตีทั้งบอสประจำสัปดาห์และบอสเลื่อนแรงก์ที่กำลังท้าพร้อมกัน วันละหนึ่งครั้ง เป้าหมายประจำสัปดาห์อยู่ที่ 80% ของวันฝึก ปัดขึ้น สูงสุด 5 วัน')+
      controller('report',w.won?'ดูผลชัยชนะและรางวัล':'ดูรายงานประจำสัปดาห์','r-main','week-'+w.start)+
      controller('trial','ดูบททดสอบแรงก์','r-link'));
  }
  function trial() {
    const {trial:t,g,level,success}=current, b=S.bosses[g.rank];
    if(!b)return trophies();
    const title='แรงก์ '+rank(g.rank)+' → '+rank(g.rank+1);
    const art=bossArt(g.rank,b.name,title);
    const rules=small('สำเร็จเควสหลัก −100 HP ต่อวัน ฝึกไม่สำเร็จบอสฟื้น '+b.heal+' HP ตอนจบวัน วันพักไม่เสียเวลา'+(b.limit?' · มีเวลา '+b.limit+' วันฝึก':' · ไม่จำกัดเวลา')+' พอ HP เป็นศูนย์ให้ผ่านภารกิจปิดฉากอีก 1 ข้อ');
    if(!t)return popup('บททดสอบแรงก์',art+meter(b.hp,b.hp,'violet')+
      small(b.hp+' HP')+rules+group(
      row('look','เลเวล '+level+' / '+b.level,'สะสม 100 XP ต่อเลเวล',g.rank,level>=b.level?'check':'bolt')+
      row('schedule','สำเร็จ '+success+' / '+b.need+' วัน','นับ 7 วันฝึกล่าสุด รวมวันนี้ถ้าเป็นวันฝึก','',success>=b.need?'check':'calendar'))+
      (canFight()?confirm('fight','เริ่มท้าบอส'):small('ครบทั้งสองเงื่อนไขเพื่อเปิดบททดสอบ')));
    const reportLink=controller('report','ดูรายงานการต่อสู้','r-link','active');
    if(t.stage==='lost')return popup('หมดเวลาท้าทาย',art+small('เริ่มใหม่ที่ '+b.hp+' HP ได้ทันที เลเวลและผลึกยังอยู่ครบ')+rules+confirm('fight','ท้าอีกครั้ง')+reportLink);
    if(t.stage==='fight')return popup('กำลังท้าบอส',art+meter(t.hp,b.hp,'violet')+small(t.hp+' / '+b.hp+' HP'+(b.limit?' · ใช้ไป '+t.used+' / '+b.limit+' วันฝึก':''))+
      small(t.start>g.date?'เริ่มโจมตีได้ '+shortDate(t.start):current.now.hit?'โจมตีสำเร็จแล้ววันนี้':current.now.eligible?'ทำเควสหลักวันนี้เพื่อโจมตี':'วันนี้พักตามแผน')+
      rules+btn('nav-quests','ไปหน้าเควส','r-main')+reportLink);
    const m=t.pick===null?null:t.choices[t.pick];
    const due=small('ทำให้เสร็จภายในสิ้นวัน '+shortDate(t.due)+' · ถ้าพลาดต้องท้าบอสใหม่');
    if(!m)return popup('ภารกิจปิดฉาก',detail(g.rank,'boss-art',b.name,title)+due+small('เลือกหนึ่งภารกิจ เมื่อยืนยันแล้วจะเปลี่ยนไม่ได้')+
      `<div class="final-options">${t.choices.map((v,i)=>`<label><input type="radio" name="finish-option" value="${i}"><span><small>0${i+1} / ${h(v.type)}</small><b>${h(v.text)}</b></span></label>`).join('')}</div>`+confirm('pick','ยืนยันภารกิจ',t.id)+reportLink);
    const mins=m.kind==='time'?m.minutes-S.finalMinutes(t,current.index):0;
    popup('ภารกิจปิดฉาก',detail(g.rank,'boss-art',m.text,m.type)+due+
      (m.kind==='note'?'<label class="r-field">บันทึกของคุณ<textarea id="r-note" rows="4" maxlength="800" placeholder="เขียนสิ่งที่ได้จากภารกิจ"></textarea></label>':'')+
      (mins>0?confirm('final-time','เริ่มจับเวลา · เหลือ '+mins+' นาที',t.id):confirm('claim','ทำสำเร็จ · รับแรงก์ '+rank(g.rank+1),t.id)));
  }
  function look(i,earned) {
    popup(earned?'เลื่อนแรงก์สำเร็จ':'วิวัฒนาการ',`<div class="rank-reveal ${earned?'unlocked':''}">${atlas('rank-art',i)}
       <div><strong>RANK ${rank(i)}</strong><h3>${name(i)}</h3></div></div>`+
       (earned?small('ผลึกเงา '+i+' / 5 · ปลดล็อกออร่า กรอบ และผู้ติดตามจาก'+S.bosses[i-1].name)+
         controller('report','ดูรายงานบอสและรางวัล','r-main','won-'+(current.g.levels.length-1))+btn('nav-player','ดูตัวละครของฉัน','r-link'):
        ribbon(i)+small(i===0?'ร่างเริ่มต้นของทุกคน':(i>current.g.rank?'ปลดล็อกเมื่อปราบ':'ปราบแล้ว · ')+S.bosses[i-1].name)));
  }
  function perfectDay() {
    const n=current.now;
    return n.hit && n.done===n.total;
  }
  function medals() {
    const {g,now}=current, list=g.medals.slice();
    if(perfectDay())list.push({d:g.date,rank:g.rank,art:now.primary.art});
    return list;
  }
  function recap() {
    const {g,now,week}=current;
    const latest=g.logs.slice(-6).concat([{d:g.date,xp:now.xp+week.bonus,done:now.done,hit:now.hit,eligible:now.eligible}]);
    const days=latest.filter(d=>d.eligible), sum=latest.reduce((s,r)=>s+r.xp,0);
    const base=g.logs.slice(0,7).reduce((s,r)=>s+r.xp,0);
    const medalsWon=medals().length;
    const cells=latest.map(d=>`<div class="${d.hit?'hit':''}"><b>${dayNames[S.weekday(d.d)-1]}</b><i>${d.hit?'✓':!d.eligible?'–':d.d===g.date?'•':'×'}</i><span>${d.xp}</span></div>`).join('');
    popup('สรุปการฝึก',detail(g.rank,'rank-art','วันนี้ +'+(now.xp+week.bonus)+' XP','สำเร็จ '+now.done+' / '+now.total+' เควส'+(week.bonus?' · รวมโบนัสบอส 40 XP':''))+
      '<h3>'+shortDate(latest[0].d)+' – '+shortDate(g.date)+'</h3><div class="training-grid">'+cells+'</div>'+
      small('XP รายวัน · ทำเควสหลักสำเร็จ '+days.filter(d=>d.hit).length+' / '+days.length+' วันฝึก · รวม '+sum+' XP')+
      small(g.logs.length>=7?'7 วันแรกได้ '+base+' XP · 7 วันล่าสุด '+(sum-base>=0?'+':'')+(sum-base)+' XP เทียบกับช่วงเริ่มต้น':'ครบ 7 วันแรกแล้วจะเห็นผลเทียบกับจุดเริ่มต้น')+
      group(row('album','ภาพสะสม · '+medalsWon+' วัน','ทำครบทุกเควสในวันฝึกเพื่อเก็บภาพ','','crown')));
  }
  function album() {
    const list=medals().reverse();
    const cards=Array.from({length:6},(_,i)=>{
      const x=list.find(m=>m.art===i);
      return `<button ${x?'data-act="rpg-art" data-id="'+i+'"':'disabled'}>${atlas('activity-art',i)}<span>${x?themes[i]:'ยังไม่ปลดล็อก'}</span></button>`;
    });
    popup('ภาพสะสม',small('ทำเควสครบในวันฝึกเพื่อสะสมภาพตามประเภทเควสหลัก ภาพวันนี้จะบันทึกถาวรตอนสิ้นวัน')+
      '<div class="album">'+cards.join('')+'</div>'+small('ทำครบทุกข้อแล้ว '+list.length+' วัน'));
  }
  function art(i) {
    const list=medals().filter(m=>m.art===i);
    if(!list.length)return;
    popup(themes[i],`<div class="rank-reveal">${atlas('activity-art',i)}<div><strong>${list.length} ${list.length===1?'DAY':'DAYS'}</strong><h3>${themes[i]}</h3></div></div>`+
      small('ปลดล็อกครั้งแรก '+shortDate(list[0].d)+' · แรงก์ '+rank(list[0].rank))+controller('album','กลับไปที่ภาพสะสม','r-link'));
  }
  function trophies() {
    const g=current.g;
    popup('คลังรางวัล',detail(g.rank,'rank-art',name(g.rank),'ผลึกเงา '+g.rank+' / 5 · บอสรายสัปดาห์ '+(g.wins.length+Number(!!current.week.bonus))+' ครั้ง')+
      group(row('reports','รายงานบอส','ชัยชนะ ความเสียหาย และรางวัล','0','journal')+row('gear','ออร่าและผู้ติดตาม','เลือกชุดจากบอสที่ปราบแล้ว','aura','crown')+row('album','ภาพสะสม','ทำครบทุกข้อ '+medals().length+' วัน','','crown')+g.levels.slice().reverse().map((x,i)=>row('look',rank(g.rank-i)+' · '+x.boss,shortDate(x.d)+' · '+x.mission+(x.note?' · '+x.note:''),String(g.rank-i),'crown')).join('')+
      row('challenge','เหรียญ Challenge 66 วัน',g.history.length+' รอบที่จบแล้ว','','bolt'))+
      (g.rank===5?small('ครองบัลลังก์ราชาเงาแล้ว เก็บ XP และท้าบอสประจำสัปดาห์ต่อได้ทุกวัน'):small('ปราบบอสเลื่อนแรงก์เพื่อสะสมผลึกและเปลี่ยนรูปลักษณ์')));
  }
  function challenge() {
    const {g,now}=current, c=g.challenge;
    const paused=c?.mode==='hard' && !now.eligible;
    const archive=g.history.slice().reverse().map(x=>`<article class="r-recap"><b>${x.badge} · ${x.percent}%</b>${small((x.mode==='hard'?'Hardcore':'ปกติ')+' · '+shortDate(x.start)+' – '+shortDate(x.end)+' · '+x.hits+'/'+x.planned+' วันฝึก · '+x.xp+' XP จากเควส · '+rank(x.rank)+' → '+rank(x.finalRank))}</article>`).join('');
    popup('Challenge 66 วัน',(c?
      detail(c.mode==='hard'?4:0,'activity-art',challengeLabel(),'ครั้งที่ '+c.attempt+' · เริ่ม '+shortDate(c.start))+
      challengeGrid(c)+
      small('สำเร็จ '+(c.hits+Number(now.hit))+' / '+(c.planned+Number(now.eligible))+' วันฝึก · '+(c.xp+(paused?0:now.xp))+' XP จากเควส')+
      (paused && now.xp?small('วันพักวันนี้ +'+now.xp+' XP เฉพาะตัวละคร'):'')+
      small((c.mode==='hard'?'ขาดวันฝึกจะเริ่มนับใหม่ วันพักหยุดนับ':'นับตามปฏิทิน คิดเปอร์เซ็นต์เฉพาะวันฝึก')+' · สรุปผลหลังจบวันที่ 66')+
      controller('leave','ออกจาก Challenge','r-link'):
      small('เลือกโหมดเพื่อเริ่มวันนี้ เล่นต่อได้เสมอ เลเวลกับแรงก์จะอยู่กับคุณตลอด')+
      group(row('join','ปกติ · 66 วันตามปฏิทิน','วัดเปอร์เซ็นต์วันที่ทำเควสหลักสำเร็จ ไม่นับวันพัก','normal','calendar')+
      row('join','Hardcore · 66 วันฝึก','พลาดเควสหลักเริ่มใหม่เฉพาะ Challenge วันพักหยุดนับ','hard','bolt')))+
      (archive?'<h3>รอบที่ผ่านมา</h3>'+archive:''));
  }

  function action(act,ref) {
    if(act.startsWith('plus-'))return plus.action(act.slice(5),ref);
    if(act==='preset'){
      selection=ref;
      const existing=el('use-existing');
      if(existing){existing.value='';existing.dispatchEvent(new Event('change',{bubbles:true}))}
      else refreshStarter();
      return;
    }
    if(act==='starter-days'){
      const week=document.querySelector('.intro .r-week');
      week?.scrollIntoView({block:'center'});
      week?.querySelector('input')?.focus({preventScroll:true});
      return;
    }
    if(act==='start')return start();
    if(!current)return;
    if(current.now.d!==today() && current.now.d<today()) {
      ui.closeSheet();ui.render();return toast('เริ่มวันใหม่แล้ว ลองอีกครั้ง');
    }
    const {g,now:n,trial:t}=current;
    const q=n.items.find(x=>x.id===ref);
    switch(act) {
      case 'settings':
        return popup('ตั้งค่าผู้เล่น',`<label class="r-field">ชื่อผู้เล่น<input id="rename" maxlength="24" value="${h(g.name)}"></label>`+confirm('rename','บันทึกชื่อ')+
          group(row('schedule','เป้าหมายและวันพัก','เลือกเควสหลัก','','calendar')+
          row('reminder','เตือนภารกิจปิดฉาก',g.remindFinal?'เปิด · 18.00 น. ของวันสุดท้าย':'ปิด · แตะเพื่อเตือนวันสุดท้าย','',g.remindFinal?'check':'clock')+
          row('notify','การแจ้งเตือน','ตั้งเวลาสรุปประจำวัน','','settings')+row('guide','วิธีเล่น','XP · สตรีก · บอส','','task')));
      case 'guide':
        return popup('วิธีเล่น Lock In',detail(0,'rank-art','เริ่มจากเควสหลัก','ทำสำเร็จได้ 20 XP')+
          small('แตะชื่อเควสเพื่อปรับเป้า บันทึกด้วยตนเอง หรือเปลี่ยนเควสหลัก เควสที่ใช้หน่วยนาทีจะมีตัวจับเวลาให้ด้วย')+
          small('ครบ 100 XP ขึ้น 1 เลเวล สตรีกนับวันที่ทำเควสหลักสำเร็จต่อเนื่อง วันพักไม่ตัดสตรีก')+
          small('ทุกสัปดาห์ท้าบอสมังกรอัตโนมัติ เมื่อพร้อมกดเปิดบททดสอบแรงก์เพื่อชิงผลึกทั้ง 5 และขึ้นเป็นราชาเงา')+
          confirm('trial','ดูบททดสอบ'));
      case 'rename':
        g.name=el('rename').value.trim()||'ผู้พิทักษ์ไร้นาม';return commit();
      case 'reminder':
        g.remindFinal=!g.remindFinal;
        commit();
        toast(g.remindFinal?'เปิดเตือนวันสุดท้าย 18.00 น.':'ปิดเตือนภารกิจปิดฉากแล้ว');
        if(g.remindFinal)ui.offerReminderPermission();
        return;
      case 'notify':return ui.handle('settings');
      case 'add':return chooseQuest();
      case 'back-library':return chooseQuest(true);
      case 'category':return filterLibrary(ref);
      case 'target':(el('new-target')||el('day-goal')).value=ref;return;
      case 'template':return chooseTemplate(Number(ref));
      case 'create-template':return addTemplate(Number(ref));
      case 'item':return item(q);
      case 'time':if(q && !q.done)return run(q.id,q.title,q.goal-q.amount);return;
      case 'amount':return ui.showHabitAmount(ref,false);
      case 'edit':return ui.habitEditor(ref);
      case 'hide':if(q&&!q.main&&!q.done)g.plan.hidden.push(ref);return commit();
      case 'restore':g.plan.hidden=[];return commit();
      case 'adjust': {
        const t=catalog.find(t=>t.title===q.title&&t.unit===q.unit&&t.story);
        const option=t?controller('target','ตามเรื่อง · '+t.story+' '+t.unit,'r-link',String(t.story)):'';
        return popup('ปรับเป้าวันนี้',`<label class="r-field">${h(q.title)} · ${h(q.unit)}<input id="day-goal" type="number" inputmode="decimal" value="${q.goal}" min="0.01" max="99999" step="any"></label>`+option+small('พรุ่งนี้กลับไปใช้เป้าเดิมตามแผนงาน')+confirm('apply-goal','ยืนยันเป้าวันนี้',ref));
      }
      case 'apply-goal': {
        const v=Number(el('day-goal').value);
        if(!(v>=0.01&&v<=99999))return toast('ระบุเป้าหมาย 0.01 ถึง 99,999');
        g.plan.goals[ref]=v;return commit();
      }
      case 'increase':return popup('เพิ่มเป้าหมาย',small('สำเร็จ 5 รอบติดกันในเควสนี้ ลองปรับเป้าตั้งแต่พรุ่งนี้ไหม?')+confirm('accept','เพิ่มเป็น '+num(S.adjustment(current))+' '+q.unit,ref)+controller('decline','ใช้เป้าเดิมต่อ','r-link',ref));
      case 'accept':
        if(!S.adjustment(current)||q?.id!==n.main)return;
        g.plan.goals[ref]=q.goal;
        ui.put('habits',ui.state().habits.map(x=>x.id===ref?Object.assign({},x,{goal:S.adjustment(current)}):x));return commit();
      case 'decline':g.refusals[ref]=q.goal;return commit();
      case 'schedule':return schedule(ref);
      case 'apply-plan': {
        const days=getDays();
        if(!days.length)return toast('เลือกวันทำเควสอย่างน้อยหนึ่งวัน');
        g.main=el('r-target').value;g.schedule=days;delete g.program;
        if(!n.hit) {
          delete g.plan.off;g.plan.main=g.main;g.plan.scheduled=S.scheduled(g,g.date);
          g.plan.hidden=g.plan.hidden.filter(id=>id!==g.main);
        }
        commit();return toast(n.hit?'บันทึกแผนสำหรับพรุ่งนี้แล้ว':'อัปเดตแผนแล้ว');
      }
      case 'filter':return popup('แสดงเควส',group(['all','open','done'].map((k,i)=>row('sort',['ทั้งหมด','ยังไม่เสร็จ','สำเร็จแล้ว'][i],'',k,order===k?'check':'right')).join('')));
      case 'sort':order=ref; ui.closeSheet();return ui.render();
      case 'week':return weekly();
      case 'trial':return trial();
      case 'fight':
        if(S.newTrial(g,n)){commit();return trial();}return;
      case 'pick': {
        const pick=document.querySelector('[name=finish-option]:checked');
        if(!pick)return toast('เลือกภารกิจหนึ่งข้อ');
        if(t && t.id===ref && t.pick===null){
          t.pick=Number(pick.value);
          commit();return trial();
        }return;
      }
      case 'final-time':{
        if(!t||t.id!==ref)return;
        const m=t.choices[t.pick];return run(t.id,m.text,m.minutes-S.finalMinutes(t,current.index));
      }
      case 'claim':{
        if(!t || t.id!==ref)return;
        const note=el('r-note')?el('r-note').value.trim():'';
        if(!S.finish(g,current.index,note))return toast('ทำภารกิจและกรอกบันทึกให้ครบก่อน');
        commit();return look(g.rank,true);
      }
      case 'look':return look(Number(ref),false);
      case 'trophies':return trophies();
      case 'recap':return recap();
      case 'album':return album();
      case 'art':return art(Number(ref));
      case 'challenge':return challenge();
      case 'join':S.beginChallenge(g,ref,n);commit();return challenge();
      case 'leave':return popup('ออกจาก Challenge?',small('รอบที่กำลังเล่นจะสิ้นสุดโดยไม่มีเหรียญ รางวัลจากรอบก่อนและความคืบหน้าถาวรยังอยู่')+confirm('quit','ยืนยันออกจากรอบนี้')+controller('challenge','เล่นต่อ','r-link'));
      case 'quit':g.challenge=null;return commit();
      default:return collection.action(act,ref);
    }
  }
  function widget(){
    if(!current)return null;
    const {g,now,level,xp,streak,week,trial}=current;
    const list=now.items.filter(x=>!x.done&&x.kind==='habit').slice(0,3);
    return {date:g.date,rank:g.rank,companion:S.outfit(current).companion,level,xp,streak,done:now.done,total:now.total,
      items:list.map(q=>({id:q.id,title:q.title,amount:num(Math.floor(q.amount*100)/100),unit:q.unit,goal:num(q.goal),timed:q.timed})),
      boss:trial?S.bosses[g.rank].name+' · '+(trial.stage==='fight'?trial.hp+' HP':trial.stage==='final'?'ภารกิจปิดฉาก':'ท้าซ้ำได้'):'บอสสัปดาห์นี้ · '+(week.won?'ชนะแล้ว':week.max?week.hits+'/'+week.max+' วัน':'รอวันฝึก'),
      challenge:g.challenge?challengeLabel():'',training:!!g.training};
  }
  return {screen,refresh,action,tick:plus.tick,widget};
};
