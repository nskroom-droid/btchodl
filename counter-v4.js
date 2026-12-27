/* Халвинг: счётчик и цена на главной/странице халвинга */
(function(){
'use strict';
var HB=1050000,EPOCH=210000,target=null,d=document;
function $(id){return d.getElementById(id);}
function set(id,v){var e=$(id);if(e){e.textContent=v;e.classList.remove('sk');}}
function pad(n){return String(n).padStart(2,'0');}
function fallback(){if(!target)target=Date.parse('2028-04-15T12:00:00Z');set('halvinfo','Нет связи с сетью — показываем примерную дату (апрель 2028).');tick();}
function load(){
  if(!$('d')&&!$('height')&&!$('price'))return;
  BH.rates().then(function(r){
    if(r&&r.USD){set('price','$'+BH.fmt(r.USD));if(r.RUB)set('pricerub',BH.fmt(r.RUB)+' ₽');}
    else{var p=$('price'),q=$('pricerub');if(p&&p.classList.contains('sk')){p.textContent='курс недоступен';p.classList.remove('sk');}if(q&&q.classList.contains('sk')){q.textContent='—';q.classList.remove('sk');}}
  });
  Promise.allSettled([BH.get('https://mempool.space/api/blocks/tip/height',false),BH.get('https://mempool.space/api/v1/difficulty-adjustment')]).then(function(r){
    if(r[0].status!=='fulfilled'){set('height','—');fallback();return;}
    var h=parseInt(r[0].value,10);if(!isFinite(h)){fallback();return;}
    set('height',BH.fmt(h));
    var left=HB-h,bt=(r[1].status==='fulfilled'&&r[1].value.timeAvg)?r[1].value.timeAvg/1000:600;
    target=Date.now()+left*bt*1000;
    var pr=Math.min(100,Math.max(0,(h-(HB-EPOCH))/EPOCH*100));
    var bar=$('prog');if(bar){bar.style.width=pr.toFixed(1)+'%';bar.parentNode.setAttribute('aria-valuenow',pr.toFixed(1));}
    set('progtxt',pr.toFixed(1)+'%');set('blocksleft',BH.fmt(left));
    var dt=new Date(target).toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'});
    set('halvinfo',(document.getElementById('blocksleft')?'':'Осталось '+BH.fmt(left)+' блоков · ')+'средний блок '+(bt/60).toFixed(1)+' мин · расчётная дата ≈ '+dt);
    set('nextdate','≈ '+dt);set('halvdate',dt);
    tick();
  });
}
function tick(){if(!target||!$('d'))return;var t=Math.max(0,target-Date.now())/1000;
  set('d',BH.fmt(Math.floor(t/86400)));set('h',pad(Math.floor(t%86400/3600)));set('m',pad(Math.floor(t%3600/60)));set('s',pad(Math.floor(t%60)));}
function start(){load();setInterval(tick,1000);setInterval(function(){if(!d.hidden)load();},120000);}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start);else start();
})();
