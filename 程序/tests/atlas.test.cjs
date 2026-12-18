'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const model=require('../src/domain.js'),geo=require('../src/geo.js');
const page=require('../page.cjs');
const {create}=require('../server.cjs');
const createPortal=require('../portal.cjs');

test('Google 六个公开嵌入链接与跳转坐标、模拟点位一一对应，红针居中',()=>{
  const positions=geo.positions();
  assert.deepEqual(positions.map(p=>p.id),model.sites.map(p=>p.id));
  assert.equal(new Set(positions.map(p=>geo.site(p.id).embed)).size,6);
  for(const {id,lat,lng} of positions){
    const pos=geo.site(id);
    const link=new URL(pos.external);
    assert.equal(link.origin+link.pathname,'https://www.google.com/maps/search/');
    assert.deepEqual([...link.searchParams.keys()],['api','query']);
    assert.equal(link.searchParams.get('api'),'1');
    assert.deepEqual(link.searchParams.get('query').split(',').map(Number),[lat,lng]);
    const frame=new URL(pos.embed);
    assert.equal(frame.origin+frame.pathname,'https://www.google.com/maps/embed');
    assert.deepEqual([...frame.searchParams.keys()],['pb']);
    const [,cx,cy]=frame.searchParams.get('pb').match(/!2d([^!]+)!3d([^!]+)/);
    assert.ok(Math.abs(+cx-lng)<1e-8&&Math.abs(+cy-lat)<1e-8,id);
    const encoded=frame.searchParams.get('pb').match(/!2z([^!]+)/)[1];
    const txt=Buffer.from(encoded,'base64url').toString('utf8');
    const dms=v=>{const tenths=Math.round(v*36000);return Math.floor(tenths/36000)+'°'+String(Math.floor(tenths/600)%60).padStart(2,'0')+"'"+((tenths%600)/10).toFixed(1).padStart(4,'0')+'"'};
    assert.equal(txt,dms(lat)+'N '+dms(lng)+'E');
    assert.deepEqual(Object.keys(positions[0]),['id','lat','lng']);
  }
});
test('拒绝任意地址及伪造编号，事件和手机配对参数不能写入地址',()=>{
  for(const input of ['P00','P07','P01&key=X','constructor','__proto__','javascript:alert(1)',null,undefined,['P01'],{id:'P01'}])
    assert.equal(geo.site(input),null);
  const first=geo.site('P01');
  first.embed='https://example.invalid/';assert.notEqual(geo.site('P01').embed,first.embed);
  assert.doesNotMatch(JSON.stringify(geo.positions()),/occurred|event|by|status|waiting|日志|截图|key/i);
});
test('下一待复核点按点位顺序环绕，处理完成时自动跳过，空日不误选',()=>{
  const events=model.samples(),summary=model.report(events,model.demoDay);
  assert.deepEqual(summary.sites.map(p=>p.waiting),[0,2,1,1,1,1]);
  assert.equal(geo.attention(summary.sites,'P03'),'P04');
  assert.equal(geo.attention(summary.sites,'P06'),'P02');
  assert.equal(geo.attention(summary.sites,''),'P02');
  assert.equal(geo.attention(model.report([],model.demoDay).sites,'P05'),'');
  const modified=summary.sites.map(p=>({...p,waiting:p.id==='P04'?1:0}));
  assert.equal(geo.attention(modified,'P04'),'P04');
  assert.equal(geo.attention(modified,'P05'),'P04');
});
test('三种终端初始 HTML 无外链脚本或地图框，打包后的脚本与 CSP 哈希相符',()=>{
  for(const role of ['desk','phone','preview']){
    const html=page('session-for-unittest',role);
    assert.doesNotMatch(html,/<iframe\b|<script[^>]*\bsrc=|<link[^>]+(?:preconnect|dns-prefetch|preload)/i);
    const script=html.match(/<script>([\s\S]+?)<\/script>/)[1];
    const digest=crypto.createHash('sha256').update(script).digest('base64');
    assert.ok(html.includes("script-src 'sha256-"+digest+"'"));
    assert.ok(html.includes('frame-src https://www.google.com/maps/embed http://127.0.0.1:8311;'));
    assert.doesNotThrow(()=>new vm.Script(script));
    assert.ok(script.includes("let mode='local'"));
    assert.ok(script.includes("referrerPolicy='no-referrer'"));
    assert.doesNotMatch(html,/AIza[A-Za-z0-9_-]{32,}/);
  }
});
test('多点地图独立回环服务仅由电脑端按需启用，手机、越权和无凭据请求不能启动',async()=>{
  const app=create({test:true});
  try{
    const origin='http://127.0.0.1:'+await app.listen(0);
    const getKey=async path=>(await (await fetch(origin+path)).text()).match(/data-key="([^"]+)"/)[1];
    const key=await getKey('/'), preview=await getKey('/board');
    const post=(item,token=key,host=origin)=>fetch(host+item,{method:'POST',headers:{Origin:host,'X-Demo':token,'Content-Type':'application/json'},body:'{}'});
    assert.equal((await post('/maps/start','')).status,404);
    assert.equal((await post('/maps/start',preview)).status,404);
    const {session}=await (await post('/start?ip=127.0.0.1')).json();
    const phonePage=await fetch(session.base+'?code='+session.code);
    const phoneKey=new URL(phonePage.url).searchParams.get('key');
    assert.equal((await post('/maps/start',phoneKey,new URL(session.base).origin)).status,405);
    const [a,b]=await Promise.all([post('/maps/start'),post('/maps/start')]);
    const endpoint=await a.json();
    assert.deepEqual(endpoint,await b.json());assert.notEqual(endpoint.origin,origin);
    assert.deepEqual(Object.keys(endpoint).sort(),['origin','path']);
    const {origin:host,path:route}=endpoint;
    assert.equal((await fetch(host+'/')).status,404);
    assert.equal((await fetch(host+'/api/state')).status,404);
    assert.equal((await fetch(host+route+'?x=1')).status,404);
    const response=await fetch(host+route);
    assert.equal(response.status,200);
    assert.ok(response.headers.get('content-security-policy').includes('frame-ancestors '+origin+';'));
    assert.equal(response.headers.get('referrer-policy'),'origin');
    assert.equal(response.headers.get('cache-control'),'no-store');
    const html=await response.text();
    for(const text of [key,preview,phoneKey,'E261218','DeskModel','联动数据','/api/save','/api/state','localStorage','__POSITIONS__'])assert.ok(!html.includes(text));
    assert.ok(html.includes('https://maps.googleapis.com/maps/api/js'));
    assert.match(html,/new AdvancedMarkerElement/);
    assert.doesNotThrow(()=>new vm.Script(html.match(/<script nonce="[^"]+">([\s\S]+)<\/script>/)[1]));
  }finally{app.close()}
});
test('地图服务拒绝非本机父页面，无需在线请求即可检查隔离规则',async()=>{
  const portal=createPortal({port:0});
  try{
    await assert.rejects(portal.start('https://example.invalid'));
    await assert.rejects(portal.start('http://127.0.0.1:8200/extra'));
    await assert.rejects(portal.start('http://127.0.0.1:8210?key=x'));
  }finally{portal.close()}
});
test('隔离地图协议的本地替身测试，验证六枚标记、单点选择、全部范围、错误回退和转发边界',()=>{
  const listeners={},sent=[],markers=[],panned=[],scripts=[];
  let port={postMessage:msg=>sent.push(msg)},fits=0;
  let dataLoaded;
  const parent={};
  const document={currentScript:{nonce:'fake'},getElementById:()=>({clientWidth:500}),head:{append:s=>scripts.push(s)},
    createElement:()=>({classList:{toggle(){}}})};
  const maps={
    importLibrary:async name=>name==='maps'?{Map:class {fitBounds(){fits++}panTo(loc){panned.push(loc)}addListener(){}}}:
      {AdvancedMarkerElement:class{constructor(opts){this.opts=opts;markers.push(this)}append(el){this.label=el}addEventListener(kind,cb){this[kind]=cb}}},
    LatLngBounds:class{extend(){}},event:{addListenerOnce:(map,e,fn)=>{if(e==='tilesloaded')dataLoaded=fn}},
    MapTypeControlStyle:{HORIZONTAL_BAR:1}
  };
  const env={document,parent,deskOrigin:'http://127.0.0.1:8310',URL,URLSearchParams,google:{maps},
    window:{addEventListener:(k,f)=>listeners[k]=f,removeEventListener(){}},ResizeObserver:class{observe(){}}};
  const file=fs.readFileSync(path.join(__dirname,'..','src','portal.js'),'utf8').replace('__POSITIONS__',JSON.stringify(geo.positions()));
  vm.runInNewContext(file,env);
  const event=()=>({source:parent,origin:env.deskOrigin,data:{action:'init',key:'for-local-test-only-00000000',mapId:'DEMO_MAP_ID'},ports:[port]});
  listeners.message({...event(),origin:'http://example.invalid'});assert.equal(scripts.length,0);
  listeners.message(event());listeners.message(event());assert.equal(scripts.length,1);
  assert.equal(new URL(scripts[0].src).origin,'https://maps.googleapis.com');
  return env.window.startMap().then(()=>{
    assert.equal(markers.length,6);assert.equal(sent.length,0);
    dataLoaded();assert.equal(sent[0].action,'ready');
    assert.equal(fits,1);port.onmessage({data:{action:'fit'}});assert.equal(fits,2);
    port.onmessage({data:{action:'select',id:'P04'}});assert.equal(panned[0].lat,geo.site('P04').lat);
    port.onmessage({data:{action:'select',id:'P09'}});assert.equal(panned.length,1);
    markers[5]['gmp-click']();assert.equal(sent.at(-1).id,'P06');
    env.window.gm_authFailure();assert.equal(sent.at(-1).action,'error');
    assert.deepEqual(JSON.parse(JSON.stringify(sent)),[{action:'ready'},{action:'pick',id:'P06'},{action:'error'}]);
  });
});
