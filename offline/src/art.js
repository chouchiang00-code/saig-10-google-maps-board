/* 本地矢量示意。底图、道路、匿名几何体及九类图层均由代码绘制。 */
function streetArt() {
  const rect=(x,y,w,h,color,rx=3)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${color}"/>`;
  const block=(x,y,w,h,a=0,shade='#dae2ed')=>`<g transform="translate(${x} ${y}) rotate(${a})">${rect(2,4,w,h,'#c5d1e0')}${rect(0,0,w,h,shade)}<path d="M4 ${h-2}H${w-3}V3" fill="none" stroke="#d1dbe8" stroke-width="1.8"/></g>`;
  const blocks=[
    [19,11,84,30],[17,52,84,24],[132,13,110,35],[132,58,54,34],[174,99,24,38],[213,55,32,83],
    [284,10,78,32,-11],[286,52,82,28,-11],[292,93,86,33,-11],[456,22,76,30],[450,66,60,31],[546,15,43,81],
    [22,102,58,46],[46,161,39,25],[121,160,54,26],[193,154,61,34],
    [432,142,90,35,-13],[445,189,80,36,-13],[467,225,66,41,-13],[548,112,53,59,-12],[561,193,50,30,-12],
    [18,299,40,75],[69,309,45,35],[67,352,64,24],[125,297,38,80],
    [397,312,57,52,-11],[465,300,43,52,-11],[529,291,31,48,-11],[569,279,55,47,-11],
    [16,412,57,40],[88,408,41,25],[143,405,41,27],
    [229,424,92,32,-12],[238,470,47,71,-12],[298,456,39,74,-12],[340,438,38,49,-12],
    [17,555,40,42],[68,557,86,25],[68,593,90,26],[16,613,38,75],[75,645,77,29],
    [208,591,56,72,0],[272,583,32,37],[280,635,30,28]
  ];
  const roads=[
    ['M-20 235L145 235Q185 235 227 223L615 126',22],
    ['M-25 394L216 394Q268 394 312 384L632 316',20],
    ['M-25 536H170Q210 536 263 528L446 487L615 426',18],
    ['M268 -22L268 180Q268 206 282 234L342 388Q366 454 404 563L445 700',21],
    ['M98 -10V198Q98 237 115 259L180 362Q194 385 194 430V704',17],
    ['M383 -27L404 114L433 218L506 501',13],
    ['M-5 88H266M168 -5V121Q168 142 138 142H100M0 195H264M278 141L600 62',8],
    ['M0 284L115 284M10 454H195M50 566V540M182 628H-10M390 0H454L457 113',8],
    ['M163 389V282L285 248M235 391L204 317Q192 290 218 277L302 251',7],
    ['M224 384L197 387Q143 396 144 446V540M189 461L346 427M215 554V683',8],
    ['M326 364L621 288M558 167L591 354M390 318L409 382M477 382L599 355',8]
  ];
  const trees=[[24,224,4,14,0],[137,214,6,15,-2],[29,319,4,0,14],[311,200,6,17,-4],[457,262,8,15,-3],
    [150,396,7,18,0],[68,526,8,14,0],[195,555,7,0,16],[296,569,5,11,-5],[328,384,5,15,-3],
    [371,525,6,12,-6],[477,444,7,14,-5],[440,392,5,0,12],[88,96,7,0,15],[18,475,4,0,15],
    [176,50,5,0,14],[353,159,4,15,-3],[538,224,4,14,-2]];
  return `<svg class="land" viewBox="0 0 600 680" preserveAspectRatio="none" aria-hidden="true">
  <defs><pattern id="tile" width="21" height="21" patternUnits="userSpaceOnUse"><path d="M0 0h21v21" stroke="#d2deec" fill="none" stroke-width=".8"/></pattern>
  <pattern id="parking" width="19" height="27" patternUnits="userSpaceOnUse"><path d="M1 25V1H18V25" stroke="white" stroke-width="1.9" fill="none"/></pattern>
  <pattern id="stripe" width="6" height="9" patternUnits="userSpaceOnUse"><path d="M0 0V9" stroke="#cfdbe8" stroke-width="6"/></pattern></defs>
  ${rect(0,0,600,680,'#ebeff5')}
  <path d="M-5 100H89V190H-5zM115 103H164V143H115zM295 139L393 116L405 165L286 198Z" fill="#c8e6d6"/>
  <path d="M122 257L252 223L314 378H189Z" fill="#c7e7d6"/>
  <path d="M301 218L424 189L456 273L335 303Z" fill="#cce9d9"/>
  <path d="M-6 246H90L110 279H0ZM3 465H177V523H3ZM231 562L310 543L359 680L255 680Z" fill="#dae2eb"/>
  ${rect(23,462,145,63,'url(#parking)')}
  <path d="M218 301L285 282L312 350L240 370Z" fill="url(#tile)"/>
  <path d="M404 380L604 340L614 680H335L286 548Q361 524 428 488Z" fill="#cae8d7"/>
  <path d="M625 430Q534 502 454 523T348 579L411 690H625Z" fill="#a9ddee" stroke="#90d6e8" stroke-width="4"/>
  <path d="M628 408Q526 478 461 501T333 569L392 697" fill="none" stroke="#fff" stroke-width="7"/>
  <path d="M620 494Q511 564 404 589L445 700M650 536Q565 570 506 615T480 704" fill="none" stroke="#9ad8ea" stroke-width="2"/>
  <path d="M337 252Q380 219 404 232T428 266Q406 285 372 280T337 252Z" fill="#addded"/>
  <path d="M0 270L72 254L107 298M318 216L356 248L400 241L427 235M121 249L195 311L166 327M202 369L258 321L219 269M448 383L472 445L426 478M239 626L291 592L309 607" stroke="#fff" stroke-width="5" fill="none"/>
  ${blocks.map(b=>block(...b)).join('')}
  ${roads.map(([p,w])=>`<path d="${p}" stroke="#d8e2ec" stroke-width="${w+2}" fill="none"/>`).join('')}
  ${roads.map(([p,w])=>`<path d="${p}" stroke="white" stroke-width="${w}" fill="none"/>`).join('')}
  ${roads.slice(0,6).map(([p])=>`<path d="${p}" stroke="#dae3ed" stroke-width="1.3" stroke-dasharray="7 6" fill="none"/>`).join('')}
  ${[[187,406],[370,432],[254,181],[423,150],[325,353],[86,208],[188,516],[181,551]].map(([x,y])=>rect(x,y,18,8,'url(#stripe)',0)).join('')}
  ${trees.map(([x,y,n,dx,dy])=>Array.from({length:n},(_,i)=>`<circle cx="${x+i*dx}" cy="${y+i*dy}" r="${4.2+1.5*(i%2)}" fill="${i%2?'#acd6c4':'#b4ddc8'}" stroke="#f4fbf7" stroke-width=".7"/>`).join('')).join('')}
  <g fill="#8193aa" font-size="13" letter-spacing="3" text-anchor="middle">
  <text x="182" y="237" transform="rotate(-6 182 237)">迎宾路</text>
  <text x="95" y="399">文景街</text>
  <text x="340" y="171" transform="rotate(-14 340 171)">北环路</text>
  <text x="443" y="361" transform="rotate(-12 443 361)">南环路</text>
  <text x="361" y="435" transform="rotate(69 361 435)">广场路</text>
  <text x="525" y="550" font-size="19" letter-spacing="8" fill="#4894b2" transform="rotate(-22 525 550)">内河</text>
  <text x="384" y="288" fill="#569a83">东园</text></g></svg>`;
}

