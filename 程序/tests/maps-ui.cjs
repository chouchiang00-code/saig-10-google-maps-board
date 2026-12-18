'use strict';
/*
 * 可选的浏览器验收工具，依赖开发电脑的 Playwright 和 Chrome / Edge。
 * 默认拦截所有外网，只测试地图外框的状态变化和降级。--live 才加载官方单点地图。
 * 仅把实跑页面作为演示截图，绝不截图替身服务作为 Google 底图。
 */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {create}=require('../server.cjs');
const geo=require('../src/geo.js');
const live=process.argv.includes('--live'), channel=process.argv.includes('--chrome')?'chrome':'msedge';
const output=process.env.SAIG_QA_OUTPUT;
const log={type:live?'官方单点地图加载':'无外网交互与故障注入',channel,started:new Date().toISOString(),tests:[],widths:[],pageErrors:[],outboundBeforeOptIn:[],embeds:[],shots:[]};
const add=(name,details)=>{log.tests.push({name,details});console.log('PASS',name)};
const take=async (p,file)=>{
  if(!output||!live)return;
  await p.evaluate(()=>document.fonts.ready);
  await p.screenshot({animations:'disabled',path:path.join(output,file+'.png')});
  log.shots.push(file);
};
const host='http://127.0.0.1:';
async function run(){
  if(output)fs.mkdirSync(output,{recursive:true});
  const app=create({storeFile:null});const origin=host+await app.listen(0);
  let browser;
  const allowed=new Set(geo.positions().map(p=>geo.site(p.id).embed));
  allowed.add('https://www.google.com/maps/');
  let fail=false, opted=false,count=0;
  try{
    browser=await chromium.launch({channel,headless:true,args:['--disable-background-networking','--disable-component-update']});
    log.browser=browser.version();
    const ctx=await browser.newContext({serviceWorkers:'block',locale:'zh-CN',viewport:{width:1440,height:900},deviceScaleFactor:1});
    await ctx.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin===origin||url.protocol==='data:')return route.continue();
      if(!opted)log.outboundBeforeOptIn.push(url.origin);
      if(allowed.has(req.url())){
        assert.equal(req.method()==='HEAD',req.url()==='https://www.google.com/maps/');
        const record={method:req.method(),referrer:Boolean(req.headers()['referer']),session:Boolean(req.headers()['x-demo'])};
        log.embeds.push(record);
        if(fail)return route.abort('internetdisconnected');
        if(req.method()==='GET')count++;
        if(!live)return route.fulfill({status:200,contentType:'text/html',body:req.method()==='HEAD'?'':'<!doctype html><title>Offline test fixture</title>'});
        return route.continue();
      }
      if(live&&opted&&url.protocol==='https:'&&/(^|\.)(google\.com|gstatic\.com|googleapis\.com|googleusercontent\.com|ggpht\.com|google\.com\.hk|google\.co\.jp)$/.test(url.hostname))return route.continue();
      return route.abort();
    });
    const p=await ctx.newPage();p.on('pageerror',e=>log.pageErrors.push(e.message));
    p.setDefaultTimeout(8500);
    if(live){
      p.on('requestfailed',r=>{if(allowed.has(r.url()))console.log('地图请求未完成',r.method(),r.failure()?.errorText)});
      p.on('response',r=>{if(allowed.has(r.url()))console.log('地图端点',r.request().method(),r.status())});
    }
    const sel=tag=>p.locator('[data-do="'+tag+'"]:visible').first(),tap=tag=>sel(tag).click();
    const at=async(id)=>{
      if(live)console.log('实测',id);
      await p.locator('.is-google .site-tile[data-point="'+id+'"][aria-pressed=true]').waitFor();
      await p.locator('#mapSurface.settled iframe').waitFor({state:'visible',timeout:24000});
      assert.equal(await p.locator('#mapSurface iframe').getAttribute('src'),geo.site(id).embed);
      assert.equal(await p.locator('.map-ext').getAttribute('href'),geo.site(id).external);
      assert.equal(await p.locator('.map-connecting:visible').count(),0);
      const rects=await p.evaluate(()=>['#mapwindow','#mapSurface iframe'].map(s=>{
        let {width,height,x,y}=document.querySelector(s).getBoundingClientRect();return [width,height,x,y]
      }));
      assert(rects[0].every((v,i)=>Math.abs(v-rects[1][i])<1.6),JSON.stringify(rects));
      if(live){
        const frame=p.frameLocator('#mapSurface iframe');
        await frame.getByRole('region',{name:'地图',exact:true}).waitFor({timeout:14500});
        await frame.getByText(/地图数据.*Google/).first().waitFor({timeout:14000});
      }
    };
    const dimensions=async(w,h,kind)=>{
      await p.setViewportSize({width:w,height:h});
      if(w<=1024&&!await p.locator('.map-wide').count()&&await sel('tab').count())
        await p.locator('[data-do=tab][data-key=map]').click();
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      const x=await p.evaluate(()=>{
        const field=document.querySelector('#mapwindow').getBoundingClientRect();
        const elements=[...document.querySelectorAll('.geography button,.map-head,.mapinfo,.atlas-tools,.site-tile,.patrol,.map-window')].filter(e=>e.clientWidth>0);
        const bad=elements.filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>e.className+' '+e.innerText.replace(/\s+/g,' ').slice(0,24));
        return {width:innerWidth,height:innerHeight,body:document.documentElement.scrollWidth,
          map:[Math.round(field.width),Math.round(field.height)],bad};
      });
      log.widths.push({...x,kind});assert.ok(x.body<=w+1,JSON.stringify(x));assert.ok(x.map[0]>=200&&x.map[1]>=200,JSON.stringify(x));assert.deepEqual(x.bad,[],JSON.stringify(x));
    };
    await p.goto(origin);await p.locator('.marker.picked').waitFor();
    assert.equal(await p.locator('.marker').count(),6);assert.equal(await p.locator('iframe').count(),0);
    await take(p,'01_离线点位总览');
    await tap('map-wide');await p.locator('.patrol-queue [data-do=map-event]').first().waitFor();
    await tap('map-next');assert.equal(await p.locator('.site-tile[aria-pressed=true]').getAttribute('data-point'),'P04');
    await p.keyboard.press('Escape');assert.equal(await p.locator('.map-wide').count(),0);
    await tap('clear');assert.deepEqual(log.outboundBeforeOptIn,[]);
    add('默认离线，六枚标记、全屏巡看、下一待复核点、Esc 和清除筛选');
    const sizes=[[1920,1080],[1366,768],[1210,720],[1100,740],[1025,720],[1024,768],[820,950],[430,932],[390,844],[375,812],[360,720],[320,680]];
    if(!live)for(const [w,h] of sizes)await dimensions(w,h,'离线');
    await p.setViewportSize({width:1440,height:900});
    await p.locator('[data-do=choose][data-id=E261218-012]').click();
    opted=true;
    await tap('map-google');await at('P03');
    if(live)await p.waitForTimeout(1900);
    await take(p,'02_Google地图与事件联动');
    for(const id of ['P01','P02','P04','P05','P06','P03']){
      await p.locator('.site-tile[data-point="'+id+'"]').click();await at(id);
      assert.equal(await p.locator('#point').inputValue(),id);
      const event=await p.locator('.entry.selected').getAttribute('data-id');
      assert.equal(await p.locator('.inspectbody').getAttribute('data-event'),event);
      assert.ok((await p.locator('.facts').innerText()).includes(require('../src/domain.js').site(id).name));
      assert.equal(await p.locator('.entry').count(),({P01:2,P02:3,P03:3,P04:1,P05:1,P06:2})[id]);
    }
    add(live?'全部六个真实 Google 地图含地图组件与署名，点位、列表、截图事件一致':'六点按编号切换，列表、截图、模拟坐标与外部链接匹配');
    const before=count;
    await tap('map-wide');await at('P03');
    assert.equal(await p.locator('.patrol-queue [data-do=map-event]').count(),3);
    if(live)await p.waitForTimeout(1900);
    await take(p,'03_全屏巡看与待办');
    await tap('map-event');await at('P03');assert.equal(count,before);
    await tap('daily');assert.equal(await p.locator('#mapSurface:visible').count(),0);
    await tap('board');await at('P03');assert.equal(count,before);
    add('切换全屏、事件和日报，同点不重复加载，日报没有地图遮挡');
    if(live){
      await dimensions(390,844,'手机预览');
      await p.locator('.site-tile[data-point=P02]').click();await at('P02');
      await p.waitForTimeout(1900);await take(p,'04_手机切换Google点位');
      await p.setViewportSize({width:1440,height:900});
      await tap('map-local');await tap('clear');await tap('daily');await take(p,'05_本地值班日报');
      add('390×844 手机预览定位，切回离线后查看本地日报');
    }else{
      for(const [w,h] of sizes)await dimensions(w,h,'单点');
      await p.setViewportSize({width:1440,height:900});
      await tap('map-wide');
      for(const [w,h] of [...sizes,[844,390],[667,375],[568,320]])await dimensions(w,h,'全屏');
      await p.setViewportSize({width:1440,height:900});await tap('map-wide');
      add('桌面、窄屏与横屏，地图区域无水平溢出',log.widths.length);
      await tap('map-settings');
      await p.locator('#maps-key').fill('invalid');
      await p.locator('#modal [type=submit]').click();assert(await p.locator('#modal .formerror').isVisible());
      await p.keyboard.press('Escape');await at('P03');
      await tap('prevday');await tap('prevday');await p.locator('.queue .empty').waitFor();
      await p.locator('.site-tile[data-point=P06]').click();await at('P06');
      assert.equal(await p.locator('.entry').count(),0);
      await tap('nextday');await tap('nextday');
      await at('P03');
      add('无效多点输入拦截，空白日期无伪造事件，切回后恢复');
      const row=await p.locator('.entry.selected').getAttribute('data-id');
      await tap('map-local');fail=true;await tap('map-google');await p.locator('.map-message').waitFor();
      assert.equal((await p.locator('.marker').count()),6);assert.equal(await p.locator('iframe').count(),0);
      assert.equal(await p.locator('.entry.selected').getAttribute('data-id'),row);
      fail=false;await tap('map-retry');await at('P03');
      await ctx.setOffline(true);await p.locator('.map-message').waitFor();await ctx.setOffline(false);
      assert.equal(await p.locator('.marker').count(),6);
      assert.equal(await p.locator('.entry.selected').getAttribute('data-id'),row);
      add('请求失败和操作系统断网两种故障均回退到离线图，选中事件保留，恢复后可重试');
      await tap('map-retry');await at('P03');await p.reload();await p.locator('.marker').first().waitFor();assert.equal(await p.locator('iframe').count(),0);
      add('刷新不会自动联网或持久保存上线模式');
    }
    assert(log.embeds.length>=12&&!log.embeds.some(e=>e.referrer||e.session));assert.deepEqual(log.pageErrors,[]);
    add('地图请求未携带配对网址、Referer 或自用会话标头');
    log.passed=true;
  }catch(e){
    const page=browser?.contexts()[0]?.pages()[0];
    if(page)console.log('定位信息',await page.locator('.geo-caption,.map-message,.map-connecting:visible').allInnerTexts());
    throw e;
  }finally{
    if(output)fs.writeFileSync(path.join(output,channel+(live?'-live':'-local')+'.json'),JSON.stringify(log,null,2));
    if(browser)await browser.close();
    app.close();
  }
}
run().catch(e=>{console.error(e.message.slice(0,700),e.stack.split('\n').filter(x=>x.includes('maps-ui.cjs')).slice(-2).join(''));process.exitCode=1});
