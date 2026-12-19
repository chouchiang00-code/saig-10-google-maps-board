/* 唯一写入口。每次提交均从同一读写事务中重新取出当前记录。 */
const DeskStorage = (() => {
  const dbId='block10-v2:'+location.pathname;
  const channel=typeof BroadcastChannel==='function' ? new BroadcastChannel(dbId) : null;
  let db;
  function open() {
    if(db) return Promise.resolve(db);
    return new Promise((resolve,reject)=>{
      const start=indexedDB.open(dbId,1);
      start.onupgradeneeded=()=>start.result.createObjectStore('workspace');
      start.onsuccess=()=>{
        db=start.result;
        db.onversionchange=()=>{db.close();db=null;};
        resolve(db);
      };
      start.onblocked=()=>reject(new Error('本地存储正在升级，请关闭其他页面后重试。'));
      start.onerror=()=>reject(new Error('无法打开本机数据库。请允许浏览器使用本地存储。'));
    });
  }
  function current(data) {
    return data.spaces.find(w=>w.id===data.active);
  }
  function transact(change) {
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('workspace','readwrite');
      const obj=tx.objectStore('workspace'), request=obj.get('desk');
      let state, value, failure;
      const model=DeskModel;
      request.onsuccess=()=>{
        try {
          state=request.result || {rev:0,active:1,operator:'D01',spaces:[model.workspace('demo',1)]};
          const space=current(state);
          if(change) {
            if(space.id!==change.spaceId) throw new Error('工作区已切换，请重新核对。');
            const data=change.payload;
            switch(change.kind) {
              case 'import': {
                const w=model.packetWorkspace(data.text,data.by,state.spaces.at(-1).id+1);
                state.spaces.push(w);
                state.active=w.id;
                if(w.kind==='import') state.operator=data.by;
                break;
              }
              case 'new': {
                const w=model.workspace(data,state.spaces.at(-1).id+1);
                state.spaces.push(w);
                state.active=w.id;
                break;
              }
              case 'switch':
                if(!state.spaces.some(w=>w.id===data)) throw new Error('未找到该工作区。');
                state.active=data;
                break;
              case 'add':
                value=model.create(space.events,data);
                state.operator=data.by;
                space.date=model.dayOf(value);
                break;
              case 'review':
                value=model.move(space.events.find(e=>e.id===data.id),data);
                state.operator=data.by;
                break;
              default: throw new Error('不支持此操作。');
            }
            state.rev++;
          }
          if(change || !request.result) obj.put(state,'desk');
        } catch (err) { failure=err;tx.abort(); }
      };
      tx.oncomplete=()=>{
        if(change) channel?.postMessage(state.rev);
        resolve({state,value});
      };
      tx.onabort=()=>reject(failure||new Error('本机存储未写入，请检查可用空间后重试。'));
    });
  }
  return {
    read:async()=>{await open();return (await transact()).state;},
    save:(kind,payload,spaceId)=>transact({kind,payload,spaceId}),
    current,
    onChange:handler=>{if(channel) channel.onmessage=event=>handler(event.data);},
    prefKey:dbId+':view'
  };
})();

