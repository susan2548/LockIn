/* The controls keep their form values. Only this layer owns the visible picker. */
window.createLockInPickers = function(ui) {
  'use strict';
  const {h,state,today}=ui;
  const pad=n=>String(n).padStart(2,'0');
  const dateAt=(y,m,d=1)=>new Date(y,m-1,d,12);
  const dayKey=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
  const format=(v,opts)=>new Date((v.length===7?v+'-01':v)+'T12:00:00').toLocaleDateString('th-TH',opts);
  const tags={'use-existing':'เลือกกิจวัตร','r-target':'เลือกเควสหลัก','amount-unit':'เลือกหน่วย',
    'habit-icon':'ไอคอนกิจวัตร','task-date':'วันที่จะทำ','task-due':'กำหนดส่ง','metric':'ดูกราฟกิจกรรม'};
  const symbols={
    calendar:'M4 6h16v15H4zM8 3v6m8-6v6M4 11h16M8 15h3v2H8z',
    close:'m6 6 12 12M18 6 6 18',right:'m9 5 7 7-7 7',left:'m15 5-7 7 7 7',
    down:'m5 9 7 7 7-7',check:'m4 12 5 5 11-11',units:'M4 18h16L4 4zM8 14H6m6 0v2',
    focus:'M12 3a9 9 0 1 0 .01 0M12 7v5l4 2',tasks:'M4 4h16v16H4zM8 12l3 3 5-6',
    usage:'M12 2l8 4v5c0 5-3 8-8 11-5-3-8-6-8-11V6zM9 12l2 2 4-4',
    target:'M12 2 22 12 12 22 2 12zM12 8l4 4-4 4-4-4z'
  };
  const svg=k=>`<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="${symbols[k]}"/></svg>`;
  const id=f=>f.id||(f.hasAttribute('data-jmetric')?'metric':'journal-'+f.type);
  const label=f=>tags[id(f)]||f.getAttribute('aria-label');
  const triggers=new WeakMap();
  let active;
  function sync(field) {
    const b=triggers.get(field);
    if(!b)return;
    const v=field.value;
    const select=field.tagName==='SELECT', journal=field.closest('.jr-date');
    const display=select?field.options[field.selectedIndex]?.textContent||'เลือก':
      v?format(v,{day:field.type==='month'?undefined:'numeric',month:'short',year:'numeric'}):'เลือกวันที่';
    b.setAttribute('aria-label',label(field)+' '+display);
    b.disabled=field.disabled;
    if(journal)return;
    b.innerHTML=(select?'':svg('calendar'))+'<span>'+h(display)+'</span>'+svg('down');
    b.classList.toggle('blank',!v);
  }
  function enhance(root) {
    root.querySelectorAll('select,input[type=date],input[type=month]').forEach(f=>{
      if(triggers.has(f))return;
      const b=document.createElement('button');
      b.type='button';
      b.className=f.closest('.jr-date')?'pk-journal':'pk-trigger';
      b.dataset.picker=id(f);
      b.setAttribute('aria-haspopup','dialog');
      b.setAttribute('aria-expanded','false');
      f.hidden=true;
      f.tabIndex=-1;
      f.before(b);
      triggers.set(f,b);
      sync(f);
      b.addEventListener('click',()=>open(f));
      f.addEventListener('change',()=>sync(f));
    });
  }
  function close(use,value) {
    if(!active)return false;
    const {f,dialog,b}=active;
    active=null;
    b.setAttribute('aria-expanded','false');
    if(dialog.open && dialog.close)dialog.close();
    dialog.remove();document.body.classList.remove('picking');
    if(use && f.isConnected){
      f.value=value;
      sync(f);
      f.dispatchEvent(new Event('input',{bubbles:true}));
      f.dispatchEvent(new Event('change',{bubbles:true}));
    }
    const next=b.isConnected?b:document.querySelector('[data-picker="'+id(f)+'"]');
    if(next)next.focus({preventScroll:true});
    return true;
  }
  function open(f) {
    if(active||!f.isConnected)return;
    const b=triggers.get(f), dialog=document.createElement('dialog');
    active={f,b,dialog};
    dialog.className='pk-panel';
    dialog.setAttribute('aria-labelledby','pk-title');
    b.setAttribute('aria-expanded','true');
    dialog.innerHTML=`<div class="pk-content"><div class="pk-top"><div>${svg(f.tagName==='SELECT'?'target':'calendar')}<h2 id="pk-title">${h(label(f))}</h2></div>
      <button type="button" class="pk-close" aria-label="ยกเลิก">${svg('close')}</button></div><div class="pk-body"></div></div>`;
    document.body.appendChild(dialog);document.body.classList.add('picking');
    dialog.querySelector('.pk-close').onclick=()=>close(false);
    dialog.oncancel=e=>{e.preventDefault();close(false)};
    dialog.addEventListener('click',e=>{if(e.target===dialog)close(false)});
    const root=dialog.querySelector('.pk-body');
    if(f.tagName==='SELECT')options(f,root);
    else calendar(f,root);
    if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');
    const target=dialog.querySelector('[aria-pressed=true]')||dialog.querySelector('.pk-close');
    target.focus({preventScroll:true});
    if(f.tagName==='SELECT')target.scrollIntoView({block:'nearest'});
  }
  function thumb(index) {
    const type=['activity-art','training-art','cardio-art'][Math.floor(index/6)];
    index%=6;
    return `<span class="atlas ${type}" aria-hidden="true" style="background-position:${(index%3)*50}% ${index>=3?100:0}%"></span>`;
  }
  function options(f,root) {
    const existing=f.id==='use-existing', habits=state().habits;
    const names=['อ่านหนังสือ','วิดพื้น','','โฟกัส','ฝึกสมาธิ'];
    const selected=document.querySelector('.preset-grid [aria-pressed=true]');
    const preset=selected?Number(selected.dataset.id):0;
    const choices=Array.from(f.options).map((o,i)=>{
      let name=o.textContent, info='', visual='';
      const habit=habits.find(x=>x.id===o.value);
      if(existing && !o.value){
        name=names[preset]||'เป้าหมายใหม่';
        info='เป้าหมายที่เลือกไว้';
        visual=thumb(preset);
      }else if(habit&&(existing||f.id==='r-target')){
        name=habit.title;
        info=habit.goal+' '+habit.unit+' ต่อวัน';
        visual=thumb(Shadow.picture(habit));
      }else if(f.hasAttribute('data-jmetric')){
        const icon=['focus','tasks','usage'].includes(o.value)?svg(o.value):
          LockInIcons.glyph(LockInIcons.resolve(name),23);
        visual='<span class="pk-glyph">'+icon+'</span>';
      }else if(f.id==='habit-icon'){
        const kind=LockInIcons.resolve(document.getElementById('habit-title')?.value||'',o.value);
        visual='<span class="pk-glyph">'+LockInIcons.glyph(kind,23)+'</span>';
      }else visual='<span class="pk-glyph">'+svg(f.id==='amount-unit'?'units':'target')+'</span>';
      return `<button class="pk-item" data-option="${i}" type="button" aria-pressed="${o.selected}" ${o.disabled?'disabled':''}>
        ${visual}<span class="pk-name"><b>${h(name)}</b>${info?'<small>'+h(info)+'</small>':''}</span><span class="pk-tick">${svg('check')}</span></button>`;
    });
    root.innerHTML='<div class="pk-options">'+choices.join('')+'</div>';
    root.onclick=e=>{
      const item=e.target.closest('[data-option]');
      if(item)close(true,f.options[Number(item.dataset.option)].value);
    };
  }
  function calendar(f,root) {
    const monthOnly=f.type==='month', journal=!!f.closest('.jr-date');
    const rank=state().realm?.rank;
    const tile=Number.isInteger(rank)&&rank>=0&&rank<=5?rank:2;
    const now=today(), start=f.min||'1900-01-01', end=f.max||'9999-12-31';
    const short=v=>monthOnly?v.slice(0,7):v;
    let chosen=f.value||short(now), view=monthOnly?'months':'days';
    let [year,month]=chosen.split('-').map(Number);
    const key=(y,m)=>y+'-'+pad(m);
    const months=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
    const valid=v=>v>=start.slice(0,v.length)&&v<=end.slice(0,v.length);
    const enabled=v=>valid(v)?'':'disabled';
    const shift=(value,n)=>{const d=new Date(value+'T12:00:00');d.setDate(d.getDate()+n);return dayKey(d)};
    const quick=monthOnly?[[now.slice(0,7),'เดือนนี้'],[dayKey(dateAt(+now.slice(0,4),+now.slice(5,7)-1)).slice(0,7),'เดือนก่อน']]:
      journal?[[now,'วันนี้'],[shift(now,-1),'เมื่อวาน'],[shift(now,-7),'สัปดาห์ก่อน']]:
              [[now,'วันนี้'],[shift(now,1),'พรุ่งนี้'],[shift(now,7),'อีก 7 วัน']];
    function redraw(focus) {
      const base=year-year%12;
      const subtitle=view==='years'?(base+543)+' – '+(base+554):
        view==='months'?'พ.ศ. '+(year+543):format(key(year,month),{month:'long',year:'numeric'});
      const step=dir=>view==='days'?dayKey(dateAt(year,month+dir)).slice(0,7):
        String(view==='years'?(dir<0?base-1:base+12):year+dir);
      const header=format(chosen,{weekday:monthOnly?undefined:'long',day:monthOnly?undefined:'numeric',month:'long'});
      let grid='';
      const option=(v,text,title,selected,mark)=>`<button type="button" data-cell="${v}" aria-label="${h(title)}" aria-pressed="${selected}" ${mark?'aria-current="date"':''} ${enabled(v)}>${text}</button>`;
      if(view==='days'){
        const first=dateAt(year,month), count=dateAt(year,month+1,0).getDate();
        grid=['จ','อ','พ','พฤ','ศ','ส','อา'].map(n=>'<small>'+n+'</small>').join('')+
          '<span></span>'.repeat((first.getDay()+6)%7);
        for(let d=1;d<=count;d++){
          const k=key(year,month)+'-'+pad(d);
          grid+=option(k,d,format(k,{day:'numeric',month:'long',year:'numeric'}),k===chosen,k===now);
        }
      }else if(view==='months'){
        grid=months.map((n,i)=>{
          const k=key(year,i+1);
          return option(k,n,format(k,{month:'long',year:'numeric'}),k===chosen.slice(0,7),k===now.slice(0,7));
        }).join('');
      }else {
        for(let y=base;y<base+12;y++)grid+=option(String(y),y+543,'พ.ศ. '+(y+543),year===y,String(y)===now.slice(0,4));
      }
      const heading='พ.ศ. '+(+chosen.slice(0,4)+543);
      root.innerHTML=`<div class="pk-scene"><span class="atlas rank-art" aria-hidden="true" style="background-position:${(tile%3)*50}% ${tile>=3?100:0}%"></span>
        <div aria-live="polite"><small>${heading}</small><strong>${h(header)}</strong></div></div>
        <div class="pk-days-quick">${quick.map(([v,n])=>`<button data-quick="${v}" type="button" ${enabled(v)}>${n}</button>`).join('')}</div>
        <div class="pk-pager"><button type="button" aria-label="ก่อนหน้า" data-turn="-1" ${enabled(step(-1))}>${svg('left')}</button>
        <button type="button" class="pk-heading" data-zoom>${subtitle} ${svg('down')}</button>
        <button type="button" aria-label="ถัดไป" data-turn="1" ${enabled(step(1))}>${svg('right')}</button></div>
        <div class="pk-grid pk-${view}">${grid}</div>
        <div class="pk-actions"><button type="button" data-clear>${journal?'ยกเลิก':'ล้างวันที่'}</button>
        <button type="button" data-apply>${svg('check')}${monthOnly?'ยืนยันเดือน':'ยืนยันวันที่'}</button></div>`;
      if(focus){
        const button=root.querySelector(focus+':not(:disabled)')||root.querySelector('[data-zoom]');
        button.focus({preventScroll:true});
      }
    }
    root.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled)return;
      const d=b.dataset;
      if('clear' in d)return close(!journal,'');
      if('apply' in d)return close(true,chosen);
      if('quick' in d){
        chosen=d.quick;
        [year,month]=chosen.split('-').map(Number);
        view=monthOnly?'months':'days';
        return redraw('[data-quick="'+chosen+'"]');
      }
      if('turn' in d){
        if(view==='days'){
          const v=dateAt(year,month+Number(d.turn));
          year=v.getFullYear();month=v.getMonth()+1;
        }else year+=Number(d.turn)*(view==='years'?12:1);
        return redraw('[data-turn="'+d.turn+'"]');
      }
      if('zoom' in d){
        view=view==='days'?'months':view==='months'?'years':'months';
        return redraw('[data-zoom]');
      }
      if(d.cell){
        if(view==='years'){year=Number(d.cell);view='months'}
        else if(view==='months'){
          month=Number(d.cell.slice(5));
          if(monthOnly)chosen=d.cell;else view='days';
        }else chosen=d.cell;
        redraw('[aria-pressed=true]');
      }
    };
    redraw();
  }
  document.addEventListener('keydown',e=>{
    if(!active)return;
    if(e.key==='Escape'){e.preventDefault();close(false);e.stopImmediatePropagation();return}
    if(e.key==='Tab') {
      const nodes=active.dialog.querySelectorAll('button:not(:disabled)');
      const first=nodes[0],last=nodes[nodes.length-1];
      if(e.shiftKey && document.activeElement===first){last.focus();e.preventDefault()}
      if(!e.shiftKey && document.activeElement===last){first.focus();e.preventDefault()}
      e.stopImmediatePropagation();
    }
    if(!active.dialog.contains(e.target))return;
    const group=e.target.closest('.pk-grid,.pk-options');
    if(!group)return;
    const step=group.classList.contains('pk-days')?7:group.classList.contains('pk-options')?1:3;
    const diff={ArrowLeft:-1,ArrowRight:1,ArrowDown:step,ArrowUp:-step}[e.key];
    if(diff){
      const items=Array.from(group.querySelectorAll('button'));
      const next=items[items.indexOf(e.target)+diff];
      if(next&&!next.disabled)next.focus();
      e.preventDefault();
    }
  },true);
  return {enhance,sync,back:()=>close(false),orphan:()=>{if(active&&!active.f.isConnected)close(false)}};
};
