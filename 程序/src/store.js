// 电脑是唯一写入端。浏览器只记住界面偏好，不在离线时伪造成功记录。
const DeskStorage=(()=>{
 const {key,role}=document.body.dataset,phone=role!=='desk';
 const current=state=>state.spaces.find(w=>w.id===state.active);
 let status=phone?'live':'idle',failed=false,lastSeen=0;
 function paint(){
  const e=document.getElementById('syncState');if(!e)return;
  const type=failed?'lost':status;
  const labels=phone?{live:role==='preview'?'联动预演':'已联动',lost:'已断开'}:
               {idle:'手机联动',waiting:'等待扫码',live:'手机已联动',lost:'连接中断'};
  e.dataset.link=type;
  e.querySelector('span').textContent=labels[type];
  e.title=failed?'连接已中断，正在重试。请检查电脑服务，或重新扫码。':phone?'正在同步电脑工作区':'连接手机或结束当前联动';
 }
 async function request(path,data){
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),4500);
  try{
   const opt={headers:{'X-Demo':key},cache:'no-store',signal:ctl.signal};
   if(data!==undefined){opt.method='POST';opt.headers['Content-Type']='application/json';opt.body=JSON.stringify(data)}
   const resp=await fetch(path,opt);
   if(!resp.headers.get('content-type')?.includes('application/json'))throw new Error();
   const result=await resp.json();failed=false;
   if(result.link)status=result.link;
   paint();
   if(!resp.ok)throw Object.assign(new Error(result.error||'请重新核对。'),{known:true});
   return result;
  }catch(e){
   if(e.known)throw e;
   failed=true;paint();
   throw new Error(phone?'连接中断，请检查网络或重新扫码，核对最新状态后再操作。':'无法连接电脑服务，请检查启动窗口并核对最新状态。');
  }finally{clearTimeout(timer)}
 }
 const read=async()=>{const s=await request('/api/state');lastSeen=s.rev;return s};
 const save=async(kind,payload,spaceId)=>{
  const r=await request('/api/save',{kind,payload,spaceId});
  if(kind!=='focus')lastSeen=r.state.rev;
  return r;
 };
 function onChange(fn){
  let working=false;
  async function tick(){
   if(working)return;working=true;
   try{const s=await request('/api/watch');if(s.rev!==lastSeen)await fn(s.rev)}catch{}
   finally{working=false}
  }
  setInterval(tick,700);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
  window.addEventListener('online',tick);window.addEventListener('pageshow',tick);tick();
 }
 return {phone,role,read,save,current,paint,request,onChange,prefKey:'block10-join-v1:'+role};
})();
