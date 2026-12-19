/* 事件、状态机与日报。所有日期按北京时间，示例完全虚构。 */
'use strict';
const DeskModel = (() => {
  const sites = [
    { id:'P01', name:'北门步道', x:25, y:18 },
    { id:'P02', name:'展馆东口', x:70, y:25 },
    { id:'P03', name:'中心广场', x:43, y:46 },
    { id:'P04', name:'临江路口', x:78, y:60 },
    { id:'P05', name:'西侧车场', x:19, y:73 },
    { id:'P06', name:'滨水平台', x:57, y:84 }
  ];
  const topics = [
    ['客流提示', 'group', ['双向客流交汇','通道口客流变化','转角处有人流经过'], '核对通道是否畅通。'],
    ['车流提示', 'car', ['路口有车辆交汇','多辆车沿通道行驶','非机动车经过路口'], '核对实际通行情况。'],
    ['疑似倒地', 'fall', ['画面中有低姿态轮廓','地面附近有横向轮廓','座椅边有低位轮廓'], '请核实现场情况，避免凭姿态判断。'],
    ['疑似冲突', 'arrows', ['两组轮廓靠近','通道旁有交错动作','相邻轮廓有位置变化'], '请核对前后场景，避免主观定性。'],
    ['聚集提示', 'cluster', ['多组轮廓集中出现','局部区域有人停留','通道旁出现小范围聚集'], '核对是否影响正常通行。'],
    ['疑似刀具', 'focus', ['画面中有细长轮廓','地面附近出现条形物','区域边缘出现反光轮廓'], '仅凭外形无法确认物品性质。'],
    ['轨迹线索', 'route', ['模拟路径在路口转向','画面中有一段折线路径','路径标记跨过通道'], '只核对示意路径，不关联个人。'],
    ['大件包裹提示', 'box', ['通道旁有大件箱体','路面出现箱形轮廓','边缘处有大件包裹轮廓'], '核对是否占用通道。'],
    ['图片检索结果', 'image', ['场景出现相似外形','检索到近似色块','返回相似场景构图'], '仅比较场景特征，请人工复核。']
  ].map(([name, icon, variants, check], i) => ({ id:String(i+1).padStart(2,'0'), name, icon, variants, check }));
  const states = {
    waiting: { name:'待复核', icon:'clock' }, confirmed: { name:'已确认待处置', icon:'checkCircle' },
    false: { name:'误报', icon:'crossCircle' }, resolved: { name:'已处置', icon:'shield' }
  };
  const actions = {
    confirmed: { name:'确认', from:'waiting', icon:'check', reasons:['已人工核对场景，需进一步查看','已对照点位与时间，需现场复查','已复核提示内容，需跟进通行情况','人工复核后需交接跟进'] },
    false: { name:'误报', from:'waiting', icon:'cross', reasons:['人工查看后与提示不符','正常通行或排队，无需跟进','场景遮挡造成干扰','物品外形相似，复核后已排除','重复场景提示，已核对'] },
    resolved: { name:'已处置', from:'confirmed', icon:'shield', reasons:['已完成现场复核','已完成通行引导','已复查场景与周边环境','已完成当班跟进'] }
  };
  const outcomes = ['现场复核结束，登记完毕','已人工疏导，通道可正常使用','已移开模拟障碍物并复查','现场已核实，无需进一步处理'];
  const operators = Array.from({length:9}, (_,i) => 'D0'+(i+1));
  const site = id => sites.find(item => item.id===id);
  const topic = id => topics.find(item => item.id===id);
  const assert = (ok, msg) => { if (!ok) throw new Error(msg); };
  const clock = (ms=Date.now()) => new Date(ms+28800000).toISOString().slice(0,23);
  const localDate = ms => clock(ms).slice(0,10);
  const parse = time => Date.parse(time+'+08:00');
  const status = event => event.logs.at(-1)?.to || 'waiting';
  const dayOf = item => item.occurred.slice(0,10);
  const periods=Array.from({length:12},(_,i)=>String(i*2).padStart(2,'0'));
  const slotOf = item => periods[Math.floor(Number(item.occurred.slice(11,13))/2)];
  const slotLabel = id => id+':00–'+String(Number(id)+2).padStart(2,'0')+':00';
  const message = event => {
    const data=topic(event.type);
    return data.variants[event.variant]+'，'+data.check;
  };
  function validTime(time) {
    return typeof time==='string' && /^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(time)
      && Number.isFinite(parse(time)) && clock(parse(time)).slice(0,19)===time;
  }
  function create(events, input, now=Date.now()) {
    const { occurred, point, type, variant, by }=input;
    assert(validTime(occurred), '请填写有效的日期和时间。');
    assert(parse(occurred)<=now, '提示时间不能晚于当前北京时间。');
    assert(site(point) && topic(type), '请选择有效的点位和类型。');
    assert(Number.isInteger(variant) && variant>=0 && variant<topic(type).variants.length, '请选择有效场景。');
    assert(operators.includes(by),'请选择匿名值班代号。');
    const prefix='E'+occurred.slice(2,10).replaceAll('-','')+'-';
    const index=events.reduce((num, item)=>item.id.startsWith(prefix) ? Math.max(num, Number(item.id.slice(prefix.length))) : num, 0)+1;
    const id=prefix+String(index).padStart(3,'0');
    assert(!events.some(e=>e.id===id),'事件号冲突，请重新登记。');
    const event={id, occurred, point, type, variant, created:{by,at:clock(now)}, logs:[]};
    events.push(event);
    return event;
  }
  function move(event, input, now=Date.now()) {
    assert(event,'该提示已不存在，请刷新。');
    const { to, by, reason, result='' }=input;
    const from=status(event);
    assert(typeof to==='string' && Object.hasOwn(actions,to) && actions[to].from===from,'状态已变化或操作顺序不正确，请重新核对。');
    assert(operators.includes(by),'请选择匿名值班代号。');
    assert(actions[to].reasons.includes(reason),'请选择本次复核说明。');
    assert(to==='resolved' ? outcomes.includes(result) : result==='', '请核对处置结果。');
    const at=clock(now);
    assert(at >= (event.logs.at(-1)?.at || event.created.at),'本机时间早于上一条记录，请核对时钟。');
    event.logs.push({from, to, by, at, reason, result});
    return event;
  }
  function rows(events, date, filters={}, asc=false) {
    const unique=new Map();
    for (const e of events) {
      if(dayOf(e)===date && !unique.has(e.id)) unique.set(e.id,e);
    }
    return Array.from(unique.values()).filter(e=>
      (!filters.point || e.point===filters.point) && (!filters.type || e.type===filters.type)
      && (!filters.status || status(e)===filters.status) && (!filters.slot || slotOf(e)===filters.slot)
    ).sort((a,b)=>(asc?1:-1)*(a.occurred.localeCompare(b.occurred)||a.id.localeCompare(b.id, 'en', {numeric:true})));
  }
  function counts(data) {
    const result={all:data.length,waiting:0,confirmed:0,false:0,resolved:0};
    for (const event of data) result[status(event)]++;
    assert(Object.keys(states).reduce((n,k)=>n+result[k],0)===result.all,'状态合计不一致，请核对记录。');
    return result;
  }
  function report(events,date) {
    const data=rows(events,date);
    const group=(list,key)=>list.map(d=>({...d,...counts(data.filter(e=>e[key]===d.id))}));
    const slots=periods.map(id=>({id,name:slotLabel(id),...counts(data.filter(e=>slotOf(e)===id))}));
    return {date, data, totals:counts(data), sites:group(sites,'point'), topics:group(topics,'type'),slots};
  }
  const demoDay='2026-12-18';
  function samples() {
    // SQLite supplies the simulated events in loopback mode. Direct file use stays offline.
    const seed=globalThis.document?.getElementById('demo-events');
    if(seed) return JSON.parse(seed.textContent);
    const events=[];
    // 时分秒、点位号、类型号、示意场景、历史动作。实际状态均由历史回放得到。
    const days={
      '2026-12-17': [
        ['08:25:48',2,8,1,'resolved'],['10:18:30',4,2,2,'false'],
        ['13:44:27',1,7,1,'confirmed'],['16:58:06',6,9,2]
      ],
      [demoDay]: [
        ['00:24:16',2,9,0,'false'],['01:13:32',1,7,0,'resolved'],
        ['02:48:40',3,4,1,'confirmed'],['04:24:18',6,8,2,'resolved'],
        ['05:39:29',5,6,1],['06:48:35',2,3,0],['06:54:55',1,1,1,'false'],
        ['07:52:07',3,8,0,'confirmed'],['08:15:26',6,5,0],
        ['08:24:53',4,2,0],['09:06:14',2,7,2],['09:42:08',3,1,0]
      ]
    };
    for (const [date, items] of Object.entries(days)) {
      for (const [time, p, t, variant, end] of items) {
        const occurred=date+'T'+time, now=parse(occurred);
        const event=create(events,{occurred,point:'P0'+p,type:'0'+t,variant,by:'D01'},now+2000);
        if (!end) continue;
        const to=end==='false' ? 'false' : 'confirmed';
        move(event,{to,by:'D02',reason:actions[to].reasons[0]},now+89000);
        if (end==='resolved') move(event,{to:end,by:'D03',reason:actions.resolved.reasons[0],result:outcomes[0]},now+213000);
      }
    }
    return events;
  }
  function workspace(kind, id) {
    assert(['demo','empty'].includes(kind),'无效的工作区。');
    return {id,kind,name:(kind==='demo'?'样例':'练习')+' '+String(id).padStart(2,'0'), date:kind==='demo'?demoDay:localDate(), events:kind==='demo'?samples():[]};
  }
  // 只接受固定选项的本机数据。新提示无状态字段，备份按登记和每次人工操作重新校验。
  const HINTS='saig10.hints.1', ARCHIVE='saig10.desk.1';
  const MAX_BYTES=4*1024*1024;
  function checkKeys(obj,keys) {
    assert(obj && typeof obj==='object' && !Array.isArray(obj)
      && Object.keys(obj).length===keys.length && keys.every(k=>Object.hasOwn(obj,k)),
      '字段不符合模板。请勿增加备注、人员、图片或状态字段。');
  }
  function historyTime(stamp,now) {
    assert(typeof stamp==='string' && stamp.length===23 && validTime(stamp.slice(0,19))
      && /^\.\d{3}$/.test(stamp.slice(19)) && parse(stamp)<=now,'操作时间格式不正确或晚于当前时间。');
    return parse(stamp);
  }
  function readPacket(text,by,now=Date.now()) {
    assert(typeof text==='string' && new TextEncoder().encode(text).length<=MAX_BYTES,'文件不可用或超过 4 MB。');
    let file;
    try {file=JSON.parse(text.replace(/^\ufeff/,''));}
    catch {throw Error('无法读取 JSON，请使用 UTF-8 编码的模拟数据模板或工作区备份。');}
    checkKeys(file,['format','events']);
    assert([HINTS,ARCHIVE].includes(file.format),'无法识别格式标记，请检查模板版本。');
    const archived=file.format===ARCHIVE;
    const limit=archived?5000:1000;
    assert(Array.isArray(file.events) && file.events.length>0 && file.events.length<=limit,'仅支持 1 到 '+limit+' 条记录。');
    const events=[];
    for(const [i,row] of file.events.entries()) {
      try {
        const keys=['occurred','point','type','variant'];
        checkKeys(row,archived?[...keys,'id','created','logs']:keys);
        if(!archived) {create(events,{...row,by},now);continue;}
        checkKeys(row.created,['at','by']);
        const event=create(events,{...row,by:row.created.by},historyTime(row.created.at,now));
        assert(event.id===row.id,'编号与登记次序不一致。');
        assert(Array.isArray(row.logs) && row.logs.length<=2,'操作记录数量不合法。');
        for(const change of row.logs) {
          checkKeys(change,['from','to','at','reason','result','by']);
          assert(change.from===status(event),'前后状态不连续。');
          move(event,change,historyTime(change.at,now));
        }
      } catch(error) {throw Error('第 '+(i+1)+' 条记录未通过校验。'+error.message);}
    }
    const dates=Array.from(new Set(events.map(dayOf))).sort();
    return {archived,events,dates,totals:counts(events)};
  }
  function backup(events) {
    const text=JSON.stringify({format:ARCHIVE,events},null,2);
    readPacket(text,operators[0]);
    return text;
  }
  function packetWorkspace(text,by,id,now=Date.now()) {
    const {archived,events,dates}=readPacket(text,by,now);
    return {id,kind:archived?'archive':'import',name:(archived?'复本':'导入')+' '+String(id).padStart(2,'0'),date:dates.at(-1),events};
  }
  return {sites,site,topics,topic,states,actions,outcomes,operators,clock,localDate,parse,dayOf,status,message,validTime,create,move,rows,counts,report,demoDay,samples,workspace,
    periods,slotOf,slotLabel,HINTS,ARCHIVE,MAX_BYTES,readPacket,backup,packetWorkspace};
})();
if (typeof module!=='undefined') module.exports=DeskModel;

