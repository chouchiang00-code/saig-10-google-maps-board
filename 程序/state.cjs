'use strict';
const fs=require('node:fs'),path=require('node:path'),M=require('./src/domain.js');
const current=s=>s.spaces.find(w=>w.id===s.active);
const ensure=(ok,msg)=>{if(!ok)throw new Error(msg)};
function repository(file){
 let state=file&&fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{
  rev:1,active:1,spaces:[M.workspace('demo',1)],operator:'D01',focus:null,last:null
 };
 ensure(current(state)&&Number.isSafeInteger(state.rev),'请检查联动数据文件。');
 function snapshot(phone){
  return phone?{...state,spaces:[current(state)]}:state;
 }
 // 在单个 Node 进程内先验证，再同步原子写入。写盘失败不发布新版本。
 function commit({kind,payload:p,spaceId},phone){
  const next=structuredClone(state),w=current(next);
  ensure(spaceId===w.id,'电脑已切换工作区。请关闭此窗口并重新核对。');
  ensure(!phone||['focus','review','add'].includes(kind),'仅电脑可切换工作区。');
  let value;
  switch(kind){
   case 'new':{
    const item=M.workspace(p,next.spaces.at(-1).id+1);
    next.active=item.id;next.spaces.push(item);break;
   }
   case 'switch':
    ensure(next.spaces.some(a=>a.id===p),'工作区不存在。');next.active=p;break;
   case 'focus':
    value=w.events.find(e=>e.id===p?.id);
    ensure(value,'提示不存在。');break;
   case 'add':
    ensure(typeof p?.occurred==='string','请选择发生时间。');
    value=M.create(w.events,p);
    w.date=M.dayOf(value);next.operator=p.by;break;
   case 'review':
    ensure(typeof p?.to==='string','请选择复核操作。');
    value=M.move(w.events.find(e=>e.id===p.id),p);
    next.operator=p.by;break;
   default:throw new Error('未知操作。');
  }
  next.focus=value?{id:value.id,date:M.dayOf(value)}:null;
  next.last={source:phone?'手机':'电脑',kind,at:M.clock()};
  next.rev++;
  if(file){
   try{
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file+'.tmp',JSON.stringify(next),{encoding:'utf8',flush:true});
    fs.renameSync(file+'.tmp',file);
   }catch{throw new Error('电脑保存失败，请检查文件夹写入权限或磁盘空间。');}
  }
  state=next;return {state:snapshot(phone),value};
 }
 return {snapshot,commit,get rev(){return state.rev}};
}
module.exports=repository;
