/* BTC HODL — Heavy Institutional Terminal Engine (v2)
 * - Global live ticker tape (#tmTape) injected on every page
 * - Interactive BTC chart with crosshair, touch scrubbing, OHLC bar, volume bars
 * - Technical overlays: SMA 20, EMA 9, LOG scale
 * - Live mempool.space fees + 6 recent blocks + top-5 watchlist
 * - Keyboard shortcuts: 1-4 timeframes, T theme, G+M/H/D/F/N quick-jump
 */
(function(){
'use strict';
var d=document, cache={}, activeKey='7d', activePts=null, activeLbl=null, activeVol=null;
var ovSma=false, ovEma=false, ov200=false, ma200Val=null, useLog=false, isLiveChart=false;

var FALLBACK={
  '7d':{
    pts:[47500,48120,47850,48620,48310,49100,48950,49400,49220,49413],
    lbl:['19 DEC','20 DEC','21 DEC','22 DEC','23 DEC','24 DEC','24 DEC','25 DEC','26 DEC','26 DEC'],
    vol:[22,28,19,35,24,41,27,32,21,29]
  },
  '30d':{
    pts:[54020,53100,52400,51800,52100,49900,48600,46800,47500,49413],
    lbl:['27 NOV','30 NOV','03 DEC','06 DEC','09 DEC','12 DEC','15 DEC','18 DEC','22 DEC','26 DEC'],
    vol:[31,26,29,34,21,46,38,52,33,29]
  },
  '90d':{
    pts:[43280,45100,44600,48200,51400,54200,52100,48900,47500,49413],
    lbl:['28 SEP','08 OCT','18 OCT','28 OCT','07 NOV','17 NOV','27 NOV','07 DEC','17 DEC','26 DEC'],
    vol:[24,33,28,42,48,55,39,44,36,29]
  },
  '1y':{
    pts:[61500,64200,59800,68400,71200,63900,55400,48200,47500,49413],
    lbl:['JAN','FEB','MAR','APR','MAY','JUL','SEP','NOV','DEC','26 DEC'],
    vol:[38,44,35,51,58,42,49,54,36,29]
  }
};
var DAYS={'7d':'7','30d':'30','90d':'90','1y':'365'};

function fmtUsd(n){return '$'+Math.round(n).toLocaleString('en-US');}
function fmtUsdPrec(n){return n>=1000?fmtUsd(n):('$'+Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}));}
function getJSON(url){
  if(window.BH&&BH.get)return BH.get(url);
  return fetch(url).then(function(r){if(!r.ok)throw new Error(r.status);return r.json();});
}

/* ========== Global Live Ticker Tape ========== */
function ensureTape(){
  if(d.getElementById('tmTape'))return;
  var hdr=d.querySelector('header.site');
  if(!hdr||!hdr.parentNode)return;
  var tape=d.createElement('div');
  tape.className='tm-tape';
  tape.id='tmTape';
  tape.setAttribute('aria-label','Биржевая лента');
  tape.innerHTML='<div class="tm-tape-in">'+
    '<span class="tm-ti"><i class="dot" aria-hidden="true"></i><span class="lbl">LIVE</span></span><span class="tm-tsep"></span>'+
    '<a class="tm-ti tm-tlink" href="/"><span class="lbl">BTC</span><b id="tpBtc">$49,413</b><span id="tpBtcChg" class="up"></span></a><span class="tm-tsep"></span>'+
    '<span class="tm-ti"><span class="lbl">RUB</span><b id="tpRub">4 047 122 ₽</b></span><span class="tm-tsep"></span>'+
    '<a class="tm-ti tm-tlink" href="/metriki/"><span class="lbl">ETH</span><b id="tpEth">—</b></a><span class="tm-tsep"></span>'+
    '<a class="tm-ti tm-tlink" href="/metriki/"><span class="lbl">SOL</span><b id="tpSol">—</b></a><span class="tm-tsep"></span>'+
    '<a class="tm-ti tm-tlink" href="/metriki/"><span class="lbl">DOM</span><b id="tpDom">55.4%</b></a><span class="tm-tsep"></span>'+
    '<a class="tm-ti tm-tlink" href="/metriki/"><span class="lbl">FNG</span><b id="tpFng">15</b></a><span class="tm-tsep"></span>'+
    '<a class="tm-ti tm-tlink" href="/set/"><span class="lbl">FEE</span><b id="tpFee">—</b></a><span class="tm-tsep"></span>'+
    '<a class="tm-ti tm-tlink" href="/halving/"><span class="lbl">BLK</span><b id="tpBlk">#981,727</b></a><span class="tm-tsep"></span>'+
    '<a class="tm-ti tm-tlink" href="/bitkoin-282-fz/"><span class="lbl">282-FZ</span><b>300K ₽/YR</b></a>'+
  '</div>';
  hdr.parentNode.insertBefore(tape,hdr.nextSibling);
}

