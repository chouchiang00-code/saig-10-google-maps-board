'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {create}=require('../server.cjs'),M=require('../src/domain.js');
async function launch(opts={}){
 const app=create({test:true,...opts});
 const origin='http://127.0.0.1:'+await app.listen(0);
 const source=await fetch(origin).then(r=>r.text());
 const key=source.match(/data-key="([^"]+)"/)[1];
 const call=(url,payload,token=key,host=origin)=>fetch(host+url,{
  method:payload===undefined?'GET':'POST',
  headers:{'x-demo':token,'Content-Type':'application/json','Origin':host},
  body:JSON.stringify(payload)
 });
 async function pair(){
  const data=await call('/start?ip=127.0.0.1',{}).then(r=>r.json());
  const {base,code}=data.session;
  const page=await fetch(base+'?code='+code);assert.equal(page.status,200);
  const token=new URL(page.url).searchParams.get('key');assert.ok(token);
  return (url,payload)=>call(url,payload,token,new URL(base).origin);
 }
 return {close:app.close,call,pair};
}
test('电脑手机并发复核只成功一次，重启后保留，手机仅可访问当前工作区',async()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'saig10-link-')),storeFile=path.join(folder,'records.json');
 let app=await launch({storeFile});
 try{
  const phone=await app.pair(),pc=app.call;
  assert.equal((await phone('/status')).status,404);
  assert.equal((await phone('/api/save',{kind:'new',spaceId:1,payload:'empty'})).status,409);
  assert.equal((await pc('/api/state',undefined,'invalid')).status,404);
  const event={id:'E261218-012',to:'confirmed',by:'D05',reason:M.actions.confirmed.reasons[0]};
  const review={spaceId:1,kind:'review',payload:event};
  const results=await Promise.all([phone('/api/save',review),pc('/api/save',review)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  const next=await phone('/api/save',{...review,payload:{...event,by:'D06',to:'resolved',reason:M.actions.resolved.reasons[0],result:M.outcomes[0]}});
  assert.equal(next.status,200);
  assert.equal((await pc('/api/save',{kind:'new',spaceId:1,payload:'empty'})).status,200);
  const now=await phone('/api/state').then(r=>r.json());
  assert.equal(now.active,2);assert.equal(now.spaces.length,1);assert.equal(now.spaces[0].events.length,0);
  assert.equal((await phone('/api/save',review)).status,409);
  app.close();app=await launch({storeFile});
  const db=await app.call('/api/state').then(r=>r.json());
  assert.equal(db.active,2);assert.equal(db.spaces.length,2);
  const w=db.spaces[0],e=w.events.find(e=>e.id===event.id);
  assert.equal(M.status(e),'resolved');assert.deepEqual(e.logs.map(l=>l.by),['D05','D06']);
  assert.deepEqual(M.report(w.events,'2026-12-18').totals,{all:12,waiting:5,confirmed:2,false:2,resolved:3});
 }finally{app.close();if(fs.existsSync(storeFile))fs.unlinkSync(storeFile);fs.rmdirSync(folder)}
});
test('联动过期后回收手机入口，电脑继续使用',async()=>{
 const app=await launch({ttl:450});
 try{
  const phone=await app.pair();
  assert.equal((await phone('/api/state')).status,200);
  await new Promise(r=>setTimeout(r,570));
  assert.equal((await app.call('/status').then(r=>r.json())).session,null);
  await assert.rejects(phone('/api/state'));
  assert.equal((await app.call('/api/state')).status,200);
 }finally{app.close()}
});
