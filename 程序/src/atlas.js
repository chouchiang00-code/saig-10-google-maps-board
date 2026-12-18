/* 独立于业务记录的地图视图。首次进入一律离线，跨设备只同步所选事件。 */
const Atlas=(()=>{
  let mode='local', wide=false, hint='', credential=null, channel=null, target='', busy=false;
  let reachability, waitingTimer, requestId=0, mapFrame=null, mapObserver, lastPoint='';
  const surface=document.createElement('div');
  surface.id='mapSurface';surface.hidden=true;
  document.body.append(surface);
  const attention=sites=>sites.filter(p=>p.waiting).length;
  const getId=()=>shown?.point||view.point||'';
  const pointClass=p=>p.waiting?'pending':p.all?'done':'zero';
  const statLine=p=>`当日 ${p.all} 条，待复核 ${p.waiting} 条，待处置 ${p.confirmed} 条`;
  const accessible=p=>`${p.id} ${p.name}，${statLine(p)}`;
  function externalLink(site) {
    return `<a href="${esc(site.external)}" target="_blank" rel="noreferrer noopener" referrerpolicy="no-referrer" class="map-ext" aria-label="在 Google 地图中打开 ${site.id} 模拟坐标（新窗口）" title="在 Google 地图打开模拟坐标">${icon('external',16)}<span>打开地图</span></a>`;
  }
  function localLayer(today,focused) {
    return `<div class="mapcanvas" id="mapcanvas">${streetArt()}
      ${today.sites.map(p=>`<button data-do="pin" data-point="${p.id}" aria-label="${accessible(p)}" aria-pressed="${p.id===focused}"
        class="marker ${pointClass(p)} ${p.id===focused?'picked':''}" style="left:${p.x}%;top:${p.y}%">
        <span class="bubble">${p.all}</span><span class="place">${p.name}</span></button>`).join('')}</div>
      <div class="compass" aria-hidden="true">N<svg width="18" height="18" viewBox="0 0 18 18"><path d="M9 1 16 17 9 13 2 17Z" fill="#273e61"/><path d="M9 1V13L16 17Z" fill="#89a4c6"/></svg></div>
      <div class="mapstamp">AI 辅助示意 · 数字为当日提示数</div>
      <div class="zoom">${tiny('zin','放大地图','add','',view.zoom>=2?'disabled':'')}${tiny('zout','缩小地图','minus','',view.zoom<=1?'disabled':'')}${tiny('center','定位所选点位','locate')}</div>`;
  }
  function rail(today,focused) {
    return `<div class="map-lead">
      <div><b>点位巡看</b><span>${today.date.slice(5).replace('-',' / ')} · ${today.sites.length} 个模拟点位</span></div>
      ${btn('map-next','下一待复核点','next','atlas-next',attention(today.sites)?'':'disabled')}
    </div>
    <div class="map-sites" aria-label="六个模拟点位">
    ${today.sites.map(p=>`<button type="button" data-do="map-site" data-point="${p.id}" class="site-tile ${pointClass(p)}" aria-pressed="${p.id===focused}" aria-label="${accessible(p)}" title="${accessible(p)}">
        <span class="site-id">${p.id}</span><span class="site-name">${p.name}</span><span class="site-total">${p.all}<small> 条</small></span>
        <span class="site-count">${p.waiting?'待复核 '+p.waiting:p.all?'已复核':'无提示'}</span>
    </button>`).join('')}</div>`;
  }
  function focusQueue(today,focused) {
    const events=focused?today.data.filter(e=>e.point===focused):today.data;
    const done=today.totals.all-today.totals.waiting;
    return `<div class="patrol-summary">
      <span>当日复核进度</span><strong>${done} / ${today.totals.all}</strong>
      <progress max="${today.totals.all||1}" value="${done}" aria-label="当日已复核数量"></progress></div>
      <div class="patrol-title">${focused?M.site(focused).name:'全部点位'} · ${events.length} 条提示</div>
      <div class="patrol-queue">${events.map(e=>`<button type="button" data-do="map-event" data-id="${e.id}" aria-pressed="${e.id===shown?.id}"><span><b>${M.topic(e.type).name}</b><small>${e.occurred.slice(11)}　${e.id}</small></span>${badge(M.status(e))}${icon('right',15)}</button>`).join('')||'<p>该点位当日暂无提示</p>'}</div>`;
  }
  function panel(today,chosen) {
    const online=mode!=='local', multi=mode==='multi';
    const focused=chosen?.point||view.point||'';
    const pin=today.sites.find(p=>p.id===focused);
    const site=MapSites.site(focused||'P03');
    const count=pin||today.totals;
    const network=online?'在线地图仅显示模拟坐标，事件与截图留在本地':'点击后联网查看当前模拟坐标，事件与截图留在本地';
    return `<section class="panel geography ${online?'is-google':''} ${wide?'map-wide':''}" aria-label="点位分布">
      <div class="paneltitle map-head">
        <h2>${icon('map',19)}点位分布</h2>
        <div class="map-choices" role="group" aria-label="地图来源">
          ${btn('map-local','离线总览','','',`aria-pressed="${!online}"`)}
          ${btn('map-google','Google 地图','globe','',`aria-pressed="${online}" title="${network}"`)}
        </div>
        ${tiny('map-wide',wide?'退出全屏地图':'全屏地图',wide?'collapse':'expand','wide-button',`aria-pressed="${wide}"`)}
      </div>
      ${hint?`<div role="status" class="map-message">${icon('info',16)}<span>${esc(hint)}</span>${btn('map-retry','重试','','link') }${tiny('map-dismiss','关闭提示','cross')}</div>`:''}
      <div class="map-layout">
       <div class="map-center">
        <div class="atlas-tools">
        ${online?`<div class="geo-caption"><span class="geo-light"></span><b>${multi?'多点地图':(pin?pin.id+' · '+pin.name:'中心广场示例')}</b><span class="geo-coords">${site.label}</span><small>模拟坐标</small></div>
          <div class="geo-actions">${multi?tiny('map-overview','显示全部点位','locate'):''}${!D.phone?btn('map-settings',multi?'单点地图':'多点模式','layers','link geo-mode'):''}${externalLink(site)}</div>`:
          `<div class="legend"><span class="haspending">有待复核</span><span>已复核</span>${today.sites.some(p=>!p.all)?'<span class="vacant">无提示</span>':''}</div>
          ${btn('map-next','下一待复核点','next','atlas-next',attention(today.sites)?'':'disabled')}`}
        </div>
        <div class="mapwindow" id="mapwindow" aria-label="${online?'Google 地图，仅为模拟位置':'当日全部点位，点选后查看该点全部提示'}">
          ${online?`<div class="map-connecting" role="status"><span></span>正在连接 Google 地图…</div>`:localLayer(today,focused)}
        </div>
        <div class="mapinfo">
          <span class="map-pin-icon">${icon('pin',19)}</span>
          <div><b>${pin?pin.name+' · '+pin.id:'全部点位'}</b><span>当日 ${count.all} 条　待复核 ${count.waiting}<em>　待处置 ${count.confirmed}</em></span></div>
          ${online?tiny('map-refresh','重新定位并加载地图','locate'):''}
          ${pin?btn('pin','查看该点','right','link reverse',`data-point="${pin.id}"`):btn('clear','所有提示','right','link reverse')}
        </div>
       </div>
       <aside class="patrol" aria-label="点位巡看">${rail(today,focused)}${wide?focusQueue(today,focused):''}</aside>
      </div>
    </section>`;
  }
  function place() {
    const host=$('#mapwindow'), rect=host?.getBoundingClientRect();
    if(!mapFrame||!rect||rect.width<1||rect.height<1||mode==='local'||view.page!=='board'){
      surface.hidden=true;return;
    }
    Object.assign(surface.style,{top:rect.top+'px',left:rect.left+'px',width:rect.width+'px',height:rect.height+'px'});
    surface.hidden=false;
  }
  function discard(){
    ++requestId;
    clearTimeout(waitingTimer);
    reachability?.abort();reachability=null;
    channel?.close();channel=null;
    mapFrame?.remove();mapFrame=null;surface.hidden=true;
    surface.replaceChildren();target='';lastPoint='';busy=false;
  }
  function offline(message=''){
    discard();credential=null;mode='local';hint=message;
    if(view)render({keepScroll:true});
  }
  function fail(message,id) {
    if(id!==requestId)return;
    offline(message);
  }
  function sendPoint() {
    const current=getId();
    if(!busy&&channel&&current!==lastPoint){
      channel.postMessage(current?{action:'select',id:current}:{action:'fit'});
      lastPoint=current;
    }
  }
  function select(id) {
    if(!M.site(id)||saving||modal.open||view.page!=='board')return;
    jumpPin(id,true);if(shown)shareFocus(shown.id);
  }
  function loaded(id){
    if(id!==requestId)return;
    clearTimeout(waitingTimer);busy=false;surface.classList.add('settled');
    mapFrame?.removeAttribute('aria-busy');
    const status=$('.map-connecting');
    if(status)status.hidden=true;
    if(mode==='multi')sendPoint();
  }
  function loadMap(request) {
    discard();target=request;busy=true;
    const id=requestId,frame=document.createElement('iframe');
    mapFrame=frame;
    frame.className='geo-live';
    frame.title=mode==='multi'?'Google 地图 · 六个模拟点位':'Google 地图 · '+M.site(request).name+'（模拟位置）';
    frame.allow="geolocation 'none'; camera 'none'; microphone 'none'; payment 'none'";
    frame.referrerPolicy='no-referrer';frame.setAttribute('aria-busy','true');
    surface.className='';surface.hidden=true;
    frame.onerror=()=>fail('Google 地图连接失败，已恢复离线总览。',id);
    waitingTimer=setTimeout(()=>fail('Google 地图响应超时，已恢复离线总览。',id),22000);
    if(mode==='multi'){
      startMulti(frame,id).catch(()=>fail('多点地图未能启动，可使用免密钥的 Google 单点地图。',id));
    }else{
      const url=MapSites.site(request).embed;
      // 浏览器的跨域 iframe 在 DNS 失败时也可能触发 load。并行探测地图公共入口，仅检查服务是否可达。
      // 仅在手动选择在线地图后请求，不携带凭据、事件、联动地址或配对码。
      reachability=new AbortController();
      const reachable=fetch('https://www.google.com/maps/',{method:'HEAD',mode:'no-cors',credentials:'omit',referrerPolicy:'no-referrer',signal:reachability.signal});
      const rendered=new Promise(resolve=>{frame.onload=resolve});
      // 如果地图已加载而探测较慢，最多再等 650 ms，避免被辅助请求拖住。
      let grace;
      const reachableOrGrace=Promise.race([reachable,new Promise(resolve=>{
        rendered.then(()=>{grace=setTimeout(resolve,650)});
      })]);
      Promise.all([reachableOrGrace,rendered]).then(()=>{clearTimeout(grace);loaded(id)},()=>{
        clearTimeout(grace);fail('无法连接 Google 地图，已恢复离线总览。',id)
      });
      frame.src=url;
      surface.replaceChildren(frame);place();
    }
  }
  async function startMulti(frame,id){
    const {origin,path}=await D.request('/maps/start',{});
    if(id!==requestId||!credential)return;
    if(!/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(origin)||!/^\/map\/[A-Za-z0-9_-]{24}$/.test(path))throw Error('地图来源无效');
    const current=credential;credential=null;
    frame.onload=()=>{
      if(id!==requestId||channel)return;
      const transport=new MessageChannel();
      channel=transport.port1;
      channel.onmessage=({data})=>{
        if(id!==requestId||!data)return;
        if(data.action==='ready')loaded(id);
        if(data.action==='pick'&&M.site(data.id))select(data.id);
        if(data.action==='error')fail('多点授权失败或底图不可用，请核对浏览器密钥与来源限制。',id);
        if(data.action==='exit'&&wide)toggleWide();
      };
      frame.contentWindow.postMessage({action:'init',key:current.key,mapId:current.mapId},origin,[transport.port2]);
      current.key='';
    };
    frame.src=origin+path;
    surface.replaceChildren(frame);place();
  }
  function refresh(){
    mapObserver?.disconnect();
    const node=$('#mapwindow');
    const visible=node&&node.clientWidth>0&&node.clientHeight>0;
    if(view.page!=='board')wide=false;
    const expanded=wide&&view.page==='board';
    document.body.classList.toggle('show-patrol',expanded);
    if(node)mapObserver?.observe(node);
    if(!node||mode==='local'||!visible){place();return}
    if(mapFrame&&!busy&&$('.map-connecting'))$('.map-connecting').hidden=true;
    const key=mode==='multi'?'multi':getId()||'P03';
    if(target!==key)loadMap(key);
    else if(mode==='multi')sendPoint();
    place();
  }
  function toggleWide(){
    wide=!wide;
    view.tab='map';
    window.scrollTo(0,0);
    render({keepScroll:true});
    $('[data-do="map-wide"]')?.focus({preventScroll:true});
  }
  function google(single=false){
    if(mode==='multi'&&!single)return;
    if(!navigator.onLine)return offline('当前无网络，仍可在离线总览查看与复核。');
    hint='';mode='google';credential=null;
    view.tab='map';render({keepScroll:true});
  }
  function setup(){
    if(D.phone)return;
    if(mode==='multi')return google(true);
    openBox('Google 多点地图',`<p class="help">在同一张 Google 地图上选择六个模拟点位，支持街道与卫星视图。单点地图无需输入密钥。</p>
      <label>Maps JavaScript API 浏览器密钥<input class="map-input" id="maps-key" type="password" autocomplete="off" spellcheck="false" required maxlength="128" placeholder="仅本次加载使用"></label>
      <label>地图 ID（选填）<input class="map-input" id="maps-id" autocomplete="off" spellcheck="false" maxlength="64" placeholder="演示默认 DEMO_MAP_ID"></label>
      <p class="help muted">使用 Google Cloud 中已启用 Maps JavaScript API 的浏览器密钥，建议限定来源为 <b>http://127.0.0.1:8311/*</b>。请按 Google 项目设置核对计费与配额。密钥不会保存在本地记录，也不会发给手机。</p>`,'map-unlock','启用多点地图');
  }
  function unlock(){
    if(D.phone||!modal.open)return;
    const key=$('#maps-key',modal)?.value.trim(),mapId=$('#maps-id',modal)?.value.trim()||'DEMO_MAP_ID';
    if(!/^[A-Za-z0-9_-]{20,128}$/.test(key||'')||!/^[A-Za-z0-9_-]{4,64}$/.test(mapId))return formError('请检查浏览器密钥及地图 ID，勿粘贴完整网址。');
    if(!navigator.onLine)return formError('设备未联网，仍可使用离线总览。');
    $('#maps-key',modal).value='';
    modal.close();credential={key,mapId};mode='multi';hint='';render({keepScroll:true});
  }
  function action(act,point,id){
    switch(act) {
      case 'map-local':return offline();
      case 'map-google':case 'map-retry':return google();
      case 'map-dismiss':hint='';return render({keepScroll:true});
      case 'map-site':return select(point);
      case 'map-next':{
        const next=MapSites.attention(M.report(space.events,view.date).sites,getId());
        if(!next)return;
        cleanFilters();view.point=next;view.status='waiting';view.id='';view.tab='map';view.zoom=1;
        render({keepScroll:true});if(shown)shareFocus(shown.id);return;
      }
      case 'map-refresh':
        if(channel&&mode==='multi'){channel.postMessage({action:'select',id:getId()||'P03'});return}
        if(mode==='google'){discard();refresh()}return;
      case 'map-overview':channel?.postMessage({action:'fit'});return;
      case 'map-event':wide=false;enterEvent(id);shareFocus(id);return;
      case 'map-settings':return setup();
      case 'map-wide':return toggleWide();
    }
  }
  if(typeof ResizeObserver!=='undefined')mapObserver=new ResizeObserver(place);
  window.addEventListener('scroll',place,{passive:true});
  window.addEventListener('resize',place);
  window.addEventListener('offline',()=>{if(mode!=='local')offline('网络已断开，已恢复离线总览。')});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&wide&&!modal.open&&!document.querySelector('dialog[open]')){e.preventDefault();toggleWide()}
  });
  return {panel,action,refresh,unlock,shrink(){wide=false},get wide(){return wide}};
})();
