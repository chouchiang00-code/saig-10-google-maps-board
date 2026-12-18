/* 此脚本只在地图专用来源执行。接收单次密钥与固定点位编号，不读取看板。 */
(()=>{
  'use strict';
  const points=__POSITIONS__;
  const nonce=document.currentScript.nonce;
  let port, map, selected='',ready=false, failed=false,overview=true,observer;
  const markers=new Map();
  function send(action,id){ if(port)port.postMessage(id?{action,id}:{action}); }
  function error(){if(!failed){ failed=true;send('error'); }}
  function fit(){
    if(!map)return;
    overview=true;
    const bounds=new google.maps.LatLngBounds();
    for(const {lat,lng} of points)bounds.extend({lat,lng});
    map.fitBounds(bounds,48);
  }
  function select(id,pan=true){
    if(!markers.has(id))return;
    selected=id;
    for(const [key,entry] of markers) {
      entry.tag.classList.toggle('active',key===selected);
      entry.marker.zIndex=key===selected?10:1;
    }
    if(pan){
      overview=false;
      const {lat,lng}=markers.get(id).point;
      map.panTo({lat,lng});
    }
  }
  function install(boot){
    window.gm_authFailure=error;
    window.startMap=async()=>{
      try{
        const [{Map:GoogleMap},{AdvancedMarkerElement}]=await Promise.all([
          google.maps.importLibrary('maps'),google.maps.importLibrary('marker')
        ]);
        if(failed)return;
        const node=document.getElementById('geo');
        map=new GoogleMap(node,{
          center:{lat:30.59965,lng:114.30475},zoom:14,mapId:boot.mapId,
          mapTypeControl:true,mapTypeControlOptions:{style:google.maps.MapTypeControlStyle.HORIZONTAL_BAR,mapTypeIds:['roadmap','hybrid']},
          streetViewControl:false,fullscreenControl:false,zoomControl:true,rotateControl:false,gestureHandling:'greedy',
          clickableIcons:false,keyboardShortcuts:true
        });
        for(const point of points) {
          const {id,lat,lng}=point;
          const tag=document.createElement('div');tag.className='station';tag.textContent=id;
          const marker=new AdvancedMarkerElement({position:{lat,lng},title:'模拟点位 '+id,map,gmpClickable:true});
          marker.append(tag);
          marker.addEventListener('gmp-click',()=>{select(id,false);send('pick',id)});
          markers.set(id,{marker,tag,point});
        }
        google.maps.event.addListenerOnce(map,'tilesloaded',()=>{
          if(!failed&&!ready){ready=true;send('ready')}
        });
        map.addListener('dragstart',()=>{overview=false});
        port.onmessage=({data})=>{
          if(data?.action==='fit')fit();
          if(data?.action==='select')select(data.id);
        };
        observer=new ResizeObserver(()=>{if(overview&&node.clientWidth>0)fit()});
        observer.observe(node);
        fit();
      }catch{error()}
    };
    const uri=new URL('https://maps.googleapis.com/maps/api/js');
    uri.search=new URLSearchParams({key:boot.key,loading:'async',v:'weekly',language:'zh-CN',libraries:'marker',callback:'startMap',auth_referrer_policy:'origin'}).toString();
    boot.key='';
    const sdk=document.createElement('script');
    sdk.nonce=nonce;sdk.referrerPolicy='origin';sdk.async=true;sdk.onerror=error;
    sdk.src=uri.href;document.head.append(sdk);
  }
  function accept(event){
    if(port || event.source!==parent || event.origin!==deskOrigin || event.data?.action!=='init' || !event.ports[0])return;
    if(!/^[A-Za-z0-9_-]{20,128}$/.test(event.data.key||'')||!/^[A-Za-z0-9_-]{4,64}$/.test(event.data.mapId||''))return;
    window.removeEventListener('message',accept);
    port=event.ports[0];install(event.data);
  }
  window.addEventListener('message',accept);
  window.addEventListener('keydown',event=>{if(event.key==='Escape')send('exit')});
})();
