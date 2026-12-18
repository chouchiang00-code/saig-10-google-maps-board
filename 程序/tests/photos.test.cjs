'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const {manifest}=require('../photos.cjs'), {create}=require('../server.cjs');
const model=require('../src/domain.js');
const sum=b=>crypto.createHash('sha256').update(b).digest('hex');
test('六个点位覆盖 14 张不同实景，逐一核实 JPEG、哈希、作者、日期和授权链接',()=>{
  const assets=path.join(__dirname,'../assets');
  const credits=fs.readFileSync(path.join(assets,'照片来源与许可.md'),'utf8');
  assert.equal(manifest.length,14);
  for(const field of ['id','sha256','source'])assert.equal(new Set(manifest.map(x=>x[field])).size,manifest.length);
  for(const site of model.sites)assert.ok(manifest.filter(p=>p.id.startsWith(site.id+'-')).length>=2);
  for(const p of manifest){
    assert.match(p.id,/^P0[1-6]-[a-c]$/);
    assert.ok(p.author&&p.name&&p.alt&&p.work);
    assert.match(p.date,/^\d{4}-\d{2}-\d{2}$/);
    assert.ok(p.width>=500&&p.height>=360);
    assert.match(p.source,/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    assert.match(p.preview,/^https:\/\/(?:thumb|upload)\.wikimedia\.org\/wikipedia\/commons\//);
    assert.match(p.licenseUrl,/^https:\/\/creativecommons\.org\/(?:licenses\/by(?:-sa)?\/[234]\.0|publicdomain\/zero\/1\.0)\/$/);
    for(const k of ['author','name','license','source','licenseUrl','date'])assert(credits.includes(p[k]));
    const data=fs.readFileSync(path.join(assets,'photos',p.id+'.jpg'));
    assert.equal(data.toString('hex',0,2),'ffd8');
    assert.equal(sum(data),p.sha256);
  }
});
test('本机照片服务仅响应清单内文件，内容校验与缓存正确，拒绝拼接查询及非图片',async()=>{
  const app=create({test:true});
  try{
    const origin='http://127.0.0.1:'+await app.listen(0);
    for(const photo of manifest){
      const url=origin+'/photos/'+photo.id+'.jpg';
      const response=await fetch(url);
      assert.equal(response.status,200);
      assert.equal(response.headers.get('content-type'),'image/jpeg');
      assert.equal(response.headers.get('cross-origin-resource-policy'),'same-origin');
      assert.equal(sum(Buffer.from(await response.arrayBuffer())),photo.sha256);
      assert.equal((await fetch(url,{headers:{'if-none-match':response.headers.get('etag')}})).status,304);
    }
    for(const name of ['missing.jpg','P01-a.jpg?extra=1','photos.json','P01-a.jpeg','other.png','%2Ftest.jpg','%2e%2e%2fsource']){
      assert.equal((await fetch(origin+'/photos/'+name)).status,404);
    }
    assert.equal((await fetch(origin+'/photos/P01-a.jpg',{method:'POST'})).status,404);
  }finally{app.close()}
});
test('单机 HTML 已内嵌全部 JPEG，脚本哈希一致，可独立重建',()=>{
  const root=path.resolve(__dirname,'..');
  const file=fs.readFileSync(path.join(root,'../02_单机离线看板.html'),'utf8').replace(/\r\n?/g,'\n');
  assert.ok(file.includes("connect-src 'none'"));
  const script=file.match(/<script>([\s\S]*?)<\/script>/)[1];
  const digest=crypto.createHash('sha256').update(script).digest('base64');
  assert.ok(file.includes("script-src 'sha256-"+digest+"'"));
  const data=JSON.parse(script.match(/const inline=(\{".*?\});\n/)[1]);
  for(const photo of manifest)assert.equal(sum(Buffer.from(data[photo.id],'base64')),photo.sha256);
  cp.execFileSync(process.execPath,[path.join(root,'pack-photos.cjs'),'--check'],{windowsHide:true});
});
test('配对窗口内手机读取相同的本地照片，结束配对后端口失效',async()=>{
 const board=create({test:true});
 try{
   const base='http://127.0.0.1:'+await board.listen(0);
   const key=(await fetch(base).then(r=>r.text())).match(/data-key="([^"]+)"/)[1];
   const post=endpoint=>fetch(base+endpoint,{method:'POST',headers:{'Origin':base,'X-Demo':key,'Content-Type':'application/json'},body:'{}'});
   const {session}=await (await post('/start?ip=127.0.0.1')).json();
   const phone=await fetch(session.base+'?code='+session.code);
   assert.equal(phone.status,200);
   const req=session.base+'photos/'+manifest[0].id+'.jpg';
   assert.equal(sum(Buffer.from(await(await fetch(req)).arrayBuffer())),manifest[0].sha256);
   assert.equal((await fetch(session.base+'photos/unknown.jpg')).status,404);
   assert.equal((await post('/stop')).status,200);
   await assert.rejects(fetch(req));
 }finally{board.close()}
});
