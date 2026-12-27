// Run with PLAYWRIGHT_PATH and CHROME_PATH as in shadow-ui.cjs.
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined});
  try{
    const errors=[];
    const p=await browser.newPage({locale:'th-TH',timezoneId:'Asia/Bangkok',offline:true,viewport:{width:390,height:844}});
    p.on('pageerror',e=>errors.push(e.stack));
    p.setDefaultTimeout(3500);
    const el=s=>p.locator(s);
    const click=s=>el(s).first().click();
    const act=a=>click('[data-act="'+a+'"]:visible');
    const pick=key=>click('[data-picker="'+key+'"]');
    const cell=d=>click('[data-cell="'+d+'"]');
    const choose=t=>el('.pk-item').filter({hasText:t}).click();
    const value=id=>el(id).inputValue();
    const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('pordee-demo')));
    const fits=async()=>{
      const result=await p.evaluate(()=>Array.from(document.querySelectorAll('body,.pk-content,.pk-panel,.pk-grid,.sheet,.pk-trigger'))
        .filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.className));
      assert.deepEqual(result,[]);
    };
    await p.clock.install({time:new Date('2026-12-27T13:00:00+07:00')});
    await p.goto(pathToFileURL(path.resolve(__dirname,'../app/src/main/assets/index.html')).href);
    await pick('use-existing');await choose('ดื่มน้ำ');
    assert.equal(await value('#use-existing'),'water');
    await click('[data-act=rpg-preset][data-id="0"]');
    assert.equal(await value('#use-existing'),'');
    assert.match(await el('[data-picker=use-existing]').innerText(),/เป้าหมาย/);
    await act('rpg-start');await act('rpg-add');await act('new-task');
    await p.fill('#task-title','ส่งต้นฉบับ');
    for(const [width,height] of [[320,568],[360,740],[430,932],[844,390],[390,844]]){
      await p.setViewportSize({width,height});
      await pick('task-date');await fits();
      await click('[data-quick="2027-01-03"]');await fits();
      assert.equal(await el('.pk-grid [aria-pressed=true]').getAttribute('data-cell'),'2027-01-03');
      assert.equal(await p.evaluate(()=>window.onNativeBack()),true);
      assert.equal(await value('#task-date'),'2026-12-27');
      assert.equal(await value('#task-title'),'ส่งต้นฉบับ');
    }
    await pick('task-date');await click('[data-turn="1"]');await cell('2027-01-01');await click('[data-apply]');
    assert.equal(await value('#task-date'),'2027-01-01');
    await pick('task-due');await click('[data-zoom]');await click('[data-zoom]');
    await click('[data-turn="1"]');await cell('2028');await cell('2028-02');await cell('2028-02-29');await click('[data-apply]');
    assert.equal(await value('#task-due'),'2028-02-29');
    await pick('task-due');await click('[data-clear]');assert.equal(await value('#task-due'),'');
    await pick('task-date');await p.keyboard.press('Escape');assert.equal(await value('#task-date'),'2027-01-01');
    await act('pick-time');await click('[data-act=preset-time][data-id="18:00"]');await act('apply-time');
    await act('save-task');
    const task=(await read()).tasks[0];assert.equal(task.time,'18:00');assert.equal(task.date,'2027-01-01');
    console.log('PASS date choices / app Back / Escape / 5 viewports / year boundary / leap day / clear / save');
    await act('nav-journal');await pick('journal-date');
    assert.equal(await el('[data-cell="2026-12-28"]').isDisabled(),true);
    assert.equal(await el('[data-turn="1"]').isDisabled(),true);
    await click('[data-quick="2026-12-26"]');await click('[data-apply]');
    assert.equal(await value('.jr-date input'),'2026-12-26');
    await click('[data-jmode=month]');await pick('journal-month');await cell('2026-11');await click('[data-apply]');
    assert.equal(await value('.jr-date input'),'2026-11');
    await pick('metric');await click('.pk-item:nth-child(2)');
    assert.equal(await el('[data-jmetric]').evaluate(n=>n.selectedIndex),1);
    await act('nav-quests');await act('rpg-add');await act('new-habit');
    await p.fill('#habit-title','เดินเล่น');await p.fill('#habit-unit','กม.');await p.fill('#habit-goal','1');
    await pick('habit-icon');await choose('เดิน / วิ่ง');await act('save-habit');
    const habit=(await read()).habits.at(-1);
    assert.equal(habit.icon,'run');
    await click('[data-act=habit-plus][data-id="'+habit.id+'"]');await pick('amount-unit');
    await choose('เมตร');assert.match(await el('#amount-presets').innerText(),/500 เมตร/);
    await p.fill('#habit-amount','1000');await act('save-amount');
    await el('.mission.rewarded').waitFor();
    assert.equal((await read()).events.at(-1).value,1);
    console.log('PASS journal daily and monthly / max date / chart / habit icon / unit conversion / reward flash');
    await p.emulateMedia({reducedMotion:'reduce'});
    await act('rpg-time');
    assert.equal(await el('#focus-clock').innerText(),'15:00');
    await p.clock.fastForward(450000);
    assert.equal(await el('#focus-clock').innerText(),'07:30');
    assert.equal(await el('#focus-clock').evaluate(n=>n.style.getPropertyValue('--left')),'0.5turn');
    await p.clock.fastForward(452000);
    await el('#focus-clock.finished').waitFor();
    await act('end-options');await act('finish-keep');await act('rpg-add');await act('new-task');await pick('task-date');
    assert.equal(await el('.pk-panel').evaluate(n=>getComputedStyle(n).animationName),'none');
    assert.equal(await el('.rewarded').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS focus ring / time expiry / reduced motion / no script errors');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
