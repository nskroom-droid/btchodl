/* BTC HODL: калькулятор DCA с графиком на canvas */
(function(){
'use strict';
var d=document;
function ready(fn){if(d.readyState!=='loading')fn();else d.addEventListener('DOMContentLoaded',fn);}
function fmt(n,cur){return cur==='RUB'?(BH.fmt(n,0)+' ₽'):('$'+BH.fmt(n,0));}
ready(function(){
  var btn=d.getElementById('dcaCalc');if(!btn)return;
  var startEl=d.getElementById('dcaStart'),endEl=d.getElementById('dcaEnd'),curEl=d.getElementById('dcaCur'),sufEl=d.getElementById('dcaSuf');
  var today=new Date();
  endEl.value=today.toISOString().slice(0,10);
  var start=new Date(today);start.setFullYear(start.getFullYear()-2);
  startEl.value=start.toISOString().slice(0,10);
  var prices=null;
  function loadPrices(){
    if(prices)return Promise.resolve(prices);
    return BH.get('https://mempool.space/api/v1/historical-price?currency=USD').then(function(j){
      var arr=(j.prices||[]).map(function(p){return {t:p.time*1000,p:p.USD};}).filter(function(p){return p.p>0;});
      arr.sort(function(a,b){return a.t-b.t;});
      prices=arr;
      return prices;
    });
  }
  function priceOn(ts,arr){
    var lo=0,hi=arr.length-1;
    if(ts<=arr[0].t)return arr[0].p;
    if(ts>=arr[hi].t)return arr[hi].p;
    while(lo<hi){var mid=(lo+hi)>>1;if(arr[mid].t<ts)lo=mid+1;else hi=mid;}
    return arr[lo].p;
  }
  if(curEl&&sufEl){curEl.addEventListener('change',function(){sufEl.textContent=curEl.value;});}
  function drawChart(points,rate,cur){
    var cv=d.getElementById('dcaChart');if(!cv)return;
    var dpr=window.devicePixelRatio||1;
    var w=cv.clientWidth||600,h=260;
    cv.width=w*dpr;cv.height=h*dpr;
    var ctx=cv.getContext('2d');ctx.scale(dpr,dpr);
    ctx.clearRect(0,0,w,h);
    var pad=36;
    var maxV=Math.max.apply(null,points.map(function(p){return Math.max(p.value,p.invested);}))*rate*1.08||1;
    var minV=0;
    var n=points.length;
    function x(i){return pad+(w-pad*2)*(i/(n-1||1));}
    function y(v){return h-pad+((v-minV)/(maxV-minV||1))*-(h-pad*2);}
    ctx.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--line')||'#333';
    ctx.lineWidth=1;
    ctx.beginPath();
    for(var g=0;g<=4;g++){var gy=pad+(h-pad*2)*(g/4);ctx.moveTo(pad,gy);ctx.lineTo(w-8,gy);}
    ctx.stroke();
    function line(key,color,width){
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
      points.forEach(function(p,i){var px=x(i),py=y(p[key]*rate);if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);});
      ctx.stroke();
    }
    var mut=getComputedStyle(document.documentElement).getPropertyValue('--mut')||'#888';
    var acc=getComputedStyle(document.documentElement).getPropertyValue('--acc')||'#f7931a';
    line('invested',mut.trim(),2);
    line('value',acc.trim(),2.5);
  }
  function calc(){
    var amount=parseFloat(d.getElementById('dcaAmount').value)||0;
    var freq=parseInt(d.getElementById('dcaFreq').value,10)||30;
    var cur=curEl?curEl.value:'USD';
    var start=new Date(startEl.value+'T00:00:00Z');
    var end=new Date(endEl.value+'T00:00:00Z');
    var status=d.getElementById('dcaStatus');
    if(amount<=0||!(start<end)){status.textContent='Проверьте сумму и диапазон дат.';return;}
    status.textContent='Считаем…';
    Promise.all([loadPrices(), cur==='RUB'?BH.rates():Promise.resolve(null)]).then(function(res){
      var arr=res[0], rates=res[1];
      var usdrub=(cur==='RUB'&&rates&&rates.usdrub)?rates.usdrub:null;
      if(cur==='RUB'&&!usdrub){status.textContent='Не удалось получить курс рубля. Посчитано в долларах.';cur='USD';}
      var amountUsd=(cur==='RUB')?amount/usdrub:amount;
      var invested=0,btc=0,count=0,points=[];
      for(var t=start.getTime();t<=end.getTime();t+=freq*86400000){
        var pr=priceOn(t,arr);
        btc+=amountUsd/pr;invested+=amountUsd;count++;
        points.push({t:t,invested:invested,value:btc*pr});
      }
      if(!points.length){status.textContent='Нет покупок в выбранном диапазоне.';return;}
      var lastPrice=arr[arr.length-1].p;
      var nowValueUsd=btc*lastPrice;
      var pct=((nowValueUsd-invested)/invested*100);
      var rate=(cur==='RUB')?usdrub:1;
      d.getElementById('dcaInvested').textContent=fmt(invested*rate,cur);
      d.getElementById('dcaCount').textContent=BH.fmt(count)+' покупок';
      d.getElementById('dcaBtc').textContent=btc.toFixed(6)+' BTC';
      d.getElementById('dcaAvg').textContent=fmt((invested/btc)*rate,cur);
      d.getElementById('dcaNow').textContent=fmt(nowValueUsd*rate,cur);
      var pctEl=d.getElementById('dcaPct');
      pctEl.textContent=(pct>=0?'+':'')+pct.toFixed(1)+'% к вложенному';
      pctEl.style.color=pct>=0?'var(--grn)':'var(--red)';
      d.getElementById('dcaResultsWrap').style.display='';
      d.getElementById('dcaChartWrap').style.display='';
      drawChart(points,rate,cur);
      status.textContent=cur==='RUB'
        ?'Цены — mempool.space, курс ₽ — ЦБ РФ на сегодня (применён ко всей истории, не исторический).'
        :'Цены — mempool.space, дневные котировки.';
    }).catch(function(){status.textContent='Не удалось загрузить исторические цены. Попробуйте позже.';});
  }
  btn.addEventListener('click',calc);
  window.addEventListener('resize',function(){if(d.getElementById('dcaResultsWrap').style.display!=='none')calc();});
});
})();
