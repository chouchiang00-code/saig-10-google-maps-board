'use strict';
// 可选的本机静态服务器，不提供写入路由，不暴露目录或其他文件。
const http=require('node:http'), fs=require('node:fs'), path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
let port=Number(process.argv.slice(2).find(v=>v!=='--open') || process.env.PORT || 8010);
if(!Number.isInteger(port)||port<1||port>65535) throw Error('请输入有效端口。');
const db=new DatabaseSync(path.join(__dirname,'alerts10.sqlite3'));
db.exec(`PRAGMA busy_timeout=5000;
  CREATE TABLE IF NOT EXISTS demo_events(
    id TEXT PRIMARY KEY, point TEXT NOT NULL, topic TEXT NOT NULL,
    event TEXT NOT NULL CHECK(json_valid(event))) STRICT;
  BEGIN IMMEDIATE;`);
try {
  if(!db.prepare('SELECT 1 FROM demo_events LIMIT 1').get()){
    const insert=db.prepare('INSERT INTO demo_events VALUES(?,?,?,?)');
    for(const row of require('./src/domain.js').samples())
      insert.run(row.id,row.point,row.type,JSON.stringify(row));
  }
  db.exec('COMMIT');
}catch(e){db.exec('ROLLBACK');throw e}
const events=db.prepare('SELECT event FROM demo_events ORDER BY rowid').all().map(r=>JSON.parse(r.event));
db.close();
const seed=JSON.stringify(events).replaceAll('&','&amp;').replaceAll('<','&lt;');
const page=fs.readFileSync(path.join(__dirname,'index.html'),'utf8')
  .replace('<body>',()=>'<body><div hidden id="demo-events">'+seed+'</div>');
const server=http.createServer((req,res)=>{
  const allowed=['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host);
  if(!allowed || !['/','/index.html'].includes(req.url) || !['GET','HEAD'].includes(req.method)) {
    res.writeHead(404);res.end();return;
  }
  if(req.url==='/index.html') {res.writeHead(302,{Location:'/'});res.end();return;}
  res.writeHead(200,{'Content-Type':'text/html; charset=UTF-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'});
  res.end(req.method==='HEAD'?undefined:page);
});
server.on('error',err=>{
  if(['EADDRINUSE','EACCES'].includes(err.code)&&port<48900){
    port+=100;server.listen(port,'127.0.0.1');return;
  }
  console.error(err.message);process.exitCode=1;
});
server.on('listening',()=>{
  const url='http://127.0.0.1:'+server.address().port+'/';
  console.log('平安街区 · SQLite 样例库 · '+url+'   Ctrl+C 停止');
  if(process.argv.includes('--open'))require('node:child_process').execFile('explorer.exe',[url]);
});
server.listen(port,'127.0.0.1');

