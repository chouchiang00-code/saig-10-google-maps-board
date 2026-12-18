'use strict';
// 只在桌面端主动选择「多点模式」后启动。使用独立来源，不读取看板数据，不接收浏览器密钥。
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const positions=require('./src/geo.js').positions();
const source=fs.readFileSync(path.join(__dirname,'src','portal.js'),'utf8').replace('__POSITIONS__',JSON.stringify(positions));
const style=fs.readFileSync(path.join(__dirname,'src','portal.css'),'utf8');
const random=()=>crypto.randomBytes(18).toString('base64url');
module.exports=function createMapsPortal({port=8311}={}){
  let server=null, opening=null, endpoint=null;
  function start(parent) {
    if(!/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(parent))return Promise.reject(new Error('Invalid local origin'));
    if(opening)return opening;
    const urlPath='/map/'+random();
    opening=new Promise((resolve,reject)=>{
      const service=server=http.createServer((req,res)=>{
        if(!endpoint || req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!=='127.0.0.1:'+req.socket.localPort||
          req.method!=='GET'||req.url!==urlPath||(req.headers['sec-fetch-dest']&&req.headers['sec-fetch-dest']!=='iframe')){
          res.writeHead(404,{'Content-Type':'text/plain'});return res.end('Not found');
        }
        const nonce=random(), csp=[
          "default-src 'none'", "frame-ancestors "+parent,
          "script-src 'nonce-"+nonce+"' 'strict-dynamic' https: 'unsafe-eval' blob:",
          "img-src data: https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.googleusercontent.com blob:",
          "style-src 'unsafe-inline' https://fonts.googleapis.com", "font-src https://fonts.gstatic.com data:",
          "connect-src https://*.googleapis.com https://*.google.com https://*.gstatic.com data: blob:",
          "worker-src blob:", "frame-src https://*.google.com", "object-src 'none'", "form-action 'none'", "base-uri 'none'"
        ].join('; ');
        res.writeHead(200,{'Cache-Control':'no-store','Content-Type':'text/html; charset=utf-8',
          'Referrer-Policy':'origin','X-Content-Type-Options':'nosniff','Content-Security-Policy':csp,
          'Permissions-Policy':'geolocation=(), camera=(), microphone=(), payment=()'});
        res.end(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Google 地图 · 模拟点位</title><style>${style}</style>
          <body><div id="geo" aria-label="六个模拟点位"></div><script nonce="${nonce}">const deskOrigin=${JSON.stringify(parent)};\n${source}</script></body></html>`);
      });
      service.once('error',e=>{if(server===service){opening=null;server=null;endpoint=null}reject(e)});
      service.listen(port,'127.0.0.1',()=>{
        if(server!==service){service.close();reject(Error('Closed'));return}
        endpoint=Object.freeze({origin:'http://127.0.0.1:'+service.address().port,path:urlPath});
        resolve(endpoint);
      });
    });
    return opening;
  }
  function close(){
    const service=server;server=null;opening=null;endpoint=null;
    if(service){service.close();service.closeAllConnections?.()}
  }
  return {start,close};
};
