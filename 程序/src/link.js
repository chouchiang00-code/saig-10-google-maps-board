// 配对管理界面只出现在电脑。手机端口没有管理、下载文件或查询其他工作区的路由。
function linkButton(){
 const label='<i></i><span>手机联动</span>';
 return D.phone?`<span id="syncState" role="status">${label}</span>`:
  `<button type="button" data-do="pair" id="syncState">${label}</button>`;
}
const pairing=document.createElement('dialog');
pairing.id='pairing';pairing.setAttribute('aria-labelledby','pairtitle');document.body.append(pairing);
let pairTimer,pairBusy=false;
function drawPair(state){
 const s=state.session,list=state.network;
 const top=`<div class="dialogtitle"><h2 id="pairtitle">手机联动</h2><button class="tiny" data-link-action="close" aria-label="关闭">${icon('cross')}</button></div>`;
 const body=s?`<div class="qrbox">
 <strong id="handset" aria-live="polite"></strong>
 <img id="qr" src="/qr.svg?v=${s.gen}" width="218" height="218" alt="手机联动二维码">
 <p>用手机相机扫码，在浏览器中打开。</p>
 <p id="remaining"></p>
 <div class="codebox"><span>手动地址</span><b id="address">${esc(s.base)}</b><span>演示码</span><b id="pin">${s.code||'请重新生成'}</b></div>
 </div><p class="help muted">手机可新增、复核与处置当前工作区的模拟提示。关闭此面板后仍会同步。</p>`:
 `<p class="help">电脑和手机连接同一自用 Wi-Fi 或热点。选择电脑连接该网络的地址，再用手机扫码。</p>
 ${list.length?`<label>电脑网络<div class="pick"><select id="nic">${list.map(n=>`<option value="${esc(n.ip)}">${esc(n.name)} · ${esc(n.ip)}${n.virtual?'（虚拟）':''}</option>`).join('')}</select>${icon('down',14)}</div></label>`:'<p class="help">未找到可用私有网络。请连接自用 Wi-Fi，或在下方使用本机双屏预演。</p>'}
 <button type="button" class="primary" id="start" data-link-action="start" ${list.length?'':'disabled'}>生成联动二维码</button>
 <p class="help muted">有效期 20 分钟。使用局域网明文连接，仅用于可信网络上的模拟演示，二维码和演示码请勿外传。</p>`;
 pairing.innerHTML=top+`<div class="dialogbody">${body}<p id="pairError" role="alert" hidden></p></div><div class="buttons">
 <a href="/preview" target="_blank" rel="noopener" id="previewLink">本机双屏预演 ↗</a>
 ${s?'<button class="outline" id="stop" data-link-action="stop">结束联动</button><button id="backBoard" class="primary" data-link-action="close">返回看板</button>':'<button class="outline" data-link-action="refresh">刷新网络</button>'}</div>`;
 pairing.dataset.gen=String(s?.gen||0);
 if(s)updatePair(state);
}
function updatePair(state){
 const s=state.session;
 if(String(s?.gen||0)!==pairing.dataset.gen)return drawPair(state);
 if(!s)return;
 const time=Math.max(0,Math.ceil((s.expires-state.now)/1000));
 $('#remaining').textContent='剩余 '+Math.floor(time/60)+' 分 '+String(time%60).padStart(2,'0')+' 秒';
 $('#handset').textContent=s.linked?'手机已联动，可返回看板':s.delivered?'等待手机重新连接':'等待手机扫码';
 $('#pin').textContent=s.code||'手动输入已暂停';
}
async function pairRequest(action){
 if(pairBusy||D.phone||!pairing.open)return;
 pairBusy=true;
 try{
  const state=action==='start'?await D.request('/start?ip='+encodeURIComponent($('#nic').value),{}):
   action==='stop'?await D.request('/stop',{}):await D.request('/status');
  if(!pairing.open)return;
  if(action==='poll')updatePair(state);else drawPair(state);
  $('#pairError').hidden=true;
 }catch(e){
  const msg=$('#pairError');
  if(msg){msg.hidden=false;msg.textContent=e.message}
 }finally{pairBusy=false}
}
function openPair(){
 if(D.phone)return;
 pairing.innerHTML='<div class="dialogbody"><p id="pairError">正在读取网络…</p><button class="outline" data-link-action="close">关闭</button></div>';
 pairing.showModal();pairRequest('refresh');
 clearInterval(pairTimer);pairTimer=setInterval(()=>pairRequest('poll'),1100);
}
pairing.addEventListener('click',e=>{
 const task=e.target.closest('[data-link-action]')?.dataset.linkAction;
 if(task==='close')pairing.close();else if(task)pairRequest(task);
});
pairing.addEventListener('close',()=>{clearInterval(pairTimer);pairing.replaceChildren()});