function hydrateTape(){
  getJSON('/data/price.json').then(function(p){
    if(!p)return;
    var el;
    if(p.btcUsd){el=d.getElementById('tpBtc');if(el)el.textContent=fmtUsd(p.btcUsd);el=d.getElementById('price');if(el)el.textContent=fmtUsd(p.btcUsd);}
    if(p.btcRub){el=d.getElementById('tpRub');if(el)el.textContent=Math.round(p.btcRub).toLocaleString('ru-RU')+' ₽';el=d.getElementById('pricerub');if(el)el.textContent=Math.round(p.btcRub).toLocaleString('ru-RU')+' ₽ · ЦБ РФ';}
    if(p.height){el=d.getElementById('tpBlk');if(el)el.textContent='#'+Number(p.height).toLocaleString('en-US');el=d.getElementById('height');if(el)el.textContent=Number(p.height).toLocaleString('en-US');}
  }).catch(function(){});

  getJSON('https://mempool.space/api/v1/fees/recommended').then(function(f){
    if(!f)return;
    var tf=d.getElementById('tpFee');if(tf&&f.fastestFee!=null)tf.textContent=f.fastestFee+' sat/vB';
    var map={feeFast:f.fastestFee,fee30:f.halfHourFee,fee60:f.hourFee,feeEco:f.economyFee};
    Object.keys(map).forEach(function(id){
      var el=d.getElementById(id);
      if(el&&map[id]!=null)el.textContent=map[id]+' sat/vB';
    });
  }).catch(function(){});

  getJSON('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=bitcoin,ethereum,solana,binancecoin,tether&order=market_cap_desc&per_page=5&page=1&sparkline=false&price_change_percentage=24h').then(function(list){
    if(!Array.isArray(list)||!list.length)return;
    list.forEach(function(c){
      var chg=c.price_change_percentage_24h;
      if(c.id==='bitcoin'){
        var tb=d.getElementById('tpBtc');if(tb)tb.textContent=fmtUsd(c.current_price);
        var tc=d.getElementById('tpBtcChg');
        if(tc&&chg!=null){tc.textContent=(chg>=0?'+':'')+chg.toFixed(1)+'%';tc.className=chg>=0?'up':'dn';}
      }
      if(c.id==='ethereum'){var te=d.getElementById('tpEth');if(te)te.textContent=fmtUsd(c.current_price);}
      if(c.id==='solana'){var ts=d.getElementById('tpSol');if(ts)ts.textContent=fmtUsdPrec(c.current_price);}
    });
    var wl=d.getElementById('tmWlBody');
    if(wl){
      wl.innerHTML=list.map(function(c){
        var chg=Number(c.price_change_percentage_24h||0);
        var mcap=c.market_cap?('$'+(c.market_cap>=1e12?(c.market_cap/1e12).toFixed(2)+'T':(c.market_cap/1e9).toFixed(1)+'B')):'—';
        return '<tr><td><span class="sym">'+c.symbol.toUpperCase()+'</span><span class="nm">'+c.name+'</span></td>'+
          '<td>'+fmtUsdPrec(c.current_price)+'</td>'+
          '<td class="'+(chg>=0?'up':'dn')+'">'+(chg>=0?'+':'')+chg.toFixed(2)+'%</td>'+
          '<td>'+mcap+'</td></tr>';
      }).join('');
      var wlSrc=d.getElementById('tmWlSrc');if(wlSrc)wlSrc.textContent='LIVE · COINGECKO';
    }
  }).catch(function(){});

  getJSON('https://api.alternative.me/fng/?limit=1').then(function(j){
    var it=j&&j.data&&j.data[0];if(!it)return;
    var v=parseInt(it.value,10);
    var tf=d.getElementById('tpFng');if(tf)tf.textContent=v+'/100';
    var el=d.getElementById('tmFng'),st=d.getElementById('tmFngSt');
    if(el)el.textContent=v+' / 100';
    if(st){st.textContent=v<=25?'FEAR':(v>=75?'GREED':'NEUTRAL');st.className='tg '+(v<=25?'ok':(v>=75?'bad':''));}
  }).catch(function(){});

  getJSON('https://api.coingecko.com/api/v3/global').then(function(g){
    var btc=g&&g.data&&g.data.market_cap_percentage&&g.data.market_cap_percentage.btc;
    if(btc==null)return;
    var td=d.getElementById('tpDom');if(td)td.textContent=btc.toFixed(1)+'%';
    var el=d.getElementById('tmDom');if(el)el.textContent=btc.toFixed(1)+'%';
  }).catch(function(){});
}

