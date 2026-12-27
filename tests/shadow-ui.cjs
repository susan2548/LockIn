// Run with Node 20+ and Playwright. No live Android permissions or network required.
const {chromium}=require(process.env.PLAYWRIGHT_PATH || 'playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const S=require('../app/src/main/assets/shadow-engine.js');
const fs=require('node:fs');
const assets=path.resolve(__dirname,'../app/src/main/assets/index.html');
const shots=path.resolve(__dirname,'../work/shadow/ui');
fs.mkdirSync(shots,{recursive:true});
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined});
  try {
    const errors=[];
    const p=await browser.newPage({viewport:{width:390,height:844},locale:'th-TH',timezoneId:'Asia/Bangkok'});
    p.setDefaultTimeout(4000);
    p.on('pageerror',e=>errors.push(String(e)));
    p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push('external request '+req.url())});
    const click=(a,scope='')=>p.locator(scope+' [data-act="'+a+'"]:visible').first().click();
    const choose=(a,id)=>p.locator('[data-act="'+a+'"][data-id="'+id+'"]:visible').first().click();
    const selectWater=async id=>{
      await p.locator('[data-picker="'+id+'"]').click();
      await p.locator('.pk-item').filter({hasText:'ดื่มน้ำ'}).click();
    };
    const save=async name=>{await p.evaluate(()=>document.fonts.ready);await p.screenshot({animations:'disabled',path:path.join(shots,name+'.png')})};
    const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('pordee-demo')));
    const load=async data=>{await p.evaluate(s=>localStorage.setItem('pordee-demo',JSON.stringify(s)),data);await p.reload()};
    const overflow=async tag=>{
      const over=await p.evaluate(()=>Array.from(document.querySelectorAll('body,#page,.q-title,.r-popup,.sheet,.r-week,.setup,.r-row,.tabbar,.quest-head')).filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.className||x.tagName));
      assert.deepEqual(over,[],tag+' overflow '+over);
    };
    const d0='2026-12-21';
    await p.clock.install({time:new Date('2026-12-21T10:00:00+07:00')});
    await p.goto(pathToFileURL(assets).href);
    await save('onboarding');
    await p.fill('#player-name','<b>Test</b>');
    await choose('rpg-preset',1);await choose('rpg-preset',0);
    for(const d of await p.locator('.r-week label').all())await d.click();
    await click('rpg-start');assert.equal(await p.locator('#player-name').count(),1);
    for(const d of await p.locator('.r-week label').all())await d.click();
    await click('rpg-start');await save('quests');
    const base=await read();
    assert.equal(base.realm.name,'<b>Test</b>');
    assert.equal(await p.locator('article.mission').count(),3);
    await click('nav-player');assert.equal(await p.locator('.p-caption h1').innerText(),base.realm.name);
    await click('nav-quests');
    await click('rpg-time');await save('timer');
    await p.clock.fastForward(901000);
    await click('end-options');await click('finish-keep');
    await p.reload();assert.match(await p.locator('.r-xp').innerText(),/^20 /);
    await click('nav-today');assert.match(await p.locator('body').innerText(),/15 \/ 15/);
    await click('nav-journal');assert.match(await p.locator('body').innerText(),/อ่านหนังสือ/);
    assert.equal((await read()).events.length,1);
    await click('nav-quests');
    await choose('habit-plus','water');await p.fill('#habit-amount','6');await click('save-amount');
    assert.match(await p.locator('.r-xp').innerText(),/^30 /);
    await choose('rpg-item','water');await click('rpg-amount');await click('edit-last-amount');
    await p.fill('#habit-amount','3');await click('save-amount');
    assert.match(await p.locator('.r-xp').innerText(),/^20 /);
    await choose('rpg-item','water');await click('rpg-hide');assert.equal(await p.locator('article.mission').count(),2);
    await click('rpg-schedule');await click('rpg-restore');assert.equal(await p.locator('article.mission').count(),3);
    await click('rpg-filter');await choose('rpg-sort','done');assert.equal(await p.locator('article.mission').count(),1);
    await click('rpg-filter');await choose('rpg-sort','all');
    await click('rpg-challenge');await choose('rpg-join','hard');await click('close');
    await p.reload();assert.equal((await read()).realm.challenge.mode,'hard');
    await click('rpg-challenge');await click('rpg-leave');await click('rpg-quit');
    assert.equal((await read()).realm.challenge,null);
    console.log('PASS setup / timer / journal / correction / filter / challenge');
    await load(base);
    await click('rpg-item','.main-mission');await click('rpg-adjust');
    await p.fill('#day-goal','5');await click('rpg-apply-goal');
    assert.equal((await read()).realm.gate.minutes,5);
    await click('rpg-time');await p.clock.fastForward(300000);
    await click('extend');await p.clock.fastForward(301000);
    await click('end-options');await click('finish-keep');
    const result=await read();assert.equal(result.events.length,2);
    assert.equal(S.sync(result,d0).now.primary.amount,10);
    const q=base.realm.main;
    await click('rpg-schedule');await selectWater('r-target');await click('rpg-apply-plan');
    assert.equal((await read()).realm.plan.main,q);
    await p.clock.fastForward(86400000);
    assert.equal((await read()).realm.plan.main,'water');
    console.log('PASS change today / extend expired focus / change plan tomorrow');
    const date=S.shift(d0,1);
    const seed=structuredClone(base);
    seed.realm.date=date;seed.realm.plan=null;seed.realm.name='ผู้พิทักษ์ไร้นาม';
    seed.realm.rank=4;seed.realm.xp=3180;
    seed.realm.trial={stage:'fight',hp:100,used:4,id:'attempt-1',start:date};
    seed.events=[{type:'habit',at:Date.parse(date+'T08:00:00+07:00'),day:date,id:q,unit:'นาที',value:15}];
    for(const k of [0,1,2]){
      await load(seed);await click('rpg-trial');
      assert.equal(await p.locator('.final-options label').count(),3);
      if(k===0)await save('final-options');
      await p.locator('.final-options label').nth(k).click();await click('rpg-pick');await p.reload();await click('rpg-trial');
      if(k===0){await click('rpg-claim');assert.equal((await read()).realm.rank,4);await p.fill('#r-note','ทดสอบ ๑๒๓')}
      if(k===1){await click('rpg-final-time');await p.clock.fastForward(301000);await click('end-options');await click('finish-keep');await click('rpg-trial')}
      await click('rpg-claim');assert.equal((await read()).realm.rank,5);
      await save('rank-s');await click('nav-player','#modal');
      await click('rpg-trophies');assert.match(await p.locator('.sheet').innerText(),/5 \/ 5/);
    }
    console.log('PASS final note / additional timer / random mission / reload / rank up');
    const long=structuredClone(base);long.habits.find(x=>x.id===q).title='พัฒนาทักษะการอ่านหนังสือภาษาอังกฤษก่อนเข้านอนทุกวัน'.repeat(2);
    for(const [width,height] of [[320,640],[360,800],[390,844],[430,932],[1024,800]]){
      await p.setViewportSize({width,height});await load(long);
      for(const t of ['quests','player','today','journal','rules']){
        await click('nav-'+t,'.tabbar');await overflow(t+' '+width);
        if(width===390||width===320)await save(t+'-'+width);
      }
      await click('nav-quests','.tabbar');await click('rpg-schedule');await overflow('schedule '+width);await click('close');
    }
    console.log('PASS five tabs on five widths including long Thai labels');
    await p.evaluate(()=>localStorage.removeItem('pordee-demo'));await p.reload();
    await p.setViewportSize({width:320,height:650});await overflow('onboarding');
    await selectWater('use-existing');await p.uncheck('#starter');await click('rpg-start');
    assert.equal((await read()).realm.main,'water');
    assert.equal(await p.locator('article.mission').count(),1);

    await click('rpg-add');await click('new-task');
    await p.fill('#task-title','ทบทวนวิชาเคมี');await click('save-task');
    const task=(await read()).tasks[0];
    await choose('task-detail',task.id);await click('toggle-task','.sheet');
    assert.equal((await read()).tasks[0].done,true);
    await choose('rpg-item',task.id);await click('toggle-task','.sheet');
    assert.equal((await read()).tasks[0].done,false);
    await click('rpg-add');await click('new-habit');
    await p.fill('#habit-title','เดินเล่น');await p.fill('#habit-goal','1.5');await p.fill('#habit-unit','กม.');await click('save-habit');
    const walking=(await read()).habits.at(-1);
    await choose('rpg-item',walking.id);await click('rpg-schedule','.sheet');
    assert.equal(await p.locator('#r-target').inputValue(),walking.id);await click('rpg-apply-plan');
    assert.equal((await read()).realm.main,walking.id);
    await choose('rpg-item',walking.id);await click('rpg-edit');
    await p.fill('#habit-title','เดินเบา ๆ');await click('save-habit');
    assert.equal((await read()).habits.at(-1).title,'เดินเบา ๆ');
    await choose('rpg-item',walking.id);await click('rpg-edit');await click('delete-habit');await click('confirm-delete-habit');
    assert.ok(!(await read()).habits.some(x=>x.id===walking.id));
    await click('rpg-settings');await click('rpg-reminder');assert.equal((await read()).realm.remindFinal,true);
    const album=structuredClone(seed);album.realm.trial=null;
    for(const h of album.habits.filter(x=>x.period==='day' && x.id!==q)){
      album.events.push({type:'habit',at:Date.parse(date+'T08:00:00+07:00'),day:date,id:h.id,unit:h.unit,value:h.goal});
    }
    await load(album);await click('rpg-recap');await click('rpg-album');await click('rpg-art');await save('collectible');await click('close');
    await click('nav-journal','.tabbar');
    await p.getByRole('button',{name:'รายเดือน',exact:true}).click();await save('month');
    console.log('PASS tasks / custom habit / switch main / deletion / reminder preference / gallery / monthly journal');
    await click('nav-quests','.tabbar');
    await click('rpg-add');await save('library');await choose('rpg-template',5);
    await p.fill('#new-target','12');await p.check('#as-main');await click('rpg-create-template');
    const expanded=await read();
    assert.equal(expanded.habits.at(-1).goal,12);
    assert.equal(expanded.realm.main,expanded.habits.at(-1).id);
    await click('rpg-add');await choose('rpg-template',5);
    assert.equal((await read()).habits.length,expanded.habits.length);await click('close');
    await click('rpg-challenge');await choose('rpg-join','normal');
    assert.equal(await p.locator('.challenge-grid i').count(),66);
    await save('challenge');await click('close');
    await click('rpg-week');await save('weekly');await click('close');
    console.log('PASS library / custom target / no duplicates / 66-day grid / weekly boss');
    assert.deepEqual(errors,[]);console.log('PASS existing habit / no network / no JS errors');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
