/* 六个虚构点位，坐标仅作地图演示。embed 通过 Google 地图的「分享 → 嵌入地图」逐一取得。
 * 唯一对外参数来自这份固定白名单，任何事件字段、工作区和配对参数均不得拼入 URL。 */
const MapSites=(()=>{
  const locations={
    P01:[30.606300,114.300100,'https://www.google.com/maps/embed?pb=!1m17!1m12!1m3!1d3433.9809694510172!2d114.3001!3d30.606299999999997!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m2!1m1!2zMzDCsDM2JzIyLjciTiAxMTTCsDE4JzAwLjQiRQ!5e0!3m2!1szh-CN!2sjp!4v1797572330544!5m2!1szh-CN!2sjp'],
    P02:[30.604400,114.309500,'https://www.google.com/maps/embed?pb=!1m17!1m12!1m3!1d3434.048330023531!2d114.3095!3d30.6044!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m2!1m1!2zMzDCsDM2JzE1LjgiTiAxMTTCsDE4JzM0LjIiRQ!5e0!3m2!1szh-CN!2sjp!4v1797572339458!5m2!1szh-CN!2sjp'],
    P03:[30.599650,114.304750,'https://www.google.com/maps/embed?pb=!1m17!1m12!1m3!1d3434.216714933271!2d114.30475!3d30.599649999999993!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m2!1m1!2zMzDCsDM1JzU4LjciTiAxMTTCsDE4JzE3LjEiRQ!5e0!3m2!1szh-CN!2sjp!4v1797571724415!5m2!1szh-CN!2sjp'],
    P04:[30.598100,114.311000,'https://www.google.com/maps/embed?pb=!1m17!1m12!1m3!1d3434.2716564803923!2d114.31099999999999!3d30.5981!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m2!1m1!2zMzDCsDM1JzUzLjIiTiAxMTTCsDE4JzM5LjYiRQ!5e0!3m2!1szh-CN!2sjp!4v1797572351594!5m2!1szh-CN!2sjp'],
    P05:[30.594900,114.299200,'https://www.google.com/maps/embed?pb=!1m17!1m12!1m3!1d3434.3850762398774!2d114.29920000000001!3d30.5949!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m2!1m1!2zMzDCsDM1JzQxLjYiTiAxMTTCsDE3JzU3LjEiRQ!5e0!3m2!1szh-CN!2sjp!4v1797572359269!5m2!1szh-CN!2sjp'],
    P06:[30.593600,114.306700,'https://www.google.com/maps/embed?pb=!1m17!1m12!1m3!1d3434.431149957131!2d114.30669999999999!3d30.5936!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m2!1m1!2zMzDCsDM1JzM3LjAiTiAxMTTCsDE4JzI0LjEiRQ!5e0!3m2!1szh-CN!2sjp!4v1797572290715!5m2!1szh-CN!2sjp']
  };
  function site(id) {
    if(typeof id!=='string'||!Object.hasOwn(locations,id))return null;
    const [lat,lng,embed]=locations[id];
    const label=lat.toFixed(6)+', '+lng.toFixed(6);
    return {id,lat,lng,label,embed,external:'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(label.replace(' ',''))};
  }
  const positions=()=>Object.keys(locations).map(id=>{const {lat,lng}=site(id);return {id,lat,lng}});
  function attention(sites,current) {
    const i=sites.findIndex(p=>p.id===current);
    const order=sites.slice(i+1).concat(sites.slice(0,i+1));
    return order.find(p=>p.waiting)?.id || '';
  }
  return Object.freeze({site,positions,attention});
})();
if(typeof module!=='undefined')module.exports=MapSites;
