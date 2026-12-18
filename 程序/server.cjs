'use strict';
// 平安街区 · 电脑手机联动，仅限私有网络模拟演示。
const http=require('node:http'),os=require('node:os'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {spawn}=require('node:child_process');
const QRCode=require('./qr'),levels=require('./qr/QRErrorCorrectLevel');
const ROOT=path.dirname(__dirname);
const page=require('./page.cjs');
const photos=require('./photos.cjs');
const repository=require('./state.cjs');
const createMapsPortal=require('./portal.cjs');
const preview=fs.readFileSync(path.join(__dirname,'preview.html'),'utf8');
const random=()=>crypto.randomBytes(18).toString('base64url');
const privateV4=ip=>/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(ip)&&ip.split('.').length===4&&ip.split('.').every(v=>/^\d+$/.test(v)&&Number(v)<256);
const four=ip=>ip.split('.').reduce((n,v)=>(n<<8)|Number(v),0);
const sameNetwork=(nic,peer)=>privateV4(peer)&&((four(nic.ip)^four(peer))&four(nic.mask))===0;
function interfaces(){
 const list=[];
 for(const [name,entries] of Object.entries(os.networkInterfaces()))for(const it of entries||[]){
  if(it.internal||it.family!=='IPv4'||!privateV4(it.address)||!it.netmask)continue;
  const virtual=/VirtualBox|VMware|vEthernet|Hyper-V|Tunnel|Tailscale|VPN|Loopback|Docker|蓝牙|Bluetooth|WSL|ZeroTier|Wintun|隧道/i.test(name);
  const wifi=/wi[ -]?fi|WLAN|无线|本地连接\*/i.test(name);
  if(!list.some(r=>r.ip===it.address))list.push({name,ip:it.address,mask:it.netmask,weight:virtual?3:wifi?0:1});
 }
 return list.sort((a,b)=>a.weight-b.weight);
}
function qrSvg(text){
 const qr=new QRCode(-1,levels.Q);
 qr.addData(text);qr.make();
 const s=qr.getModuleCount(),n=s+8,parts=[];
 for(let y=0;y<s;y++)for(let x=0;x<s;x++)if(qr.isDark(y,x))parts.push('M'+(x+4)+' '+(y+4)+'h1v1h-1z');
 return `<svg width="${n*10}" height="${n*10}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="${parts.join('')}" fill="#081630"/></svg>`;
}
const common={'Cache-Control':'no-store, max-age=0','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow, noarchive'};
function send(res,code,body,type='text/html; charset=utf-8',extra={}){
 if(Buffer.isBuffer(body))res.setHeader('Content-Length',body.length);
 res.writeHead(code,{...common,'Content-Type':type,...extra});res.end(body);
}
const reply=(res,code,val)=>send(res,code,JSON.stringify(val),'application/json; charset=utf-8');
const notFound=res=>send(res,404,'页面不存在。请扫描电脑当前显示的二维码。','text/plain; charset=utf-8');
function keypad(message=''){
 return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>平安街区 · 手机演示</title>
 <style>*{box-sizing:border-box}body{margin:0;padding:12vh 6vw;background:#f2f5fa;color:#112345;font:16px/1.7 system-ui,sans-serif}main{margin:auto;max-width:430px;background:#fff;border:1px solid #d8e2f0;padding:28px;border-radius:20px}small{color:#2454bc;font-weight:650}h1{margin:8px 0 4px;font-size:25px}p{font-size:14px;color:#536687}input,button{padding:14px;width:100%;border-radius:10px;border:1px solid #b8cae3;font:inherit}input{font-size:24px;letter-spacing:6px;text-align:center}button{margin-top:14px;background:#2458c5;color:white;border:none}strong{color:#a34517;font-size:14px}</style>
 <main><small>平安街区　/　模拟演示</small><h1>输入电脑上的演示码</h1><p>仅供导师席使用。查看电脑二维码下方的 6 位数字。</p>${message?'<strong>'+message+'</strong>':''}<form action="/" method="get"><input aria-label="演示码" name="code" inputmode="numeric" autocomplete="off" pattern="[0-9]{6}" maxlength="6" placeholder="000000" required><button>打开手机看板</button></form><p>仅展示模拟提示。两端共用电脑上的模拟记录。</p></main></html>`;
}
function bind(server,ip,port,fallback=true){
 return new Promise((resolve,reject)=>{
  function start(p){server.once('error',err);server.listen(p,ip);}
  function done(){server.removeListener('error',err);resolve(server.address().port)}
  function err(e){if(e.code==='EADDRINUSE'&&port&&fallback){port=0;start(0)}else{server.removeListener('listening',done);reject(e)}}
  server.once('listening',done);start(port);
 });
}
function close(server){if(!server)return;server.close();server.closeAllConnections?.();}
function create({test=false,ttl=20*60*1000,storeFile=test?null:path.join(ROOT,"联动数据","records.json")}={}){
 // Test mode uses loopback exclusively. Production selection comes only from current OS private addresses.
 const available=()=>test?[{ip:'127.0.0.1',name:'本机验证',mask:'255.0.0.0',weight:0}]:interfaces();
 const data=repository(storeFile),previewKey=random();
 const maps=createMapsPortal({port:test?0:8311});
 const csrf=random();let session=null,starting=false,rev=0;
 function stop(){rev++;const current=session;session=null;if(current){clearTimeout(current.timer);close(current.server);}}
 function active(){if(session&&Date.now()>=session.expiry)stop();return session;}
 function linkStatus(){
  const s=active();return !s?'idle':Date.now()-(s.seen||0)<6000?'live':'waiting';
 }
 async function api(req,res,token,remote){
  if(req.headers['x-demo']!==token)return notFound(res);
  const phone=!!remote;
  if(remote&&remote!==true)remote.seen=Date.now();
  if(req.method==='GET'){
   if(req.url==='/api/state')return reply(res,200,data.snapshot(phone));
   if(req.url==='/api/watch')return reply(res,200,{rev:data.rev,link:phone?'live':linkStatus()});
   return notFound(res);
  }
  if(req.method!=='POST'||req.url!=='/api/save'||req.headers.origin!=='http://'+req.headers.host||
    req.headers['content-type']!=='application/json')return notFound(res);
  try{
   let body='';req.setEncoding('utf8');
   for await(const chunk of req){body+=chunk;if(body.length>4096)return reply(res,413,{error:'提交内容过长。'});}
   if(remote&&remote!==true&&active()!==remote)return notFound(res);
   let change;
   try{change=JSON.parse(body)}catch{return reply(res,400,{error:'请求格式有误。'})}
   if(!change||typeof change!=='object')return notFound(res);
   return reply(res,200,data.commit(change,phone));
  }catch(e){return reply(res,409,{error:e.message||'提交未完成，请重新核对。'});}
 }
 function status(){
  const s=active();
  return {network:available().map(({ip,name,weight})=>({ip,name,virtual:weight>1})),session:s?{ip:s.nic.ip,expires:s.expiry,base:s.base,code:s.locked?'':s.pin,linked:linkStatus()==='live',delivered:s.delivered,gen:s.gen}:null,now:Date.now()};
 }
 async function start(nic){
  const gen=++rev;
  const s={nic,gen,key:random(),pin:String(crypto.randomInt(100000,1000000)),attempts:0,locked:false,delivered:false};
  const server=s.server=http.createServer((req,res)=>{
   const peer=req.socket.remoteAddress;
   if(!s.base||session!==s||Date.now()>=s.expiry||req.headers.host!==s.authority||
      !(test?peer==='127.0.0.1':sameNetwork(nic,peer)))return notFound(res);
   if(photos.serve(req,res))return;
   if(req.url.startsWith('/api/'))return api(req,res,s.key,s);
   if(req.method!=='GET'&&req.method!=='HEAD')return send(res,405,'','text/plain');
   if(!req.url.startsWith('/')||req.url.startsWith('//')||req.url.split('?')[0]!=='/'||req.url.length>120)return notFound(res);
   const params=new URLSearchParams(req.url.includes('?')?req.url.slice(req.url.indexOf('?')+1):'');
   const auth=params.get('key')===s.key;
   if(!auth){
    if(params.has('key'))return notFound(res);
    if(params.has('code')&&!s.locked){
     if(params.get('code')===s.pin)return send(res,303,'','text/plain',{Location:'/?key='+s.key});
     if(++s.attempts>=10)s.locked=true;
    }
    const message=s.locked?'手动输入已暂停，请扫描二维码。':params.has('code')?'演示码不正确，请核对后重试。':'';
    return send(res,s.locked?429:200,keypad(message),'text/html; charset=utf-8',{'X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"});
   }
   if(req.method==='GET')res.once('finish',()=>{s.delivered=true});
   return send(res,200,page(s.key,'phone'),'text/html; charset=utf-8',{'X-Frame-Options':'DENY','Content-Security-Policy':"frame-ancestors 'none'; connect-src 'self' https://www.google.com/maps/; object-src 'none'; base-uri 'none'"});
  });
  server.headersTimeout=6000;server.requestTimeout=9000;server.maxConnections=12;
  try{
   const port=await bind(server,nic.ip,test?0:8010);
   if(gen!==rev){close(server);return}
   s.authority=nic.ip+':'+port;s.base='http://'+s.authority+'/';
   s.svg=qrSvg(s.base+'?key='+s.key);
   s.expiry=Date.now()+ttl;s.timer=setTimeout(()=>{if(session===s)stop()},ttl);s.timer.unref();
   session=s;
  }catch(e){close(server);throw e}
 }
 const local=http.createServer(async(req,res)=>{
  const host='127.0.0.1:'+req.socket.localPort;
  if(req.headers.host!==host||req.socket.remoteAddress!=='127.0.0.1'||(req.headers.origin&&req.headers.origin!=='http://'+host))return notFound(res);
  if(photos.serve(req,res))return;
  if(req.url.startsWith('/api/'))return req.headers['x-demo']===previewKey?api(req,res,previewKey,true):api(req,res,csrf,null);
  if(req.method==='GET'){
   if(req.url==='/')return send(res,200,page(csrf,'desk'),'text/html; charset=utf-8',{'X-Frame-Options':'DENY','Content-Security-Policy':"frame-ancestors 'none'"});
   if(req.url==='/status')return reply(res,200,status());
   if(req.url==='/preview')return send(res,200,preview,'text/html; charset=utf-8',{'X-Frame-Options':'SAMEORIGIN','Content-Security-Policy':"default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; object-src 'none'; frame-ancestors 'self'"});
   if(req.url==='/board')return send(res,200,page(previewKey,'preview'),'text/html; charset=utf-8',{'X-Frame-Options':'SAMEORIGIN'});
   if(req.url==='/favicon.ico')return send(res,204,'','image/x-icon');
   const s=active();
   if(s&&req.url==='/qr.svg?v='+s.gen)return send(res,200,s.svg,'image/svg+xml',{'Content-Security-Policy':"default-src 'none'"});
   return notFound(res);
  }
  if(req.method!=='POST'||req.headers['x-demo']!==csrf||req.headers.origin!=='http://'+host)return notFound(res);
  if(req.url==='/maps/start'){
   try {return reply(res,200,await maps.start('http://'+host))}
   catch { return reply(res,503,{error:'地图专用端口 8311 不可用，请先使用单点地图。'}) }
  }
  if(req.url==='/stop'){stop();return reply(res,200,status())}
  if(req.url==='/exit'){stop();maps.close();res.once('finish',()=>setTimeout(()=>close(local),100));return reply(res,200,{closed:true})}
  if(req.url.startsWith('/start?ip=')){
   if(active()||starting)return reply(res,409,{error:'已有一个演示，请先停止当前演示。'});
   const ip=req.url.slice('/start?ip='.length);
   const nic=available().find(n=>n.ip===ip);
   if(!nic)return reply(res,400,{error:'地址已变化。请刷新后重新选择自用的私有网络。'});
   starting=true;
   try{await start(nic);return reply(res,200,status());}
   catch{return reply(res,500,{error:'未能启用所选地址。请确认网络仍然连接，或使用离线单页。'})}
   finally{starting=false}
  }
  return notFound(res);
 });
 return {listen:port=>bind(local,'127.0.0.1',port,false),close(){stop();maps.close();close(local)},local};
}
if(require.main===module){
 const app=create();
 app.listen(8310).then(port=>{
   const url='http://127.0.0.1:'+port+'/';
   console.log('平安街区 · Google 地图联动版\n请在电脑浏览器中打开 '+url+'\n点击看板右上角的「手机联动」，在自用网络上生成二维码。关闭本窗口或按 Ctrl+C 结束。');
   if(process.argv.includes('--open')&&process.platform==='win32')spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,detached:true,stdio:'ignore'}).unref();
 }).catch(()=>{console.error('联动看板启动失败。若看板已打开，请使用原窗口 http://127.0.0.1:8310/ 。');process.exitCode=1});
 for(const sig of ['SIGINT','SIGTERM'])process.once(sig,()=>app.close());
}
module.exports={create,qrSvg,privateV4,sameNetwork};

