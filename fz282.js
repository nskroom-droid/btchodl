/* BTC HODL: интерактивный калькулятор лимита 282-ФЗ и ориентировочного налога */
(function(){
'use strict';
var d=document;
var LIMIT=300000;
var btcRub=4047122;
function fmt(n,dig){return Number(n).toLocaleString('ru-RU',{maximumFractionDigits:dig==null?0:dig,minimumFractionDigits:dig||0});}
function calc(){
  var usedEl=d.getElementById('fzUsed');
  var sellEl=d.getElementById('fzSell');
  var rateEl=d.getElementById('fzRate');
  var docEl=d.getElementById('fzDocs');
  if(!usedEl||!sellEl||!rateEl||!docEl)return;
  var used=Math.max(0,parseFloat(usedEl.value)||0);
  var sell=Math.max(0,parseFloat(sellEl.value)||0);
  var rate=(parseFloat(rateEl.value)||13)/100;
  var hasDocs=docEl.checked;
  var remain=Math.max(0,LIMIT-used);
  var btcRemain=btcRub>0?remain/btcRub:0;
  var cost=hasDocs?used:0;
  var taxBase=Math.max(0,sell-cost);
  var tax=taxBase*rate;
  d.getElementById('fzRemain').textContent=fmt(remain,0)+' ₽';
  d.getElementById('fzBtcOut').textContent=btcRemain.toFixed(4).replace('.',',')+' BTC';
  d.getElementById('fzRateNote').textContent='по курсу '+fmt(btcRub,0)+' ₽';
  d.getElementById('fzTaxOut').textContent=fmt(Math.round(tax),0)+' ₽';
  d.getElementById('fzTaxNote').textContent=hasDocs?('база '+fmt(Math.round(taxBase),0)+' ₽ (с вычетом расходов)'):('база '+fmt(Math.round(taxBase),0)+' ₽ (без документов)');
}
function ready(fn){if(d.readyState!=='loading')fn();else d.addEventListener('DOMContentLoaded',fn);}
ready(function(){
  if(!d.getElementById('fzUsed'))return;
  ['fzUsed','fzSell','fzRate','fzDocs'].forEach(function(id){
    var el=d.getElementById(id);
    if(el){el.addEventListener('input',calc);el.addEventListener('change',calc);}
  });
  calc();
  if(window.BH&&BH.get){
    BH.get('/data/price.json').then(function(p){
      if(p&&p.btcRub>0){btcRub=p.btcRub;calc();}
    }).catch(function(){});
  }
});
})();
