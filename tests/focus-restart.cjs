'use strict';
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const url=pathToFileURL(path.resolve(__dirname,'../app/src/main/assets/index.html')).href;
const t0=Date.parse('2026-12-28T08:00:00+07:00');
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined});
  try{
    const p=await browser.newPage({viewport:{width:360,height:780},offline:true,locale:'th-TH',timezoneId:'Asia/Bangkok'});
    p.setDefaultTimeout(6500);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('pordee-demo')));
    const load=async data=>{
      await p.evaluate(s=>localStorage.setItem('pordee-demo',JSON.stringify(s)),data);
      await p.reload();
    };
    const button=(act,id)=>p.locator('[data-act="'+act+'"]'+(id==null?'':'[data-id="'+id+'"]')+':visible').first();
    const tap=(act,id)=>button(act,id).click();
    const timer=async(title,time)=>{
      assert.equal(await p.locator('.focus-title').innerText(),title);
      assert.equal(await p.locator('#focus-clock').innerText(),time);
    };
    const times=async()=> (await read()).events.filter(e=>e.type==='focus').map(e=>e.value);
    await p.clock.setFixedTime(t0);
    await p.goto(url);
    await tap('rpg-preset',3);await tap('rpg-start');
    await tap('rpg-add');await tap('rpg-template',4);await tap('rpg-create-template',4);
    const [work,meditate]=await p.locator('[data-act="rpg-time"]').evaluateAll(ls=>ls.map(x=>x.dataset.id));
    assert.ok(work&&meditate);
    await tap('rpg-time',work);await timer('ทำงานแบบโฟกัส','25:00');
    assert.match(await p.locator('#focus-status').innerText(),/วางมือถือ/);
    const initial=await read();
    await tap('close');
    await p.clock.setFixedTime(t0+3000);
    await tap('rpg-time',meditate);
    await timer('ทำงานแบบโฟกัส','24:57');
    assert.deepEqual((await read()).focus,initial.focus);
    assert.deepEqual(await times(),[]);
    await tap('close');

    const next=t0+25*60000+5000;
    await p.clock.setFixedTime(next);
    await p.reload();
    const expired=await read();
    assert.equal(expired.focus.recorded,true);
    assert.deepEqual(await times(),[1500]);
    assert.match(await p.locator('.r-focusing').innerText(),/ดูผลรอบล่าสุด/);
    await tap('focus');await timer('ทำงานแบบโฟกัส','00:00');
    assert.equal(await p.locator('#focus-status').innerText(),'ครบเวลาที่ตั้งไว้แล้ว');
    await tap('close');
    await tap('rpg-time',meditate);
    await timer('ฝึกสมาธิ','05:00');
    assert.equal((await read()).focus.taskId,meditate);
    assert.deepEqual(await times(),[1500]);
    await p.clock.setFixedTime(next+300000);
    await p.reload();
    await tap('focus');await tap('end-options');await tap('finish-keep');
    assert.equal((await read()).focus,null);
    assert.deepEqual(await times(),[1500,300]);
    console.log('PASS active timer protected, expired timer replaced, both sessions recorded once');

    await load(expired);
    await tap('nav-today');
    await tap('focus');await timer('ทำงานแบบโฟกัส','00:00');
    await tap('extend');await timer('ทำงานแบบโฟกัส','05:00');
    assert.deepEqual(await times(),[1500]);
    assert.equal((await read()).focus.start,next+300000);
    await load(expired);
    await tap('nav-today');await tap('duration');await tap('close');
    assert.deepEqual((await read()).focus,expired.focus);
    await tap('duration');await tap('set-minutes',15);await tap('start-custom');
    await timer('โฟกัสอิสระ','15:00');
    assert.deepEqual(await times(),[1500]);
    console.log('PASS previous result, +5, cancelled duration, explicit new planner timer');

    // Old save from a shorter session on a quest that is not yet complete.
    initial.focus.end=t0+600000;
    await load(initial);
    await tap('rpg-time',work);
    await timer('ทำงานแบบโฟกัส','15:00');
    assert.deepEqual(await times(),[600]);
    console.log('PASS unrecorded old session on the same quest starts the remaining minutes');

    const previous=await read();
    await tap('close');await tap('nav-rules');await tap('break-settings');
    const help=await p.locator('#modal').innerText();
    assert.match(help,/นอกรอบโฟกัส.*ใช้เวลาพักร่วมกัน/);
    assert.match(help,/พักได้เฉพาะแอปที่เปิด.*ตัวจับเวลาโฟกัสยังเดินต่อ/);
    await tap('set-minutes',15);await tap('save-break');
    const settings=await read();
    assert.equal(settings.rules.breakMinutes,15);
    assert.deepEqual(settings.focus,previous.focus);
    assert.deepEqual(settings.events,previous.events);
    console.log('PASS break settings explain both modes without changing focus or history');

    // Exercise the same onNativeResume route that handles widget and notification taps.
    // This test fakes only the JS bridge, not Android alarms or launcher interactions.
    expired.tasks.push({id:'sample-task',title:'อ่านบทที่ 1',date:'2026-12-28',time:'',done:false,note:''});
    expired.rules.apps={'example.video':{name:'Video',mode:'focus'}};
    await p.addInitScript(s=>{
      window.starts=[];
      window.Native={
        guardEnabled:()=>true,
        getState:()=>JSON.stringify(s),
        put:(key,json)=>{s[key]=JSON.parse(json)},
        takeRoute:()=>{const r=window.route||'';window.route='';return r},
        startFocus:(taskId,title,minutes)=>{
          window.starts.push([taskId,title,minutes]);
          s.focus={taskId,title,start:Date.now(),end:Date.now()+minutes*60000};
        }
      };
    },expired);
    const route=ref=>p.evaluate(value=>{window.route=value;window.onNativeResume()},ref);
    await p.reload();
    await route('widget-item:'+meditate);
    await timer('ฝึกสมาธิ','05:00');
    assert.equal(await p.locator('#focus-status').innerText(),'เวลาพักดูยังนับเป็นเวลาโฟกัส');
    await route('start:sample-task');
    await timer('ฝึกสมาธิ','05:00');
    assert.deepEqual(await p.evaluate(()=>window.starts),[[meditate,'ฝึกสมาธิ',5]]);
    await p.reload();
    await route('start:sample-task');
    await timer('อ่านบทที่ 1','25:00');
    await route('widget-item:'+meditate);
    await timer('อ่านบทที่ 1','25:00');
    assert.deepEqual(await p.evaluate(()=>window.starts),[['sample-task','อ่านบทที่ 1',25]]);
    assert.deepEqual(errors,[]);
    console.log('PASS simulated widget and notification routes accept expired rounds, keep running ones');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
