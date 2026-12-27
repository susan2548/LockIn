/* Optional, offline extensions on top of the same realm, habits and event log. */
window.createShadowPlus=function(ui,view){
  'use strict';
  const S=window.Shadow,T=S.catalog;
  const {h,el,toast,today,quantityText:num}=ui;
  const {popup,atlas,controller,small,group,row,game,detail,template,weekPicker}=view;
  const days=['จันทร์','อังคาร','พุธ','พฤหัส','ศุกร์','เสาร์','อาทิตย์'];
  const btn=(a,label,id='',cls='r-main')=>controller('plus-'+a,label,cls,String(id));
  const link=(a,label,id)=>btn(a,label,id,'r-link');
  const act=(a,id='')=>'type="button" data-act="rpg-plus-'+a+'" data-id="'+h(id)+'"';
  const step=(text)=>'<p class="sx-kicker">'+text+'</p>';
  const number=(id,title,n,min,max,inc=1)=>`<label class="r-field">${title}<input type="number" inputmode="${inc===1?'numeric':'decimal'}" id="sx-${id}" min="${min}" max="${max}" step="${inc}" value="${n}"></label>`;
  function val(id){
    const field=el('sx-'+id);
    return field&&field.value!==''&&field.validity.valid?Number(field.value):NaN;
  }
  const checked=id=>el('sx-'+id)?.checked;
  const pick=name=>document.querySelector('#modal input[name="sx-'+name+'"]:checked')?.value;
  function choice(name,values,current){
    return `<div class="sx-choices">${values.map(([key,label])=>`<label><input type="radio" name="sx-${name}" value="${key}" ${String(key)===String(current)?'checked':''}><span>${label}</span></label>`).join('')}</div>`;
  }
  const check=(id,title,on)=>`<label class="r-check"><input id="sx-${id}" type="checkbox" ${on?'checked':''}>${title}</label>`;
  function persist(close=true){
    ui.save(game().g);
    if(close)ui.closeSheet();
    ui.render();
  }
  function withHabits(g,habits){
    ui.updatePlan(g,habits);
    ui.closeSheet();ui.go('quests');
  }

  // The draft is independent of the saved plan until "use this week".
  let draft,profile,playerName;
  const options=[['mix','สมดุล'],['strength','พละกำลัง'],['endurance','ความอึด'],['study','เรียนรู้']];
  function assessment(reset){
    const g=game()?.g;
    if(reset){
      playerName=el('player-name')?.value.trim()||'ผู้พิทักษ์ไร้นาม';
      profile=g?.program?.profile||{goal:'mix',bar:false,dumbbell:false,push:10,pull:3,minutes:20,social:false,days:[1,2,3,5,6]};
    }
    popup('จัดแผนรายสัปดาห์',step('SHADOW SYSTEM　/　01')+
      '<h3>อยากพัฒนาด้านไหน?</h3>'+choice('goal',options,profile.goal)+
      '<h3>เวลาที่มีต่อวัน</h3>'+choice('minutes',[5,10,20,30,45,60].map(n=>[n,n+' นาที']),profile.minutes)+
      weekPicker(profile.days).replace('วันทำเควสหลัก','วันฝึก')+
      '<div class="sx-pair">'+check('bar','มีบาร์ดึงข้อ',profile.bar)+check('dumb','มีดัมเบล',profile.dumbbell)+'</div>'+
      '<div class="sx-pair">'+number('push','วิดพื้นได้ (ครั้ง)',profile.push,0,999)+number('pull','ดึงข้อได้ (ครั้ง)',profile.pull,0,999)+'</div>'+
      check('social','เพิ่มช่วงโฟกัสเพื่อลดเวลาไถจอ',profile.social)+
      small('ปรับได้ก่อนบันทึก ระบบจะเว้นท่าที่ต้องใช้อุปกรณ์ที่คุณไม่มี')+
      btn('generate','ดูแผน 7 วัน'));
  }
  function generate(){
    const selected=[...document.querySelectorAll('#modal [name=questDay]:checked')].map(x=>+x.value);
    if(!selected.length)return toast('เลือกวันฝึกอย่างน้อย 1 วัน');
    const push=val('push'),pull=val('pull');
    if(!Number.isFinite(push+pull))return toast('ใส่จำนวนเต็ม 0 ถึง 999 ครั้ง');
    profile={goal:pick('goal'),minutes:+pick('minutes'),bar:checked('bar'),dumbbell:checked('dumb'),social:checked('social'),push,pull,days:selected};
    draft=S.recommend(profile);
    for(let i=0;i<T.length;i++){
      const old=existing(i);
      if(old)draft.goals[i]=old.goal;
    }
    preview();
  }
  const existing=view.existingTemplate;
  function preview(){
    const defer=game()?.now.hit;
    popup('แผนฝึกของคุณ',step('SHADOW SYSTEM　/　02')+
      small('แตะแต่ละวันเพื่อแก้ไข ท่าแรกเป็นเควสหลัก กิจวัตรเดิมนอกแผนยังอยู่')+
      '<div class="sx-week">'+draft.week.map((list,d)=>`<button ${act('day',d)}><strong>${days[d]}</strong><span>${list.length?list.map(i=>h(T[i].title)+' '+num(draft.goals[i])+' '+h(T[i].unit)).join('<br>'):'พักฟื้น'}</span>${ui.icon('edit')}</button>`).join('')+'</div>'+
      small('แผนจะวนซ้ำทุกสัปดาห์ ใช้เป้าของกิจวัตรเดิมเมื่อชื่อและหน่วยตรงกัน')+
      btn('apply',defer?'ใช้แผนตั้งแต่พรุ่งนี้':'เริ่มใช้แผนนี้')+link('profile-back','ปรับข้อมูลของฉัน'));
  }
  let editingDay;
  function dayEditor(d){
    editingDay=d;
    const list=draft.week[d];
    const allowed=T.map((_,i)=>i).filter(i=>(i!==6||profile.bar)&&(i!==12||profile.dumbbell));
    popup('วัน'+days[d],small('เลือกได้สูงสุด 3 เควส ช่องแรกคือเควสหลัก เว้นว่างทุกช่องเพื่อพัก')+
      [0,1,2].map((n)=>`<label class="r-field">${n?'เควสเสริม '+n:'เควสหลัก'}<select id="sx-day${n}"><option value="">${n?'ไม่มี':'วันพัก'}</option>${allowed.map(i=>`<option value="${i}" ${i===list[n]?'selected':''}>${T[i].title} · ${num(draft.goals[i])} ${T[i].unit}</option>`).join('')}</select></label>`).join('')+
      btn('save-day','บันทึกในแผน')+link('preview','ย้อนกลับ'));
  }
  function saveDay(){
    const values=[0,1,2].map(n=>el('sx-day'+n).value);
    const entries=values.filter(x=>x!=='').map(Number);
    if(entries.length&&values[0]==='')return toast('เลือกเควสหลักก่อน');
    if(new Set(entries).size!==entries.length)return toast('มีเควสซ้ำในวันเดียวกัน');
    draft.week[editingDay]=entries;
    preview();
  }
  function apply(){
    if(!draft.week.flat().length)return toast('กำหนดวันฝึกอย่างน้อยหนึ่งวัน');
    const old=game(),g=old?.g||S.create(playerName,'',[1],today());
    if(g.training)return toast('จบเซตที่กำลังฝึกก่อนเปลี่ยนแผน');
    const habits=ui.state().habits.slice(),ids={},created=[];
    for(const i of new Set(draft.week.flat())){
      let x=existing(i);
      if(!x){x=template(i,draft.goals[i]);habits.push(x);created.push(x.id)}
      ids[i]=x.id;
    }
    const managed=[...new Set([...(g.program?.managed||[]),...Object.values(ids)])];
    const week=draft.week.map(arr=>arr.map(i=>ids[i]));
    const program={profile:{...profile,days:week.flatMap((row,i)=>row.length?[i+1]:[])},week,managed};
    if(!S.applyProgram(g,{habits},program))return toast('ไม่พบกิจวัตร ลองจัดแผนใหม่');
    if(old?.now.hit){
      g.plan.off=[...new Set([...(g.plan.off||[]),...created])];
    }else{
      const plan=S.freshPlan(g,{habits},g.date);
      if(g.plan){
        plan.keep=g.plan.keep;
        plan.goals=g.plan.goals;
        plan.hidden=g.plan.hidden.filter(x=>x!==plan.main);
        plan.off=plan.off.filter(id=>!old.now.items.some(x=>x.id===id&&x.amount>0));
      }
      g.plan=plan;
    }
    withHabits(g,habits);
    toast(old?.now.hit?'เริ่มแผนใหม่พรุ่งนี้':'บันทึกแผนฝึกแล้ว');
  }
  function plan(){
    const p=game()?.g.program;
    if(!p)return assessment(true);
    popup('ตารางฝึก 7 วัน',step('SHADOW SYSTEM')+'<div class="sx-week">'+
      p.week.map((list,d)=>{
        const live=list.map(ui.getHabit).filter(x=>x?.period==='day');
        return `<div ${d===S.weekday(today())-1?'class="sx-now"':''}><strong>${days[d]}</strong><span>${live.map(x=>h(x.title)+' '+num(x.goal)+' '+h(x.unit)).join('<br>')||'พักฟื้น'}</span></div>`;
      }).join('')+'</div>'+btn('edit-week','แก้ตารางนี้')+link('profile','จัดแผนใหม่')+controller('schedule','เปลี่ยนเป็นเควสหลักคงที่','r-link'));
  }

  const cards=[
    ['เศษแสงแรก','ความเปลี่ยนแปลงเริ่มที่ครั้งแรกของวันนี้',0],
    ['หมาป่าจันทรา','จังหวะของตัวเองสำคัญกว่าความเร็วของคนอื่น',1],
    ['อีกาแห่งปัญญา','ก่อนจบวัน ลองทบทวนสิ่งที่ได้เรียนรู้หนึ่งข้อ',2],
    ['อัศวินรัตติกาล','การกลับมาฝึกอีกครั้งคือความกล้ารูปแบบหนึ่ง',2],
    ['ปีกสุริยัน','วันที่พลาดไปยังสอนเราได้เสมอ',3],
    ['บัลลังก์ราชาเงา','ทุกวันที่รักษาสัญญา เป็นส่วนหนึ่งของบัลลังก์นี้',4],
    ...S.bosses.map((b,i)=>[b.name,'ความทรงจำแห่งชัยชนะ · แรงก์ '+S.ranks[i+1],Math.min(4,i+1)]),
    ['มังกรเหมันต์','ชัยชนะเหนือบอสประจำสัปดาห์',3]
  ];
  const colors=['#c9d8e8','#59cbff','#c39bff','#ffc568','#ff739c'];
  const grades=['Common','Rare','Epic','Legendary','Mythic'];
  const frames=['น้ำแข็งขั้วโลก','ประกายอำพัน','จันทราสีเลือด'];
  const deck=()=>game().g.deck||{pending:[],owned:{},dust:0,frames:[]};
  function cover(i){
    return atlas(i<6?'sx-relic':'boss-art',i%6);
  }
  function drawButtons(bossFirst){
    const g=game().g,one=S.cardOffer(g),batch=S.cardOffer(g,'batch');
    if(!one)return '';
    if(bossFirst)return batch?btn('draw-batch','เปิด '+batch.count+' ใบรวมบอส',batch.key):'';
    if(!batch)return btn('draw','เปิดการ์ด',one.key);
    return '<div class="sx-draws">'+btn('draw','เปิด 1 ใบ',one.key,'sx-single')+
      btn('draw-batch','เปิด '+batch.count+' ใบ',batch.key)+'</div>';
  }
  function cardRoom(){
    const d=deck(),next=d.pending[0],boss=S.cardOffer(game().g,'boss');
    const types={main:'ชนะเควสหลัก',clear:'ครบทุกเควส',boss:'ปราบบอส'};
    const id=boss?.first.id;
    const hero=boss?`<button ${boss.index?act('draw-boss',boss.key):act('draw',S.cardOffer(game().g).key)} class="sx-pack sx-victory">
      ${cover(id)}<span>${id===11?'บอสประจำสัปดาห์':'บอสเลื่อนแรงก์ '+S.ranks[id-5]}</span>
      <strong>${h(cards[id][0])}</strong><b>${boss.index?'เปิดการ์ดบอสก่อน':'เปิดการ์ดบอส'} ${ui.icon('chevron')}</b></button>`:
      `<div class="sx-pack">${atlas('sx-relic',5)}
      <div>${step('การ์ดเงา')}<h3>${next?'เปิดได้ '+d.pending.length+' ใบ':'เก็บแล้ว '+Object.keys(d.owned).length+' / 12'}</h3>
      <p>${next?types[next.type]:'พิชิตเควสหลักเพื่อรับการ์ด'}</p></div></div>`;
    popup('คลังการ์ดเงา',hero+
      (boss&&d.pending.length>1?small('รอเปิด '+d.pending.length+' ใบ · ใบแรกจาก'+(next.type==='boss'?h(cards[next.id][0]):next.type==='main'?'เควสหลัก':'การทำครบทุกเควส')):'')+
      drawButtons(boss?.index===0)+
      small('เควสหลัก 1 ใบต่อวัน · ทำครบรับอีก 1 ใบที่ลุ้นระดับสูงขึ้น · ชนะบอสรับการ์ดเฉพาะตัว')+
      group(row('plus-shop','แลกกรอบตัวละคร','มี '+d.dust+' ผลึกการ์ดจากใบซ้ำ','','crown'))+
      step('สะสมแล้ว '+Object.keys(d.owned).length+' จาก 12 แบบ')+
      '<div class="sx-album">'+cards.map(([name,,r],i)=>`<button ${act('inspect',i)} style="--tone:${colors[r]}" ${d.owned[i]?'':'disabled'}>
        ${d.owned[i]?cover(i):'<span class="sx-seal">◇</span>'}<small>${d.owned[i]?h(name):i>=6?'บอส':'ยังไม่พบ'}</small></button>`).join('')+'</div>');
  }
  let lastPack=[];
  function showPack(){
    const tally=new Map();
    for(const {id,dust} of lastPack){
      if(!tally.has(id))tally.set(id,{count:0,fresh:!dust,dust:0});
      const item=tally.get(id);
      item.count++;item.dust+=dust;
    }
    const fresh=lastPack.filter(w=>!w.dust).length;
    const dust=lastPack.reduce((sum,w)=>sum+w.dust,0);
    const rows=Array.from(tally,([id,w])=>{
      const [name,,r]=cards[id];
      return `<button ${act('pack-detail',id)} style="--tone:${colors[r]}">
        ${cover(id)}<span><strong>${h(name)}${w.count>1?' ×'+w.count:''}</strong>
        <small>${grades[r]}${id>=6?' · บอส':''}</small></span>
        <span>${w.fresh?'<b>ใหม่</b>':''}${w.dust?'<small>+'+w.dust+' ผลึก</small>':''}</span></button>`;
    }).join('');
    const more=S.cardOffer(game().g,'batch');
    popup('เปิดแล้ว '+lastPack.length+' ใบ',
      `<div class="sx-totals"><b>ใหม่ ${fresh} ใบ</b><span>ซ้ำ ${lastPack.length-fresh} ใบ</span><strong>+${dust} ผลึกการ์ด</strong></div>
      <div class="sx-loot">${rows}</div>`+
      (more?btn('draw-batch','เปิดอีก '+more.count+' ใบ',more.key)+link('cards','กลับคลังการ์ด'):btn('cards','กลับคลังการ์ด')));
  }
  function inspect(i,win,fromPack=false){
    if(!deck().owned[i])return;
    const [name,text,r]=cards[i];
    popup(win?'ได้รับการ์ด':'รายละเอียดการ์ด',`<div class="sx-reveal ${win?'sx-new':''}" style="--tone:${colors[r]}">
      ${cover(i)}<div><b>${grades[r]}</b><h3>${h(name)}</h3><p>${h(text)}</p></div></div>`+
      small(win?.dust?'การ์ดซ้ำ · +'+win.dust+' ผลึกการ์ด':'สะสมแล้ว '+deck().owned[i]+' ใบ')+
      (fromPack?btn('pack','กลับไปดูผลการเปิด'):btn('cards','กลับคลังการ์ด')));
  }
  function shop(){
    const d=deck();
    popup('แลกกรอบตัวละคร',step('มี '+d.dust+' ผลึกการ์ด')+
      small('การ์ดทั่วไปซ้ำได้ 1 ผลึกการ์ด บอสซ้ำได้ 3 ผลึกการ์ด การแลกกรอบไม่ใช้ผลึกเงาที่ได้จากการเลื่อนแรงก์')+
      '<div class="sx-shop">'+frames.map((name,i)=>{
        const owned=d.frames.includes(i),cost=(i+1)*3;
        return `<button ${act('frame',i)} ${owned||d.dust>=cost?'':'disabled'}>${atlas('rank-art',game().g.rank)}
          <i class="sx-trim f${i}"></i><span>${name}<small>${owned?d.frame===i?'ถอดออก':'สวมใส่':'แลก '+cost+' ผลึกการ์ด'}</small></span></button>`;
      }).join('')+'</div>'+link('cards','กลับคลังการ์ด'));
  }
  const skills=[
    ['ผู้เปิดตำรา','อ่านแล้วสรุปบท','หอคอยปัญญา',0,'#5acfff',20],
    ['นักรบเหล็ก','ฝึกสควอตคุมจังหวะ','เกราะรัตติกาล',8,'#ff986c',15],
    ['ผู้รักษาคำมั่น','บันทึกการดื่มน้ำ','ผนึกคำสัตย์',2,'#5ff4cc',6],
    ['ผู้ควบคุมเวลา','โฟกัสงานสำคัญ','มิติหยุดเวลา',3,'#b397ff',40],
    ['ผู้ฟังความเงียบ','สมาธิก่อนนอน','ทะเลจันทร์',4,'#ffa2de',10],
    ['นักวิ่งเงา','วิ่งเก็บระยะ','สายฟ้าคราม',15,'#e9ca67',2]
  ];
  function tree(){
    const {stats}=game();
    popup('เส้นทางสกิล',step('SHADOW SKILLS　/　'+stats.reduce((s,n)=>s+S.skillTier(n),0)+' OF 18')+
      small('พิชิตเควสในแต่ละสายเพื่อปลดล็อกฉายา เควสพิเศษ และพลังเงาประจำตัว')+
      '<div class="sx-skills">'+skills.map((item,i)=>{
        const tier=S.skillTier(stats[i]);
        return `<button ${act('branch',i)} style="--tone:${item[4]}">${atlas('activity-art',T[item[3]].tile)}
          <span><b>${S.stats[i]} · ${stats[i]}</b><span class="sx-nodes">${[1,5,12].map((n,j)=>`<i class="${tier>j?'on':''}">${n}</i>`).join('')}</span></span>${ui.icon('right')}</button>`;
      }).join('')+'</div>');
  }
  function branch(i){
    const {g,stats}=game(),s=skills[i],tier=S.skillTier(stats[i]);
    const labels=[g.skillName===i?'ถอดฉายา':'ใช้ฉายา','เพิ่มเควส',g.skillAura===i?'ปิดพลัง':'ใช้พลัง'];
    popup(S.stats[i],detail(T[s[3]].tile,'activity-art',S.stats[i]+' '+stats[i],'ปลดล็อก '+tier+' / 3 ขั้น')+
      '<div class="sx-branch" style="--tone:'+s[4]+'">'+[1,5,12].map((n,j)=>`<button ${act('unlock',i+'-'+j)} ${tier<=j?'disabled':''}>
      <i>${n}</i><span>${s[j]}<small>${['ฉายา','เควสพิเศษ · '+s[5]+' '+T[s[3]].unit,'เอฟเฟกต์ประจำสาย'][j]}</small></span><b>${tier>j?labels[j]:'ล็อก'}</b></button>`).join('')+'</div>'+
      small('ใช้ได้ครั้งละหนึ่งฉายาและหนึ่งพลัง ตกแต่งได้โดยไม่หักค่าสถานะ')+link('skills','ดูทั้ง 6 สาย'));
  }
  function unlock(ref){
    const [i,j]=ref.split('-').map(Number),{g,stats}=game(),s=skills[i];
    if(!s||j>=S.skillTier(stats[i]))return;
    if(j===1){
      const list=ui.state().habits;
      if(list.some(x=>x.title===s[1]))return toast('มีเควสนี้ในแผนแล้ว');
      const x=template(s[3],s[5]);
      x.title=s[1];
      withHabits(g,list.concat(x));
      return toast('เพิ่ม '+x.title+' แล้ว');
    }
    const prop=j===0?'skillName':'skillAura';
    g[prop]=g[prop]===i?null:i;
    persist(false);branch(i);
  }
  function effects(){
    const {g,stats}=game(),frame=g.deck?.frame,branch=g.skillAura;
    const trim=g.deck?.frames?.includes(frame)?'<i class="sx-trim f'+frame+'"></i>':'';
    const aura=skills[branch]&&stats[branch]>=12?'<i class="sx-aura" style="--tone:'+skills[branch][4]+'"></i>':'';
    return trim+aura;
  }
  function title(){
    const {g,stats}=game();
    return stats[g.skillName]>=1?skills[g.skillName][0]:'';
  }

  const cues={
    1:'ตั้งมือใต้แนวไหล่ รักษาแนวลำตัวขณะลดและดันตัวขึ้น',
    5:'เดินในจังหวะที่สบาย แกว่งแขนไปกับก้าว',
    6:'จับบาร์ให้มั่นคง ดึงตัวขึ้นโดยไม่แกว่ง แล้วค่อย ๆ ลดตัว',
    7:'งอเข่า วางเท้าให้มั่นคง ยกลำตัวขึ้นช้า ๆ โดยไม่ดึงคอ',
    8:'วางเท้าให้มั่นคง ย่อสะโพกแล้วดันพื้นกลับขึ้นมา',
    9:'วางศอกใต้แนวไหล่ รักษาแนวลำตัวและหายใจสม่ำเสมอ',
    10:'ก้าวขาไปข้างหน้า ย่อตัวแล้วกลับมาสลับขา นับข้างละครั้ง',
    11:'หมุนเชือกด้วยข้อมือ กระโดดต่ำและลงพื้นเบา ๆ',
    12:'ให้ข้อศอกอยู่ข้างลำตัว งอแขนยกน้ำหนักอย่างควบคุม',
    13:'เลือกเส้นทางที่คุ้นเคย บันทึกระยะเมื่อจอดแล้ว',
    14:'บันทึกระยะจากจำนวนรอบคูณความยาวสระเมื่อขึ้นจากน้ำ',
    15:'เลือกเส้นทางก่อนเริ่ม บันทึกระยะจริงหลังวิ่งเสร็จ',
    16:'ก้าวขึ้นทีละขั้น ใช้ราวช่วยเมื่อจำเป็น',
    17:'เหยียดขาไปด้านหน้า พับตัวจากสะโพกเท่าที่สบาย'
  };
  const movements=[1,6,7,8,9,10,11,12,15,5,13,14,16,17];
  function movementId(q){return movements.find(i=>T[i].tile===q.picture&&T[i].unit===q.unit)}
  const canTrain=q=>q?.kind==='habit'&&movementId(q)!==undefined&&ui.getHabit(q.id);
  let queue=[],exercise,workoutName='';
  function training(){
    if(game().g.training)return session();
    queue=[];workoutName='';savedIndex=-1;library();
  }
  let noGear=false;
  function library(){
    const {now,g}=game();
    const saved=g.workouts||[];
    const current=now.items.filter(canTrain);
    popup(queue.length?'เพิ่มท่าถัดไป':'ฝึกแบบแบ่งเซต',step('TRAINING MODE')+
      (queue.length?small('เลือกแล้ว '+queue.map(x=>h(x.title)).join(' · '))+link('review','กลับไปดูชุดฝึก'):'')+
      (!queue.length&&saved.length?'<h3>ชุดฝึกของฉัน</h3>'+group(saved.map((x,i)=>row('plus-load',x.name,x.moves.length+' ท่า',i,'play')).join('')):'')+
      (current.length?'<h3>ในแผนวันนี้</h3>'+group(current.map(x=>row('plus-config',x.title,num(x.amount)+' / '+num(x.goal)+' '+x.unit,x.id,'right')).join('')):'')+
      '<h3>เลือกท่าฝึก</h3>'+link('gear-filter',noGear?'แสดงทุกท่า':'แสดงเฉพาะท่าที่ไม่ใช้อุปกรณ์')+'<div class="sx-moves">'+movements.filter(i=>!noGear||![6,11,12,13,14,16].includes(i)).map(i=>`<button ${act('move',i)}>${atlas('activity-art',T[i].tile)}<b>${T[i].title}</b></button>`).join('')+'</div>');
  }
  function statsFor(x){
    if(!x)return '';
    const rec=S.trainingRecord(ui.state(),x,today());
    return `<div class="sx-record">${[[rec.best,'สูงสุดต่อวัน'],[rec.last,'7 วันก่อน'],[rec.week,'7 วันล่าสุด']].map(([v,label])=>`<div><b>${num(v)}</b><small>${label}</small></div>`).join('')}</div>`;
  }
  function configure(i,x){
    if(!T[i])return;
    x=x||existing(i);
    const t=T[i],q=x&&game().now.items.find(a=>a.id===x.id);
    const target=q&&!q.done?Number((q.goal-q.amount).toFixed(6)):x?.goal||t.target;
    const sets=Number.isInteger(target)&&t.unit==='ครั้ง'&&target>=3?3:1;
    exercise={i,id:x?.id};
    popup('กำหนดเซต',step('TRAINING MODE')+detail(t.tile,'activity-art',x?.title||t.title,cues[i])+
      statsFor(x)+number('total','ยอดรวมรอบนี้ ('+t.unit+')',target,0.000001,99999,'any')+
      '<div class="sx-pair">'+number('sets','จำนวนเซต',sets,1,20)+number('rest','พัก (วินาที)',45,0,900)+'</div>'+
      small(x?'แต่ละเซตจะบันทึกในกิจวัตรเดิมทันที':'เมื่อเริ่ม ระบบจะเพิ่มท่านี้ในกิจวัตรรายวัน')+
      btn('enqueue','ดูเซตและเริ่มฝึก')+link('moves','เลือกท่าอื่น'));
  }
  function enqueue(){
    const total=val('total'),count=val('sets'),rest=val('rest'),{i,id}=exercise;
    if(!Number.isFinite(total+count+rest))return toast('ตรวจยอดรวม เซต 1–20 และเวลาพัก 0–900 วินาที');
    if(['ครั้ง','ชั้น'].includes(T[i].unit)&&(!Number.isInteger(total)||count>total))return toast('ระบุจำนวนเต็มอย่างน้อยเท่าจำนวนเซต');
    const parts=S.splitSets(total,count,['กม.','เมตร','นาที'].includes(T[i].unit));
    if(parts.length!==count)return toast('ยอดต่อเซตน้อยเกินไป');
    queue.push({i,id,title:ui.getHabit(id)?.title||T[i].title,unit:T[i].unit,parts,rest});
    review();
  }
  let savedIndex=-1;
  function review(){
    if(!queue.length)return training();
    popup('ชุดฝึก',step('TRAINING MODE　/　'+queue.length+' ท่า')+
      '<div class="sx-sequence">'+queue.map((x,i)=>`<div>${atlas('activity-art',T[x.i].tile)}
       <span><b>${h(x.title)}</b><small>${x.parts.map(num).join(' + ')} ${x.unit} · พัก ${x.rest} วิ</small></span>
       <button ${act('remove-move',i)} aria-label="นำท่าออก">${ui.icon('close')}</button></div>`).join('')+'</div>'+
      (queue.length<12?link('moves','+ เพิ่มอีกท่า'):'')+
      `<label class="r-field">ชื่อชุดฝึก<input id="sx-name" maxlength="40" value="${h(workoutName)}" placeholder="เช่น ฝึกหลังเลิกงาน"></label>`+
      small('เริ่มฝึกจะเพิ่มท่าที่ยังไม่มีในกิจวัตรรายวัน และนำท่าในชุดนี้มาแสดงวันนี้')+
      btn('begin','เริ่มฝึก')+btn('save-workout',savedIndex>=0?'บันทึกการแก้ไข':'บันทึกไว้ใช้ซ้ำ','','secondary sx-wide')+
      (savedIndex>=0?link('delete-workout','ลบชุดฝึกนี้'):''));
  }
  function remember(){if(el('sx-name'))workoutName=el('sx-name').value.trim()}
  function begin(){
    const {g}=game();
    if(g.training)return session();
    if(!queue.length)return;
    const habits=ui.state().habits.slice(),moves=[];
    for(const x of queue){
      const t=T[x.i];
      let habit=habits.find(y=>y.id===x.id&&y.period==='day'&&y.unit===t.unit) ||
        existing(x.i,habits);
      if(!habit){
        habit=template(x.i,Number(x.parts.reduce((a,b)=>a+b,0).toFixed(6)));habits.push(habit);
      }
      g.plan.hidden=g.plan.hidden.filter(id=>id!==habit.id);
      if(g.plan.off)g.plan.off=g.plan.off.filter(id=>id!==habit.id);
      moves.push({...x,id:habit.id,title:habit.title});
    }
    g.training={date:today(),moves,index:0,round:0,restEnd:0,token:ui.id(),started:Date.now()};
    withHabits(g,habits);
    session();
  }
  function tick(){
    const clock=el('sx-clock'),s=game()?.g.training;
    if(!clock||!s)return;
    const sec=Math.max(0,Math.ceil((s.restEnd-Date.now())/1000));
    if(sec===0){session();return}
    const str=ui.asClock(sec);
    if(clock.textContent!==str)clock.textContent=str;
  }
  function session(){
    const s=game().g.training;
    if(!s)return training();
    const x=s.moves[s.index],n=x.parts[s.round],rest=s.restEnd>Date.now(),t=T[x.i];
    const live=ui.getHabit(x.id);
    if(!live||live.period!=='day'||live.unit!==t.unit)return popup('กิจวัตรเปลี่ยนแล้ว',small('เซตที่ทำไปแล้วถูกเก็บไว้ในประวัติ')+btn('stop','จบการฝึก'));
    const slots=x.parts.map((part,i)=>`<i class="${i<s.round?'sx-done':i===s.round?'sx-current':''}">${i<s.round?'✓':i+1}</i>`).join('');
    popup(rest?'พักระหว่างเซต':'ฝึกแบบแบ่งเซต',
      `<div class="sx-session">${atlas('activity-art',t.tile)}<div>${step('MOVE　'+(s.index+1)+' / '+s.moves.length)}
      <h3>${h(live.title)}</h3><p>เซต ${s.round+1} / ${x.parts.length}</p></div></div>
      <div class="sx-rounds">${slots}</div>`+
      (rest?`<div id="sx-clock" role="timer">${ui.asClock(Math.ceil((s.restEnd-Date.now())/1000))}</div>`+
        small('เซตถัดไป · '+num(n)+' '+x.unit)+btn('skip-rest','ข้ามเวลาพัก'):
        small(cues[x.i])+number('actual','ทำได้ในเซตนี้ ('+x.unit+')',n,.000001,99999,'any')+
        btn('complete-set','บันทึกเซต '+(s.round+1),s.token))+
      statsFor(live)+link('end','จบการฝึกก่อนกำหนด'));
  }
  function complete(token){
    const {g}=game(),s=g.training;
    if(!s||s.date!==today()){ui.closeSheet();ui.render();return toast('สิ้นสุดรอบฝึกของวันก่อนแล้ว')}
    if(s.token!==token||s.restEnd>Date.now())return;
    const x=s.moves[s.index],actual=val('actual'),item=ui.getHabit(x.id);
    if(!item||item.period!=='day'||item.unit!==x.unit)return session();
    if(!Number.isFinite(actual)||(['ครั้ง','ชั้น'].includes(item.unit)&&!Number.isInteger(actual)))return toast('ตรวจจำนวนที่ทำได้อีกครั้ง');
    const before=S.trainingRecord(ui.state(),item,today()).best;
    const next={...s,token:ui.id(),round:s.round+1,restEnd:Date.now()+x.rest*1000};
    if(next.round===x.parts.length){next.round=0;next.index++}
    const done=next.index===s.moves.length;
    const result={...g,training:done?null:next};
    const ev={type:'habit',id:item.id,title:item.title,unit:item.unit,icon:item.icon||'',value:actual,at:Date.now(),session:s.token};
    if(!ui.recordSet(result,ev)){ui.closeSheet();ui.render();return toast('รอบฝึกเปลี่ยนไป กรุณาเปิดอีกครั้ง')}
    ui.render();
    if(!done)return session();
    const record=S.trainingRecord(ui.state(),item,today());
    popup('การฝึกเสร็จสิ้น',step('TRAINING COMPLETE')+detail(T[x.i].tile,'activity-art',
      record.best>before?'สถิติสูงสุดใหม่':'ครบทุกเซตแล้ว',s.moves.length+' ท่า · '+s.moves.reduce((n,m)=>n+m.parts.length,0)+' เซต')+
      small('บันทึกลงเควสแล้ว · '+h(item.title)+' ('+h(item.unit)+')')+statsFor(item)+ui.btn('close','กลับไปยังเควส','r-main'));
  }

  function living(){
    const {g,now,trial}=game(),f=ui.state().focus,t=g.training;
    const scene=(i,label,type='sx-living')=>({key:type+i,label,art:atlas(type,i,'avatar sx-scene')});
    if(!g.still){
      if(t){
        const move=t.moves[t.index];
        return scene(T[move.i].tile,move.title,'activity-art');
      }
      if(f&&f.end>Date.now()){
        const q=now.items.find(x=>x.id===f.taskId);
        return q?.art===4?scene(3,'สมาธิ'):q?.art===0?scene(0,'อ่านหนังสือ','activity-art'):scene(2,'โฟกัส');
      }
      if(trial?.stage==='final')return scene(5,'ปลดผนึก');
      if(!now.eligible&&g.main)return scene(1,'พักฟื้น');
      if(now.hit&&now.done===now.total)return scene(4,'พิชิตทุกเควส');
      if(now.hit)return scene(4,'ชนะเควสหลัก');
      if(new Date().getHours()<10)return scene(0,'เตรียมฝึก');
    }
    return {key:'rank'+g.rank,label:'',art:atlas('rank-art',g.rank,'avatar')};
  }
  function shortcuts(){
    const count=deck().pending.length;
    return `<div class="sx-toolbar">
      <button ${act('plan')}>${ui.icon('calendar')}${game().g.program?'ตารางฝึก':'จัดแผน'}</button>
      <button ${act('train')}>${ui.icon('bolt')}${game().g.training?'ฝึกต่อ':'ฝึกเซต'}</button>
      <button ${act('cards')}>${ui.icon('crown')}การ์ด${count?'<i>'+count+'</i>':''}</button></div>`;
  }
  function player(){
    const {g,stats}=game();
    return `<div class="sx-player">
      <button ${act('skills')}>${atlas('sx-relic',0)}<span>เส้นทางสกิล<small>${stats.reduce((s,x)=>s+S.skillTier(x),0)} / 18 ขั้น</small></span></button>
      <button ${act('cards')}>${atlas('sx-relic',4)}<span>การ์ดเงา<small>${Object.keys(deck().owned).length} / 12 ใบ</small></span></button></div>`+
      group(row('plus-scenes','ตัวละครตามกิจกรรม',g.still?'แสดงภาพแรงก์คงที่':'เปลี่ยนฉากตามการฝึกและวันพัก','','settings'));
  }
  function scenes(){
    popup('ตัวละครตามกิจกรรม',step('LIVING CHARACTER')+
      '<div class="sx-moves">'+['เตรียมฝึก','พักฟื้น','โฟกัส','สมาธิ','ชัยชนะ','ปลดผนึก'].map((n,i)=>'<div>'+atlas('sx-living',i)+'<b>'+n+'</b></div>').join('')+'</div>'+
      small('หน้าเควสเปลี่ยนฉากตามสถานะของคุณ ตอนไม่มีกิจกรรมจะแสดงภาพประจำแรงก์')+
      btn('switch',game().g.still?'เปิดฉากตามกิจกรรม':'ใช้ภาพประจำแรงก์เสมอ'));
  }
  function action(a,ref){
    const g=game()?.g;
    if(g&&g.date<today()){ui.closeSheet();ui.render();return toast('เริ่มวันใหม่แล้ว ลองอีกครั้ง')}
    switch(a){
      case 'plan':return plan();
      case 'edit-week':{
        profile=g.program.profile;
        draft=S.recommend(profile);
        draft.goals=T.map((t,i)=>existing(i)?.goal||draft.goals[i]);
        draft.week=g.program.week.map(list=>list.map(id=>{
          const x=ui.getHabit(id);
          return T.findIndex(t=>x?.period==='day'&&t.title===x.title&&t.unit===x.unit);
        }).filter(i=>i>=0));
        return preview();
      }
      case 'profile':return assessment(true);
      case 'profile-back':return assessment(false);
      case 'generate':return generate();
      case 'preview':return preview();
      case 'day':return dayEditor(+ref);
      case 'save-day':return saveDay();
      case 'apply':return apply();
      case 'skills':return tree();
      case 'branch':return branch(+ref);
      case 'unlock':return unlock(ref);
      case 'scenes':return scenes();
      case 'switch':g.still=!g.still;return persist();
      case 'cards':return cardRoom();
      case 'shop':return shop();
      case 'frame':if(S.buyFrame(g,+ref)){persist(false);shop()}return;
      case 'inspect':return inspect(+ref);
      case 'pack-detail':return inspect(+ref,null,true);
      case 'pack':return showPack();
      case 'draw':
      case 'draw-boss':
      case 'draw-batch':{
        const mode=a==='draw'?'one':a==='draw-batch'?'batch':'boss';
        const wins=S.drawCards(g,mode,ref);
        if(!wins.length)return;
        persist(false);
        if(wins.length===1)return inspect(wins[0].id,wins[0]);
        lastPack=wins;return showPack();
      }
      case 'train':savedIndex=-1;return training();
      case 'config':{
        if(g.training)return session();
        const q=game().now.items.find(x=>x.id===ref);
        if(!canTrain(q))return toast('ไม่พบกิจวัตร');
        if(!document.querySelector('.sx-moves')){queue=[];workoutName='';savedIndex=-1}
        return configure(movementId(q),ui.getHabit(ref));
      }
      case 'gear-filter':noGear=!noGear;return library();
      case 'moves':remember();return library();
      case 'move':return configure(+ref);
      case 'enqueue':return enqueue();
      case 'review':return review();
      case 'remove-move':remember();queue.splice(+ref,1);return review();
      case 'load':{
        savedIndex=+ref;
        const w=g.workouts[savedIndex];workoutName=w.name;queue=w.moves.slice();return review();
      }
      case 'delete-workout':return popup('ลบชุดฝึกนี้?',small('ประวัติเซตและกิจวัตรเดิมจะยังอยู่')+btn('confirm-delete','ยืนยันลบ')+link('review','ย้อนกลับ'));
      case 'confirm-delete':g.workouts.splice(savedIndex,1);persist(false);savedIndex=-1;return training();
      case 'save-workout':{
        remember();
        if(!workoutName)return toast('ตั้งชื่อชุดฝึกก่อนบันทึก');
        g.workouts=g.workouts||[];
        g.workouts[savedIndex<0?g.workouts.length:savedIndex]={name:workoutName,moves:queue.slice()};
        persist(false);savedIndex=-1;training();return toast('บันทึกชุดฝึกแล้ว');
      }
      case 'begin':return begin();
      case 'complete-set':return complete(ref);
      case 'skip-rest':if(g.training){g.training.restEnd=0;persist(false);session()}return;
      case 'end':return popup('จบการฝึก?',small('เก็บเฉพาะเซตที่บันทึกแล้ว')+btn('stop','จบการฝึก')+link('train','ฝึกต่อ'));
      case 'stop':delete g.training;return persist();
    }
  }
  return {action,living,shortcuts,player,canTrain,effects,title,tick};
};
