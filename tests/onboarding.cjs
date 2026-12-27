// Use one offline mobile page. No device bridge or real user data needed.
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),assert=require('node:assert/strict');
const url=pathToFileURL(path.resolve(__dirname,'../app/src/main/assets/index.html')).href;
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined});
  try {
    const small={width:320,height:640},large={width:390,height:844};
    const p=await browser.newPage({offline:true,locale:'th-TH',timezoneId:'Asia/Bangkok',
      viewport:small,isMobile:true,hasTouch:true});
    p.setDefaultTimeout(8000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    const tap=(act,id)=>p.locator('[data-act="rpg-'+act+'"]'+(id==null?'':'[data-id="'+id+'"]')).first().tap();
    const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('pordee-demo')));
    const rows=()=>p.locator('.starter-list li').evaluateAll(a=>a.map(n=>[...n.children].map(c=>c.textContent)));
    const choose=async title=>{
      await p.locator('[data-picker=use-existing]').tap();
      await p.locator('.pk-item').filter({hasText:title}).tap();
    };
    const layout=async viewport=>{
      await p.evaluate(()=>document.fonts.ready);
      const button=await p.locator('[data-act=rpg-start]').boundingBox();
      const scroll=await p.locator('.intro-scroll').boundingBox();
      const dock=await p.locator('.starter-dock').boundingBox();
      assert.ok(button.height>=44&&button.y>=0&&button.y+button.height<=viewport.height);
      assert.ok(scroll.height>0&&scroll.y+scroll.height<=dock.y+1);
      assert.ok(await p.locator('.intro,.intro-scroll,.starter-list').evaluateAll(xs=>xs.every(x=>x.scrollWidth<=x.clientWidth+1)));
    };
    await p.clock.install({time:new Date('2026-12-28T11:30:00+07:00')});
    await p.goto(url);
    await layout(small);
    const initial=await read();
    const push=['หลัก','วิดพื้น','10 ครั้ง'],water=['เดิม','ดื่มน้ำ','6 แก้ว'];
    assert.deepEqual((await rows())[0],['หลัก','อ่านหนังสือ','15 นาที']);
    await tap('preset',1);
    assert.deepEqual(await rows(),[push,water,['เสริม','อ่านหนังสือ','15 นาที']]);
    await tap('starter-days');
    await p.locator('.intro .r-week label').first().tap();
    await p.locator('#starter').uncheck();
    assert.match(await p.locator('.starter-caption').innerText(),/วันนี้พัก · 6 วัน/);
    assert.deepEqual(await rows(),[push,water]);
    await choose('ดื่มน้ำ');
    assert.deepEqual(await rows(),[['หลักเดิม','ดื่มน้ำ','6 แก้ว']]);
    assert.equal(await p.locator('.preset-grid [aria-pressed=true]').count(),0);
    await tap('preset',1);
    assert.deepEqual(await rows(),[push,water]);
    assert.equal(await p.locator('#use-existing').inputValue(),'');
    await p.fill('#player-name','เจน');
    const keyboard={width:320,height:311};
    await p.setViewportSize(keyboard);
    await p.waitForFunction(()=>document.querySelector('#player-name').getBoundingClientRect().bottom<=
      document.querySelector('.starter-dock').getBoundingClientRect().top);
    await layout(keyboard);
    assert.ok((await p.locator('#player-name').boundingBox()).y>=0);
    await p.setViewportSize(small);
    assert.deepEqual(await read(),initial,'Preview must not write to storage');
    await tap('start');
    const saved=await read();
    assert.equal(saved.realm.name,'เจน');
    assert.deepEqual(saved.realm.schedule,[2,3,4,5,6,7]);
    assert.deepEqual(saved.habits.filter(x=>x.period==='day').map(x=>x.title),['ดื่มน้ำ','วิดพื้น']);
    assert.equal(saved.habits.find(x=>x.id===saved.realm.main).title,'วิดพื้น');

    // Returning planner users keep their own targets. A matching title alone is insufficient.
    delete saved.realm;
    const custom='ฝึกภาษา'.repeat(8)+'<b>ฝึก</b>';
    saved.habits.push({id:'pages',period:'day',title:'อ่านหนังสือ',goal:12,unit:'หน้า'},
      {id:'minutes',period:'day',title:'อ่านหนังสือ',goal:30,unit:'นาที'},
      {id:'custom',period:'day',title:custom,goal:3,unit:'บท'});
    await p.evaluate(s=>localStorage.setItem('pordee-demo',JSON.stringify(s)),saved);
    await p.setViewportSize(large);
    await p.reload();
    assert.deepEqual((await rows())[0],['หลักเดิม','อ่านหนังสือ','30 นาที']);
    assert.match(await p.locator('.preset-grid [data-id="0"]').innerText(),/30 นาที/);
    await choose('ฝึกภาษา');
    assert.deepEqual((await rows())[0],['หลักเดิม',custom,'3 บท']);
    assert.equal((await rows()).length,5);
    await layout(large);
    await tap('start');
    assert.equal((await read()).realm.main,'custom');
    assert.deepEqual((await read()).habits,saved.habits);
    assert.deepEqual(errors,[]);
    console.log('PASS onboarding preview, presets, existing goals, training days, extras, keyboard resize and Start at 320/390px');
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
