'use strict';
// 可选 Playwright 验收。拦截外网，对真实本地 JPEG 与独立 HTML 分别验收。
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const {create}=require('../server.cjs'),{manifest}=require('../photos.cjs');
const channel=process.argv.includes('--chrome')?'chrome':'msedge',folder=process.env.SAIG_QA_OUTPUT;
const report={channel,started:new Date().toISOString(),tests:[],external:[],errors:[],passed:false};
function pass(name){report.tests.push(name);console.log('PASS',name)}
async function run(){
  if(folder)fs.mkdirSync(folder,{recursive:true});
  const app=create({test:true}),host='http://127.0.0.1:'+await app.listen(0);
  let browser;
  try{
    browser=await chromium.launch({channel,headless:true});
    report.browser=browser.version();
    const offline=pathToFileURL(path.resolve(__dirname,'../../02_单机离线看板.html')).href;
    for(const [name,url] of [['联动版',host],['独立HTML',offline]]){
      const ctx=await browser.newContext({locale:'zh-CN',serviceWorkers:'block',viewport:{width:1440,height:900}});
      await ctx.route('**/*',r=>{
        const target=new URL(r.request().url());
        if(['blob:','file:','data:'].includes(target.protocol)||target.origin===host)return r.continue();
        report.external.push(target.origin);return r.abort();
      });
      if(url===offline)await ctx.setOffline(true);
      const p=await ctx.newPage();p.setDefaultTimeout(6500);
      p.on('pageerror',e=>report.errors.push(e.message));
      const tap=(k,base=p)=>base.locator('[data-do="'+k+'"]:visible').first().click();
      const pause=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      const capture=async n=>{
        if(!folder||url!==host)return;
        await p.evaluate(async()=>{await document.fonts.ready;await Promise.all(Array.from(document.images,i=>i.decode()))});
        await p.screenshot({path:path.join(folder,n+'.png'),animations:'disabled'});
      };
      const main=async()=>{
        const im=p.locator('.ref-main');await im.evaluate(i=>i.decode());
        const id=await im.getAttribute('data-ref-image');
        assert.equal(await p.locator('.entry.selected img').getAttribute('data-ref-image'),id);
        return id;
      };
      await p.goto(url);await p.locator('.shotbox:visible .shot').waitFor();
      assert.equal(await p.locator('.shotbox:visible .shot').getAttribute('data-event'),'E261218-012');
      await capture('模拟事件优先');
      await p.evaluate(()=>Promise.all(Array.from(document.images,i=>i.decode())));
      const list=await p.locator('.entry').evaluateAll(rows=>rows.map(el=>({id:el.dataset.id,photo:el.querySelector('img').dataset.refImage})));
      assert.equal(list.length,12);assert.equal(new Set(list.map(e=>e.photo)).size,12);

      for(const row of list){
        await p.locator('.entry[data-id="'+row.id+'"]').click();
        assert.equal(await p.locator('.shotbox:visible .shot').getAttribute('data-event'),row.id);
        await tap('photo-real');
        if(row===list[0])await capture('看板与公开照片');
        assert.equal(await main(),row.photo);assert.equal(await p.locator('.ref-view').getAttribute('data-ref-event'),row.id);
        assert.equal(await p.locator('.marker.picked').getAttribute('data-point'),row.photo.slice(0,3));
        await tap('photo-shot');assert.equal(await p.locator('.shotbox:visible .shot').getAttribute('data-event'),row.id);
        assert.equal(await p.locator('.ref-main').count(),0);
        await tap('photo-real');assert.equal(await main(),row.photo);
      }
      pass(name+' 12 条模拟提示逐条切换，点位、列表、12 张首选实景及模拟截图编号一致');
      const seen=new Set();
      for(const site of ['P01','P02','P03','P04','P05','P06']){
        const row=list.find(e=>e.photo.startsWith(site));
        await p.locator('.entry[data-id="'+row.id+'"]').click();await tap('photo-real');await tap('photo-open');
        const box=p.locator('#modal');
        await box.locator('.ref-large').waitFor();
        if(site==='P03')await capture('实景画廊与授权');
        const count=manifest.filter(item=>item.id.startsWith(site)).length;
        for(let k=0;k<count;k++){
          const el=box.locator('.ref-large');
          await el.evaluate(i=>i.decode());
          const id=await el.getAttribute('data-ref-image');assert.ok(id.startsWith(site));seen.add(id);
          const ref=manifest.find(item=>item.id===id);
          assert.equal(await main(),id);
          assert.deepEqual(await el.evaluate(i=>[i.naturalWidth,i.naturalHeight]),[ref.width,ref.height]);
          const credit=await box.innerText();
          for(const label of [ref.name,ref.author,ref.license,ref.date])assert.ok(credit.includes(label),label);
          assert.deepEqual(await box.locator('.ref-note a').evaluateAll(a=>a.map(i=>i.getAttribute('href'))),[ref.licenseUrl,ref.source]);
          assert.equal(await box.locator('.ref-note a[rel~="noreferrer"][target=_blank]').count(),2);
          await p.keyboard.press('ArrowRight');
        }
        assert.equal(await main(),row.photo);
        await tap('photo-prev',box);await box.locator('.ref-contact button').first().click();
        assert.equal(await main(),site+'-a');await p.keyboard.press('Escape');
      }
      assert.equal(seen.size,14);
      pass(name+' 14 张实景完整解码，核对原始尺寸、作者、日期、许可、来源、缩略图及键盘切换');
      await p.locator('.entry[data-id="E261218-012"]').click();
      await tap('photo-shot');await tap('expand');assert.ok((await p.locator('#modal').innerText()).includes('E261218-012'));
      await p.keyboard.press('Escape');await tap('photo-real');
      await p.locator('[data-do=review][data-to=confirmed]').click();
      await p.locator('.review-shot summary').click();assert.equal(await p.locator('.review-shot .shot').getAttribute('data-event'),'E261218-012');
      await p.keyboard.press('Escape');
      for(const [width,height] of [[1920,1080],[1440,900],[1366,768],[1100,720],[1025,700],[1024,768],[820,950],[430,932],[390,844],[360,740],[320,660],[667,375]]){
        await p.setViewportSize({width,height});
        if(width<=1024)await p.locator('[data-do=tab][data-key=detail]').first().click();
        await pause();await main();
        if(width===390)await capture('手机实景与复核');
        await tap('photo-open');await p.locator('.ref-large').evaluate(i=>i.decode());
        const errors=await p.evaluate(()=>{
          const targets=[...document.querySelectorAll('html,.entry,.entrysub,.ref-controls,.ref-index,.ref-under,.ref-caption,.ref-author,.ref-browse,.ref-attribution,.ref-dialog,.ref-note')];
          return targets.filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+2).map(e=>[innerWidth,e.className,e.clientWidth,e.scrollWidth]);
        });
        assert.deepEqual(errors,[]);
        await p.keyboard.press('Escape');
      }
      pass(name+' 12 组横竖屏无横向溢出，放大模拟截图与提交前复核图一致');
      await p.setViewportSize({width:390,height:844});
      await tap('day-toggle');
      assert.equal(await p.locator('#day-summary').isVisible(),true);
      await tap('day-toggle');
      assert.equal(await p.locator('#day-summary').isVisible(),false);
      await tap('nextwaiting');
      assert.equal(await p.locator('.shotbox:visible .shot').getAttribute('data-event'),'E261218-011');
      assert.equal(await p.locator('.stat.waiting').getAttribute('aria-pressed'),'true');
      pass(name+' 手机日期筛选可展开，切换待复核队列后显示对应模拟截图');
      await ctx.close();
    }
    const fault=await browser.newContext({locale:'zh-CN',viewport:{width:1440,height:900}});
    await fault.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.pathname==='/photos/P03-a.jpg')return r.abort();
      if(u.origin===host||u.protocol==='data:')return r.continue();
      report.external.push(u.origin);return r.abort()
    });
    const p=await fault.newPage();p.setDefaultTimeout(6500);
    p.on('pageerror',e=>report.errors.push(e.message));
    await p.goto(host);
    // 前一轮「下一条待复核」已在联动端共享所选提示，明确选回故障注入的点位。
    await p.locator('.entry[data-id="E261218-012"]').click();
    assert.equal(await p.locator('.shotbox:visible .shot').getAttribute('data-event'),'E261218-012');
    await p.locator('[data-do="photo-real"]').click();
    await p.locator('.photo-unavailable').waitFor();
    assert.equal(await p.locator('.shotbox:visible .shot').getAttribute('data-event'),'E261218-012');
    await p.locator('.photo-unavailable [data-do=photo-next]').click();
    await p.locator('.ref-main').evaluate(i=>i.decode());assert.equal(await p.locator('.ref-main').getAttribute('data-ref-image'),'P03-b');
    assert.equal(await p.locator('.entry.selected img').getAttribute('data-ref-image'),'P03-b');
    assert.deepEqual(report.external,[]);assert.deepEqual(report.errors,[]);
    pass('阻断单张照片后自动恢复模拟截图，可继续浏览其他照片，所有测试无外联、无脚本异常');
    report.passed=true;
  }finally{
    if(folder)fs.writeFileSync(path.join(folder,channel+'-photos.json'),JSON.stringify(report,null,2));
    await browser?.close();app.close();
  }
}
run().catch(error=>{console.error(error.message.slice(0,410),error.stack.split('\n').filter(s=>s.includes('photos-ui')).slice(-2).join(''));process.exitCode=1});
