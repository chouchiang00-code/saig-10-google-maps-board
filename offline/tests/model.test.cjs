'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const M=require('../src/domain.js');
const draft={point:'P04',type:'05',variant:0,by:'D03',occurred:'2026-12-12T23:59:59'};
const base=M.parse('2026-12-13T00:03:22');
const review=(to,index=0)=>({to,reason:M.actions[to].reasons[index],result:to==='resolved'?M.outcomes[index]:'',by:'D06'});
const make=()=>M.create([],draft,base);
test('演示日包括九类、六点和四个状态，分项相符',()=>{
  const events=M.samples(), rep=M.report(events,M.demoDay);
  assert.equal(events.length,16);
  assert.deepEqual(rep.totals,{all:12,waiting:6,confirmed:2,false:2,resolved:2});
  assert.ok(rep.topics.every(t=>t.all>=1));assert.ok(rep.sites.every(t=>t.all>=1));
  for(const key in rep.totals) for(const dataset of [rep.sites,rep.topics])
    assert.equal(dataset.reduce((sum,item)=>sum+item[key],0),rep.totals[key]);
  assert.equal(new Set(events.map(x=>x.id)).size,events.length);
  assert.equal(M.rows(events,M.demoDay,{point:'P03'}).length,3);
});
test('北京时间跨日边界、闰日和格式均严格校验',()=>{
  assert.equal(M.localDate(Date.parse('2026-12-17T16:00:00Z')),'2026-12-18');
  assert.equal(M.localDate(Date.parse('2026-12-17T15:59:59.999Z')),'2026-12-17');
  assert.ok(M.validTime('2024-02-29T23:59:59'));
  for(const time of ['2025-02-29T20:00:00','2026-04-31T05:33:00','2026-12-15T24:00:00','2026-12-15T19:61:00','']) assert.ok(!M.validTime(time));
  assert.throws(()=>M.create([],draft,base-99999999),/不能晚/);
});
test('非法点位、类型、场景和匿名代号均拒绝且不写入',()=>{
  const events=[];
  for(const bad of [{point:'P30'},{type:'00'},{variant:9},{variant:'0'},{by:'外部文本'},{by:'D23'},{occurred:'2026-09-32T01:00:00'}]) {
    assert.throws(()=>M.create(events,{...draft,...bad},base));
    assert.equal(events.length,0);
  }
});
test('状态机拦截跳步、重复提交、非法来源和回拨时钟',()=>{
  const e=make();
  for(const bad of [review('resolved'),{...review('confirmed'),to:'toString'},{...review('false'),reason:''},{...review('false'),result:'额外字段'},{...review('confirmed'),by:'D13'}]) {
    assert.throws(()=>M.move(e,bad,base+100));assert.equal(e.logs.length,0);
  }
  M.move(e,review('confirmed'),base+100);
  for(const bad of [review('confirmed'),review('false'),{...review('resolved'),result:''}]) {
    assert.throws(()=>M.move(e,bad,base+200));assert.equal(e.logs.length,1);
  }
  assert.throws(()=>M.move(e,review('resolved'),base+50),/本机时间/);
  M.move(e,review('resolved'),base+300);
  for(const to of Object.keys(M.actions)) assert.throws(()=>M.move(e,review(to),base+400));
  assert.deepEqual(e.logs.map(l=>[l.from,l.to,l.by]),[['waiting','confirmed','D06'],['confirmed','resolved','D06']]);
  assert.equal(e.logs[1].result,M.outcomes[0]);
  assert.equal(M.status(e),'resolved');
});
test('同点两条不同场景，三次人工操作，跨日按发生日归档',()=>{
  const events=[], a=M.create(events,draft,base), b=M.create(events,{...draft,type:'08'},base);
  assert.notEqual(a.id,b.id);
  M.move(a,review('false',2),base+500);
  for(const to of Object.keys(M.actions)) assert.throws(()=>M.move(a,review(to),base+700));
  M.move(b,review('confirmed',1),base+900);
  M.move(b,review('resolved',1),base+1900);
  assert.equal(a.logs.length+b.logs.length,3);
  assert.deepEqual(M.report([...events,a,b],'2026-12-12').totals,{all:2,waiting:0,confirmed:0,false:1,resolved:1});
  assert.deepEqual(M.report(events,'2026-12-13').totals,{all:0,waiting:0,confirmed:0,false:0,resolved:0});
});
test('打乱顺序与重载后筛选仍按唯一编号定位',()=>{
  const events=JSON.parse(JSON.stringify(M.samples())).reverse();
  const first=M.rows(events,M.demoDay,{point:'P02',type:'07',status:'waiting'});
  assert.deepEqual(first.map(e=>e.id),['E261218-011']);
  assert.equal(M.rows(events,M.demoDay,{point:'P02',type:'04'}).length,0);
  assert.equal(M.rows(events,M.demoDay,{},true)[0].id,'E261218-001');
  assert.equal(M.rows(events,M.demoDay).at(-1).id,'E261218-001');
});
test('新建样例和空白工作区互不覆盖',()=>{
  const a=M.workspace('demo',1), b=M.workspace('demo',2), c=M.workspace('empty',3);
  M.move(a.events.at(-1),review('false'),M.parse('2026-12-18T10:20:00'));
  assert.equal(M.status(b.events.at(-1)),'waiting');
  assert.equal(c.events.length,0);
  assert.throws(()=>M.workspace('xx',4));
});
test('连续 1000 条同秒输入均分配唯一编号，稳定排序和统计',()=>{
  const events=[];
  for(let i=0;i<1000;i++){
    const e=M.create(events,{...draft,type:M.topics[i%9].id,point:M.sites[i%6].id},base);
    if(i%4===1) M.move(e,review('false'),base+1);
    if(i%4>=2) M.move(e,review('confirmed'),base+2);
    if(i%4===3) M.move(e,review('resolved'),base+3);
  }
  const result=M.report(events.reverse(),'2026-12-12');
  assert.equal(result.data[0].id,'E261212-1000');
  assert.deepEqual(result.totals,{all:1000,waiting:250,confirmed:250,false:250,resolved:250});
});
test('两小时区间含起点不含终点，跨日不混算，回查逐条一致',()=>{
  const events=[];
  for(let h=0;h<24;h++)for(const mmss of ['00:00','59:59']){
    const occurred='2026-12-12T'+String(h).padStart(2,'0')+':'+mmss;
    const e=M.create(events,{...draft,occurred},base);
    if(mmss==='59:59') M.move(e,review('confirmed'),base+1000);
  }
  M.create(events,{...draft,occurred:'2026-12-13T00:00:00'},base);
  const report=M.report(events,'2026-12-12');
  assert.equal(report.slots.length,12);
  assert.equal(report.slots.at(-1).name,'22:00–24:00');
  for(const slot of report.slots){
    assert.deepEqual([slot.all,slot.waiting,slot.confirmed],[4,2,2]);
    const rows=M.rows(events,'2026-12-12',{slot:slot.id,status:'confirmed'});
    assert.deepEqual(rows.map(r=>Number(r.occurred.slice(11,13))),[Number(slot.id)+1,Number(slot.id)]);
  }
  assert.equal(M.report(events,'2026-12-13').slots[0].all,1);
});
const imports=()=>({format:M.HINTS,events:Array.from({length:10},(_,i)=>({
  point:'P0'+(i%6+1),type:'0'+(i%9+1),variant:i%3,
  occurred:i===9?'2026-12-13T00:00:00':'2026-12-12T'+String(i*2).padStart(2,'0')+':12:08'
}))});
test('九类加一条跨日提示，人工处理后日报按发生日得 9/4/0/2/3',()=>{
  const packet=imports();
  const space=M.packetWorkspace('\uFEFF'+JSON.stringify(packet),'D04',7,base);
  assert.equal(space.date,'2026-12-13');
  assert.ok(space.events.every(e=>M.status(e)==='waiting'&&e.created.by==='D04'));
  space.events.forEach((e,i)=>{
    if(i<2) M.move(e,review('false'),base+1000);
    if(i>=2&&i<5) {
      M.move(e,review('confirmed'),base+2000);M.move(e,review('resolved'),base+3000);
    }
  });
  const rep=M.report(space.events,'2026-12-12');
  assert.deepEqual(rep.totals,{all:9,waiting:4,confirmed:0,false:2,resolved:3});
  assert.equal(rep.topics.filter(t=>t.all===1).length,9);
  assert.equal(rep.data.reduce((n,e)=>n+e.logs.length,0),8);
  assert.deepEqual(M.report(space.events,'2026-12-13').totals,{all:1,waiting:1,confirmed:0,false:0,resolved:0});
});
test('导入仅接纳匿名选项。非法字段、状态、时间和空文件均拒绝',()=>{
  for(const shape of [{result:'已处置'},{text:'额外字段'},{logs:[]},{name:'无名'},{picture:'picture'},{point:'P00'},
    {type:['01']},{variant:-1},{variant:0.2},{occurred:'2031-01-01T00:00:00'},{occurred:'2026-11-31T12:09:22'}]) {
    const p=imports();Object.assign(p.events[4],shape);
    assert.throws(()=>M.readPacket(JSON.stringify(p),'D01',base),/第 5 条记录/);
  }
  for(const t of [null,'','{}','nil',[],JSON.stringify({...imports(),events:[]}),JSON.stringify({...imports(),format:'other'}),JSON.stringify({...imports(),other:false}),"a".repeat(M.MAX_BYTES+1)])
    assert.throws(()=>M.readPacket(t,'D01',base));
  assert.throws(()=>M.readPacket(JSON.stringify(imports()),'D11',base));
  const tooMany={...imports(),events:Array(1001).fill(imports().events[0])};
  assert.throws(()=>M.readPacket(JSON.stringify(tooMany),'D01',base),/1000/);
});
test('合法备份回放历史，建立独立复本，不接受断链、重复、篡改字段或非法时序',()=>{
  const events=[];
  for(const to of ['false','confirmed','resolved']){
    const e=M.create(events,draft,base);
    M.move(e,review(to==='false'?'false':'confirmed'),base+1000);
    if(to==='resolved') M.move(e,review('resolved'),base+2000);
  }
  const raw=M.backup(events);
  const copy=M.packetWorkspace(raw,'D08',11,base+3000);
  assert.equal(copy.kind,'archive');
  assert.deepEqual(copy.events,events);
  assert.notStrictEqual(copy.events,events);
  for(const mutate of [
    e=>e.id='E261212-099',e=>e.created.by='D10',e=>e.created.at='2026-12-12T01:11:11.002',
    e=>e.logs.reverse(),e=>e.logs.push(e.logs[0]),e=>e.logs[1].from='waiting',e=>e.logs[0].to=['confirmed'],
    e=>e.logs[0].at='2026-12-15T00:00:00.000',e=>e.logs[1].at=e.created.at,e=>e.logs[1].result='',
    e=>e.logs[0].comment='其他',e=>e.logs[1].reason='其他',e=>e.created.at=22,
    e=>e.logs[0].at='2026-12-13T00:03:23',e=>e.logs[1].at='2026-12-13T00:03:24.8888'
  ]){
    const packet=JSON.parse(raw);mutate(packet.events[2]);
    assert.throws(()=>M.readPacket(JSON.stringify(packet),'D01',base+3000),/第 3 条记录/);
  }
});