/* ========== Math Helpers for Technical Overlays ========== */
function calcSMA(pts, n){
  var out=[];
  for(var i=0;i<pts.length;i++){
    var start=Math.max(0,i-n+1), sum=0;
    for(var j=start;j<=i;j++)sum+=pts[j];
    out.push(sum/(i-start+1));
  }
  return out;
}
function calcEMA(pts, n){
  var k=2/(n+1), out=[pts[0]];
  for(var i=1;i<pts.length;i++){
    out.push(pts[i]*k+out[i-1]*(1-k));
  }
  return out;
}

/* ========== Interactive Terminal Chart ========== */
function updateOhlcBar(idx){
  var bar=d.getElementById('tmOhlc');
  if(!bar||!activePts||!activePts.length)return;
  var first=activePts[0], cur=activePts[idx==null?activePts.length-1:idx];
  var hi=Math.max.apply(null,activePts), lo=Math.min.apply(null,activePts);
  var chg=(cur/first-1)*100, pos=chg>=0;
  var dt=(activeLbl&&activeLbl[idx==null?activeLbl.length-1:idx])||activeKey.toUpperCase();
  bar.innerHTML=
    '<span>'+dt+'</span>'+
    '<span>OPEN <b>'+fmtUsd(first)+'</b></span>'+
    '<span>HI <b>'+fmtUsd(hi)+'</b></span>'+
    '<span>LO <b>'+fmtUsd(lo)+'</b></span>'+
    '<span>VAL <b>'+fmtUsd(cur)+'</b></span>'+
    '<span class="'+(pos?'up':'dn')+'">Δ '+(pos?'+':'')+chg.toFixed(2)+'%</span>'+
    '<span class="src">'+(isLiveChart?'LIVE · COINGECKO':'SNAPSHOT')+(useLog?' · LOG':'')+'</span>';
}

