'use strict';
// 固定公开资源。仅服务清单内命名的 JPEG，任何路径或查询参数均不参与磁盘寻址。
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const manifest=require('./assets/photos.json');
const root=path.join(__dirname,'assets','photos');
const images=new Map();
for(const item of manifest){
  if(!/^P0[1-6]-[a-c]$/.test(item.id))throw Error('照片编号不合法');
  const location='/photos/'+item.id+'.jpg';
  if(images.has(location))throw Error('照片编号重复');
  let buffer=null;
  try{
    const data=fs.readFileSync(path.join(root,item.id+'.jpg'));
    if(crypto.createHash('sha256').update(data).digest('hex')===item.sha256)buffer=data;
  }catch{/* 缺图或文件损坏时不阻断本地业务。浏览器切换至模拟截图。 */}
  images.set(location,{buffer,tag:'"'+item.sha256+'"'});
}
function serve(req,res){
  if(!['GET','HEAD'].includes(req.method))return false;
  const image=images.get(req.url);
  if(!image?.buffer)return false;
  const headers={'Cache-Control':'private, max-age=0, must-revalidate','ETag':image.tag,
   'Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin',
   'X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, noarchive','Content-Type':'image/jpeg'};
  if(req.headers['if-none-match']===image.tag){
    res.writeHead(304,headers);res.end();return true;
  }
  res.writeHead(200,{...headers,'Content-Length':image.buffer.length});
  res.end(req.method==='HEAD'?undefined:image.buffer);return true;
}
module.exports={manifest,serve};
