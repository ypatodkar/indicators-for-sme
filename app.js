'use strict';
const M=Indicators,$=id=>document.getElementById(id);
const money=x=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(x);
const fmt=(x,id)=>x===null?'—':(M.indicators[id].unit==='%'?x.toFixed(2)+'%':M.indicators[id].unit+x.toFixed(2));
const month=x=>new Date(x+'-01T00:00:00Z').toLocaleDateString('en-IN',{month:'short',year:'numeric',timeZone:'UTC'});
const colors=['#235c45','#7b92a7','#d29b55'];
const chartIds=['wpi','cpi','energy'];
let data=M.seed.slice(),official=[],imported=[],feedStatus={},feedLoaded=false,sector='manufacturing',size='small';
try{const saved=JSON.parse(localStorage.getItem('costsignal-v1')||'null');if(saved){if(Object.hasOwn(M.sectors,saved.sector))sector=saved.sector;if(Object.hasOwn(M.sizes,saved.size))size=saved.size;if(Array.isArray(saved.data)){const validated=saved.data.filter(r=>r&&typeof r.month==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(r.month)&&Object.hasOwn(M.indicators,r.indicator)&&Number.isFinite(r.value)&&r.source==='Imported data');imported=validated;data=M.merge(M.seed,imported);}}}catch(e){}
function save(){try{localStorage.setItem('costsignal-v1',JSON.stringify({sector,size,data:imported}));}catch(e){$('import-message').textContent='Browser storage is unavailable. Changes last for this session.';}}
function options(el,values,selected){Object.entries(values).forEach(([k,v])=>{const opt=document.createElement('option');opt.value=k;opt.textContent=v.name;el.append(opt)});el.value=selected;}
options($('sector'),M.sectors,sector);options($('size'),M.sizes,size);
function delta(current,previous,id){if(!current||!previous)return {text:'No earlier observation',cls:''};if(current.source!==previous.source)return {text:'Different sources',cls:''};const d=current.value-previous.value;const unit=M.indicators[id].unit==='%'?' pp':' '+M.indicators[id].unit;return {text:(d>0?'+':'')+d.toFixed(2)+unit+' vs '+month(previous.month),cls:d>0?'up':d<0?'down':''};}
function kpi(id){const {current,previous}=M.latest(data,id),d=delta(current,previous,id);return '<div class="kpi"><span class="kpi-name">'+M.indicators[id].name+'</span><strong>'+fmt(current?current.value:null,id)+'</strong><span class="trend '+d.cls+'">'+(current?(current.observation_date||month(current.month))+' · '+d.text:'No observation')+'</span></div>';}
function drawChart(){const canvas=$('chart'),rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height;if(!w||!h)return;const dpr=window.devicePixelRatio||1;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);const g=canvas.getContext('2d');g.scale(dpr,dpr);
const periods=[...new Set(data.filter(r=>chartIds.includes(r.indicator)).map(r=>r.month))].sort().slice(-24);const points=data.filter(r=>chartIds.includes(r.indicator)&&periods.includes(r.month));const max=Math.max(5,...points.map(r=>r.value)),min=Math.min(0,...points.map(r=>r.value)),step=Math.max(1,Math.ceil((max-min)/4/5)*5),lower=Math.floor(min/step)*step,upper=Math.ceil(max/step)*step;const left=40,right=13,top=12,bottom=28,ph=h-top-bottom,pw=w-left-right;
const x=i=>left+(periods.length===1?pw/2:i*pw/(periods.length-1)),y=v=>top+(upper-v)/(upper-lower)*ph;g.font='10px system-ui';g.textAlign='right';g.fillStyle='#7d8a80';g.strokeStyle='#e6ebe5';g.lineWidth=1;
for(let v=lower;v<=upper;v+=step){g.beginPath();g.moveTo(left,y(v));g.lineTo(w-right,y(v));g.stroke();g.fillText(v+'%',left-6,y(v)+3);}
g.textAlign='center';const interval=Math.max(1,Math.ceil(periods.length/(w<400?5:9)));periods.forEach((p,i)=>{if(i%interval===0||i===periods.length-1)g.fillText(p.slice(2,4)+'-'+p.slice(5),x(i),h-8);});chartIds.forEach((id,j)=>{const map=new Map(M.records(data,id).map(r=>[r.month,r.value]));g.strokeStyle=colors[j];g.fillStyle=colors[j];g.lineWidth=2.2;g.beginPath();let connected=false;periods.forEach((p,i)=>{if(!map.has(p)){connected=false;return;}const a=x(i),b=y(map.get(p));if(connected)g.lineTo(a,b);else g.moveTo(a,b);connected=true;});g.stroke();periods.forEach((p,i)=>{if(!map.has(p))return;g.beginPath();g.arc(x(i),y(map.get(p)),3,0,Math.PI*2);g.fill();});});
$('chart-table').innerHTML='<table><thead><tr><th>Month</th>'+chartIds.map(id=>'<th>'+M.indicators[id].short+'</th>').join('')+'</tr></thead><tbody>'+periods.map(p=>'<tr><td>'+month(p)+'</td>'+chartIds.map(id=>'<td>'+fmt(points.find(r=>r.month===p&&r.indicator===id)?.value??null,id)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';}
function drawWatchlist(){const list=M.sectors[sector].priority;const ids=$('all-indicators').checked?[...list,...Object.keys(M.indicators).filter(id=>!list.includes(id))]:list;
$('indicator-table').innerHTML='<table><thead><tr><th>Indicator</th><th>Relevance</th><th>Latest value</th><th>Change vs prior reading</th><th>Why it matters</th></tr></thead><tbody>'+ids.map((id,i)=>{const meta=M.indicators[id],{current,previous}=M.latest(data,id),d=delta(current,previous,id);return '<tr><td><strong>'+meta.name+'</strong><small>'+meta.type+'</small></td><td><span class="priority '+(i<3?'':'watch')+'">'+(i<3?'Priority':i<list.length?'Monitor':'Optional')+'</span></td><td class="numeric"><strong>'+fmt(current?.value??null,id)+'</strong><small>'+(current?month(current.month)+' · '+escapeHTML(current.source)+(current.observation_date?' · '+current.observation_date:''):'Not available')+'</small></td><td class="numeric '+d.cls+'">'+(current?d.text:'—')+'</td><td>'+meta.why+'<small><a href="'+meta.url+'" target="_blank" rel="noopener noreferrer">'+meta.source+' ↗</a></small></td></tr>';}).join('')+'</tbody></table>';}

function renderBusiness(){
 const outlook=M.businessOutlook(data,sector,size,feedStatus);
 $('business-heading').textContent=outlook.headline;
 $('business-heading').closest('.outlook-banner').dataset.tone=outlook.tone;
 $('business-summary').textContent=M.sectors[sector].name+' · '+M.sizes[size].name+' · '+(outlook.known?'Based on latest comparable readings, not a business risk score.':'Current data is limited; use your own supplier quotes.');
 $('business-scale').textContent=outlook.scaleGuidance;
 const stateLabels={rising:'Increasing pressure',easing:'Easing pressure',steady:'No change',unknown:'Not enough data'};
 $('business-cards').innerHTML=outlook.cards.map(c=>{
  const id=c.id,obs=c.current,prior=c.previous,meta=M.indicators[id];
  const label=c.uncertain?'Check freshness':stateLabels[c.state];
  const tone=c.uncertain?'unknown':c.state;
  const current=obs?fmt(obs.value,id):'—';
  const date=obs?(obs.observation_date||month(obs.month)):'';
  const comparison=prior?'Previous: '+fmt(prior.value,id)+' ('+(prior.observation_date||month(prior.month))+')':'No comparable previous reading';
  const measure=meta.type.includes('YoY')?'Change vs same month last year':id==='fx'?'Rupees per US dollar':id==='crude'?'US dollars per barrel':'Policy interest rate';
  return '<article class="impact-card panel"><div class="impact-top"><span class="impact-label '+tone+'"><span aria-hidden="true">'+({rising:'↗',easing:'↘',steady:'→',unknown:'·'}[tone]||'·')+'</span> '+label+'</span><span class="impact-question">'+escapeHTML(c.question)+'</span></div><h3>'+escapeHTML(c.title)+'</h3><p class="impact-description">'+escapeHTML(c.explanation)+'</p>'+(c.caution?'<p class="impact-caution">'+escapeHTML(c.caution)+'</p>':'')+'<div class="impact-action"><strong>What you can do</strong><p>'+escapeHTML(c.action)+'</p></div><details class="impact-evidence"><summary>See the number behind this</summary><div class="evidence-value"><strong>'+current+'</strong><span>'+escapeHTML(meta.name)+' · '+escapeHTML(date)+'</span></div><p>'+escapeHTML(measure)+' · '+escapeHTML(comparison)+'</p><p>'+escapeHTML(obs?.source||'No source available')+'</p></details></article>';
 }).join('');
}

function render(){renderBusiness();const s=M.sectors[sector];$('sector-heading').textContent=s.name;$('sector-description').textContent=s.description;$('scale-guide').textContent=M.sizes[size].guidance;$('actions').innerHTML=s.actions.map(a=>'<li>'+a+'</li>').join('');$('kpis').innerHTML=s.priority.slice(0,3).map(kpi).join('');const mostRecent=official.map(r=>r.month).sort().at(-1);$('data-status').textContent=mostRecent?'Official data · '+month(mostRecent):feedLoaded?'Paper snapshot · no feed available':'Loading data…';renderFreshness();drawWatchlist();drawChart();}
function fillScenario(){const s=M.sectors[sector];$('revenue').value=1200000;$('cost').value=1000000;$('cost-inputs').innerHTML=M.costNames.map((n,i)=>'<tr><td>'+n+'</td><td><input aria-label="'+n+' share" class="share" type="number" min="0" max="100" step="1" value="'+s.mix[i]+'"></td><td><input aria-label="'+n+' cost change" class="shock" type="number" min="-100" step="0.5" value="0"></td></tr>').join('');calc();}
function calc(){const shares=[...document.querySelectorAll('.share')].map(e=>e.valueAsNumber),shocks=[...document.querySelectorAll('.shock')].map(e=>e.valueAsNumber),total=shares.reduce((a,b)=>a+b,0);$('mix-message').textContent='Expense allocation: '+(Number.isFinite(total)?total:'—')+'% · must total 100%.';const d=M.scenario($('revenue').valueAsNumber,$('cost').valueAsNumber,shares,shocks);if(!d){$('scenario-result').textContent='Enter valid non-negative revenue, costs and cost shares totaling 100%. Cost changes cannot be below −100%.';return;}$('scenario-result').innerHTML='<p class="eyebrow">PROJECTED MONTHLY PROFIT</p><div class="result-big">'+money(d.newProfit)+'</div><div class="result-entry"><span>Profit before change</span><b>'+money(d.profit)+'</b></div><div class="result-entry"><span>Cost increase / decrease</span><b>'+money(d.extra)+'</b></div><div class="result-entry"><span>Updated monthly costs</span><b>'+money(d.newCost)+'</b></div><div class="result-entry"><span>Profit change</span><b>'+(d.change===null?'N/A':(-d.change).toFixed(1)+'%')+'</b></div>';}
function download(name,text){const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),500);}
$('sector').addEventListener('change',e=>{sector=e.target.value;save();render();fillScenario();});$('size').addEventListener('change',e=>{size=e.target.value;save();render();});$('all-indicators').addEventListener('change',drawWatchlist);$('reset-scenario').addEventListener('click',fillScenario);$('scenario').addEventListener('input',calc);
$('csv').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{const rows=M.parseCSV(await file.text());imported=M.merge(imported,rows);rebuild();save();render();$('import-message').textContent='Imported '+rows.length+' observations.';}catch(err){$('import-message').textContent=err.message;}finally{e.target.value='';}});
$('template').addEventListener('click',()=>download('indicator-template.csv','month,indicator,value\n'));
$('export').addEventListener('click',()=>download('indicator-data.csv','month,indicator,value\n'+[...data].sort((a,b)=>a.month.localeCompare(b.month)||a.indicator.localeCompare(b.indicator)).map(r=>[r.month,r.indicator,r.value].join(',')).join('\n')+'\n'));
$('clear').addEventListener('click',()=>{if(!confirm('Remove imported observations and restore the shared dataset?'))return;imported=[];rebuild();save();render();$('import-message').textContent='Imported data removed; publisher data retained.';});
$('legend').innerHTML=chartIds.map((id,i)=>'<span><i style="background:'+colors[i]+'"></i>'+M.indicators[id].short+'</span>').join('');
$('keys').textContent='Indicator keys: '+Object.keys(M.indicators).join(', ');
const sourceList=[...new Map(Object.values(M.indicators).map(x=>[x.source,x.url]))];$('sources').innerHTML=sourceList.map(([name,url])=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+name+' ↗</a>').join('');
document.querySelectorAll('.nav-link').forEach(a=>a.addEventListener('click',()=>{document.querySelectorAll('.nav-link').forEach(el=>el.classList.toggle('active',el===a));}));
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);}
function rebuild(){data=M.merge(M.merge(M.seed,official),imported);}
function renderFreshness(){
 const ids=M.sectors[sector].priority.slice(0,3);
 $('signals').replaceChildren();
 for(const id of ids){
  const {current,previous}=M.latest(data,id);const elem=document.createElement('p');
  const diff=current&&previous?current.value-previous.value:null;
  const comparable=current&&previous&&current.source===previous.source;
  const label=M.indicators[id].name;
  elem.textContent=(!current?label+': awaiting data':!comparable?label+': no comparable prior reading':label+': '+(diff>0?'rising — review related expenses':diff<0?'easing — verify actual costs':'unchanged'))+(current?' ('+month(current.month)+')':'');
  $('signals').append(elem);
 }
 const failures=Object.keys(feedStatus).filter(id=>feedStatus[id]?.state==='error');
 $('feed-summary').textContent=official.length?official.length+' publisher observations loaded. '+(failures.length?'Latest refresh encountered issues: '+failures.map(id=>M.indicators[id].short).join(', ')+'. Prior observations retained.':'No source errors reported in the latest snapshot.'):'No publisher snapshot loaded yet. Paper and user-imported observations are clearly labeled.';
 const tbody=$('freshness-table');tbody.replaceChildren();
 for(const id of Object.keys(M.indicators)){
  const tr=document.createElement('tr');const latest=M.latest(official,id).current;
  const age=latest?Math.floor((Date.now()-Date.parse(latest.observation_date||latest.month+'-01'))/86400000):null;
  for(const value of [M.indicators[id].name,latest?(latest.observation_date||month(latest.month)):'—',!latest?'Unavailable':feedStatus[id]?.state==='error'?'Refresh issue · retained':age>(['fx','crude','repo'].includes(id)?14:75)?'Check freshness':'Available']){
   const td=document.createElement('td');td.textContent=value;tr.append(td);
  }tbody.append(tr);
 }
}
async function loadFeed(){
 try{
  const response=await fetch('data/indicators.json');if(!response.ok)throw Error('Snapshot unavailable');
  const json=await response.json();if(!Array.isArray(json.observations))throw Error('Invalid snapshot');
  official=json.observations.filter(r=>r&&Object.hasOwn(M.indicators,r.indicator)&&typeof r.month==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(r.month)&&Number.isFinite(r.value)&&typeof r.source==='string'&&(!r.observation_date||/^\d{4}-\d{2}-\d{2}$/.test(r.observation_date)));
  feedStatus=json.status||{}; 
 }catch(e){console.warn('Publisher snapshot unavailable',e);}
 finally{feedLoaded=true;rebuild();render();}
}
new ResizeObserver(drawChart).observe($('chart').parentElement);render();fillScenario();loadFeed();