function draw(k, s, live){
  activeKey=k; isLiveChart=!!live;
  var svg=d.getElementById('tmSvg'), dl=d.getElementById('tmDelta'), tip=d.getElementById('tmTip');
  if(!svg||!s||!s.pts||s.pts.length<2)return;
  activePts=s.pts; activeLbl=s.lbl||[]; activeVol=s.vol||null;
  var pts=activePts, W=760, H=250, padT=18, padB=38, padL=8, padR=8;
  var plotH=H-padT-padB;
  var tx=function(v){return useLog?Math.log(Math.max(v,1)):v;};
  var allVals=pts.slice();
  var sma=ovSma?calcSMA(pts,Math.min(20,Math.max(3,Math.floor(pts.length/4)))):null;
  var ema=ovEma?calcEMA(pts,Math.min(9,Math.max(2,Math.floor(pts.length/6)))):null;
  if(sma)allVals=allVals.concat(sma);
  if(ema)allVals=allVals.concat(ema);
  if(ov200&&ma200Val>0)allVals.push(ma200Val);
  var tVals=allVals.map(tx);
  var min=Math.min.apply(null,tVals), max=Math.max.apply(null,tVals), span=(max-min)||1;
  var isLight=d.documentElement.getAttribute('data-theme')==='light';
  var lineCol=isLight?'#09090B':'#FAFAFA';
  var gridCol=isLight?'rgba(9,9,11,.08)':'rgba(255,255,255,.07)';
  var txtCol=isLight?'#71717A':'#6E6E78';
  var volCol=isLight?'rgba(9,9,11,.10)':'rgba(255,255,255,.09)';
  var first=pts[0], lastV=pts[pts.length-1], chg=(lastV/first-1)*100, pos=chg>=0;

  var xOf=function(i){return padL+i*(W-padL-padR)/(pts.length-1);};
  var yOf=function(v){return padT+(1-(tx(v)-min)/span)*plotH;};

  var grid='';
  for(var g=0;g<4;g++){
    var gy=padT+g*plotH/3;
    var val=useLog?Math.exp(max-g*span/3):(max-g*span/3);
    grid+='<line x1="0" y1="'+gy.toFixed(1)+'" x2="'+W+'" y2="'+gy.toFixed(1)+'" stroke="'+gridCol+'" stroke-width="1"/>'+
      '<text x="'+(W-6)+'" y="'+(gy-4).toFixed(1)+'" text-anchor="end" fill="'+txtCol+'" font-family="JetBrains Mono,monospace" font-size="9.5">'+fmtUsd(val)+'</text>';
  }

  var volSvg='';
  if(activeVol&&activeVol.length===pts.length){
    var vmax=Math.max.apply(null,activeVol)||1;
    var bw=Math.max(2,(W-padL-padR)/pts.length*0.62);
    for(var vi=0;vi<activeVol.length;vi++){
      var vh=(activeVol[vi]/vmax)*26;
      volSvg+='<rect x="'+(xOf(vi)-bw/2).toFixed(1)+'" y="'+(H-vh-4).toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+vh.toFixed(1)+'" fill="'+volCol+'"/>';
    }
  }

  var path=pts.map(function(v,i){return (i?'L':'M')+xOf(i).toFixed(1)+' '+yOf(v).toFixed(1);}).join(' ');
  var area=path+' L'+xOf(pts.length-1).toFixed(1)+' '+(padT+plotH)+' L'+xOf(0).toFixed(1)+' '+(padT+plotH)+' Z';
  var ovSvg='';
  if(sma){
    var sp=sma.map(function(v,i){return (i?'L':'M')+xOf(i).toFixed(1)+' '+yOf(v).toFixed(1);}).join(' ');
    ovSvg+='<path d="'+sp+'" fill="none" stroke="#F59E0B" stroke-width="1.25" stroke-dasharray="4 3"/>';
  }
  if(ema){
    var ep=ema.map(function(v,i){return (i?'L':'M')+xOf(i).toFixed(1)+' '+yOf(v).toFixed(1);}).join(' ');
    ovSvg+='<path d="'+ep+'" fill="none" stroke="#10B981" stroke-width="1.2"/>';
  }
  if(ov200&&ma200Val>0){
    var y200=yOf(ma200Val);
    ovSvg+='<line x1="0" y1="'+y200.toFixed(1)+'" x2="'+W+'" y2="'+y200.toFixed(1)+'" stroke="#F43F5E" stroke-width="1.25" stroke-dasharray="6 4"/>'+
      '<text x="10" y="'+Math.max(12,y200-5).toFixed(1)+'" fill="#F43F5E" font-family="JetBrains Mono,monospace" font-size="9.5" font-weight="600">200W MA · '+fmtUsd(ma200Val)+'</text>';
  }
  var endX=xOf(pts.length-1), endY=yOf(lastV);
  svg.innerHTML=grid+volSvg+
    '<defs><linearGradient id="tmg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="'+lineCol+'" stop-opacity="0.13"/><stop offset="100%" stop-color="'+lineCol+'" stop-opacity="0"/></linearGradient></defs>'+
    '<path d="'+area+'" fill="url(#tmg)"/>'+
    '<path d="'+path+'" fill="none" stroke="'+lineCol+'" stroke-width="1.6"/>'+
    ovSvg+
    '<circle cx="'+endX.toFixed(1)+'" cy="'+endY.toFixed(1)+'" r="3.5" fill="'+(pos?'#10B981':'#F43F5E')+'"/>'+
    '<g id="tmCross" style="display:none;pointer-events:none">'+
      '<line id="tmCrossV" y1="0" y2="'+H+'" stroke="'+(isLight?'rgba(9,9,11,.35)':'rgba(255,255,255,.35)')+'" stroke-width="1" stroke-dasharray="3 3"/>'+
      '<line id="tmCrossH" x1="0" x2="'+W+'" stroke="'+(isLight?'rgba(9,9,11,.22)':'rgba(255,255,255,.22)')+'" stroke-width="1" stroke-dasharray="3 3"/>'+
      '<circle id="tmCrossDot" r="4" fill="'+(isLight?'#09090B':'#FAFAFA')+'" stroke="'+(isLight?'#FFFFFF':'#060608')+'" stroke-width="1.5"/>'+
    '</g>';

  if(dl){
    dl.textContent=(pos?'+':'')+chg.toFixed(1)+'% ('+k.toUpperCase()+')';
    dl.className='tm-delta '+(pos?'pos':'neg');
  }
  if(tip){tip.textContent=(activeLbl[activeLbl.length-1]||k.toUpperCase())+' · '+fmtUsd(lastV);}
  updateOhlcBar(null);
}

