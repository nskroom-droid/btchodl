/* BTC HODL: панель сети — комиссии, хешрейт, сложность, блоки, F&G */
(function(){
'use strict';
var d=document;
function set(id,v){var e=d.getElementById(id);if(e){e.textContent=v;e.classList.remove('sk');}}
function ready(fn){if(d.readyState!=='loading')fn();else d.addEventListener('DOMContentLoaded',fn);}
ready(function(){
  if(!d.getElementById('feeFast'))return;
  BH.get('https://mempool.space/api/v1/fees/recommended').then(function(f){
    set('feeFast',f.fastestFee+' сат/вБ');
    set('feeMed',f.hourFee+' сат/вБ');
    set('feeLow',f.economyFee+' сат/вБ');
  }).catch(function(){set('feeFast','—');set('feeMed','—');set('feeLow','—');});
  BH.get('https://mempool.space/api/mempool').then(function(m){
    set('mempoolCount',BH.fmt(m.count));
    set('mempoolSize',(m.vsize/1e6).toFixed(1)+' МБ в мемпуле');
  }).catch(function(){set('mempoolCount','—');});
  BH.get('https://mempool.space/api/v1/mining/hashrate/3d').then(function(h){
    var cur=h.currentHashrate||(h.hashrates&&h.hashrates.length?h.hashrates[h.hashrates.length-1].avgHashrate:null);
    if(cur)set('hashrate',(cur/1e18).toFixed(1)+' EH/s');
  }).catch(function(){set('hashrate','—');});
  BH.get('https://mempool.space/api/v1/difficulty-adjustment').then(function(a){
    set('difficulty',a.progressPercent!=null?a.progressPercent.toFixed(1)+'% эпохи':'—');
    var sign=a.difficultyChange>0?'+':'';
    set('diffChange','след. корректировка: '+sign+a.difficultyChange.toFixed(1)+'%, через '+(a.remainingBlocks!=null?BH.fmt(a.remainingBlocks)+' блоков':'—'));
  }).catch(function(){set('difficulty','—');});
  BH.get('https://mempool.space/api/blocks/tip/height',false).then(function(h){set('height',BH.fmt(parseInt(h,10)));}).catch(function(){set('height','—');});
  BH.get('https://api.alternative.me/fng/?limit=1').then(function(j){
    var it=j&&j.data&&j.data[0];
    if(it){set('fng',it.value);var lbl={'Extreme Fear':'Экстремальный страх','Fear':'Страх','Neutral':'Нейтрально','Greed':'Жадность','Extreme Greed':'Экстремальная жадность'}[it.value_classification]||it.value_classification;set('fngLabel',lbl);}
  }).catch(function(){set('fng','—');});
  BH.get('https://mempool.space/api/v1/blocks').then(function(blocks){
    var tb=d.getElementById('blocksBody');if(!tb||!blocks||!blocks.length)return;
    tb.innerHTML=blocks.slice(0,10).map(function(b){
      var t=new Date(b.timestamp*1000);
      var time=t.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
      var fees=(b.extras&&b.extras.totalFees!=null)?(b.extras.totalFees/1e8).toFixed(3)+' BTC':'—';
      return '<tr><td>'+BH.fmt(b.height)+'</td><td>'+time+'</td><td>'+BH.fmt(b.tx_count)+'</td><td>'+(b.size/1e6).toFixed(2)+' МБ</td><td>'+fees+'</td></tr>';
    }).join('');
  }).catch(function(){var tb=d.getElementById('blocksBody');if(tb)tb.innerHTML='<tr><td colspan="5" class="mut">Не удалось загрузить блоки.</td></tr>';});
});
})();
