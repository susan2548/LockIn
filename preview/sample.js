/* Standalone browser preview only. One isolated save per scenario. */
(function(){
  const S=window.Shadow,scene=window.frameElement.dataset.scene;
  const d=S.local(new Date());
  const key=window.previewKey='lockin-shadow-demo-v22:'+scene+':'+d;
  if (scene==='new' || localStorage.getItem(key))return;
  const final=scene==='final',rank=final?4:S.ranks.indexOf(scene);
  const lengths=[1,6,14,28,48,70],days=final?53:lengths[rank];
  const first=S.shift(d,-days);
  const g=S.create('ผู้พิทักษ์ไร้นาม','read',[1,2,3,4,5,6,7],first);
  const state={realm:g,focus:null,rules:{apps:{},breakMinutes:5,dailyTime:'22:30'},tasks:[],events:[],
    habits:[
      {id:'read',period:'day',title:'อ่านหนังสือ',unit:'นาที',icon:'read',goal:25,time:''},
      {id:'push',period:'day',title:'วิดพื้น',unit:'ครั้ง',icon:'exercise',goal:20,time:''},
      {id:'water',period:'day',title:'ดื่มน้ำ',unit:'แก้ว',icon:'water',goal:6,time:''}
    ]};
  function log(day,amounts){
    state.habits.forEach((x,i)=>{
      const at=new Date(day+'T00:00:00').getTime()+i;
      state.events.push({day,at,type:'habit',value:amounts[i],unit:x.unit,icon:x.icon,id:x.id,title:x.title});
    });
  }
  for(let i=0;i<days;i++){
    const day=S.shift(first,i);
    const b=S.bosses[g.rank];
    const open=g.rank<rank && i===lengths[g.rank+1]-Math.ceil(b.hp/100);
    if(open || (final && i===days-4)){
      g.trial={stage:'fight',start:day,hp:b.hp,used:0,turns:[],id:'preview-'+g.rank};
    }
    if(days-i!==13)log(day,[25,20,6]);
    const run=S.sync(state,day);
    if(run.trial?.stage==='final'){
      g.trial.pick=0;
      S.finish(g,run.index,'แบ่งเวลาอ่าน ปิดการแจ้งเตือน และสรุปเนื้อหาหลังอ่าน');
    }
  }
  g.outfit={aura:rank,frame:rank,companion:rank};
  log(d,[final?25:20,10,6]);
  S.sync(state,d);
  localStorage.setItem(key,JSON.stringify(state));
})();