function bindCrosshair(){
  var wrap=d.querySelector('.tm-chart-wrap');
  var svg=d.getElementById('tmSvg');
  if(!wrap||!svg)return;
  function move(clientX){
    if(!activePts||activePts.length<2)return;
    var rect=svg.getBoundingClientRect();
    var rel=Math.max(0,Math.min(1,(clientX-rect.left)/rect.width));
    var idx=Math.round(rel*(activePts.length-1));
    var W=760,H=250,padT=18,padB=38,padL=8,padR=8,plotH=H-padT-padB;
    var tx=function(v){return useLog?Math.log(Math.max(v,1)):v;};
    var allVals=activePts.slice();
    var sma=ovSma?calcSMA(activePts,Math.min(20,Math.max(3,Math.floor(activePts.length/4)))):null;
    var ema=ovEma?calcEMA(activePts,Math.min(9,Math.max(2,Math.floor(activePts.length/6)))):null;
    if(sma)allVals=allVals.concat(sma);
    if(ema)allVals=allVals.concat(ema);
  if(ov200&&ma200Val>0)allVals.push(ma200Val);
    var tVals=allVals.map(tx);
    var min=Math.min.apply(null,tVals), max=Math.max.apply(null,tVals), span=(max-min)||1;
    var cx=padL+idx*(W-padL-padR)/(activePts.length-1);
    var cy=padT+(1-(tx(activePts[idx])-min)/span)*plotH;
    var cg=d.getElementById('tmCross'),cv=d.getElementById('tmCrossV'),ch=d.getElementById('tmCrossH'),cd=d.getElementById('tmCrossDot');
    if(cg&&cv&&ch&&cd){
      cg.style.display='';
      cv.setAttribute('x1',cx.toFixed(1));cv.setAttribute('x2',cx.toFixed(1));
      ch.setAttribute('y1',cy.toFixed(1));ch.setAttribute('y2',cy.toFixed(1));
      cd.setAttribute('cx',cx.toFixed(1));cd.setAttribute('cy',cy.toFixed(1));
    }
    var tip=d.getElementById('tmTip');
    if(tip)tip.textContent=((activeLbl&&activeLbl[idx])||activeKey.toUpperCase())+' · '+fmtUsd(activePts[idx]);
    updateOhlcBar(idx);
  }
  function hide(){
    var cg=d.getElementById('tmCross');if(cg)cg.style.display='none';
    if(activePts&&activePts.length){
      var tip=d.getElementById('tmTip');
      if(tip)tip.textContent=((activeLbl&&activeLbl[activeLbl.length-1])||activeKey.toUpperCase())+' · '+fmtUsd(activePts[activePts.length-1]);
      updateOhlcBar(null);
    }
  }
  wrap.addEventListener('mousemove',function(e){move(e.clientX);});
  wrap.addEventListener('mouseleave',hide);
  wrap.addEventListener('touchmove',function(e){if(e.touches&&e.touches[0])move(e.touches[0].clientX);},{passive:true});
  wrap.addEventListener('touchend',hide);
}

