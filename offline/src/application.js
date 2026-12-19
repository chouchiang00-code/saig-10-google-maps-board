let db,space,view,shown,noticeTimer,recentRevision=0,saving=false,packetText='';
const initView=()=>({page:'board',tab:'list',date:space.date,point:'',type:'',status:'',slot:'',id:'',asc:false,expanded:true,zoom:1,offsetX:0,offsetY:0});
function remembered() {
  const data=initView();
  try {
    const saved=JSON.parse(localStorage.getItem(D.prefKey+':'+space.id));
    if(!saved) return data;
    if(M.validTime(saved.date+'T00:00:00')) data.date=saved.date;
    if(M.site(saved.point)) data.point=saved.point;
    if(M.topic(saved.type)) data.type=saved.type;
    if(M.periods.includes(saved.slot)) data.slot=saved.slot;
    if(codes.includes(saved.status)) data.status=saved.status;
    if(typeof saved.id==='string') data.id=saved.id;
    if(['list','map','detail'].includes(saved.tab)) data.tab=saved.tab;
    data.asc=!!saved.asc;
    data.expanded=saved.expanded!==false;
    if(saved.page==='daily') data.page='daily';
  } catch {}
  return data;
}
function remember() {
  try {localStorage.setItem(D.prefKey+':'+space.id,JSON.stringify(view));} catch {}
}
function notify(msg,error=false) {
  const box=$('#notice');
  box.textContent=msg;
  box.className=error?'alert show':'show';
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>box.className='',3000);
}
function cleanFilters() {
  view.point='';view.type='';view.status='';view.slot='';
}
function switchDay(date) {
  if(!M.validTime(date+'T00:00:00')) {
    notify('请填写 2000 至 2099 年间的有效日期。',true);
    $('#day').value=view.date;
    return;
  }
  view.date=date;view.id='';cleanFilters();view.tab='list';
  view.zoom=1;
  render();
}
function drawMap(center=false) {
  const canvas=$('#mapcanvas'),box=$('#mapwindow');
  if(!box || !canvas) return;
  const shiftX=(view.zoom-1)*box.clientWidth, shiftY=(view.zoom-1)*box.clientHeight;
  if(center) {
    const pin=M.site(shown?.point||view.point);
    view.offsetX=box.clientWidth*(0.5-(pin?.x??50)*view.zoom/100);
    view.offsetY=box.clientHeight*(0.5-(pin?.y??50)*view.zoom/100);
  }
  view.offsetX=Math.max(-shiftX,Math.min(0,view.offsetX));
  view.offsetY=Math.max(-shiftY,Math.min(0,view.offsetY));
  Object.assign(canvas.style,{width:(100*view.zoom)+'%',height:(100*view.zoom)+'%',left:view.offsetX+'px',top:view.offsetY+'px'});
  box.classList.toggle('pannable',view.zoom>1);
}
function focusRow(highlight=false) {
  const row=$('.selected.entry'), list=$('#entries');
  if(!row || !list) return;
  const rect=row.getBoundingClientRect(),parent=list.getBoundingClientRect();
  if(rect.bottom>parent.bottom || rect.top<parent.top) list.scrollTop+=rect.top-parent.top-(parent.height-rect.height)/2;
  if(highlight) {
    row.focus({preventScroll:true});
    row.classList.add('pulse');
  }
}
function render({keepScroll=false,reveal=false}={}) {
  const listTop=$('#entries')?.scrollTop||0;
  const detailTop=$('.inspectbody')?.scrollTop||0;
  const today=M.report(space.events,view.date);
  const items=M.rows(space.events,view.date,view,view.asc);
  shown=items.find(e=>e.id===view.id) || items[0] || null;
  view.id=shown?.id||'';
  document.title=(view.page==='board'?'统一预警看板':'值班日报')+' · 平安街区';
  const daily=view.page==='daily';
  app.className=daily?'daily':'board';
  app.innerHTML=titlebar()+`<div class="workspacebody">${daily?printHeading(today):''}${summary(today)}
    ${daily?dailyView(today):mobileTabs()+`<div class="stage tab-${view.tab}">${listView(items,today.data)}${mapView(today,shown)}${detailView(shown,today)}</div>
    <footer class="floor"><span>${icon('info',14)} 仅供导师席验收 · 全部为模拟提示，须人工复核</span><span>北京时间（UTC+8）　数据保存在本机浏览器</span></footer>`}</div>`;
  remember();
  if(!daily) {
    drawMap(true);
    if(keepScroll) {
      $('#entries').scrollTop=listTop;
      const body=$('.inspectbody');
      if(body) body.scrollTop=detailTop;
    }
    focusRow(reveal);
    const timeline=$('.timeline');
    if(timeline) timeline.ontoggle=()=>{view.expanded=timeline.open;remember();};
  }
}
function resetBoard(tab='list') {
  view.page='board';view.tab=tab;
  window.scrollTo(0,0);
}
function enterEvent(id) {
  cleanFilters();resetBoard('detail');view.id=id;view.expanded=true;render();
}
function jumpPin(id) {
  cleanFilters();view.point=id;resetBoard();
  if(shown?.point!==id) view.id='';
  render();
  if(!shown) notify(M.site(id).name+'当日没有提示');
}
function openBox(title,body,action='',label='',wide=false) {
  modal.className=wide?'wide':'';
  modal.innerHTML=`<form id="editor" data-method="${action}" data-space="${space.id}">
    <div class="dialogtitle"><h2 id="dialog-title">${title}</h2>${tiny('close','关闭','cross')}</div>
    <div class="dialogbody">${body}</div>
    <p class="formerror" role="alert" hidden></p>
    ${action?`<div class="buttons">${btn('close','取消','','outline')}<button type="submit" class="primary">${label}</button></div>`:''}
  </form>`;
  if(!modal.open) modal.showModal();
}
function closeBox() {
  modal.close();
  // close 事件异步派发。先同步移除证据图，防止快速改筛选时上一条图仍存在。
  if(!modal.open) {modal.replaceChildren();packetText='';}
}
function showSpaces() {
  openBox('本机工作区',`<p class="help">每次新建都会保留现有工作区，可随时切回。数据仅保存在这台设备的当前浏览器与入口中。</p>
    <div class="spaceactions">${btn('blank','从空白开始','plusDoc','primary')}${btn('sample','恢复样例','reset','outline')}</div>
    <div class="transfer"><div class="spaceactions">
      ${btn('pickfile','导入本地 JSON','upload','outline')}
      ${btn('backup','备份当前记录','download','outline',space.events.length?'':'disabled title="空白工作区没有可备份的记录"')}
      <input type="file" accept=".json,application/json" id="packet" hidden>
    </div><p class="help muted">只读模拟提示和本机备份，导入前逐条校验。无图片、无身份字段。${btn('template','获取提示模板','download','link')}</p></div>
    <h3>已有工作区</h3>
    <div class="spacelist">${[...db.spaces].reverse().map(w=>`<button type="button" data-do="switch" data-id="${w.id}" ${w.id===space.id?'disabled':''}><b>${w.name}</b><span>${w.events.length} 条提示</span>${w.id===space.id?'当前':icon('right')}</button>`).join('')}</div>
    <p class="help muted">样例主日为 2026 年 12 月 18 日。练习工作区不含预设事件。请勿录入真实信息或把示意图对外传播。</p>`);
}
function localDownload(text,type,filename) {
  const url=URL.createObjectURL(new Blob([text],{type}));
  const a=document.createElement('a');a.href=url;a.download=filename;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),8000);
}
function exportLocal(template=false) {
  try {
    const packet=template?JSON.stringify({format:M.HINTS,events:M.samples().filter(e=>e.id.endsWith('001')||e.id.endsWith('003'))
      .map(({occurred,point,type,variant})=>({occurred,point,type,variant}))},null,2):M.backup(space.events);
    const filename=template?'模拟提示模板.json':'本机备份_'+space.name.replace(' ','')+'_'+M.clock().slice(0,19).replace(/[:T]/g,'-')+'.json';
    localDownload(packet,'application/json;charset=utf-8',filename);
    closeBox();notify(template?'已发起本地模板下载，编辑后可导入新工作区。':'已发起备份下载，包含当前工作区全部日期的模拟记录。');
  } catch(error) {formError(error.message);}
}
async function previewPacket(input) {
  const file=input.files[0];
  if(!file || saving) return;
  input.value='';
  const trigger=$('[data-do="pickfile"]',modal);
  const label=$('span',trigger);
  try {
    if(!/\.json$/i.test(file.name)||file.size>M.MAX_BYTES) throw Error('仅接受不超过 4 MB 的 JSON 文件。');
    trigger.disabled=true;label.textContent='正在校验…';
    const text=await file.text();
    if(!modal.open || !input.isConnected || saving) return;
    const {archived,events,dates,totals}=M.readPacket(text,db.operator);
    packetText=text;
    const period=dates.length===1?dates[0]:dates[0]+' 至 '+dates.at(-1);
    const state=archived?'待复核 '+totals.waiting+'　待处置 '+totals.confirmed+'　误报 '+totals.false+'　已处置 '+totals.resolved:'全部进入待复核，须由值班人员逐条判断。';
    openBox(archived?'从备份新建复本':'导入模拟提示',`<div class="caseheader packetpreview">
      <b>${events.length} 条${archived?'模拟记录':'新提示'}　${dates.length} 个值班日</b>
      <span>${period}</span><p class="help">${state}</p></div>
      ${archived?'<p class="help">原登记与变更记录已按顺序校验。复本保留备份时的模拟历史。校验只检查格式和状态流转，不能证明文件来源。</p>':staff()}
      <p class="help muted">请确认文件只含自拟模拟数据。提交后另建工作区，保留当前所有记录。</p>`,
      'import',archived?'建立复本':'确认导入');
  } catch(error) {
    if(input.isConnected) formError(error.message||'文件无法读取，请检查后重新选择。');
  } finally {trigger.disabled=false;label.textContent='导入本地 JSON';}
}
function dateMenu() {
  const dates=Array.from(new Set(space.events.map(M.dayOf))).sort().reverse();
  openBox('切换值班日期',`<div class="spaceactions">${btn('today','今天','calendar','outline')}</div>
    <h3>有记录的日期</h3><div class="spacelist">${dates.map(day=>{
      const stats=M.report(space.events,day).totals;
      return `<button type="button" data-do="day" data-id="${day}"><b>${day}</b><span>${stats.all} 条 · 待复核 ${stats.waiting}</span>${icon('right')}</button>`;
    }).join('') || '<p>尚未登记提示。</p>'}</div>`);
}
const staff=()=>`<label>匿名值班代号${select('by','匿名值班代号',M.operators,db.operator)}</label>`;
const typeList=()=>M.topics.map(t=>({id:t.id,name:'#'+t.id+' '+t.name}));
const variantList=id=>M.topic(id).variants.map((name,index)=>({id:index,name}));
function showAdd() {
  const now=M.clock(), date=view.date>now.slice(0,10)?now.slice(0,10):view.date;
  const t=view.type||'01';
  openBox('新增模拟提示',`<p class="help">使用图形示意与模拟措辞，自动分配事件编号。时间按北京时间登记。</p>
    <div class="fieldrow"><label>发生日期<input type="date" name="date" aria-label="发生日期" required min="2000-01-01" max="${now.slice(0,10)}" value="${date}"></label>
    <label>发生时间<input type="time" step="1" name="time" aria-label="发生时间" required value="${now.slice(11,19)}"></label></div>
    <div class="fieldrow"><label>点位${select('addPoint','点位',M.sites,view.point||shown?.point||'P01')}</label>
    <label>提示类型${select('addType','提示类型',typeList(),t)}</label></div>
    <label>示意场景${select('variant','示意场景',variantList(t),0)}</label>
    ${staff()}<p class="help muted">新提示一律进入待复核，不接受图片上传或个人信息。</p>`,'add','登记提示');
}
function showReview(to) {
  if(!shown || M.status(shown)!==M.actions[to]?.from) return;
  const a=M.actions[to];
  const questions=to==='confirmed'?'仅表示经人工复核后需要跟进，请在实际处置完成后另行登记。':to==='false'?'提交后结束本条复核，请核实误报依据。':'请在人工处置完成后登记。提交后本条记录将归档。';
  openBox(to==='confirmed'?'人工确认':to==='false'?'标记误报':'登记已处置',`<div class="caseheader">
    <b>${M.topic(shown.type).name} · ${M.site(shown.point).name}</b><span>${shown.id}　${stamp(shown.occurred)}</span>
    <div>${badge(a.from)}${icon('right',16)}${badge(to)}</div></div>
    <p class="help">${questions}</p>${staff()}
    <label>复核说明 <i>必选</i>${select('reason','复核说明',a.reasons,'','选择与本次人工判断相符的说明')}</label>
    ${to==='resolved'?`<label>处置结果 <i>必选</i>${select('result','处置结果',M.outcomes,'','请选择处置结果')}</label>`:''}
    <input type="hidden" name="to" value="${to}"><input type="hidden" name="id" value="${shown.id}">`,'review',to==='resolved'?'保存处置记录':to==='false'?'提交误报':'提交确认');
  $('#reason',modal).required=true;
  if($('#result',modal)) $('#result',modal).required=true;
}
function showAudit() {
  if(!shown) return;
  openBox('完整记录 · '+shown.id,`<div class="caseheader">
    <b>${M.topic(shown.type).name} · ${M.site(shown.point).name}</b>
    <span>发生于 ${stamp(shown.occurred)}　${shown.point}</span>
    <div>${badge(M.status(shown))}<span>${shown.logs.length} 次人工操作</span></div></div>
    <div class="timeline auditlog">${timelineItems(shown)}</div>
    <p class="help muted">记录按操作时间倒序排列，全部使用北京时间及匿名代号。导出当日日报 CSV 可查看毫秒级操作时间。</p>`);
}
function largeImage() {
  if(!shown) return;
  openBox('模拟截图 · '+shown.id,`<div class="imagepreview"><button data-do="backtoevent" type="button" class="evidence" aria-label="返回对应事件">${evidenceArt(shown)}</button></div>
    <div class="factstitle"><h3>${M.topic(shown.type).name}</h3>${badge(M.status(shown))}</div>
    <p class="finding">${M.message(shown)}</p>
    <div class="largefoot"><span>仅供导师席复核 · 禁止外传</span>${btn('backtoevent','定位对应事件','locate','outline')}</div>`,'','',true);
}
function downloadCSV() {
  const {totals,data,topics,sites,slots}=M.report(space.events,view.date);
  const mark=['当日提示','待复核','已确认待处置','误报','已处置'];
  const stats=r=>[r.all,...codes.map(k=>r[k])];
  const lines=[
    ['平安街区 · 值班日报',view.date,space.name,'仅供导师席验收 · 全部为模拟提示'],
    ['北京时间 00:00 至次日 00:00 前，按事件发生日期归属，按唯一编号去重，取导出时的最新状态。','导出时间',stamp(M.clock())],
    [],['范围',...mark],['全部',...stats(totals)],[],
    ['提示类型',...mark],...topics.map(r=>[r.name,...stats(r)]),[],
    ['点位',...mark],...sites.map(r=>[r.id+' '+r.name,...stats(r)]),[],
    ['时段（含起点、不含终点）',...mark],...slots.map(r=>[r.name,...stats(r)]),[],
    ['提示编号','发生时间','点位','提示类型','示意场景','最新状态','人工操作数'],
    ...data.map(e=>[e.id,stamp(e.occurred),M.site(e.point).name,M.topic(e.type).name,M.topic(e.type).variants[e.variant],M.states[M.status(e)].name,e.logs.length]),[],
    ['提示编号','操作时间','代号','操作前','操作后','说明','处置结果'],
    ...data.flatMap(e=>[[e.id,e.created.at.replace('T',' '),e.created.by,'','待复核','登记模拟提示',''],...e.logs.map(l=>[e.id,l.at.replace('T',' '),l.by,M.states[l.from].name,M.states[l.to].name,l.reason,l.result])])
  ];
  const csv=lines.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(',')).join('\r\n');
  localDownload('\uFEFF'+csv+'\r\n','text/csv;charset=utf-8','值班日报_'+view.date+'_'+space.name.replace(' ','')+'.csv');
  notify('已发起本地 CSV 下载，包含当日明细与操作记录。');
}
function setBusy(flag) {
  saving=flag;
  modal.querySelectorAll('button:not([data-do="close"])').forEach(b=>{
    if(flag) {b.dataset.disabled=b.disabled?'1':'';b.disabled=true;}
    else b.disabled=!!b.dataset.disabled;
  });
}
function formError(msg) {
  const el=$('.formerror',modal);
  if(modal.open && el) {el.hidden=false;el.textContent=msg;el.scrollIntoView({block:'nearest'});}
  else notify(msg,true);
}
async function save(kind,payload,spaceId) {
  if(saving) return;
  setBusy(true);
  try {
    const {state,value}=await D.save(kind,payload,spaceId);
    db=state;space=D.current(db);
    closeBox();
    if(kind==='new'||kind==='switch'||kind==='import') {
      view=remembered();
      window.scrollTo(0,0);
      render();
      notify('已打开'+space.name+'，原工作区完整保留。');
    } else if(kind==='add') {
      view.date=M.dayOf(value);
      enterEvent(value.id);
      notify('已登记 '+value.id+'，等待人工复核。');
    } else {
      const filtering=view.status;
      view.status='';view.id=value.id;view.expanded=true;view.tab='detail';
      render();
      notify('已保存 · '+value.id+' '+M.states[M.status(value)].name+(filtering?'，已清除状态筛选。':''));
    }
  } catch(err) {
    formError(err.message||'保存失败，请重试。');
    recentRevision=Number.MAX_SAFE_INTEGER;
  } finally {
    setBusy(false);
  }
}
modal.addEventListener('submit',event=>{
  event.preventDefault();
  const form=event.target, data=Object.fromEntries(new FormData(form));
  const kind=form.dataset.method;
  if(!kind) return;
  const input=kind==='add'?{occurred:data.date+'T'+data.time+(data.time.length===5?':00':''),by:data.by,point:data.addPoint,type:data.addType,variant:Number(data.variant)}:
    kind==='import'?{text:packetText,by:data.by||db.operator}:data;
  save(kind,input,Number(form.dataset.space));
});
modal.addEventListener('cancel',event=>{event.preventDefault();if(!saving) closeBox();});
modal.addEventListener('close',()=>{
  if(!modal.open) {modal.replaceChildren();packetText='';}
  if(recentRevision>db.rev) updateOtherTab();
});
modal.addEventListener('change',event=>{
  if(event.target.id==='packet') previewPacket(event.target);
  if(event.target.id==='addType') $('#variant').innerHTML=options(variantList(event.target.value),0);
});
app.addEventListener('change',event=>{
  const {id,value}=event.target;
  if(id==='day') switchDay(value);
  if(id==='point'||id==='type') {view[id]=value;view.id='';render();}
});
// 对话框保存后，防止同一位置的第二次点击穿透到下层操作。
let lastSubmit=null;
document.addEventListener('click',event=>{
  if(!event.detail) return;
  if(modal.open && event.target.closest('button[type="submit"]')) {
    lastSubmit={at:performance.now(),x:event.clientX,y:event.clientY};
  } else if(!modal.open && lastSubmit && performance.now()-lastSubmit.at<500
    && (event.detail>1 || (event.pointerType==='touch' && performance.now()-lastSubmit.at<250))
    && Math.hypot(event.clientX-lastSubmit.x,event.clientY-lastSubmit.y)<16) {
    lastSubmit=null;event.preventDefault();event.stopImmediatePropagation();
  }
},true);
document.addEventListener('click',event=>{
  const button=event.target.closest('button[data-do]');
  if(!button || button.disabled || saving) return;
  const {do:act,id,key,code,point,to}=button.dataset;
  switch(act) {
    case 'board':resetBoard();render();break;
    case 'daily':view.page='daily';window.scrollTo(0,0);render();break;
    case 'spaces':showSpaces();break;
    case 'pickfile':$('#packet',modal).click();break;
    case 'template':exportLocal(true);break;
    case 'backup':exportLocal();break;
    case 'blank':save('new','empty',space.id);break;
    case 'sample':save('new','demo',space.id);break;
    case 'switch':save('switch',Number(id),space.id);break;
    case 'add':showAdd();break;
    case 'dates':dateMenu();break;
    case 'today':closeBox();switchDay(M.localDate());break;
    case 'day':closeBox();switchDay(id);break;
    case 'prevday':
    case 'nextday':switchDay(M.localDate(M.parse(view.date+'T12:00:00')+(act==='prevday'?-1:1)*86400000));break;
    case 'status':
      if(view.page==='daily'||code==='all') cleanFilters();
      resetBoard();
      view.status=code==='all'?'':code;view.id='';render();break;
    case 'tab':view.tab=key;render({keepScroll:true});break;
    case 'day-toggle':
      button.setAttribute('aria-expanded',String(button.getAttribute('aria-expanded')!=='true'));break;
    case 'sort':view.asc=!view.asc;render();break;
    case 'clear':cleanFilters();resetBoard();render();break;
    case 'clearslot':view.slot='';resetBoard();render();break;
    case 'nextwaiting':{
      const events=M.rows(space.events,view.date,{status:'waiting'},view.asc);
      if(!events.length) {notify('当日没有待复核的提示。');break;}
      const i=events.findIndex(e=>e.id===view.id);
      const next=events[(i+1)%events.length];
      cleanFilters();view.status='waiting';view.id=next.id;view.expanded=true;resetBoard('detail');render({reveal:true});break;
    }
    case 'choose':view.id=id;view.tab='detail';view.expanded=true;render();break;
    case 'pin':jumpPin(point);break;
    case 'zin':case 'zout':
      view.zoom=Math.max(1,Math.min(2,view.zoom+(act==='zin' ? .25 : -.25)));
      drawMap(true);$('[data-do="zin"]').disabled=view.zoom>=2;$('[data-do="zout"]').disabled=view.zoom<=1;break;
    case 'center':drawMap(true);break;
    case 'expand':largeImage();break;
    case 'audit':showAudit();break;
    case 'backtoevent':
      if(modal.open) closeBox();
      view.tab='list';render({keepScroll:true,reveal:true});notify('已定位 '+view.id);break;
    case 'review':showReview(to);break;
    case 'close':closeBox();break;
    case 'drill':cleanFilters();view[key]=id;view.status=code==='all'?'':code;view.id='';resetBoard();render();break;
    case 'record':enterEvent(id);break;
    case 'csv':downloadCSV();break;
    case 'print':window.print();break;
    case 'retry':location.reload();break;
  }
});
let drag=null;
app.addEventListener('pointerdown',event=>{
  const box=event.target.closest('#mapwindow');
  if(!box || event.target.closest('button') || view.zoom<=1) return;
  drag={id:event.pointerId,x:event.clientX-view.offsetX,y:event.clientY-view.offsetY};
  box.setPointerCapture(event.pointerId);
});
app.addEventListener('pointermove',event=>{
  if(!drag || drag.id!==event.pointerId) return;
  view.offsetX=event.clientX-drag.x;view.offsetY=event.clientY-drag.y;drawMap();
});
for(const name of ['pointerup','lostpointercapture','pointercancel']) app.addEventListener(name,()=>drag=null);
window.addEventListener('resize',()=>{if(view) drawMap(true);});
async function updateOtherTab() {
  if(!db || modal.open || saving) return;
  try {
    const fresh=await D.read();
    if(fresh.rev<=db.rev || modal.open || saving) return;
    const changed=db.active!==fresh.active;
    db=fresh;space=D.current(fresh);
    if(changed) view=remembered();
    recentRevision=0;render({keepScroll:!changed});
    notify('已同步其他窗口的本机记录。');
  } catch {notify('同步失败，请刷新后重试。',true);}
}
D.onChange(rev=>{recentRevision=rev;updateOtherTab();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden) updateOtherTab();});
async function start() {
  try {
    db=await D.read();space=D.current(db);view=remembered();render();
  } catch (err) {
    app.innerHTML=`<section class="loading">${empty('无法打开本机工作区','请确认浏览器允许本地存储，或使用本地启动脚本重试。',btn('retry','重新加载','reset','primary'))}</section>`;
    console.error('初始化失败',err.message);
  }
}
start();

