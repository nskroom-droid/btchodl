/* BTC HODL — общий скрипт: тема, поиск, PWA, утилиты */
(function(){
'use strict';
var d=document,root=d.documentElement;
/* ---------- тема: одна на весь сайт, хранится в localStorage ---------- */
function applyTheme(t){root.setAttribute('data-theme',t);var m=d.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',t==='light'?'#ffffff':'#0b0e11');}
function savedTheme(){try{var t=localStorage.getItem('theme');return (t==='light'||t==='dark')?t:null;}catch(e){return null;}}
applyTheme(savedTheme()||(window.matchMedia&&matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'));
if(window.matchMedia){try{matchMedia('(prefers-color-scheme: light)').addEventListener('change',function(e){if(!savedTheme()){applyTheme(e.matches?'light':'dark');d.dispatchEvent(new Event('themechange',{bubbles:true}));}});}catch(e){}}
/* синхронизация между открытыми вкладками */
window.addEventListener('storage',function(e){if(e.key==='theme'&&(e.newValue==='light'||e.newValue==='dark')){applyTheme(e.newValue);d.dispatchEvent(new Event('themechange',{bubbles:true}));}});
/* возврат по кнопке «назад» из кэша браузера */
window.addEventListener('pageshow',function(){var t=savedTheme();if(t&&root.getAttribute('data-theme')!==t)applyTheme(t);});
window.BH=window.BH||{};
BH.fmt=function(n,dig){return Number(n).toLocaleString('ru-RU',{maximumFractionDigits:dig==null?0:dig,minimumFractionDigits:0});};
BH.money=function(n,cur){var s=cur==='RUB'?' ₽':'';var p=cur==='USD'?'$':cur==='EUR'?'€':'';var a=Math.abs(n)>=100?0:2;return (n<0?'−':'')+p+BH.fmt(Math.abs(n),a)+s;};
BH.get=function(url,json){var c=('AbortController' in window)?new AbortController():null;var t=setTimeout(function(){if(c)c.abort();},12000);
  return fetch(url,c?{signal:c.signal}:{}).then(function(r){clearTimeout(t);if(!r.ok)throw new Error(r.status);return json===false?r.text():r.json();});};
BH.toast=function(msg){var t=d.querySelector('.toast');if(!t){t=d.createElement('div');t.className='toast';t.setAttribute('role','status');d.body.appendChild(t);}t.textContent=msg;t.classList.add('show');clearTimeout(t._h);t._h=setTimeout(function(){t.classList.remove('show');},2200);};
BH.copy=function(text){(navigator.clipboard?navigator.clipboard.writeText(text):Promise.reject()).then(function(){BH.toast('Скопировано');},function(){var a=d.createElement('textarea');a.value=text;d.body.appendChild(a);a.select();try{d.execCommand('copy');BH.toast('Скопировано');}catch(e){}a.remove();});};
/* курсы: BTC в USD/EUR + USD/RUB ЦБ; кешируем на 2 минуты */
BH.rates=function(){
  if(BH._r)return BH._r;
  var cache=null;try{cache=JSON.parse(sessionStorage.getItem('bh_rates')||'null');}catch(e){}
  if(cache&&Date.now()-cache.t<120000){BH._r=Promise.resolve(cache);return BH._r;}
  BH._r=Promise.allSettled([BH.get('https://mempool.space/api/v1/prices'),BH.get('https://www.cbr-xml-daily.ru/daily_json.js')]).then(function(r){
    var o={t:Date.now(),USD:null,EUR:null,RUB:null,usdrub:null};
    if(r[0].status==='fulfilled'){o.USD=r[0].value.USD;o.EUR=r[0].value.EUR;}
    if(r[1].status==='fulfilled'){o.usdrub=r[1].value.Valute.USD.Value;}
    if(o.USD&&o.usdrub)o.RUB=o.USD*o.usdrub;
    if(!o.USD&&cache)return cache;
    try{sessionStorage.setItem('bh_rates',JSON.stringify(o));}catch(e){}
    return o;});
  return BH._r;};
BH.css=function(v){return getComputedStyle(root).getPropertyValue(v).trim();};

function ready(fn){if(d.readyState!=='loading')fn();else d.addEventListener('DOMContentLoaded',fn);}
ready(function(){
  /* кнопка темы */
  var tb=d.getElementById('themeBtn');
  if(tb){var lbl=function(){tb.setAttribute('aria-label',root.getAttribute('data-theme')==='light'?'Включить тёмную тему':'Включить светлую тему');};lbl();
  tb.addEventListener('click',function(){var t=root.getAttribute('data-theme')==='light'?'dark':'light';applyTheme(t);try{localStorage.setItem('theme',t);}catch(e){}lbl();d.dispatchEvent(new Event('themechange',{bubbles:true}));});}
  requestAnimationFrame(function(){d.body.classList.add('ready');});
  /* поиск */
  var sm=d.getElementById('sm'),si=d.getElementById('smq'),sr=d.getElementById('smr'),idx=null,act=-1;
  function norm(s){return (s||'').toLowerCase().replace(/ё/g,'е');}
  function loadIdx(){if(idx)return Promise.resolve(idx);return BH.get('/search.json').then(function(j){idx=j;return j;});}
  function render(q){
    q=norm(q.trim());act=-1;
    if(!idx){sr.innerHTML='<div class="smempty">Загружаем…</div>';return;}
    if(!q){sr.innerHTML=idx.slice(0,8).map(item).join('');return;}
    var words=q.split(/\s+/);
    var hits=idx.map(function(p){var t=norm(p.t),x=norm(p.d+' '+(p.k||''));var s=0;
      for(var i=0;i<words.length;i++){var w=words[i];if(t.indexOf(w)>-1)s+=t.indexOf(w)===0?6:4;else if(x.indexOf(w)>-1)s+=1;else return null;}
      return {p:p,s:s};}).filter(Boolean).sort(function(a,b){return b.s-a.s;}).slice(0,12);
    sr.innerHTML=hits.length?hits.map(function(h){return item(h.p);}).join(''):'<div class="smempty">Ничего не нашлось. Попробуйте «халвинг» или «сатоши».</div>';
  }
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function item(p){return '<a href="'+p.u+'"><em>'+esc(p.c)+'</em>'+esc(p.t)+'<small>'+esc(p.d)+'</small></a>';}
  function open(){if(!sm)return;sm.classList.add('open');d.body.style.overflow='hidden';si.value='';render('');loadIdx().then(function(){render(si.value);}).catch(function(){sr.innerHTML='<div class="smempty">Поиск временно недоступен.</div>';});setTimeout(function(){si.focus();},30);}
  function close(){if(!sm)return;sm.classList.remove('open');d.body.style.overflow='';}
  var sb=d.getElementById('searchBtn');if(sb)sb.addEventListener('click',open);
  if(sm){
    sm.addEventListener('click',function(e){if(e.target===sm)close();});
    si.addEventListener('input',function(){render(si.value);});
    si.addEventListener('keydown',function(e){var a=sr.querySelectorAll('a');
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!a.length)return;act=(act+(e.key==='ArrowDown'?1:-1)+a.length)%a.length;a.forEach(function(x,i){x.classList.toggle('act',i===act);});a[act].scrollIntoView({block:'nearest'});}
      else if(e.key==='Enter'){var t=a[act>-1?act:0];if(t)location.href=t.getAttribute('href');}});
  }
  d.addEventListener('keydown',function(e){
    if(e.key==='Escape')close();
    var tag=(e.target.tagName||'').toLowerCase();
    if(((e.key==='k'||e.key==='K'||e.key==='л'||e.key==='Л')&&(e.metaKey||e.ctrlKey))||(e.key==='/'&&tag!=='input'&&tag!=='textarea')){e.preventDefault();open();}
  });
  /* кнопки копирования */
  d.querySelectorAll('[data-copy]').forEach(function(b){b.addEventListener('click',function(){var t=d.getElementById(b.getAttribute('data-copy'));if(t)BH.copy(t.value||t.textContent);});});
  /* подсветка «сейчас» на главной и в шапке — цена в шапке не нужна */
});

/* ---------- шапка: бургер + выпадающие подменю ---------- */
(function navGroups(){
  var groups=[].slice.call(d.querySelectorAll('.mgroup'));
  var menu=d.getElementById('siteMenu');
  var btn=d.getElementById('navBtn');
  var mask=d.getElementById('navMask');
  var mq=window.matchMedia?matchMedia('(max-width:1000px)'):null;
  function isMobile(){return mq?mq.matches:window.innerWidth<=1000;}
  function closeAll(except){
    groups.forEach(function(g){
      if(g===except)return;
      g.classList.remove('open');
      var b=g.querySelector('.mbtn');if(b)b.setAttribute('aria-expanded','false');
    });
  }
  function setNav(open){
    d.body.classList.toggle('nav-open',open);
    if(btn)btn.setAttribute('aria-expanded',open?'true':'false');
    if(mask){if(open){mask.hidden=false;}else{setTimeout(function(){if(!d.body.classList.contains('nav-open'))mask.hidden=true;},270);}}
    if(!open)closeAll(null);
  }
  function alignSub(g){
    if(isMobile())return;
    var sub=g.querySelector('.msub');if(!sub)return;
    g.classList.remove('align-r');
    var r=sub.getBoundingClientRect();
    if(r.right>window.innerWidth-12)g.classList.add('align-r');
  }
  groups.forEach(function(g){
    var b=g.querySelector('.mbtn');
    if(!b)return;
    b.addEventListener('click',function(e){
      e.preventDefault();e.stopPropagation();
      var willOpen=!g.classList.contains('open');
      closeAll(g);
      g.classList.toggle('open',willOpen);
      b.setAttribute('aria-expanded',willOpen?'true':'false');
      if(willOpen)alignSub(g);
    });
    g.addEventListener('mouseenter',function(){
      if(isMobile())return;
      if(window.matchMedia&&matchMedia('(hover:hover)').matches){closeAll(g);g.classList.add('open');b.setAttribute('aria-expanded','true');alignSub(g);}
    });
    g.addEventListener('mouseleave',function(){
      if(isMobile())return;
      if(window.matchMedia&&matchMedia('(hover:hover)').matches){g.classList.remove('open');b.setAttribute('aria-expanded','false');}
    });
  });
  if(btn)btn.addEventListener('click',function(e){
    e.preventDefault();e.stopPropagation();
    setNav(!d.body.classList.contains('nav-open'));
  });
  var closeBtn=d.getElementById('navClose');
  if(closeBtn)closeBtn.addEventListener('click',function(e){e.preventDefault();setNav(false);});
  if(mask)mask.addEventListener('click',function(){setNav(false);});
  d.addEventListener('click',function(e){
    if(!e.target.closest('.mgroup'))closeAll(null);
    if(d.body.classList.contains('nav-open')&&!e.target.closest('#siteMenu')&&!e.target.closest('#navBtn'))setNav(false);
  });
  d.addEventListener('keydown',function(e){if(e.key==='Escape'){closeAll(null);setNav(false);}});
  if(mq){
    var onCh=function(){if(!isMobile())setNav(false);};
    if(mq.addEventListener)mq.addEventListener('change',onCh);else if(mq.addListener)mq.addListener(onCh);
  }
  window.addEventListener('resize',function(){if(!isMobile())setNav(false);});
})();
/* PWA подключится вместе с офлайн-страницей */
})();