function loadRange(k){
  if(cache[k]){draw(k,cache[k],true);return;}
  draw(k,FALLBACK[k],false);
  getJSON('https://api.coingecko.com/api/v3/coins/bitcoin/market_chart?vs_currency=usd&days='+(DAYS[k]||'7')).then(function(j){
    var arr=(j&&j.prices)||[], varr=(j&&j.total_volumes)||[];
    if(arr.length<2)return;
    var step=Math.max(1,Math.floor(arr.length/96));
    var pts=[], lbl=[], vol=[];
    for(var i=0;i<arr.length;i+=step){
      pts.push(arr[i][1]);
      vol.push(varr[i]?varr[i][1]:0);
      lbl.push(new Date(arr[i][0]).toLocaleDateString('ru-RU',{day:'2-digit',month:'short'}).toUpperCase());
    }
    var last=arr[arr.length-1];
    if(pts[pts.length-1]!==last[1]){
      pts.push(last[1]);
      vol.push(varr.length?varr[varr.length-1][1]:0);
      lbl.push(new Date(last[0]).toLocaleDateString('ru-RU',{day:'2-digit',month:'short'}).toUpperCase());
    }
    cache[k]={pts:pts,lbl:lbl,vol:vol};
    if(activeKey===k)draw(k,cache[k],true);
  }).catch(function(){});
}

function loadBlocks(){
  var box=d.getElementById('tmBlocks');
  if(!box)return;
  getJSON('https://mempool.space/api/v1/blocks').then(function(list){
    if(!Array.isArray(list)||!list.length)return;
    var now=Math.floor(Date.now()/1000);
    box.innerHTML=list.slice(0,6).map(function(b){
      var mins=Math.max(0,Math.round((now-(b.timestamp||now))/60));
      var tStr=mins<60?('~'+mins+'m'):('~'+Math.floor(mins/60)+'h');
      var fee=(b.extras&&b.extras.medianFee!=null)?(' · '+Math.round(b.extras.medianFee)+' s/vB'):'';
      return '<div class="tm-blk"><b>#'+Number(b.height).toLocaleString('en-US')+'</b><span>'+Number(b.tx_count||0).toLocaleString('en-US')+' tx · '+tStr+'</span>'+(fee?'<span class="fee-mini">med'+fee+'</span>':'')+'</div>';
    }).join('');
  }).catch(function(){});
}

function loadIndicatorsHome(){
  getJSON('/data/indicators.json').then(function(ind){
    if(ind&&ind.ma200w>0){ma200Val=Number(ind.ma200w);if(ov200)draw(activeKey,cache[activeKey]||FALLBACK[activeKey],!!cache[activeKey]);}
    var el=d.getElementById('tmAhr'), st=d.getElementById('tmAhrSt');
    if(el&&ind&&ind.ahr999!=null){
      el.textContent=String(ind.ahr999).replace('.',',');
      if(st){st.textContent=ind.ahr999Zone||'';st.className='tg '+(ind.ahr999<=1.2?'ok':'');}
    }
  }).catch(function(){});
}

/* ========== Global Keyboard Shortcuts (Bloomberg/Linear style) ========== */
function bindKeys(){
  var gPressed=false, gTimer=null;
  d.addEventListener('keydown',function(e){
    var tag=(e.target&&e.target.tagName)||'';
    if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||e.metaKey||e.ctrlKey||e.altKey)return;
    var k=e.key.toLowerCase();
    if(gPressed){
      gPressed=false; clearTimeout(gTimer);
      var routes={m:'/metriki/',h:'/halving/',d:'/kalkulyator-dca/',f:'/bitkoin-282-fz/',n:'/novosti/',s:'/set/',g:'/'};
      if(routes[k]){window.location.href=routes[k];return;}
    }
    if(k==='g'){gPressed=true;gTimer=setTimeout(function(){gPressed=false;},1200);return;}
    if(k==='t'){var tb=d.getElementById('themeBtn');if(tb)tb.click();return;}
    var tfMap={'1':'7d','2':'30d','3':'90d','4':'1y'};
    if(tfMap[k]&&d.getElementById('tmSvg')){
      var r=tfMap[k];
      [].slice.call(d.querySelectorAll('.tm-tabs[data-grp="tf"] button')).forEach(function(b){
        b.classList.toggle('on',b.getAttribute('data-r')===r);
      });
      loadRange(r);
    }
  });
}

