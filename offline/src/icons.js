/* 24×24 本地线性图标。 */
const iconPaths={
  board:'<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
  report:'<path d="M5 3h10l4 4v14H5zM14 3v5h5M9 17v-3m3 3V9m3 8v-5"/>',
  offline:'<path d="m12 2 8 3v7c0 5-5 8-8 10-3-2-8-5-8-10V5z"/><rect x="9" y="10.5" width="6" height="5" rx="1"/><path d="M10.2 10V8.5a1.8 1.8 0 0 1 3.6 0V10"/>',
  layers:'<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  add:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
  down:'<path d="m6 9 6 6 6-6"/>',left:'<path d="m15 6-6 6 6 6"/>',right:'<path d="m9 6 6 6-6 6"/>',
  reset:'<path d="M4 5v6h6M4 10a8.2 8.2 0 1 1 .8 6.2"/>',
  calendar:'<rect x="3.4" y="5" width="17.2" height="16" rx="2.4"/><path d="M7.5 3v4m9-4v4M4 10h16M8 14h1m3 0h1m3 0h1M8 17.5h1m3 0h1"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  checkCircle:'<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5 5.5-5.5"/>',
  crossCircle:'<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/>',
  shield:'<path d="m12 2 8 3v7c0 5-5 8-8 10-3-2-8-5-8-10V5zM8.5 11.5l2.5 2.6 4.5-4.7"/>',
  check:'<path d="m4.5 12 5 5 10-10"/>',cross:'<path d="m6 6 12 12m0-12L6 18"/>',
  group:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20v-1.3a6.5 5 0 0 1 13 0V20M15.5 4.8a3.4 3.4 0 0 1 0 6.5M17 14a6 5 0 0 1 4 5.2v.8"/>',
  car:'<path d="m4 10 2-5h12l2 5 1 1.5V18H3v-6.5L4 10zm0 0h16M5 18v2m14-2v2M6 14h2m8 0h2M4 9H2m18 0h2"/>',
  fall:'<circle cx="17.5" cy="12.4" r="2.3"/><path d="m3 16 4-6 3 4 4 1m-5-2-3-6H3m9 7 1-5M2 20h20"/>',
  arrows:'<path d="M4 4v4l5 3.5M20 4v4l-5 3.5M3 17h6l-3-3m3 3-3 3m15-3h-6l3-3m-3 3 3 3M12 3v4"/>',
  cluster:'<circle cx="12" cy="8" r="3"/><path d="M7 20v-1a5 5 0 0 1 10 0v1M6 5a3 3 0 0 0 0 6m12-6a3 3 0 0 1 0 6M2 18v-1a4 4 0 0 1 3-4m14 0a4 4 0 0 1 3 4v1"/>',
  focus:'<path d="M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M12 8v5m0 3v.2"/>',
  route:'<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18h9a3 3 0 1 0 0-6h-11a3 3 0 0 1 0-6h9"/>',
  box:'<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7 5l9 5v3"/>',
  image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m4 18 4-4 3 3 5-6 5 6"/>',
  pin:'<path d="M19.5 10c0 4.8-7.5 12-7.5 12s-7.5-7.2-7.5-12a7.5 7.5 0 1 1 15 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  locate:'<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.3"/><path d="M12 2v3m10 7h-3m-7 10v-3M2 12h3"/>',
  map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>',
  list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h1m-1 6h1m-1 6h1"/>',
  sort:'<path d="M4 6h10M4 11h7M4 16h4m9-12v16m-4-4 4 4 4-4"/>',
  expand:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
  history:'<path d="M3 5v6h6M3 10a9 9 0 1 1 2 8M12 7v5l3 2"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
  upload:'<path d="M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5"/>',
  next:'<path d="m4 6 7 6-7 6M12 6l7 6-7 6"/>',
  activity:'<path d="M3 5v15h18M7 15v-3m5 3V5m5 10V9"/>',
  printer:'<path d="M6 9V3h12v6m0 8h3v-7l-2-2H5l-2 2v7h3M6 14h12v7H6zm11-3h1"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.4"/>',
  inbox:'<path d="m3 13 3-8h12l3 8v6H3zm0 0h6l2 2h2l2-2h6"/>',
  plusDoc:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M12 8v8m-4-4h8"/>'
};
function icon(name,size=18,cls='') {
  return `<svg width="${size}" height="${size}" class="ico ${cls}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${iconPaths[name]||''}</svg>`;
}

