const M=DeskModel;
const D=DeskStorage;
const $=(selector, root=document)=>root.querySelector(selector);
const app=$('#app'), modal=$('#modal');
const codes=Object.keys(M.states);
const stamp=iso=>iso.replace('T',' ').slice(0,19);
const actions=['confirmed','false','resolved'];
const esc=val=>String(val).replace(/[&"'<>]/g,c=>({'&':'&amp;','"':'&quot;',"'":'&#39;','<':'&lt;','>':'&gt;'}[c]));
const btn=(doIt,name,picture,cls='',props='')=>`<button type="button" class="${cls}" data-do="${doIt}" ${props}>${picture?icon(picture):''}${name?`<span>${name}</span>`:''}</button>`;
const tiny=(doIt,label,pic,cls='',props='')=>btn(doIt,'',pic,'tiny '+cls,`title="${label}" aria-label="${label}" ${props}`);
const badge=code=>`<span class="badge ${code}">${M.states[code].name}</span>`;
function options(list,value,blank='') {
  return (blank?`<option value="">${blank}</option>`:'')+list.map(item=>{
    const id=typeof item==='string'?item:item.id, name=typeof item==='string'?item:item.name;
    return `<option value="${esc(id)}" ${String(value)===String(id)?'selected':''}>${esc(name)}</option>`;
  }).join('');
}
function select(name,label,items,value,empty='') {
  return `<div class="pick"><select name="${name}" id="${name}" aria-label="${label}" ${empty?'':'required'}>${options(items,value,empty)}</select>${icon('down',14)}</div>`;
}
function titlebar() {
  return `<header class="mast">
    <div class="brand"><svg class="brandmark" width="38" height="40" viewBox="0 0 38 40" fill="none" aria-hidden="true">
      <path d="M19 1 36 8v11q0 12-17 20Q2 31 2 19V8Z" fill="#244fc0"/>
      <path d="M19 1 36 8v6L19 7 2 14V8Z" fill="#4779e9"/>
      <path d="M9 18l7 7 13-13" stroke="white" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="M21 31q8-4 9-11" stroke="#76dec9" stroke-width="3" stroke-linecap="round"/></svg>
      <strong>平安街区</strong><span class="brandtag">人工复核台</span>
    </div>
    <nav>${btn('board','预警看板','board',view.page==='board'?'active':'',view.page==='board'?'aria-current="page"':'')}${btn('daily','值班日报','report',view.page==='daily'?'active':'',view.page==='daily'?'aria-current="page"':'')}</nav>
    <div class="tools">
      <span class="offline">${icon('offline',17)}本地离线</span>
      <button type="button" class="workspace" data-do="spaces" aria-label="工作区，${space.name}，从空白开始或恢复样例" title="切换工作区，或从空白开始">${icon('layers',17)}<span><span class="spacelabel">工作区 · </span>${space.name}</span>${icon('down',14)}</button>
      ${btn('add','新增提示','add','primary','title="新增模拟提示"')}
    </div>
  </header>`;
}
function summary(today) {
  const values=today.totals;
  const cards=[['all','当日提示','layers'], ...codes.map(k=>[k,M.states[k].name,M.states[k].icon])];
  const date=view.date;

  return `<button type="button" class="day-toggle" data-do="day-toggle" aria-expanded="false" aria-controls="day-summary">
    <span>${icon("calendar",15)}${date}</span><span>当日 ${values.all} 条　<b>待复核 ${values.waiting}</b></span>${icon("down",16)}
  </button><section class="summary" id="day-summary" aria-label="当日状态汇总">
    <div class="dategroup">
      <div class="datecaption"><span>值班日期</span>${btn('dates','有记录的日期','down','link','title="快速切换有记录的日期"')}</div>
      <div class="dayline">${tiny('prevday','前一天','left','',''+(date==='2000-01-01'?'disabled':''))}
      <div class="datepick">${icon('calendar',17)}<span>${date}</span><input type="date" min="2000-01-01" max="2099-12-31" aria-label="值班日期" name="day" id="day" value="${date}"></div>
      ${tiny('nextday','后一天','right','',''+(date==='2099-12-31'?'disabled':''))}</div>
    </div>
    <div class="stats">${cards.map(([key,label,pic])=>{
      const active=view.page==='board' && (view.status || 'all')===key;
      return `<button class="stat ${key} ${active?'on':''}" data-do="status" data-code="${key}" aria-pressed="${active}" title="筛选当日${label}">
        <span class="statpic">${icon(pic,23)}${key==="all"?"":`<svg class="stat-ring" viewBox="0 0 44 44" aria-hidden="true">
          <circle cx="22" cy="22" r="20"/><circle cx="22" cy="22" r="20" pathLength="100" stroke-dasharray="${100*values[key]/Math.max(1,values.all)} 100"/>
        </svg>`}</span>
        <span class="stext"><span class="slabel">${label}</span><strong>${values[key]}</strong></span>
      </button>`;
    }).join('')}</div>
  </section>`;
}
function mobileTabs() {
  return `<div class="phone-tabs">${[['list','提示列表','list'],['map','点位地图','map'],['detail','人工复核','focus']].map(([k,name,pic])=>btn('tab',name,pic,k===view.tab?'chosen':'',`data-key="${k}" aria-pressed="${k===view.tab}"`)).join('')}</div>`;
}
function empty(text,hint,button='') {
  return `<div class="empty">${icon('inbox',36)}<b>${text}</b><p>${hint}</p>${button}</div>`;
}
function typeTitle(e) { return M.topic(e.type).name+' · '+M.site(e.point).name+' · '+M.states[M.status(e)].name; }
function listView(items,dayData) {
  const reset=view.point||view.type||view.status||view.slot;
  return `<section class="panel queue" aria-label="提示列表">
    <div class="paneltitle"><h2>提示列表 <span class="amount">${items.length}</span></h2>
    ${btn('sort',view.asc?'时间正序':'时间倒序','sort','link '+(view.asc?'ascending':''),'title="切换时间顺序"')}</div>
    <div class="filters">
    ${select('point','筛选点位',M.sites,view.point,'全部点位')}
    ${select('type','筛选类型',M.topics,view.type,'全部类型')}
    ${tiny('clear','清除当日筛选','reset','clear',reset?'':'disabled')}</div>
    ${view.slot?`<div class="activeperiod">${icon('clock',15)} 发生于 ${M.slotLabel(view.slot)} ${tiny('clearslot','取消时段筛选','cross')}</div>`:''}
    <div class="entries" id="entries">
    ${items.length?items.map(event=>{
      const key=M.status(event), topic=M.topic(event.type);
      return `<button class="entry ${event.id===view.id?'selected':''}" data-do="choose" data-id="${event.id}" title="${event.id} · ${typeTitle(event)}" aria-pressed="${event.id===view.id}">
       <span class="typepic">${icon(topic.icon,21)}</span>
       <span class="entrytext"><span class="entrytitle"><b>${topic.name}</b> ${badge(key)}</span>
       <span class="entrysub"><span>${M.site(event.point).name}</span><span class="entryid">${event.id}</span><time>${event.occurred.slice(11)}</time></span></span>
      </button>`;
    }).join(''):empty(dayData.length?'没有符合条件的提示':'当日暂无提示',dayData.length?'可清除筛选，查看当天全部提示。':'可切换日期，或在本机添加一条模拟提示。',
      dayData.length?btn('clear','清除筛选','reset','outline'):btn('add','新增模拟提示','add','outline'))}
    </div>
  </section>`;
}
function mapView(today,chosen) {
  const focused=chosen?.point || view.point;
  const pin=today.sites.find(p=>p.id===focused);
  return `<section class="panel geography" aria-label="点位分布">
  <div class="paneltitle"><h2>点位分布</h2><div class="legend"><span class="haspending">待复核</span><span>待处置</span><span class="done">已办结</span>${today.sites.some(x=>!x.all)?'<span class="vacant">无提示</span>':''}</div></div>
  <div class="mapwindow" id="mapwindow" aria-label="当日全部点位，点选后查看该点全部提示">
    <div class="mapcanvas" id="mapcanvas">${streetArt()}
    ${today.sites.map(p=>`<button data-do="pin" data-point="${p.id}" aria-label="${p.id} ${p.name}，当日 ${p.all} 条，待复核 ${p.waiting} 条，待处置 ${p.confirmed} 条" aria-pressed="${p.id===focused}"
      title="${p.name}　待复核 ${p.waiting}　待处置 ${p.confirmed}　误报 ${p.false}　已处置 ${p.resolved}"
      class="marker ${p.waiting?'pending':p.confirmed?'handling':p.all?'closed':'zero'} ${p.id===focused?'picked':''}" style="left:${p.x}%;top:${p.y}%">
      <span class="bubble">${p.all}</span><span class="place">${p.name}</span></button>`).join('')}</div>
    <div class="compass" aria-hidden="true">N<svg width="18" height="18" viewBox="0 0 18 18"><path d="M9 1 16 17 9 13 2 17Z" fill="#273e61"/><path d="M9 1V13L16 17Z" fill="#89a4c6"/></svg></div>
    <div class="mapstamp">AI 辅助绘制 · 点位当日总数</div>
    <div class="zoom">${tiny('zin','放大地图','add','',view.zoom>=2?'disabled':'')}${tiny('zout','缩小地图','minus','',view.zoom<=1?'disabled':'')}${tiny('center','定位所选点位','locate')}</div>
  </div>
  <div class="mapinfo">${icon('pin',21)}<div><b>${pin?pin.name+' · '+pin.id:'全部点位'}${chosen?`<small class="map-event">${chosen.id}</small>`:''}</b><span>当日 ${pin?pin.all:today.totals.all} 条　待复核 ${pin?pin.waiting:today.totals.waiting}　待处置 ${pin?pin.confirmed:today.totals.confirmed}</span></div>
  ${pin?btn('pin','查看该点','right','link reverse',`data-point="${pin.id}"`):btn('clear','所有提示','right','link reverse')}</div></section>`;
}
function timelineItems(event) {
  const logs=[{at:event.created.at,by:event.created.by,to:'waiting',reason:'登记模拟提示，等待人工复核。'}, ...event.logs];
  return `<ol>${logs.reverse().map(x=>`<li class="${x.to}"><div><b>${x.from?M.states[x.from].name+' → ':''}${M.states[x.to].name}</b><span>${x.by}</span></div><time>${stamp(x.at)}</time><p>${x.reason}${x.result?'。处置结果为'+x.result+'。':''}</p></li>`).join('')}</ol>`;
}
function history(event) {
  return `<div class="historywrap"><details class="timeline" ${view.expanded?'open':''}>
    <summary>${icon('history',17)}记录追溯 <span class="amount">${event.logs.length+1}</span> ${icon('down',15,'chev')}</summary>
    ${timelineItems(event)}</details>${btn('audit','完整记录','expand','link audit')}</div>`;
}
function detailView(event,today) {
  const head=`<div class="paneltitle"><h2>提示详情</h2>${event?`<span class="eventcode">${event.id}</span>`:''}</div>`;
  if (!event) return `<section class="panel inspection">${head}${empty('暂无选中提示','请选择列表中的一条提示查看截图及复核记录。',btn('tab','返回列表','list','outline','data-key="list"'))}</section>`;
  const state=M.status(event), type=M.topic(event.type);
  const hint={
    waiting:'请先复核。确认后才可登记处置。',
    confirmed:'已确认待处置，请在人工跟进后登记结果。',
    false:'已标记为误报，复核结束，不可重复登记。',
    resolved:'已登记处置结果，复核结束，不可重复登记。'
  }[state];
  return `<section class="panel inspection" aria-label="提示详情">${head}
  <div class="inspectbody" data-event="${event.id}">
  <div class="factstitle"><h3>${type.name}</h3>${badge(state)}</div>
  <div class="facts">${icon('pin',15)}${M.site(event.point).name}<span></span>${icon('clock',15)}${event.occurred.slice(11)}<em>#${type.id}</em></div>
  <div class="shotbox">
    <button class="evidence" data-do="backtoevent" title="定位列表中的 ${event.id}" aria-label="查看对应列表项 ${event.id}">${evidenceArt(event)}</button>
    ${tiny('expand','放大模拟截图','expand','expand')}
  </div>
  <p class="finding">${M.message(event)}</p>
  <div class="review">
    <div class="actionrow">${actions.map(to=>{
      const a=M.actions[to], ok=a.from===state;
      return btn('review',a.name,a.icon,ok?'go '+to:'inactive',`data-to="${to}" title="${ok?'人工'+a.name:hint}" ${ok?'':'disabled'}`);
    }).join('')}</div>
    <div class="statehint"><span>${hint}</span>
    ${today.totals.waiting>(state==='waiting'?1:0)?btn('nextwaiting','下一条待复核','next','link reverse','title="查看当日下一条待复核提示，清除点位、类型及时段筛选"'):''}</div>
  </div>${history(event)}</div></section>`;
}
function printHeading(today) {
  return `<div class="printheading"><h1>平安街区 · 值班日报</h1><strong>${today.date}　${space.name}</strong>
    <p>以北京时间自然日为准，按事件发生时间归档。每个编号只计一次，取生成日报时的状态。</p></div>`;
}
function periodChart(today) {
  const peak=Math.max(...today.slots.map(r=>r.all),0);
  const spans=today.slots.filter(r=>peak>0&&r.all===peak);
  const label=peak?(spans.length===1?'高峰 '+spans[0].name:spans.length+' 个时段并列最高')+'，'+peak+' 条':'当日没有提示';
  return `<section class="panel period-panel" aria-label="发生时段分布">
    <div class="period-head"><h2>${icon('activity',18)}发生时段</h2><p>${label}</p>
    <div class="period-legend">${codes.map(k=>`<span class="${k}">${M.states[k].name}</span>`).join('')}</div>
    <small>每两小时统计一次，可点柱形回查</small></div>
    <div class="bars">${today.slots.map(r=>`<button type="button" data-do="drill" data-key="slot" data-code="all" data-id="${r.id}"
      aria-label="${r.name} 共 ${r.all} 条，待复核 ${r.waiting} 条，待处置 ${r.confirmed} 条"
      title="${r.name}　${r.all} 条，待复核 ${r.waiting}，待处置 ${r.confirmed}" ${r.all?'':'disabled'}>
      <span class="column"><b>${r.all||''}</b><i style="height:${r.all/(peak||1)*100}%">${['waiting','confirmed','resolved','false'].map(k=>`<i class="${k}" style="flex:${r[k]}"></i>`).join('')}</i></span>
      <span class="hour">${r.id}<em>:00</em></span></button>`).join('')}</div>
  </section>`;
}
function dailyView(today) {
  const table=(heading, items, key)=>{
    const biggest=Math.max(1,...items.map(d=>d.all));
    return `<section class="panel distribution"><div class="paneltitle"><h2>${heading}</h2><small>点击数字查看明细</small></div>
      <table><thead><tr><th>${key==='type'?'提示类型':'点位名称'}</th><th>总数</th><th>待复核</th><th title="已确认待处置">待处置</th><th>误报</th><th>已处置</th></tr></thead>
      <tbody>${items.map(d=>`<tr><td><span>${d.name}</span><i class="bar" aria-hidden="true" style="width:${(d.all/biggest)*100}%">${codes.map(k=>`<i class="${k}" style="flex:${d[k]}"></i>`).join("")}</i></td>
      ${['all',...codes].map(k=>`<td><button data-do="drill" data-key="${key}" data-code="${k}" data-id="${d.id}" title="${d.name} · ${M.states[k]?.name || '全部'}" ${d[k]?'':'disabled'}>${d[k]}</button></td>`).join('')}</tr>`).join('')}</tbody></table></section>`;
  };
  const totals=today.totals;
  const csv=btn('csv','导出 CSV','download','outline');
  return `<article class="report">
    <div class="reporthead">
      <div><h1>值班日报 <span>${today.date} · ${space.name}</span></h1>
      <p>北京时间 00:00 至次日 00:00 前发生的提示，按编号去重，统计当前状态。未受看板筛选影响。</p></div>
      <div class="reporttools">${csv}${btn('print','打印 / PDF','printer','primary')}</div>
    </div>
    <div class="balanced">${icon('checkCircle',18)}<b>状态核对一致</b><span>${totals.waiting} 待复核 ＋ ${totals.confirmed} 已确认待处置 ＋ ${totals.false} 误报 ＋ ${totals.resolved} 已处置 ＝ ${totals.all} 条</span></div>
    ${periodChart(today)}
    <div class="distributiongrid">${table('按类型统计',today.topics,'type')}<div class="pointside">${table('按点位统计',today.sites,'point')}
      <div class="panel turnover"><h2>交接关注</h2>${totals.waiting+totals.confirmed?`<p>还有 <b>${totals.waiting+totals.confirmed}</b> 条提示需要人工跟进。</p><div>${btn('status','待复核 '+totals.waiting,'clock','outline','data-code="waiting"')}${btn('status','待处置 '+totals.confirmed,'checkCircle','outline','data-code="confirmed"')}</div>`:'<p>本日没有待复核或待处置的提示。</p>'}</div></div></div>
    <section class="panel records"><div class="paneltitle"><h2>当日提示明细 <span class="amount">${totals.all}</span></h2><small>选择事件回到复核台</small></div>
    ${today.data.length?'<div class="record labelrow"><span>事件编号</span><span>发生时间</span><span>提示类型</span><span>所在点位</span><span>当前状态</span><span>人工复核</span></div>':''}
    ${today.data.length?today.data.map(e=>`<button class="record" data-do="record" data-id="${e.id}"><span>${e.id}</span><time>${e.occurred.slice(11)}</time><b>${M.topic(e.type).name}</b><span>${M.site(e.point).name}</span>${badge(M.status(e))}<span>${e.logs.length} 次操作</span>${icon('right',16)}</button>`).join(''):empty('本日没有提示','换个日期可查看其他记录。')}</section>
    <footer>平安街区 · 模拟数据 · 仅供导师席验收　生成于 ${stamp(M.clock())}（北京时间）</footer>
  </article>`;
}

