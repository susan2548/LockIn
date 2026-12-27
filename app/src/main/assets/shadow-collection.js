/* The appearance editor and the combat journal use the same boss portraits as the arena. */
window.createShadowCollection=function(ui,view){
  'use strict';
  const S=window.Shadow,{h,icon,btn}=ui;
  const {popup,controller,small,shortDate,bossArt,atlas,commit,game}=view;
  const slots={aura:'ออร่า',frame:'กรอบ',companion:'ผู้ติดตาม'};
  const sets=[
    ['ประกายแรก','ผลึกฟ้า','ภูตแสง','#53eaff'],
    ['แสงจันทร์','เขี้ยวจันทร์','หมาป่าจันทรา','#709aff'],
    ['ราตรีม่วง','ปีกนิล','อีกานิลกาฬ','#d490ff'],
    ['ม่านเงา','โล่อัศวิน','อัศวินเงา','#9375ff'],
    ['เพลิงลาวา','หินหลอม','ยักษ์ลาวา','#ff8052'],
    ['สุริยคราส','มงกุฎสุริยัน','ราชาสุริยคราส','#ffce62'],
    ['พายุเหมันต์','เกล็ดน้ำแข็ง','มังกรเหมันต์','#68ffdf']
  ];
  const label=(slot,i)=>i===-1?'ไม่แสดง':sets[i][S.slots.indexOf(slot)];
  const tint=i=>sets[i<0?0:i][3];
  const style=i=>'style="--glow:'+tint(i)+'"';
  const pos=i=>(i%3*50)+'% '+(i>=3?100:0)+'%';
  const badge=i=>i===6?'รายสัปดาห์':S.ranks[i];
  const locked=i=>i===6?'ชนะบอสประจำสัปดาห์ 1 ครั้ง':'ปราบ'+S.bosses[i-1].name+' เพื่อขึ้นแรงก์ '+badge(i);
  const control=(act,ref)=>'type="button" data-act="rpg-'+act+'" data-id="'+h(String(ref))+'"';
  const now=()=>S.outfit(game());

  function spirit(i){
    if(i===0)return `<svg class="spirit-wisp" viewBox="0 0 100 100" aria-hidden="true">
      <path fill="#0e4d82" stroke="#63eaff" stroke-width="3" d="M52 6Q54 25 76 26Q70 33 68 36Q87 42 86 62Q85 82 57 89L42 98L43 85Q10 83 13 56Q16 37 38 29Z"/>
      <path fill="#91ffff" d="M15 49L2 25Q22 29 36 42L21 58ZM85 49L98 25Q77 30 64 42L79 58Z"/>
      <path fill="#030d26" d="M50 30Q89 48 74 70Q50 87 26 70Q11 48 50 30"/>
      <path fill="white" d="M30 51L45 58L40 66Q31 63 30 51M70 51L55 58L60 66Q69 63 70 51M50 18L54 25L50 31L46 25Z"/>
    </svg>`;
    return `<span class="boss-art spirit-art" style="background-position:${pos(i-1)}"></span>`;
  }
  function halo(i){
    const spokes=[4,3,5,4,9,7,6][i];
    const glyph=[
      'M76 17L80 2L84 17L80 24Z',
      'M56 19Q82 17 96 4Q87 24 56 19Z',
      'M64 9L79 22L90 3L82 27L71 22ZM70 9L79 15L83 6L79 19Z',
      'M62 18L75 16L80 1L85 16L98 18L84 20L80 37L76 20Z',
      'M60 23L75 7L73 16L88 0L81 20L93 14L80 25L77 18Z',
      'M73 20L80 1L86 20L80 29ZM90 15L97 8L94 18L89 23Z',
      'M79 28V19L69 11L79 16V9L73 3L79 6L80 0L81 6L87 3L81 9V16L91 11L81 19V28Z'
    ][i];
    return `<svg class="spirit-halo" viewBox="0 0 160 160" fill="none" stroke="currentColor" aria-hidden="true">
      <circle cx="80" cy="80" r="62" stroke-width=".75" stroke-dasharray="85 12.39"/>
      <circle cx="80" cy="80" r="68" stroke-dasharray="1.5 4.44"/>
      ${Array.from({length:spokes},(_,n)=>`<path transform="rotate(${360*n/spokes} 80 80)" d="${glyph}" fill="currentColor" stroke-width=".6"/>`).join('')}
    </svg>`;
  }
  function frame(i){
    return `<span class="spirit-border edge-${i}" ${style(i)} aria-hidden="true">
      <i></i><i></i><i></i><i></i><b></b>
    </span>`;
  }
  function effects(set=now(),sample=false){
    const {aura:a,frame:f,companion:c}=set;
    const inner=c<0?'':`<span class="spirit-core" ${style(c)}>${spirit(c)}</span>`;
    return (a<0?'':`<span class="spirit-light" ${style(a)}>${halo(a)}</span>`)+
      (f<0?'':frame(f))+(c<0?'':sample?`<span class="spirit-friend">${inner}</span>`:
      `<button class="spirit-friend" ${control('partner','')} aria-label="ผู้ติดตาม ${label('companion',c)}">${inner}</button>`);
  }
  function shortcuts(){
    return `<div class="spirit-shortcuts">
      <button ${control('gear','aura')}>${icon('crown')}แต่งตัวละคร</button>
      <button ${control('reports','0')}>${icon('journal')}รายงานบอส</button>
    </div>`;
  }
  function partner(){
    const g=game(),i=now().companion;
    if(i<0)return editor('companion');
    const q=g.now.primary;
    const message=!q?'เลือกเควสหลักไว้ แล้วเราจะออกฝึกด้วยกัน':!g.now.eligible?'วันนี้เป็นวันพัก ฟื้นพลังไว้ลุยกันรอบหน้า':
      g.now.hit?'วันนี้เราพิชิตเควสหลักแล้ว ฝึกต่อเนื่อง '+g.streak+' วัน':
      'อีก '+ui.quantityText(Math.max(0,q.goal-q.amount))+' '+q.unit+' ก็จะพิชิตเควส “'+q.title+'” แล้ว';
    popup('ผู้ติดตามเงา',`<div class="spirit-voice" ${style(i)}>${spirit(i)}<h3>${label('companion',i)}</h3></div>`+
      small(h(message))+controller('gear','เปลี่ยนผู้ติดตาม','r-main','companion')+
      btn('nav-quests','กลับไปที่เควส','r-link'));
  }

  let draft,slot;
  function tile(k,i){
    const open=S.hasShadow(game(),i),selected=draft[k]===i;
    const picture=i<0?'<span class="spirit-none">∅</span>':k==='companion'?spirit(i):k==='frame'?frame(i):halo(i);
    return `<button ${control('sample',i)} ${style(i)} aria-pressed="${selected}" aria-label="${label(k,i)}${open?'':' ยังไม่ปลดล็อก'}">
      <span class="spirit-swatch">${picture}</span>
      <span class="spirit-tag">${i<0?'ปิด':i===0?'เริ่มต้น':badge(i)}</span>
      ${open?'':'<svg class="spirit-lock" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 9V6a4 4 0 0 1 8 0v3M4 9h12v9H4z"/></svg>'}
    </button>`;
  }
  function editor(k,keep=false){
    if(!S.slots.includes(k))k='aura';
    if(!keep)draft=now();
    slot=k;
    const g=game(),i=draft[k],saved=now();
    const blocked=S.slots.filter(s=>!S.hasShadow(g,draft[s]));
    const changed=S.slots.some(s=>saved[s]!==draft[s]);
    const hint=!S.hasShadow(g,i)?locked(i):i<0?'ซ่อน'+slots[k]:i===0?'ชุดเริ่มต้น':i===6?'รางวัลบอสประจำสัปดาห์':'รางวัลจาก'+S.bosses[i-1].name;
    const gridHTML=()=>[-1,0,1,2,3,4,5,6].map(id=>tile(k,id)).join('');
    let preview=document.querySelector('#modal .spirit-preview');
    if(!preview){
      const tabs=S.slots.map(s=>`<button ${control('slot',s)}>${slots[s]}</button>`).join('');
      popup('แต่งตัวละคร',`<div class="spirit-preview" aria-label="ตัวอย่าง">
        ${atlas('rank-art',g.g.rank)}
        <div class="spirit-info"><small></small><h3></h3></div></div>
        <div class="spirit-tabs">${tabs}</div>
        <div class="spirit-grid"></div>
        <p class="spirit-hint r-muted" aria-live="polite"></p>
        <button class="r-main" ${control('equip','')}></button>
        ${controller('gear','กลับไปใช้ชุดเดิม','r-link',k)}`);
      preview=document.querySelector('#modal .spirit-preview');
    }
    // Keep the sheet, scrolled grid and unrelated animated layers mounted.
    const root=preview.parentElement,info=preview.querySelector('.spirit-info');
    const layers={aura:'.spirit-light',frame:'.spirit-border',companion:'.spirit-friend'};
    for(const part of S.slots){
      if(preview.dataset[part]===String(draft[part]))continue;
      preview.dataset[part]=draft[part];
      const layer=preview.querySelector(layers[part]);
      if(part==='companion' && layer && draft[part]>0){
        const sprite=layer.querySelector('.spirit-art');
        if(sprite){
          sprite.style.backgroundPosition=pos(draft[part]-1);
          sprite.parentElement.style.setProperty('--glow',tint(draft[part]));
          continue;
        }
      }
      layer?.remove();
      if(draft[part]>=0)info.insertAdjacentHTML('beforebegin',
        effects({aura:-1,frame:-1,companion:-1,[part]:draft[part]},true));
    }
    info.style.setProperty('--glow',tint(i));
    info.querySelector('small').textContent=!S.hasShadow(g,i)?'ลองดูก่อนปลดล็อก':saved[k]===i?'กำลังใช้':'ตัวอย่าง';
    info.querySelector('h3').textContent=label(k,i);
    const grid=root.querySelector('.spirit-grid');
    if(grid.dataset.slot!==k){
      grid.dataset.slot=k;
      grid.className='spirit-grid s-'+k;
      grid.innerHTML=gridHTML();
      root.querySelectorAll('.spirit-tabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===k)));
    }else{
      grid.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
      grid.querySelector('[data-id="'+i+'"]').setAttribute('aria-pressed','true');
    }
    const note=root.querySelector('.spirit-hint');
    note.classList.toggle('spirit-warning',blocked.length>0);
    note.textContent=blocked.length&&!blocked.includes(k)?'ยังล็อกอยู่ · '+blocked.map(s=>label(s,draft[s])).join(' / '):hint;
    const apply=root.querySelector('[data-act=rpg-equip]'),reset=root.querySelector('[data-act=rpg-gear]');
    apply.disabled=blocked.length>0||!changed;
    apply.textContent=changed?'บันทึกรูปลักษณ์':'ใช้อยู่แล้ว';
    reset.dataset.id=k;
    reset.disabled=!changed;
    reset.textContent=changed?'กลับไปใช้ชุดเดิม':'เลือกผสมได้ทั้ง 3 ส่วน';
  }

  function stamp(d){
    return ui.fmtDay(new Date(d+'T12:00:00'),{day:'numeric',month:'short',year:'2-digit'});
  }
  function reports(page=0){
    const {g,trial,week}=game(),past=[];
    function entry(key,i,d,title,state){
      return `<button class="battle-entry" ${control('report',key)}>
        ${atlas('boss-art',i)}<span><b>${h(title)}</b><small>${stamp(d)} · ${state}</small></span>${icon('right')}</button>`;
    }
    g.levels.forEach((x,j)=>{
      const i=S.bosses.findIndex(b=>b.name===x.boss);
      if(i>=0)past.push({d:x.d,html:entry('won-'+j,i,x.d,x.boss,'ชนะ · แรงก์ '+S.ranks[i+1])});
    });
    (g.defeats||[]).forEach((x,j)=>past.push({d:x.d,html:entry('lost-'+j,x.rank,x.d,S.bosses[x.rank].name,'หมดเวลา')}));
    g.wins.filter(d=>d!==week.start).forEach(d=>past.push({d,html:entry('week-'+d,5,d,'มังกรเหมันต์','ชนะประจำสัปดาห์')}));
    past.sort((a,b)=>b.d.localeCompare(a.d));
    const i=g.rank;
    const current=trial?entry('active',i,trial.start,S.bosses[i].name,
      trial.stage==='lost'?'หมดเวลา':trial.stage==='final'?'ภารกิจปิดฉาก':trial.hp+' HP'):'';
    popup('รายงานบอส',current+entry('week-'+week.start,5,week.start,'มังกรเหมันต์',
       week.won?'ชนะแล้ว · +40 XP':'สัปดาห์นี้ · '+week.hits+'/'+week.max+' วัน')+
      (past.length?'<h3 class="battle-head">การต่อสู้ที่ผ่านมา</h3>'+past.slice(page*8,page*8+8).map(x=>x.html).join('')+
        '<div class="battle-pager">'+(page?controller('reports','ใหม่กว่า','r-link',String(page-1)):'')+
        (past.length>page*8+8?controller('reports','เก่ากว่า','r-link',String(page+1)):'')+'</div>':
        small('เมื่อชนะบอส คุณจะเปิดดูผลย้อนหลังได้ที่นี่'))+
      (!trial&&i<5?controller('trial','ดูบททดสอบแรงก์','r-main'):''));
  }
  function figures(values){
    return '<div class="battle-stats">'+values.map(([v,k])=>`<div><b>${v}</b><small>${k}</small></div>`).join('')+'</div>';
  }
  function log(turns,weekly=false){
    if(!turns.length)return small('ยังไม่มีการโจมตีที่บันทึกไว้');
    return '<ol class="battle-log">'+turns.map(t=>{
      const healed=!weekly && t.delta>=0;
      const name=healed?'พลาดเควสหลัก':t.title||'เควสหลัก';
      const amount=weekly?'1 วัน':t.delta===0?'HP เต็ม':(healed?'+':'−')+Math.abs(t.delta)+' HP';
      return `<li class="${healed?'recovered':''}"><small>${shortDate(t.d)}</small>
        <span>${h(name)}${healed&&t.title?'<small>'+h(t.title)+'</small>':''}</span>
        <b>${amount}${weekly?'':'<small>เหลือ '+t.hp+' HP</small>'}</b></li>`;
    }).join('')+'</ol>';
  }
  function prize(id){
    return `<div class="battle-reward" ${style(id)}>${spirit(id)}
      <span>ชุด${label('companion',id)}<small>${label('aura',id)} · ${label('frame',id)} · ผู้ติดตาม</small></span></div>`+
      controller('try-set','ลองสวมชุดนี้','r-main',String(id));
  }
  function weeklyReport(start){
    const w=S.weekReport(game(),start);
    if(!w)return reports();
    const days=w.turns.length, prev=w.previous;
    const comparison=prev&&prev.trained?'ช่วงเดียวกันสัปดาห์ก่อน ทำสำเร็จ '+prev.hits+' จาก '+prev.trained+' วันฝึก':'ยังไม่มีวันฝึกในช่วงเดียวกันของสัปดาห์ก่อน';
    const threshold=w.target==null?'วันสำเร็จ':('เป้า '+w.target+' วัน');
    const live=start===game().week.start;
    popup('รายงานบอสประจำสัปดาห์',
      bossArt(5,'มังกรเหมันต์',(w.won?'ปราบสำเร็จ':'กำลังท้าทาย')+' · '+stamp(start)+' – '+stamp(S.shift(start,6)))+
      figures([[days,threshold],[w.hits+'/'+w.trained,'ทำได้ / วันฝึก'],[w.won?'+40':'0','XP จากบอส']])+
      small(comparison)+'<h3 class="battle-head">วันที่โจมตี</h3>'+
      small('เควสหลักที่สำเร็จนับเป็น 1 วันต่อครั้ง'+(w.won?' · รับโบนัสครั้งเดียวต่อสัปดาห์':''))+
      log(w.turns,true)+(w.won?prize(6):live?btn('nav-quests','ไปทำเควส','r-main'):'')+
      controller('reports','ดูรายงานทั้งหมด','r-link','0'));
  }
  function report(key){
    if(key.startsWith('week-'))return weeklyReport(key.slice(5));
    const {g,trial}=game();
    const victory=key.startsWith('won-')?g.levels[Number(key.slice(4))]:null;
    const lost=key.startsWith('lost-')?(g.defeats||[])[Number(key.slice(5))]:null;
    if(!victory&&!lost&&!(key==='active'&&trial))return reports();
    const i=victory?S.bosses.findIndex(b=>b.name===victory.boss):lost?lost.rank:g.rank;
    const t=victory?victory.battle:lost?lost.battle:trial;
    const b=S.bosses[i];
    if(!b)return reports();
    const status=victory?'ชนะ · แรงก์ '+S.ranks[i+1]:lost||t.stage==='lost'?'หมดเวลา':t.stage==='final'?'ภารกิจปิดฉาก':'กำลังต่อสู้';
    const end=victory?.d||lost?.d||t?.lostOn||g.date;
    let body=bossArt(i,b.name,status+' · '+stamp(end));
    if(t){
      const turns=t.turns||[];
      const sum=turns.reduce((a,x)=>a+Math.max(0,-x.delta),0);
      const healed=turns.reduce((a,x)=>a+Math.max(0,x.delta),0);
      const partial=turns.length<t.used;
      body+=figures([[t.hp+'/'+b.hp,'HP คงเหลือ'],['−'+sum,'โจมตี (HP)'],['+'+healed,'บอสฟื้น (HP)']])+
        small('เริ่ม '+stamp(t.start)+' · ใช้ไป '+t.used+' วันฝึก')+
        (partial?small('รายงานนี้รวมเฉพาะ HP ที่บันทึกหลังอัปเดต'):'' )+
        '<h3 class="battle-head">ประวัติการต่อสู้</h3>'+log(turns)+
        small('เฉพาะเควสหลักที่ทำสำเร็จในวันฝึกจะลด HP ได้ วันละไม่เกิน 100 HP');
    }else body+=small('ชนะก่อนอัปเดต จึงไม่มีข้อมูล HP รายวัน');
    if(victory)body+='<h3 class="battle-head">ภารกิจปิดฉาก</h3>'+small(h(victory.mission))+
      (victory.note?'<blockquote class="battle-note">'+h(victory.note)+'</blockquote>':'')+prize(i+1);
    else if(!lost)body+=controller('trial',t.stage==='lost'?'กลับไปท้าใหม่':'กลับไปที่บททดสอบ','r-main');
    popup('รายงานบอสแรงก์',body+controller('reports','ดูรายงานทั้งหมด','r-link','0'));
  }
  function action(act,ref){
    switch(act){
      case 'gear':return editor(ref);
      case 'slot':return editor(ref,true);
      case 'sample':{
        const id=Number(ref);
        if(!draft||!Number.isInteger(id)||id< -1||id>6)return;
        if(draft[slot]===id)return;
        draft[slot]=id;
        return editor(slot,true);
      }
      case 'try-set':{
        const id=Number(ref);
        if(!S.hasShadow(game(),id))return;
        draft={aura:id,frame:id,companion:id};
        return editor('companion',true);
      }
      case 'equip':
        if(!S.equip(game(),draft))return ui.toast('ยังไม่ได้ปลดล็อกรายการที่เลือก');
        draft=null;commit();return ui.toast('บันทึกรูปลักษณ์แล้ว');
      case 'partner':return partner();
      case 'reports':return reports(Number(ref)||0);
      case 'report':return report(ref);
    }
  }
  return {shortcuts,effects,action};
};