// 各地点只表达模拟环境差异。场景由点位、类别与场景选项确定，不推断身份或风险。
function locationLayer(p) {
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const curb=(x,y,n)=>repeat(n,i=>`<rect x="${x+12*i}" y="${y}" width="11" height="5" fill="${i%2?'#99b5c2':'#486475'}"/>`);
  const fence=(x,y,n)=>`<g fill="none" stroke="#adc7ce"><path d="M${x} ${y}h${(n-1)*21}m0 9H${x}" stroke-width="2"/>${repeat(n,i=>`<path d="M${x+21*i} ${y-2}v15" stroke-width="3"/>`)}</g>`;
  switch(p) {
    case 'P01':return `<path d="M-70 64H560M-70 207H560" stroke="#b7a88a" stroke-width="5"/>
      ${repeat(2,i=>`<g transform="translate(106 ${i?210:24})"><rect x="-2" y="5" width="28" height="40" rx="4" fill="#234256"/><rect width="25" height="40" rx="3" fill="#7195a6"/><rect x="5" y="5" width="15" height="4" fill="#9bdcce"/></g>`)}
      ${fence(140,40,9)}${fence(150,221,7)}`;
    case 'P02':return `<rect x="-35" y="-30" width="425" height="98" rx="3" fill="#253f54"/>
      ${repeat(10,i=>`<rect x="${i*36}" y="16" width="34" height="39" fill="${i%2?'#58859f':'#3b6b84'}"/><path d="M${i*36+4} 46l17-15" stroke="#99baca" opacity=".36" stroke-width="4"/>`)}
      ${repeat(4,i=>`<path d="M90 ${60+i*6}h251" stroke="#8b9da9" stroke-width="3"/>`)}
      ${curb(115,201,18)}`;
    case 'P03':return `<g stroke="#7993a3" fill="none" opacity=".67">
      <circle cx="243" cy="133" r="90" stroke-width="2"/><circle cx="243" cy="133" r="80" stroke-width="3"/>
      <circle cx="243" cy="133" r="57" stroke-width="2"/>${repeat(12,i=>`<path transform="rotate(${i*30} 243 133)" d="M243 44v32"/>`)}</g>
      ${repeat(2,i=>`<g transform="translate(${i?394:15} 117)"><rect x="6" y="6" width="64" height="50" rx="6" fill="#253f53"/><rect width="64" height="50" rx="6" fill="#8da2a7"/><rect x="4" y="4" width="56" height="42" rx="3" fill="#367477"/></g>`)}`;
    case 'P04':return `<path d="M-30 59H555V207H-30Z" fill="#2d485f"/><path d="M198 -40H328V309H198Z" fill="#2d485f"/>
      ${repeat(8,i=>`<path d="M140 ${73+i*16}h36m163 0h35" stroke="#a2b4be" stroke-width="8"/>`)}
      <path d="M-70 132h195m270 0h160" stroke="#a7b9c6" stroke-width="2" stroke-dasharray="16 9"/>
      ${curb(7,54,14)}${curb(334,208,14)}`;
    case 'P05':return `<path d="M-60 66H560M-60 202H560" stroke="#93aebd" stroke-width="2"/>
      ${repeat(10,i=>`<path d="M${i*49} -23V66m0 136v86" stroke="#9bb4c4" stroke-width="2"/>`)}
      ${curb(72,66,8)}${curb(268,202,8)}`;
    case 'P06':return `<rect x="-40" y="191" width="650" height="148" fill="#21687e"/>
      ${repeat(7,i=>`<path d="M-35 ${212+i*13}h595" stroke="#6dafc3" stroke-width="2" stroke-dasharray="${16+i*2} ${9+i} 4 18" opacity=".55"/>`)}
      <path d="M-40 190h620" stroke-width="6" stroke="#7e9ba6"/>${fence(-10,175,28)}`;
    default:return '';
  }
}
function evidenceArt(e) {
  const salt=Array.from(e.id+e.occurred).reduce((n,c)=>(n*31+c.charCodeAt(0))%997,0)+e.variant*17;
  const shift=(salt%23)-11;
  const body=['#91b4c5','#729cae','#a8c1d5','#6e9aa9','#6cbcb3'];
  const human=(x,y,n,accent=false)=>{
    const tone=accent?'#ffd084':body[(n+salt)%body.length];
    return `<g transform="translate(${x} ${y})">
    <ellipse cx="6" cy="7" rx="9" ry="4" fill="#142e40" opacity=".63" transform="rotate(26)"/>
    <path d="M-3 -6v9M3 -6v9" stroke="#152b41" stroke-width="4" stroke-linecap="round"/>
    <rect x="-6" y="-15" width="12" height="14" rx="4.5" fill="${tone}"/><circle cx="0" cy="-18" r="5.2" fill="${accent?'#ffde9d':'#c9deeb'}"/></g>`;
  };
  const tree=(x,y)=>`<g transform="translate(${x} ${y})"><path d="M0 5l16 14" stroke="#142e40" stroke-width="11"/><circle r="19" cy="-3" fill="#24525b"/><circle r="17" cy="-11" cx="-5" fill="#39747a"/><circle r="10" cy="-18" cx="3" fill="#467e81"/></g>`;
  const box=(x,y)=>`<g transform="translate(${x} ${y})"><path d="M0 0l24-10 24 8-24 10z" fill="#fadeac"/><path d="M0 0l24 8v26L0 24z" fill="#dca563"/><path d="M24 8L48-2v26L24 34z" fill="#ac7750"/><path d="M10-5L35 3V29" stroke="#795a40" stroke-width="4" fill="none"/></g>`;
  const car=(x,y,paint)=>`<g transform="translate(${x} ${y}) rotate(-20)"><rect x="-34" y="-12" width="73" height="35" rx="11" fill="#122c41"/><rect x="-35" y="-18" width="73" height="32" rx="10" fill="${paint}"/><rect x="-23" y="-15" width="44" height="25" rx="7" fill="#365368"/><rect x="-14" y="-18" width="24" height="30" rx="4" fill="${paint}"/><path d="M33-12v5m0 7v5" stroke="#fff" stroke-width="4"/></g>`;
  const cycle=(x,y)=>`<g transform="translate(${x} ${y}) rotate(-20)" fill="none"><circle cx="-14" r="10" stroke="#b5d1db" stroke-width="3"/><circle cx="14" r="10" stroke="#b5d1db" stroke-width="3"/><path d="M-14 0l8-15L4-1l3-16 7 17M-6-15H7l-3-5h9M-14 0H4M-11-16h10" stroke="#ffd486" stroke-width="3" stroke-linejoin="round"/></g>`;
  const group=(coords)=>coords.map(([x,y,a],i)=>human(x,y,i,a)).join('');
  let foreground='', focus=[150,77,173,100];
  switch (e.type) {
    case '01':
      foreground=group([[101,175],[127,131],[154,151],[167,133],[179,155],[185,119],[202,144],[212,124],[227,148],[232,108],[248,132],[265,109],[269,144],[289,124],[300,102],[323,113],[330,85],[356,106],[370,77],[341,147],[142,180],[241,179],[191,184]]);
      focus=[141,75,180,96];break;
    case '02':
      foreground=`<g transform="rotate(-20 240 130)"><rect x="-80" y="66" width="610" height="130" fill="#263e52" opacity=".67"/><path d="M-60 131h620" stroke="#a2b5be" stroke-width="3" stroke-dasharray="24 13"/></g>${car(128,142,'#acc7d7')}${e.variant===2?cycle(226,105):car(226,105,'#ffc478')}${car(300,139,'#83b9bc')}${car(358,57,'#83b9bc')}${car(191,184,'#a5bdd5')}`;
      focus=[180,64,160,103];break;
    case '03':
      foreground=group([[308,101],[151,177],[184,116],[278,155]])+
        (e.variant===2?'<g transform="rotate(-20 235 98)"><rect x="202" y="92" width="72" height="22" rx="3" fill="#213e54"/><path d="M205 92h65m-65 6h65m-65 6h65" stroke="#bd9775" stroke-width="4"/></g>':'')+
        `<g transform="translate(211 146) rotate(76) scale(1.45)">${human(0,0,0,true)}</g>`;
      focus=[190,111,76,57];break;
    case '04':
      foreground=group([[141,175],[304,95],[206,150,1],[226,144,1],[246,138],[271,121],[288,170],[184,95],[199,123],[308,153]]);
      focus=[188,100,77,69];break;
    case '05':
      foreground=group([[149,160],[178,155],[181,122],[199,136],[200,106],[217,116],[221,148],[231,128],[255,119],[243,99],[267,132],[278,109],[299,136],[142,115],[338,91]]);
      focus=[160,70,154,100];break;
    case '06':
      foreground=group([[137,151],[297,178],[320,118],[305,97],[211,102]])+
        '<path d="m218 148 38-18" stroke="#1c3443" stroke-width="8" stroke-linecap="round"/><path d="m218 144 38-18" stroke="#fbd69c" stroke-width="6" stroke-linecap="round"/>';
      focus=[196,104,80,64];break;
    case '07':
      {const points=[[[106,179],[179,149],[233,166],[280,112],[358,82]],[[103,107],[189,136],[233,86],[287,146],[355,120]],[[117,83],[177,89],[242,127],[305,170],[352,181]]][e.variant];
      foreground=`<polyline points="${points.map(p=>p.join(',')).join(' ')}" stroke="#ffcd86" fill="none" stroke-width="3" stroke-dasharray="8 5"/>`+
        points.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="10" fill="#ffc571"/><text x="${x}" y="${y+4}" fill="#132839" font-size="11" text-anchor="middle">${i+1}</text>`).join('');}
      focus=[86,58,292,140];break;
    case '08':
      foreground=[box(212,110)+box(248,123),box(222,125),box(241,120)+box(222,101)][e.variant]+group([[176,120],[157,166],[308,100],[329,147]]);
      focus=[195,84,116,93];break;
    case '09':
      foreground=box(220,115)+box(128,148)+group([[156,102],[179,148],[275,186],[324,127]])+
        `<g transform="translate(316 50)"><rect width="76" height="73" fill="#22384d" stroke="#deeafa" stroke-width="2"/>${box(14,20)}<text x="38" y="67" font-size="10" fill="white" text-anchor="middle">检索示意</text></g>`;
      focus=[205,90,78,76];break;
  }
  const [x,y,w,h]=focus;
  return `<svg viewBox="0 0 480 270" class="shot" xmlns="http://www.w3.org/2000/svg" data-event="${e.id}" aria-label="${e.id}，${DeskModel.topic(e.type).name}，AI 辅助绘制的模拟场景" role="img">
  <rect width="480" height="270" fill="#233d52"/>
  <g transform="translate(${shift} ${e.variant*4-4})">
  <g transform="rotate(-20 240 135)">
    <rect x="-70" y="25" width="625" height="211" fill="#456076"/>
    <path d="M-50 29h600M-50 233h600" stroke="#7793a1" stroke-width="6"/>
    <g stroke="#526e81" fill="none" stroke-width="1.5">${Array.from({length:13},(_,i)=>`<path d="M${i*48-35} 33v197"/>`).join('')}${[78,126,174,222].map(y=>`<path d="M-40 ${y}h600"/>`).join('')}</g>
    <rect x="0" y="-25" width="300" height="42" rx="8" fill="#264a52"/>
    <rect x="229" y="245" width="221" height="56" rx="9" fill="#2a5159"/>
    <path d="M-20 45h540M0 216h540" stroke="#7897a4" stroke-width="2" stroke-dasharray="11 5"/>
    <path d="M67 34v196m12-196v196m301-196v196m12-196v196" stroke="#3b536b" stroke-width="4"/>
    <path d="M80 234h120M305 28h99" stroke="#a8bccc" stroke-width="3"/>
    ${locationLayer(e.point)}
  </g>
  ${tree(48,63)}${tree(94,44)}${tree(154,25)}${e.point==='P06'?'':tree(333,241)+tree(390,219)+tree(449,196)}
  ${foreground}
  <path d="M${x+15} ${y}h-15v15M${x+w-15} ${y}h15v15M${x+w} ${y+h-15}v15h-15M${x+15} ${y+h}h-15v-15" stroke="#ffca76" stroke-width="3" fill="none"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" stroke="#ffd090" stroke-width="1.2" stroke-dasharray="3 4" fill="none" opacity=".68"/></g>
  <rect width="480" height="33" fill="#142d40" opacity=".83"/>
  <rect y="236" width="480" height="34" fill="#142d40" opacity=".87"/>
  <g font-size="14" fill="#f2f6fc"><text x="14" y="22" font-weight="600">${e.point}　${DeskModel.site(e.point).name}</text><text x="466" y="22" text-anchor="end">${e.occurred.replace('T',' ')}</text>
  <text x="14" y="258">${e.id}</text><text x="466" y="258" text-anchor="end" fill="#bdd4e5">AI 辅助绘制 · 模拟示意</text></g></svg>`;
}

