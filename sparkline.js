/* BTC HODL: тонкий спарклайн BTC/USD в hero-карточке (7Д / 30Д / 90Д) */
(function(){
'use strict';
var d=document, cache={};
function renderSpark(vals,chg){
  var box=d.getElementById('heroSparkSvg'), chgEl=d.getElementById('heroSparkChg');
  if(!box||!vals||vals.length<2)return;
  var W=360,H=68,pad=4;
  var min=Math.min.apply(null,vals), max=Math.max.apply(null,vals), span=(max-min)||1;
  var pts=vals.map(function(v,i){
    var x=pad+i*(W-pad*2)/(vals.length-1);
    var y=pad+(1-(v-min)/span)*(H-pad*2);
    return [x,y];
  });
  var line=pts.map(function(p,i){return (i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1);}).join(' ');
  var area=line+' L'+pts[pts.length-1][0].toFixed(1)+' '+H+' L'+pts[0][0].toFixed(1)+' '+H+' Z';
  var last=pts[pts.length-1];
  var col=chg>=0?'var(--grn)':'var(--red)';
  var gid='spg'+Math.floor(Math.random()*9999);
  box.innerHTML='<svg viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" aria-hidden="true">'+
    '<defs><linearGradient id="'+gid+'" x1="0" y1="0" x2="0" y2="1">'+
    '<stop offset="0%" stop-color="'+col+'" stop-opacity="0.22"/>'+
    '<stop offset="100%" stop-color="'+col+'" stop-opacity="0"/>'+
    '</linearGradient></defs>'+
    '<path d="'+area+'" fill="url(#'+gid+')"/>'+
    '<path d="'+line+'" fill="none" stroke="'+col+'" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>'+
    '<circle cx="'+last[0].toFixed(1)+'" cy="'+last[1].toFixed(1)+'" r="3" fill="'+col+'"/>'+
    '</svg>';
  if(chgEl){
    chgEl.textContent=(chg>=0?'+':'')+chg.toFixed(1).replace('.',',')+'%';
    chgEl.style.color=col;
  }
}
function loadDays(days){
  if(cache[days]){renderSpark(cache[days].v,cache[days].c);return;}
  if(!window.BH||!BH.get)return;
  BH.get('https://api.coingecko.com/api/v3/coins/bitcoin/market_chart?vs_currency=usd&days='+days).then(function(j){
    var arr=(j&&j.prices)||[];
    if(arr.length<2)return;
    var vals=arr.map(function(x){return x[1];});
    var chg=(vals[vals.length-1]/vals[0]-1)*100;
    cache[days]={v:vals,c:chg};
    renderSpark(vals,chg);
  }).catch(function(){});
}
function ready(fn){if(d.readyState!=='loading')fn();else d.addEventListener('DOMContentLoaded',fn);}
ready(function(){
  if(!d.getElementById('heroSparkSvg'))return;
  var btns=[].slice.call(d.querySelectorAll('.sp-tabs button'));
  btns.forEach(function(b){
    b.addEventListener('click',function(){
      btns.forEach(function(x){x.classList.remove('on');});
      b.classList.add('on');
      loadDays(b.getAttribute('data-days')||'7');
    });
  });
  loadDays('7');
});
})();
