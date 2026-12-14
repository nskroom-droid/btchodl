<script>
const HB=1050000,EPOCH=210000;let target=null;
const fmt=n=>n.toLocaleString('ru-RU');
async function load(){
 try{
  const [h,p,d]=await Promise.all([
   fetch('https://mempool.space/api/blocks/tip/height').then(r=>r.text()),
   fetch('https://mempool.space/api/v1/prices').then(r=>r.json()),
   fetch('https://mempool.space/api/v1/difficulty-adjustment').then(r=>r.json())]);
  const height=parseInt(h);
  document.getElementById('height').textContent=fmt(height);
  document.getElementById('price').textContent='$'+fmt(p.USD);
  document.getElementById('priceeur').textContent='€'+fmt(p.EUR);
  const left=HB-height;
  const bt=(d.timeAvg?d.timeAvg/1000:600);
  target=Date.now()+left*bt*1000;
  const pr=((height-(HB-EPOCH))/EPOCH*100);
  document.getElementById('prog').style.width=pr.toFixed(1)+'%';
  const dt=new Date(target).toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'});
  document.getElementById('halvinfo').textContent='Осталось блоков: '+fmt(left)+' · эпоха пройдена на '+pr.toFixed(1)+'% · средний блок '+(bt/60).toFixed(1)+' мин · расчётная дата ≈ '+dt;
  document.getElementById('nextdate').textContent='≈ '+dt;
 }catch(e){
  target=new Date('2028-04-15T12:00:00Z').getTime();
  document.getElementById('halvinfo').textContent='Не удалось получить данные сети — показываем примерную дату (апрель 2028).';
 }
}
function tick(){if(!target)return;let t=Math.max(0,target-Date.now())/1000;
 document.getElementById('d').textContent=Math.floor(t/86400);
 document.getElementById('h').textContent=Math.floor(t%86400/3600);
 document.getElementById('m').textContent=Math.floor(t%3600/60);
 document.getElementById('s').textContent=Math.floor(t%60);}
load();setInterval(tick,1000);setInterval(load,120000);
</script>