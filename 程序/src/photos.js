/* 照片仅解释环境。模拟截图按事件单独绘制，公共照片不进入业务记录。 */
const PhotoDesk=(()=>{
  const catalog=__PHOTO_CATALOG__;
  const inline=__PHOTO_INLINE__;
  const byPoint=new Map(), resources=new Map(),failed=new Set();
  for(const entry of catalog){
    const point=entry.id.slice(0,3);
    if(!byPoint.has(point))byPoint.set(point,[]);
    byPoint.get(point).push(entry);
  }
  let selected='',index=0,drawn=true;
  const pool=event=>byPoint.get(event.point)||[];
  // 依场所与演示类型选择视角。复核结果、事件编号和手机状态均不影响选片。
  function first(event){
    const prefer={P01:{'01':0,'07':1},P02:{'09':1,'07':2},P03:{'04':1,'08':2},P04:{'07':1},P05:{'02':1,'06':0},P06:{'08':1}};
    return prefer[event.point]?.[event.type]??(event.variant===1?1:0);
  }
  function choose(event){
    const key=space.id+'|'+event.id;
    if(key!==selected){
      selected=key;index=first(event)%pool(event).length;drawn=true;
    }
    return pool(event)[index];
  }
  function src(photo){
    if(!inline)return '/photos/'+photo.id+'.jpg';
    if(!resources.has(photo.id)){
      const raw=atob(inline[photo.id]);
      const bytes=new Uint8Array(raw.length);
      for(let n=0;n<raw.length;n++)bytes[n]=raw.charCodeAt(n);
      resources.set(photo.id,URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'})));
    }
    return resources.get(photo.id);
  }
  function img(photo,cls='',decorative=false){
    return `<img class="${cls}" data-ref-image="${photo.id}" src="${src(photo)}" width="${photo.width}" height="${photo.height}" style="object-position:50% ${photo.focus}%" alt="${decorative?'':esc(photo.name+'，'+photo.alt)}" decoding="async" referrerpolicy="no-referrer" draggable="false">`;
  }
  function thumbnail(event){
    const refs=pool(event),active=event.id===shown?.id&&selected===space.id+'|'+event.id;
    const preferred=refs[active?index:first(event)%refs.length];
    const fallback=`<span class="typepic">${icon(M.topic(event.type).icon,21)}</span>`;
    if(!preferred||failed.has(preferred.id))return fallback;
    return `<span class="place-thumb" title="${esc(preferred.name)} · 公开环境参考 · ${esc(preferred.author)} · ${preferred.license}">${img(preferred,'',true)}${fallback}</span>`;
  }
  function arrows(event){
    return `<div class="photo-arrows">${tiny('photo-prev','上一张参考照片','left')}<span aria-live="polite">${index+1} / ${pool(event).length}</span>${tiny('photo-next','下一张参考照片','right')}</div>`;
  }
  function panel(event){
    const photo=choose(event);
    const broken=!photo||failed.has(photo.id),sim=drawn||broken;
    const ref=sim?'':`<div class="public-image">
      <button type="button" class="open-still" data-do="photo-open" aria-label="放大实景参考，${esc(photo.name)}，查看来源">${img(photo,'ref-main')}
        <span class="ref-caution">公开照片 · 非事件现场</span>
        <span class="ref-expand">${icon('expand',17)}</span>
        <span class="ref-caption"><b>${esc(photo.name)}</b><small>${photo.date.slice(0,4)}　${esc(photo.author)} · ${photo.license}</small></span>
      </button></div>`;
    const simulation=`<div class="shotbox" ${sim?'':'hidden'}>
        <button class="evidence" type="button" data-do="backtoevent" title="定位列表中的 ${event.id}" aria-label="查看对应列表项 ${event.id}">${evidenceArt(event)}</button>
        ${tiny('expand','放大模拟截图','expand','expand')}
      </div>`;
    return `<div class="ref-view" data-ref-event="${event.id}">
      <div class="ref-controls">
        <div class="ref-choice" role="group" aria-label="图片类型">
          <button type="button" data-do="photo-shot" aria-pressed="${sim}">模拟截图</button>
          <button type="button" data-do="photo-real" aria-pressed="${!sim}">实景参考</button>
        </div>
        ${sim?btn('expand','放大截图','expand','link ref-zoom'):arrows(event)}
      </div>
      ${broken&&!drawn?`<div class="photo-unavailable" role="status">照片不可用，已显示模拟截图。${btn('photo-next','换一张','right','link')}</div>`:''}
      ${ref}${simulation}
      <div class="ref-under">
        <button type="button" class="ref-index" data-do="backtoevent" title="定位对应列表项">${icon('locate',14)}${event.id}</button>
        ${sim?'<span>模拟场景 · 须人工复核</span>':btn('photo-open','照片来源','info','link ref-info')}
      </div>
    </div>`;
  }
  function external(href,label) {
    return `<a href="${esc(href)}" rel="noopener noreferrer" target="_blank" referrerpolicy="no-referrer">${esc(label)}${icon('external',14)}</a>`;
  }
  function inspect(){
    if(!shown)return;
    const photo=choose(shown);
    const chooser=pool(shown).map((entry,n)=>`<button type="button" data-do="photo-pick" data-key="${n}" title="${esc(entry.name)}" aria-pressed="${n===index}" aria-label="${esc(entry.name)}">${failed.has(entry.id)?'缺图':img(entry,'',true)}</button>`).join('');
    openBox('实景参考 · '+shown.point+' '+M.site(shown.point).name,`
      <div class="light-photo">${failed.has(photo.id)?'<span>此照片不可用，请切换其他照片。</span>':img(photo,'ref-large')}</div>
      <div class="ref-browse"><div class="ref-contact">${chooser}</div>${arrows(shown)}</div>
      <div class="ref-note"><div class="ref-author"><h3>${esc(photo.name)}</h3><span>${photo.date}</span></div>
      <div class="ref-attribution"><span>摄影　${esc(photo.author)}</span>${external(photo.licenseUrl,photo.license)}${external(photo.source,'Wikimedia Commons 原页')}</div>
      <p>公开摄影作品，仅供了解场地布局。实际拍摄位置与演示坐标不同，照片中的人、车和地点与模拟提示无关。</p></div>`,'','',true);
    modal.classList.add('ref-dialog');
  }
  function patch(){
    const node=$('.ref-view');
    if(node&&shown){
      node.outerHTML=panel(shown);
      const row=$('.entry.selected');
      const old=row?.querySelector('.place-thumb,.typepic');
      if(old)old.outerHTML=thumbnail(shown);
    }
  }
  function act(action,key){
    if(!shown)return;
    const all=pool(shown);
    const expanded=modal.open&&modal.classList.contains('ref-dialog');
    if(action==='photo-open')return inspect();
    if(action==='photo-shot')drawn=true;
    else {
      drawn=false;
      if(action==='photo-prev')index=(index+all.length-1)%all.length;
      if(action==='photo-next')index=(index+1)%all.length;
      if(action==='photo-pick'&&all[Number(key)])index=Number(key);
      if(action==='photo-real')failed.delete(all[index]?.id);
    }
    patch();
    if(expanded)inspect();
    const scope=expanded?modal:$('.ref-view');
    const next=action==='photo-pick'?'[data-do="photo-pick"][aria-pressed=true]':'[data-do="'+action+'"]';
    if(scope)$(next,scope)?.focus({preventScroll:true});
  }
  document.addEventListener('keydown',e=>{
    if(!modal.open||!modal.classList.contains('ref-dialog')||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();act(e.key==='ArrowLeft'?'photo-prev':'photo-next');
    }
  });
  document.addEventListener('error',e=>{
    const image=e.target, id=image?.dataset?.refImage;
    if(!id||!image.isConnected)return;
    failed.add(id);
    const mini=image.closest('.place-thumb');
    if(mini)mini.classList.add('unavailable');
    if(image.classList.contains('ref-main'))patch();
    if(image.closest('.ref-dialog'))inspect();
  },true);
  return {panel,thumbnail,act};
})();
