/* BTC HODL: метрики рынка — F&G с графиком, капитализация, доминация, топ-10 */
(function(){
'use strict';
var d=document;
function set(id,v){var e=d.getElementById(id);if(e){e.textContent=v;e.classList.remove('sk');}}
function ready(fn){if(d.readyState!=='loading')fn();else d.addEventListener('DOMContentLoaded',fn);}
function money(n){if(n==null)return '—';if(n>=1e12)return '$'+(n/1e12).toFixed(2)+' трлн';if(n>=1e9)return '$'+(n/1e9).toFixed(1)+' млрд';if(n>=1e6)return '$'+(n/1e6).toFixed(1)+' млн';return '$'+BH.fmt(n,2);}
function pct(n){if(n==null)return '—';return (n>0?'+':'')+n.toFixed(2)+'%';}
function color(v){if(v<=24)return '#e5484d';if(v<=44)return '#f5a524';if(v<=55)return '#8b8f98';if(v<=74)return '#7ccf5b';return '#3fb950';}
function drawChart(series){
  var box=d.getElementById('fngChart');if(!box||!series.length)return;
  var W=box.clientWidth||600,H=260,pad=28;
  var vals=series.map(function(p){return p[1];});
  var min=0,max=100;
  var step=(W-pad*2)/(series.length-1);
  var pts=series.map(function(p,i){var x=pad+i*step;var y=pad+(1-(p[1]-min)/(max-min))*(H-pad*2);return [x,y];});
  var line=pts.map(function(p,i){return (i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1);}).join(' ');
  var area=line+' L'+pts[pts.length-1][0].toFixed(1)+' '+(H-pad)+' L'+pad+' '+(H-pad)+' Z';
  var bands=[[0,25,'#e5484d'],[25,45,'#f5a524'],[45,55,'#8b8f98'],[55,75,'#7ccf5b'],[75,100,'#3fb950']];
  var svg='<svg viewBox="0 0 '+W+' '+H+'" width="100%" height="'+H+'" role="img" aria-label="Индекс страха и жадности за год">';
  bands.forEach(function(b){
    var y1=pad+(1-(b[1]-min)/(max-min))*(H-pad*2), y2=pad+(1-(b[0]-min)/(max-min))*(H-pad*2);
    svg+='<rect x="'+pad+'" y="'+y1.toFixed(1)+'" width="'+(W-pad*2)+'" height="'+(y2-y1).toFixed(1)+'" fill="'+b[2]+'" opacity="0.07"/>';
  });
  [0,25,50,75,100].forEach(function(g){
    var y=pad+(1-(g-min)/(max-min))*(H-pad*2);
    svg+='<line x1="'+pad+'" y1="'+y.toFixed(1)+'" x2="'+(W-pad)+'" y2="'+y.toFixed(1)+'" stroke="currentColor" stroke-opacity="0.12"/>';
    svg+='<text x="4" y="'+(y+4).toFixed(1)+'" font-size="10" fill="currentColor" opacity="0.5">'+g+'</text>';
  });
  svg+='<path d="'+area+'" fill="'+color(vals[vals.length-1])+'" opacity="0.12"/>';
  svg+='<path d="'+line+'" fill="none" stroke="'+color(vals[vals.length-1])+'" stroke-width="2" stroke-linejoin="round"/>';
  var last=pts[pts.length-1];
  svg+='<circle cx="'+last[0].toFixed(1)+'" cy="'+last[1].toFixed(1)+'" r="4" fill="'+color(vals[vals.length-1])+'"/>';
  svg+='<text x="'+pad+'" y="'+(H-6)+'" font-size="10" fill="currentColor" opacity="0.5">'+series[0][0]+'</text>';
  svg+='<text x="'+(W-pad)+'" y="'+(H-6)+'" font-size="10" fill="currentColor" opacity="0.5" text-anchor="end">'+series[series.length-1][0]+'</text>';
  svg+='</svg>';
  box.innerHTML=svg;
}
ready(function(){
  if(!d.getElementById('fng'))return;
  BH.get('https://api.alternative.me/fng/?limit=365').then(function(j){
    var it=j.data[0];
    set('fng',it.value);var fd=d.getElementById('fngDot');if(fd)fd.style.left=Math.max(2,Math.min(98,parseInt(it.value,10)))+'%';
    var lbl={'Extreme Fear':'Экстремальный страх','Fear':'Страх','Neutral':'Нейтрально','Greed':'Жадность','Extreme Greed':'Экстремальная жадность'}[it.value_classification]||it.value_classification;
    set('fngLabel',lbl+' · alternative.me');
    var series=j.data.slice().reverse().map(function(x){
      var dt=new Date(parseInt(x.timestamp,10)*1000);
      return [dt.toISOString().slice(0,10), parseInt(x.value,10)];
    });
    drawChart(series);
    window.addEventListener('resize',function(){drawChart(series);});
  }).catch(function(){set('fng','—');});
  BH.get('https://api.coingecko.com/api/v3/global').then(function(g){
    var gd=g.data;
    set('mcap',money(gd.total_market_cap.usd));
    set('mcapChg',pct(gd.market_cap_change_percentage_24h_usd)+' за сутки');
    set('btcdom',gd.market_cap_percentage.btc.toFixed(1)+'%');
    set('ethdom','ETH '+gd.market_cap_percentage.eth.toFixed(1)+'%');
    set('vol24',money(gd.total_volume.usd));
  }).catch(function(){set('mcap','—');});
  BH.get('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=10&page=1&price_change_percentage=7d').then(function(list){
    var tb=d.getElementById('topBody');if(!tb)return;
    tb.innerHTML=list.map(function(c){
      var p=c.current_price>=100?BH.fmt(c.current_price,0):c.current_price>=1?c.current_price.toFixed(2):c.current_price.toFixed(4);
      var c24=c.price_change_percentage_24h, c7=c.price_change_percentage_7d_in_currency;
      return '<tr><td><b>'+c.symbol.toUpperCase()+'</b> <span class="mut">'+c.name+'</span></td><td>$'+p+'</td><td style="color:'+(c24>=0?'#3fb950':'#e5484d')+'">'+pct(c24)+'</td><td style="color:'+(c7>=0?'#3fb950':'#e5484d')+'">'+pct(c7)+'</td><td>'+money(c.market_cap)+'</td></tr>';
    }).join('');
  }).catch(function(){var tb=d.getElementById('topBody');if(tb)tb.innerHTML='<tr><td colspan="5" class="mut">Не удалось загрузить данные.</td></tr>';});

  /* Индикаторы цикла (AHR999, 200W MA, Mayer Multiple, Pi Cycle) из data/indicators.json */
  if(d.getElementById('ahr999')){
    BH.get('/data/indicators.json').then(function(ind){
      if(!ind)return;
      if(ind.ahr999!=null){
        set('ahr999',String(ind.ahr999).replace('.',','));var ad=d.getElementById('ahrDot');if(ad)ad.style.left=Math.max(2,Math.min(98,ind.ahr999/3*100))+'%';
        var az=d.getElementById('ahr999Zone');
        if(az){az.textContent=ind.ahr999Zone||'';az.className='zone-pill '+(ind.ahr999<0.45?'z-buy':ind.ahr999<=1.2?'z-dca':'z-wait');}
      }
      if(ind.ma200w!=null){
        set('ma200w','$'+BH.fmt(ind.ma200w,0));
        if(ind.ma200wDevPct!=null)set('ma200wDev',(ind.ma200wDevPct>0?'+':'')+String(ind.ma200wDevPct).replace('.',',')+'% к цене');
      }
      if(ind.mayerMultiple!=null){
        set('mayer',String(ind.mayerMultiple).replace('.',','));var md=d.getElementById('mayDot');if(md)md.style.left=Math.max(2,Math.min(98,(ind.mayerMultiple-0.4)/2.4*100))+'%';
        var mz=d.getElementById('mayerZone');
        if(mz){mz.textContent=ind.mayerZone||'';mz.className='zone-pill '+(ind.mayerMultiple<0.8?'z-buy':ind.mayerMultiple>2.4?'z-hot':'z-dca');}
      }
      if(ind.piGapPct!=null){
        set('piSignal',(ind.piGapPct>0?'+':'')+String(ind.piGapPct).replace('.',',')+'%');
        set('piSub',ind.piSignal||'');
      }
      if(d.getElementById('sgAhr')&&ind.ahr999!=null){set('sgAhr',String(ind.ahr999).replace('.',','));var s1=d.getElementById('sgAhrSt');if(s1)s1.innerHTML='<span class="zone-pill '+(ind.ahr999<0.45?'z-buy':ind.ahr999<=1.2?'z-dca':'z-wait')+'">'+ind.ahr999Zone+'</span>';}
      if(d.getElementById('sgMay')&&ind.mayerMultiple!=null){set('sgMay',String(ind.mayerMultiple).replace('.',','));var s2=d.getElementById('sgMaySt');if(s2)s2.innerHTML='<span class="zone-pill '+(ind.mayerMultiple<0.8?'z-buy':ind.mayerMultiple>2.4?'z-hot':'z-dca')+'">'+ind.mayerZone+'</span>';}
      if(d.getElementById('sg200')&&ind.ma200w!=null){set('sg200','$'+BH.fmt(ind.ma200w,0));var s3=d.getElementById('sg200St');if(s3&&ind.ma200wDevPct!=null)s3.innerHTML='<span class="zone-pill '+(ind.ma200wDevPct<=15?'z-buy':ind.ma200wDevPct>=200?'z-hot':'z-dca')+'">'+(ind.ma200wDevPct>0?'+':'')+String(ind.ma200wDevPct).replace('.',',')+'%</span>';}
      if(d.getElementById('sgPi')&&ind.piGapPct!=null){set('sgPi',(ind.piGapPct>0?'+':'')+String(ind.piGapPct).replace('.',',')+'%');var s4=d.getElementById('sgPiSt');if(s4)s4.innerHTML='<span class="zone-pill '+(ind.piGapPct>=0?'z-hot':'z-buy')+'">'+ind.piSignal+'</span>';}
      var up=d.getElementById('indUpdated');
      if(up&&ind.updatedAt){up.textContent='Обновлено: '+ind.updatedAt.slice(0,16).replace('T',' ')+' UTC · '+ind.source;}
    }).catch(function(){});
  }
  /* Таблица потоков в спотовые BTC ETF из data/etf-flows.json */
  if(d.getElementById('etfBody')){
    BH.get('/data/etf-flows.json').then(function(etf){
      var tb=d.getElementById('etfBody');if(!tb||!etf||!etf.rows)return;
      tb.innerHTML=etf.rows.map(function(r){
        var pos=String(r.netFlow||'').indexOf('+')===0;
        return '<tr><td><b>'+r.period+'</b></td><td style="color:'+(pos?'var(--grn)':'var(--red)')+';font-weight:600">'+r.netFlow+'</td><td>'+r.leader+'</td><td>'+r.comment+(r.sourceUrl?' · <a href="'+r.sourceUrl+'">Разбор</a>':'')+'</td></tr>';
      }).join('');
      var en=d.getElementById('etfNote');
      if(en&&etf.sourceNote)en.textContent=etf.sourceNote;
    }).catch(function(){});
  }
});
})();