/* ========== Footer Terminal Status Strip ========== */
function ensureSysbar(){
  var fnote=d.querySelector('footer.site .fnote');
  if(!fnote||d.querySelector('.tm-sysbar'))return;
  var bar=d.createElement('div');
  bar.className='tm-sysbar';
  bar.innerHTML='<span><i class="tm-live-dot" aria-hidden="true"></i><b>SYS: ONLINE</b> · BTC HODL TERMINAL v2.0</span>'+
    '<span><span class="tm-kbd">⌘K</span> SEARCH · <span class="tm-kbd">T</span> THEME · <span class="tm-kbd">G+M</span> METRIKI · <span class="tm-kbd">G+F</span> 282-FZ</span>';
  fnote.parentNode.appendChild(bar);
}

function ready(fn){if(d.readyState!=='loading')fn();else d.addEventListener('DOMContentLoaded',fn);}
ready(function(){
  ensureTape();
  ensureSysbar();
  hydrateTape();
  bindKeys();
  if(!d.getElementById('tmSvg'))return;
  [].slice.call(d.querySelectorAll('.tm-tabs[data-grp="tf"] button')).forEach(function(b){
    b.addEventListener('click',function(){
      [].slice.call(d.querySelectorAll('.tm-tabs[data-grp="tf"] button')).forEach(function(x){x.classList.remove('on');});
      b.classList.add('on');
      loadRange(b.getAttribute('data-r')||'7d');
    });
  });
  var bSma=d.getElementById('ovSma'), bEma=d.getElementById('ovEma'), b200=d.getElementById('ov200'), bLog=d.getElementById('ovLog');
  if(b200)b200.addEventListener('click',function(){ov200=!ov200;b200.classList.toggle('ov-200',ov200);draw(activeKey,cache[activeKey]||FALLBACK[activeKey],!!cache[activeKey]);});
  if(bSma)bSma.addEventListener('click',function(){ovSma=!ovSma;bSma.classList.toggle('ov-on',ovSma);draw(activeKey,cache[activeKey]||FALLBACK[activeKey],!!cache[activeKey]);});
  if(bEma)bEma.addEventListener('click',function(){ovEma=!ovEma;bEma.classList.toggle('ov-ema',ovEma);draw(activeKey,cache[activeKey]||FALLBACK[activeKey],!!cache[activeKey]);});
  if(bLog)bLog.addEventListener('click',function(){useLog=!useLog;bLog.classList.toggle('on',useLog);draw(activeKey,cache[activeKey]||FALLBACK[activeKey],!!cache[activeKey]);});

  bindCrosshair();
  var redraw=function(){draw(activeKey,cache[activeKey]||FALLBACK[activeKey],!!cache[activeKey]);};
  d.addEventListener('themechange',function(){var m=d.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',d.documentElement.getAttribute('data-theme')==='light'?'#FFFFFF':'#060608');redraw();});
  window.addEventListener('themechange',redraw);
  loadRange('7d');
  loadBlocks();
  loadIndicatorsHome();
});
})();

