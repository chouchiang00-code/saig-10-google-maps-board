'use strict';
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const root=__dirname;
const {manifest}=require('./photos.cjs');
const read=name=>fs.readFileSync(path.join(root,'src',name),'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
const script=['domain','store','icons','art','geo','views','photos','link','atlas','application'].map(file=>read(file+'.js')).join('\n')
  .replace('__PHOTO_CATALOG__',()=>JSON.stringify(manifest).replace(/</g,'\\u003c'))
  .replace('__PHOTO_INLINE__','null');
const hash=crypto.createHash('sha256').update(script).digest('base64');
const face=path.join(root,'assets','BlockCJK.woff2');
const font=fs.existsSync(face) ? `@font-face{font-family:"Block CJK";src:url(data:font/woff2;base64,${fs.readFileSync(face).toString('base64')}) format("woff2");font-weight:100 900;font-display:swap}` : '';
const page=read('shell.html')
  .replace('@@HASH@@',()=>hash).replace('@@FONT@@',()=>font)
  .replace('@@STYLE@@',()=>read('style.css')+'\n'+read('atlas.css')+'\n'+read('photos.css')+'\n'+read('../../console.css')).replace('@@SCRIPT@@',()=>script);
if(page.includes('@@')) throw new Error('未填完的页面标记');
module.exports=(key,role)=>page.replace('<body>',`<body data-role="${role}" data-key="${key}">`);
