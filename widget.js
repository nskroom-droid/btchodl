/* BTC HODL: встраиваемый виджет-счётчик до халвинга, для сторонних сайтов */
(function(){
'use strict';
var HB=1050000,EPOCH=210000;
var cur=document.currentScript;
var explicitTheme=(cur&&cur.getAttribute('data-theme'));
var theme=(explicitTheme==='light'||explicitTheme==='dark')?explicitTheme:(window.matchMedia&&matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');
var targetId=(cur&&cur.getAttribute('data-target'))||'bh-halving-widget';
var host=document.getElementById(targetId);
if(!host){host=document.createElement('div');host.id=targetId;if(cur&&cur.parentNode)cur.parentNode.insertBefore(host,cur);}
var root=host.attachShadow?host.attachShadow({mode:'open'}):host;
var dark=theme!=='light';
var bg=dark?'#16191e':'#ffffff',line=dark?'#262b33':'#e8eaee',txt=dark?'#eaecef':'#14171c',mut=dark?'#848e9c':'#707a8a',acc='#f7931a';
var style='font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;background:'+bg+';border:1px solid '+line+';border-radius:14px;padding:18px;max-width:340px;color:'+txt+';box-sizing:border-box';
var html=''+
 '<div style="'+style+'">'+
 '<div style="display:flex;align-items:center;gap:8px;font-weight:700;font-size:14px;margin-bottom:10px">'+
 '<span style="width:22px;height:22px;border-radius:7px;background:linear-gradient(135deg,#f7931a,#ffb547);display:inline-flex;align-items:center;justify-content:center;color:#111;font-size:12px">₿</span>'+
 'До халвинга биткоина</div>'+
 '<div style="display:flex;gap:8px;text-align:center" id="bh-w-cd">'+
   ['d','h','m','s'].map(function(k,i){var lbl=['дней','часов','минут','секунд'][i];
     return '<div style="flex:1;background:'+(dark?'#1e2229':'#f5f6f8')+';color:'+txt+';border-radius:8px;padding:8px 2px">'+
       '<div style="font-size:18px;font-weight:800;font-variant-numeric:tabular-nums;color:'+txt+'" data-k="'+k+'">—</div>'+
       '<div style="font-size:10px;color:'+mut+';margin-top:2px">'+lbl+'</div></div>';}).join('')+
 '</div>'+
 '<a href="https://btchodl.ru/halving/" target="_blank" rel="noopener" style="display:block;text-align:center;margin-top:12px;font-size:12px;color:'+acc+';text-decoration:none">Подробно на btchodl.ru →</a>'+
 '</div>';
function render(){root.innerHTML=html;}
render();
/* синхронизация с темой сайта-хоста: data-theme на html/body или событие themechange */
function hostTheme(){
  var el=document.documentElement, b=document.body;
  var t=(el&&el.getAttribute('data-theme'))||(b&&b.getAttribute('data-theme'));
  if(t==='light'||t==='dark')return t;
  return (window.matchMedia&&matchMedia('(prefers-color-scheme: light)').matches)?'light':'dark';
}
function syncTheme(){
  if(explicitTheme==='light'||explicitTheme==='dark')return;
  var t=hostTheme(), d2=t!=='light';
  if(d2===dark)return;
  dark=d2;bg=dark?'#16191e':'#ffffff';line=dark?'#262b33':'#e8eaee';txt=dark?'#eaecef':'#14171c';mut=dark?'#848e9c':'#707a8a';
  style='font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;background:'+bg+';border:1px solid '+line+';border-radius:14px;padding:18px;max-width:340px;color:'+txt+';box-sizing:border-box';
  html=''+'<div style="'+style+'">'+'<div style="display:flex;align-items:center;gap:8px;font-weight:700;font-size:14px;margin-bottom:10px">'+'<span style="width:22px;height:22px;border-radius:7px;background:linear-gradient(135deg,#f7931a,#ffb547);display:inline-flex;align-items:center;justify-content:center;color:#111;font-size:12px">₿</span>'+'До халвинга биткоина</div>'+'<div style="display:flex;gap:8px;text-align:center" id="bh-w-cd">'+['d','h','m','s'].map(function(k,i){var lbl=['дней','часов','минут','секунд'][i];return '<div style="flex:1;background:'+(dark?'#1e2229':'#f5f6f8')+';color:'+txt+';border-radius:8px;padding:8px 2px">'+'<div style="font-size:18px;font-weight:800;font-variant-numeric:tabular-nums;color:'+txt+'" data-k="'+k+'">—</div>'+'<div style="font-size:10px;color:'+mut+';margin-top:2px">'+lbl+'</div></div>';}).join('')+'</div>'+'<a href="https://btchodl.ru/halving/" target="_blank" rel="noopener" style="display:block;text-align:center;margin-top:12px;font-size:12px;color:'+acc+';text-decoration:none">Подробно на btchodl.ru →</a>'+'</div>';
  render(); if(target)tick();
}
if(window.addEventListener){window.addEventListener('themechange',syncTheme);document.addEventListener('themechange',syncTheme);}
if(window.matchMedia){try{matchMedia('(prefers-color-scheme: light)').addEventListener('change',syncTheme);}catch(e){}}
if(window.MutationObserver&&document.documentElement){try{new MutationObserver(syncTheme).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});}catch(e){}}
function set(k,v){var e=root.querySelector('[data-k="'+k+'"]');if(e)e.textContent=v;}
function pad(n){return String(n).padStart(2,'0');}
var target=null;
function tick(){
  if(!target)return;
  var t=Math.max(0,target-Date.now())/1000;
  set('d',Math.floor(t/86400));
  set('h',pad(Math.floor(t%86400/3600)));
  set('m',pad(Math.floor(t%3600/60)));
  set('s',pad(Math.floor(t%60)));
}
function load(){
  fetch('https://mempool.space/api/blocks/tip/height').then(function(r){return r.text();}).then(function(h){
    var height=parseInt(h,10);
    return fetch('https://mempool.space/api/v1/difficulty-adjustment').then(function(r){return r.json();}).then(function(a){
      var bt=(a&&a.timeAvg)?a.timeAvg/1000:600;
      target=Date.now()+(HB-height)*bt*1000;
      tick();
    });
  }).catch(function(){
    target=Date.parse('2028-04-15T12:00:00Z');tick();
  });
}
load();
setInterval(tick,1000);
setInterval(load,120000);
})();
