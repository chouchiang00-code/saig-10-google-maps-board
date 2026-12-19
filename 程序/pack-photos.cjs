'use strict';
// 将同一套照片组件与原始 JPEG 内嵌进独立 HTML，保持无服务器且完全离线。
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {manifest}=require('./photos.cjs');
const file=path.join(__dirname,'..','02_单机离线看板.html');
const read=f=>fs.readFileSync(f,'utf8').replace(/\r\n?/g,'\n');
const digest=data=>crypto.createHash('sha256').update(data);
const inline=Object.create(null);
for(const item of manifest){
  const input=fs.readFileSync(path.join(__dirname,'assets','photos',item.id+'.jpg'));
  if(digest(input).digest('hex')!==item.sha256)throw Error('请核对图片 '+item.id);
  inline[item.id]=input.toString('base64');
}
const code=read(path.join(__dirname,'src','photos.js'))
  .replace('__PHOTO_CATALOG__',()=>JSON.stringify(manifest).replace(/</g,'\\u003c'))
  .replace('__PHOTO_INLINE__',()=>JSON.stringify(inline));
let html=read(file);
function section(marker,content){
  const first='/* '+marker+':BEGIN */',last='/* '+marker+':END */';
  const start=html.indexOf(first),end=html.indexOf(last);
  if(start<0||end<start)throw Error('缺少单机版嵌入位置 '+marker);
  html=html.slice(0,start+first.length)+'\n'+content.trim()+'\n'+html.slice(end);
}
section('PHOTOS',code);
section('REFERENCES',read(path.join(__dirname,'src','photos.css'))+'\n'+read(path.join(__dirname,'..','console.css')));
const js=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const hash=digest(js).digest('base64');
html=html.replace(/script-src 'sha256-[^']+'/,()=>`script-src 'sha256-${hash}'`);
if(process.argv.includes('--check')){
  if(html!==read(file))throw Error('单机版需要更新，请在程序目录运行 node pack-photos.cjs');
}else fs.writeFileSync(file,html);
console.log('已核验单机版照片',manifest.length);
