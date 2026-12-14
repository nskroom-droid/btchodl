(function(){
'use strict';
var HB=1050000,EPOCH=210000,target=null;
function $(id){return document.getElementById(id);}
function set(id,v){var e=$(id);if(e)e.textContent=v;}
function fmt(n){return Number(n).toLocaleString('ru-RU');}
function get(url,json){
  var c=('AbortController' in window)?new AbortController():null;
  var t=setTimeout(function(){if(c)c.abort();},10000);
  return fetch(url,c?{signal:c.signal,cache:'no-store'}:{cache:'no-store'}).then(function(r){
    clearTimeout(t);if(!r.ok)throw new Error(r.status);return json?r.json():r.text();});
}
function fallback(){
  if(!target)target=Date.parse('2028-04-15T12:00:00Z');
  set('halvinfo','Не удалось получить данные сети — показываем примерную дату (апрель 2028).');
}
function load(){
  var need=$('height')||$('price')||$('d');if(!need)return;
  Promise.allSettled([
    get('https://mempool.space/api/blocks/tip/height',false),
    get('https://mempool.space/api/v1/prices',true),
    get('https://mempool.space/api/v1/difficulty-adjustment',true)
  ]).then(function(r){
    if(r[1].status==='fulfilled'&&r[1].value){
      set('price','$'+fmt(r[1].value.USD));
      if(r[1].value.EUR)set('priceeur','€'+fmt(r[1].value.EUR));
    }else{set('price','—');}
    if(r[0].status!=='fulfilled'){set('height','—');fallback();return;}
    var height=parseInt(r[0].value,10);
    if(!isFinite(height)){fallback();return;}
    set('height',fmt(height));
    var left=HB-height;
    var bt=(r[2].status==='fulfilled'&&r[2].value&&r[2].value.timeAvg)?r[2].value.timeAvg/1000:600;
    target=Date.now()+left*bt*1000;
    var pr=Math.min(100,Math.max(0,(height-(HB-EPOCH))/EPOCH*100));
    var bar=$('prog');if(bar)bar.style.width=pr.toFixed(1)+'%';
    var dt=new Date(target).toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'});
    set('halvinfo','Осталось блоков: '+fmt(left)+' · эпоха пройдена на '+pr.toFixed(1)+'% · средний блок '+(bt/60).toFixed(1)+' мин · расчётная дата ≈ '+dt);
    set('nextdate','≈ '+dt);
    tick();
  });
}
function tick(){
  if(!target||!$('d'))return;
  var t=Math.max(0,target-Date.now())/1000;
  set('d',fmt(Math.floor(t/86400)));
  set('h',String(Math.floor(t%86400/3600)).padStart(2,'0'));
  set('m',String(Math.floor(t%3600/60)).padStart(2,'0'));
  set('s',String(Math.floor(t%60)).padStart(2,'0'));
}
function start(){load();setInterval(tick,1000);setInterval(function(){if(!document.hidden)load();},120000);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