/* ========== Real-Time BTC/USD WebSocket Stream + News Wire (v3) ========== */
(function(){
'use strict';
var d=document, lastLive=null, usdRub=81.9, wsStatus='INIT';

function fmtUsd(n){return '$'+Math.round(n).toLocaleString('en-US');}
function setWsBadge(txt, isLive){
  var b=d.getElementById('tmWsBadge');
  if(!b)return;
  b.textContent=txt;
  b.className='tm-ws-badge'+(isLive?' live':'');
}
function applyTick(price, src){
  if(!price||!isFinite(price)||price<1000)return;
  var up=lastLive==null?null:(price>lastLive?true:(price<lastLive?false:null));
  lastLive=price;
  var pe=d.getElementById('price'), tp=d.getElementById('tpBtc');
  [pe,tp].forEach(function(el){
    if(!el)return;
    el.textContent=fmtUsd(price);
    if(up!==null){
      el.classList.remove('tm-flash-up','tm-flash-dn');
      void el.offsetWidth;
      el.classList.add(up?'tm-flash-up':'tm-flash-dn');
    }
  });
  if(usdRub>0){
    var rub=Math.round(price*usdRub).toLocaleString('ru-RU');
    var re=d.getElementById('pricerub'), tr=d.getElementById('tpRub');
    if(re)re.textContent=rub+' ₽ · ЦБ РФ';
    if(tr)tr.textContent=rub+' ₽';
  }
  setWsBadge(src, true);
}

function startRestPoll(){
  if(wsStatus==='REST')return;
  wsStatus='REST';
  var poll=function(){
    fetch('https://api.coinbase.com/v2/prices/BTC-USD/spot').then(function(r){return r.json();}).then(function(j){
      var v=j&&j.data&&parseFloat(j.data.amount);
      if(v)applyTick(v,'LIVE · 15S');
    }).catch(function(){});
  };
  poll();
  setInterval(poll,15000);
}

function startCoinbaseWS(){
  try{
    var ws=new WebSocket('wss://ws-feed.exchange.coinbase.com');
    var ok=false;
    var guard=setTimeout(function(){if(!ok){try{ws.close();}catch(e){}startRestPoll();}},4500);
    ws.onopen=function(){
      ws.send(JSON.stringify({type:'subscribe',product_ids:['BTC-USD'],channels:['ticker']}));
    };
    ws.onmessage=function(ev){
      try{
        var m=JSON.parse(ev.data);
        if(m.type==='ticker'&&m.price){ok=true;clearTimeout(guard);wsStatus='CB';applyTick(parseFloat(m.price),'WS · LIVE');}
      }catch(e){}
    };
    ws.onerror=function(){if(!ok){clearTimeout(guard);startRestPoll();}};
    ws.onclose=function(){if(wsStatus==='CB')setTimeout(startRestPoll,2000);};
  }catch(e){startRestPoll();}
}

function startStream(){
  if(typeof WebSocket==='undefined'){startRestPoll();return;}
  try{
    var ws=new WebSocket('wss://stream.binance.com:9443/ws/btcusdt@trade');
    var ok=false, lastPaint=0;
    var guard=setTimeout(function(){if(!ok){try{ws.close();}catch(e){}startCoinbaseWS();}},4000);
    ws.onmessage=function(ev){
      var now=Date.now();
      if(now-lastPaint<350)return;
      try{
        var m=JSON.parse(ev.data);
        if(m.p){ok=true;clearTimeout(guard);wsStatus='BN';lastPaint=now;applyTick(parseFloat(m.p),'WS · LIVE');}
      }catch(e){}
    };
    ws.onerror=function(){if(!ok){clearTimeout(guard);startCoinbaseWS();}};
    ws.onclose=function(){if(wsStatus==='BN')setTimeout(startCoinbaseWS,2000);};
  }catch(e){startCoinbaseWS();}
}

function loadNewsWire(){
  var box=d.getElementById('tmWire');
  if(!box)return;
  var limit=parseInt(box.getAttribute('data-limit')||'6',10);
  fetch('/data/news-feed.json').then(function(r){if(!r.ok)throw new Error(r.status);return r.json();}).then(function(j){
    var items=(j&&j.items)||[];
    if(!items.length)return;
    var esc=function(s){return String(s||'').replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});};
    box.innerHTML=items.slice(0,limit).map(function(it){
      var ext=/^https?:/.test(it.url);
      return '<a class="tm-wire-row" href="'+esc(it.url)+'"'+(ext?' target="_blank" rel="noopener"':'')+'>'+
        '<span class="tm-wire-dt">'+esc(it.dateLabel||'')+'</span>'+
        '<span class="tm-wire-src">'+esc(it.source||'FEED')+'</span>'+
        '<span class="tm-wire-ttl">'+esc(it.title)+'</span>'+
        '<span class="tm-wire-arw">'+(ext?'↗':'→')+'</span>'+
      '</a>';
    }).join('');
    var upd=d.getElementById('tmWireUpd');
    if(upd&&j.updatedAt)upd.textContent='UPD '+j.updatedAt.slice(0,16).replace('T',' ')+' UTC';
  }).catch(function(){});
}

function init(){
  fetch('/data/price.json').then(function(r){return r.json();}).then(function(p){
    if(p&&p.btcUsd&&p.btcRub)usdRub=p.btcRub/p.btcUsd;
  }).catch(function(){}).finally(startStream);
  loadNewsWire();
}
if(d.readyState!=='loading')init();else d.addEventListener('DOMContentLoaded',init);
})();
