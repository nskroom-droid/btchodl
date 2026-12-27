/* BTC HODL: компактная строка «Пульс рынка» */
(function(){
'use strict';
var d=document;
function set(id,v){var e=d.getElementById(id);if(e&&v!=null&&v!=='')e.textContent=v;}
function ready(fn){if(d.readyState!=='loading')fn();else d.addEventListener('DOMContentLoaded',fn);}
ready(function(){
  if(!d.getElementById('pulseBar'))return;
  BH.get('/data/price.json').then(function(p){
    if(p&&p.btcUsd)set('pUsd','$'+BH.fmt(p.btcUsd,0));
    if(p&&p.btcRub)set('pRub',BH.fmt(p.btcRub,0)+' ₽');
  }).catch(function(){});
  BH.get('/data/indicators.json').then(function(ind){
    if(ind&&ind.ahr999!=null){
      set('pAhr',String(ind.ahr999).replace('.',',')+' · '+(ind.ahr999Zone||''));
    }
  }).catch(function(){});
  BH.get('https://api.alternative.me/fng/?limit=1').then(function(j){
    var it=j&&j.data&&j.data[0];
    if(it)set('pFng',it.value+'/100');
  }).catch(function(){});
  BH.get('https://api.coingecko.com/api/v3/global').then(function(g){
    var btc=g&&g.data&&g.data.market_cap_percentage&&g.data.market_cap_percentage.btc;
    if(btc!=null)set('pDom',btc.toFixed(1).replace('.',',')+'%');
  }).catch(function(){});
  BH.get('https://www.okx.com/api/v5/public/funding-rate?instId=BTC-USDT-SWAP').then(function(f){
    var row=f&&f.data&&f.data[0];
    if(row&&row.fundingRate!=null){
      var pct=parseFloat(row.fundingRate)*100;
      set('pFund',(pct>=0?'+':'')+pct.toFixed(4).replace('.',',')+'%');
    }
  }).catch(function(){});
});
})();
