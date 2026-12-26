// Stadt-Baukasten: Werkzeugleiste zum Bauen auf einer selbst gemalten Stadtkarte
(()=>{
const TOOL=[['hand','Bewegen'],['viertel','Viertel'],['strasse','Straße'],['platz','Platz'],['park','Park'],['fluss','Fluss'],['see','See'],['mauer','Mauer'],['bau','Bauwerk'],['insel','Land'],['feld','Feld'],['wald','Wald'],['stufe','Felsstufe'],['gebirge','Berge'],['bogen','Runder Bau'],['raum','Raum'],['gang','Gang'],['weg','Löschen']];
const ARTN={dicht:'Dicht bebaut',normal:'Normale Häuser',villen:'Villen mit Garten',huetten:'Kleine Hütten',hallen:'Große Hallen','paläste':'Paläste',locker:'Locker verstreut'},DACHN={rot:'Rot',gold:'Gelb',blau:'Blau',schiefer:'Schiefer',gruen:'Grün',stroh:'Stroh',weiss:'Hell',lager:'Bunt geflickt',bunt:'Bunt',elfen:'Elfisch rot und gold',silber:'Silber',pagode:'Asiatisch',zwerg:'Zwergenstein',schnee:'Schnee',schwarz:'Schwarz',violett:'Violett'},STILN={'':'Normal',elfen:'Elfisch rund',pagode:'Asiatisch geschwungen',zwerg:'Zwergisch',ruine:'Ruine'},BODENN={stein:'Stein',fels:'Fels',marmor:'Marmor',holz:'Holz',eis:'Eis',teppich:'Teppich',gold:'Gold',dunkel:'Dunkel',erde:'Erde',blau:'Blauer Stein',asche:'Asche'};
const GRUNDN={wiese:'Wiese',wald:'Wald',sand:'Sand',schnee:'Schnee',fels:'Fels',meer:'Meer',mahlstrom:'Schwebende Insel',bucht:'Bucht',eis:'Eis',asche:'Asche',fluch:'Verfluchtes Land',hoehle:'Unter der Erde'},TN=Object.fromEntries(TOOL),BREIT={strasse:18,fluss:44,mauer:16,gang:60,bogen:50};
const css=document.createElement('style');css.textContent=`
#sbo{display:none}body.city.stadt:not(.pv) #sbo{display:inline-block}
#sbp{display:none;position:fixed;left:14px;bottom:14px;z-index:1001;width:330px;max-height:calc(100vh - 150px);overflow:auto;background:var(--parch);color:var(--ink);border-top:4px solid #5c1114;box-shadow:0 6px 26px rgba(0,0,0,.5);padding:12px 14px;font:16px var(--body)}
body.baut #sbp{display:block}body.baut #tools,body.baut #card{display:none!important}
#sbp h3{margin:0 0 8px;font:700 19px var(--head,Cinzel),serif;color:#5c1114}#sbt{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin-bottom:10px}
#sbp button{margin:0;padding:7px 4px;font-size:15px}#sbt button{background:transparent;color:var(--ink);border:1px solid #a98a4e}#sbp .on{background:#5c1114!important;color:#f2e3b8!important}
#sbp label{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:6px 0}#sbp select,#sbp input[type=range]{flex:1;max-width:190px;margin:0}
#sbp .r{display:flex;gap:5px;margin:8px 0}#sbp .r button{flex:1}#sbh{margin:4px 0 6px;font-size:15px;line-height:1.35;opacity:.85}
@media(max-width:700px){#sbp{left:8px;right:8px;bottom:8px;width:auto;max-height:46vh}#sbt{grid-template-columns:repeat(4,1fr)}}`;
document.head.appendChild(css);
const pn=document.createElement('div');pn.id='sbp';pn.innerHTML=`<h3>Stadt bauen</h3><div id="sbt"></div><p id="sbh"></p>
<div class="r" id="sbf"><button type="button" class="sec" data-f="frei">Freihand</button><button type="button" class="sec" data-f="gerade">Punkte</button><button type="button" class="sec" data-f="kreis">Kreis</button></div>
<label data-o="viertel">Häuser<select id="sba"></select></label><label data-o="viertel">Dächer<select id="sbd"></select></label>
<label data-o="viertel">Bauweise<select id="sbq"></select></label><label data-o="raum gang">Boden<select id="sbo2"></select></label><label data-o="raum gang">Raster<input type="range" id="sbk" min="0" max="80" step="5"></label><label data-o="fluss see">Füllung<select id="sbl"><option value="">Wasser</option><option value="lava">Lava</option><option value="eis">Eis</option><option value="still">Schwarzes Wasser</option></select></label>
<label data-o="strasse fluss mauer gang bogen">Breite<input type="range" id="sbb" min="8" max="160"></label>
<label data-o="bau">Bauwerk<select id="sbw"></select></label><label data-o="bau">Größe<input type="range" id="sbs" min="20" max="500" value="140"></label><label data-o="bau">Drehung<input type="range" id="sbr" min="0" max="355" step="5" value="0"></label>
<button type="button" id="sbz" style="display:none;width:100%">Form fertig</button>
<div class="r"><button type="button" class="sec" id="sbu">Rückgängig</button><button type="button" class="sec" id="sbn">Neu würfeln</button></div>
<label>Untergrund<select id="sbg"></select></label><label>Hausgröße<input type="range" id="sbx" min="0.4" max="4" step="0.1"></label>
<div class="r"><button type="button" class="sec" id="sbe1">Neue Ebene</button><button type="button" class="sec" id="sbe2">Umbenennen</button><button type="button" class="sec" id="sbe3">Ebene löschen</button></div>
<div class="r"><button type="button" id="sbsave">Speichern</button><button type="button" class="sec" id="sbx2">Schließen</button></div>`;
document.body.appendChild(pn);L.DomEvent.disableClickPropagation(pn);L.DomEvent.disableScrollPropagation(pn);
const $=i=>document.getElementById(i),opt=(s,o)=>s.innerHTML=Object.entries(o).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
opt($('sba'),ARTN);opt($('sbd'),DACHN);opt($('sbg'),GRUNDN);opt($('sbq'),STILN);opt($('sbo2'),BODENN);$('sbw').innerHTML=[['Stadt',STADT.BNAME],['Innenraum',STADT.INNEN]].map(([n,o])=>`<optgroup label="${n}">${Object.entries(o).sort((a,b)=>a[1].localeCompare(b[1],'de')).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</optgroup>`).join('');$('sbw').value='haus';$('sba').value='normal';
$('sbt').innerHTML=TOOL.map(([k,v])=>`<button type="button" data-t="${k}">${v}</button>`).join('');
const ob=document.createElement('button');ob.type='button';ob.id='sbo';ob.className='sec';ob.textContent='Stadt bauen';($('tl')||$('tools')).prepend(ob);
let tool='hand',form='frei',z=null,alt=[],an=false,roh=null,punkte=[],offen=false,vor=L.layerGroup();
const HILFE={hand:'Karte verschieben und zoomen.',viertel:'Umrande eine Fläche. Sie füllt sich von allein mit Häusern, und Straßen darin bleiben frei.',strasse:'Zieh eine Linie. Über Wasser entsteht automatisch eine Brücke.',platz:'Umrande einen freien Platz.',park:'Umrande eine Grünfläche.',fluss:'Zieh eine Linie.',see:'Umrande das Wasser.',mauer:'Zieh eine Linie. Türme kommen von allein.',bau:'Tipp auf die Stelle, an der es stehen soll.',insel:'Umrande das Land. Nur wichtig bei Meer und schwebender Insel.',feld:'Umrande einen Acker.',wald:'Umrande ein Waldstück.',stufe:'Umrande eine Fläche, die höher liegt. Viertel, die du danach darauf malst, stehen oben.',gebirge:'Umrande eine Fläche. Sie füllt sich mit Bergen.',bogen:'Zieh eine Linie. Daraus wird eine geschwungene Halle mit Kuppeln.',raum:'Umrande einen Raum. Räume und Gänge, die sich berühren, wachsen zusammen.',gang:'Zieh eine Linie zwischen zwei Räumen.',weg:'Tipp auf etwas, um es zu entfernen.'};
const malen=()=>{toast('Wird gemalt …');setTimeout(()=>{const n=stadtMalen(LAY);toast(n?n.toLocaleString('de')+' Häuser':'Fertig');},20);};
const merke=()=>{alt.push(JSON.stringify(z.plan));if(alt.length>40)alt.shift();offen=true;};
function wahl(t){tool=t;punkte=[];roh=null;zeig();[...$('sbt').children].forEach(b=>b.classList.toggle('on',b.dataset.t===t));$('sbh').textContent=HILFE[t];
  pn.querySelectorAll('[data-o]').forEach(e=>e.style.display=e.dataset.o.split(' ').includes(t)?'flex':'none');$('sbf').style.display=['hand','bau','weg'].includes(t)?'none':'flex';if(BREIT[t])$('sbb').value=BREIT[t];
  [...$('sbf').children].forEach(b=>b.classList.toggle('on',b.dataset.f===form));map.dragging[t==='hand'?'enable':'disable']();map.doubleClickZoom[t==='hand'?'enable':'disable']();$('map').style.cursor=t==='hand'?'':'crosshair';}
function zeig(maus){vor.clearLayers();$('sbz').style.display=punkte.length>1&&form==='gerade'?'block':'none';const p=roh||(maus&&punkte.length?[...punkte,maus]:punkte);if(!p.length)return;const ll=p.map(q=>P(q[0],q[1])),o={color:'#fbf4de',weight:6,opacity:.8,interactive:false},i={color:'#a3261f',weight:3,interactive:false};
  if(STADT.LINIE.has(tool)){L.polyline(ll,o).addTo(vor);L.polyline(ll,i).addTo(vor);}else{L.polygon(ll,{...o,fill:false}).addTo(vor);L.polygon(ll,{...i,fillOpacity:.15}).addTo(vor);}punkte.forEach(q=>L.circleMarker(P(q[0],q[1]),{radius:4,color:'#5c1114',fillColor:'#fbf4de',fillOpacity:1,weight:2,interactive:false}).addTo(vor));}
function fertig(g){ // g: {p} oder {k}
  const linie=STADT.LINIE.has(tool);if(g.p){if(g.p.length<(linie?2:3))return;const xs=g.p.map(q=>q[0]),ys=g.p.map(q=>q[1]);if(Math.max(...xs)-Math.min(...xs)+Math.max(...ys)-Math.min(...ys)<14)return;g.p=g.p.map(q=>[Math.round(q[0]),Math.round(q[1])]);}else if(g.k[2]<8)return;
  merke();const n=tool==='wald'?{t:'park',wald:1,...g}:{t:tool,...g};if(linie)n.b=+$('sbb').value;if(tool==='viertel'){n.art=$('sba').value;n.dach=$('sbd').value;if($('sbq').value)n.stil=$('sbq').value;}
  const M=g.k||[g.p.reduce((a,q)=>a+q[0],0)/g.p.length,g.p.reduce((a,q)=>a+q[1],0)/g.p.length],hoehe=z.plan.teile.filter(q=>q.t==='stufe'&&STADT.vieleck(M[0],M[1],STADT.pts(q))).reduce((a,q)=>Math.max(a,q.st||1),0);if(tool==='viertel'&&hoehe)n.st=hoehe;if(tool==='stufe'){n.st=hoehe+1;n.h=44;n.boden='fels';}
  if(tool==='raum'||tool==='gang'){n.boden=$('sbo2').value;if(z.plan.raster==null)z.plan.raster=+$('sbk').value;}if((tool==='fluss'||tool==='see')){if($('sbl').value)n.f=$('sbl').value;if(z.plan.teile.some(q=>q.t==='raum'))n.innen=1;}if(tool==='platz'&&z.plan.teile.some(q=>q.t==='raum'))n.innen=1;z.plan.teile.push(n);malen();}
const ort=e=>{const q=map.project(map.mouseEventToLatLng(e),NZ);return[q.x,q.y];};
let start=null,zeiger=0;const el=map.getContainer();
el.addEventListener('pointerdown',e=>{zeiger++;if(!an||tool==='hand'||e.target.closest('.leaflet-control,#sbp'))return;if(zeiger>1){start=null;roh=null;zeig();return;}if(e.button)return;start=ort(e);if(form==='frei'&&!['bau','weg'].includes(tool))roh=[start];},true);
el.addEventListener('pointermove',e=>{if(!an||tool==='hand')return;const q=ort(e);if(!start){if(form==='gerade'&&punkte.length)zeig(q);return;}if(tool==='bau'||tool==='weg')return;
  if(form==='frei'&&roh){const l=roh[roh.length-1];if(Math.hypot(q[0]-l[0],q[1]-l[1])>5){roh.push(q);zeig();}}if(form==='kreis'){const r=Math.hypot(q[0]-start[0],q[1]-start[1]);roh=STADT.pts({k:[...start,r]});if(STADT.LINIE.has(tool))roh.push(roh[0]);zeig();}},true);
const hoch=e=>{zeiger=Math.max(0,zeiger-1);if(!an||!start||tool==='hand')return;const q=ort(e),s=start;start=null;
  if(tool==='bau'){merke();z.plan.teile.push({t:'bau',w:$('sbw').value,x:Math.round(q[0]),y:Math.round(q[1]),s:+$('sbs').value,r:+$('sbr').value});malen();return;}
  if(tool==='weg'){loesche(q);return;}
  if(form==='frei'){const p=STADT.rdp(roh||[],2.5);roh=null;zeig();fertig({p});}
  else if(form==='kreis'){const r=Math.hypot(q[0]-s[0],q[1]-s[1]);roh=null;zeig();fertig({k:[Math.round(s[0]),Math.round(s[1]),Math.round(r)]});}
  else{punkte.push(q);zeig();}};
el.addEventListener('pointerup',hoch,true);el.addEventListener('pointercancel',()=>{zeiger=0;start=null;roh=null;zeig();},true);
function loesche(q){const T=z.plan.teile,ab=(p,zu)=>{let m=1e9;for(let i=zu?0:1;i<p.length;i++){const a=p[(i||p.length)-1],b=p[i],l=(b[0]-a[0])**2+(b[1]-a[1])**2||1,t=Math.max(0,Math.min(1,((q[0]-a[0])*(b[0]-a[0])+(q[1]-a[1])*(b[1]-a[1]))/l));m=Math.min(m,Math.hypot(a[0]+(b[0]-a[0])*t-q[0],a[1]+(b[1]-a[1])*t-q[1]));}return m;};
  const R=['bau','mauer','bogen','seil','welle','gang','strasse','platz','fluss','see','park','feld','viertel','raum','stufe','gebirge','insel'];for(const t of R)for(let i=T.length-1;i>=0;i--){const e=T[i];if(e.t!==t)continue;const hit=t==='bau'?Math.hypot(e.x-q[0],e.y-q[1])<e.s*.5:STADT.LINIE.has(t)?ab(STADT.pts(e),!!e.k)<e.b/2+7:STADT.vieleck(q[0],q[1],STADT.pts(e));if(hit){merke();T.splice(i,1);toast('Entfernt: '+(t==='bau'?STADT.BNAME[e.w]||STADT.INNEN[e.w]||'Bauwerk':TN[t]||'Teil'));malen();return;}}toast('Hier ist nichts');}
$('sbt').onclick=e=>{const b=e.target.closest('button');if(b)wahl(b.dataset.t);};$('sbf').onclick=e=>{const b=e.target.closest('button');if(b){form=b.dataset.f;wahl(tool);}};
$('sbz').onclick=()=>{const p=punkte;punkte=[];zeig();fertig({p});};
$('sbu').onclick=()=>{if(punkte.length){punkte.pop();zeig();return;}if(!alt.length){toast('Nichts zum Zurücknehmen');return;}z.plan=z.alle[ebeneVon(LAY)]=JSON.parse(alt.pop());regler();malen();};
$('sbn').onclick=()=>{merke();z.plan.seed=1+Math.floor(Math.random()*9999);malen();};
$('sbg').onchange=()=>{merke();z.plan.grund=$('sbg').value;malen();};$('sbx').onchange=()=>{merke();z.plan.haus=+$('sbx').value;malen();};
const regler=()=>{$('sbg').value=z.plan.grund;$('sbx').value=z.plan.haus||1;$('sbk').value=z.plan.raster??40;$('sbe3').disabled=z.alle.length<2;};
$('sbk').onchange=()=>{merke();z.plan.raster=+$('sbk').value;malen();};
window.ebeneWechsel=i=>{ebeneWahl(i);if(an){alt=[];punkte=[];roh=null;zeig();regler();}};
$('sbe1').onclick=()=>{const n=(prompt('Wie heißt die neue Ebene?','Ebene '+(z.alle.length+1))||'').trim();if(!n)return;if(!z.plan.ebene&&z.alle.length===1)z.plan.ebene='Außen';z.alle.push({v:1,grund:'hoehle',seed:1+Math.floor(Math.random()*9999),haus:z.plan.haus||1,raster:40,ebene:n,teile:[]});offen=true;ebeneWechsel(z.alle.length-1);wahl('raum');};
$('sbe2').onclick=()=>{const n=(prompt('Neuer Name',z.plan.ebene||'')||'').trim();if(!n)return;merke();z.plan.ebene=n;stadtBereit(LAY);};
$('sbe3').onclick=async()=>{const i=ebeneVon(LAY);if(z.alle.length<2||!confirm('Ebene „'+(z.plan.ebene||i+1)+'“ mit allem darauf löschen? Ihre Pins rutschen auf die erste Ebene.'))return;z.alle.splice(i,1);z.Ps&&z.Ps.splice(i,1);offen=true;let m=false;pins.forEach(p=>{const e=p.ebene||0;if(e===i||e>i){m=true;if(e===i||e-1<=0)delete p.ebene;else p.ebene=e-1;}});if(m)await savePins();ebeneWechsel(0);};
$('sbsave').onclick=async()=>{if(await saveJ('api/stadt'+LQ(),z.alle)){offen=false;z.neu=false;bc.postMessage({t:'stadt',layer:LAY.id});toast('Stadt gespeichert');}};
const zu=()=>{an=false;document.body.classList.remove('baut');wahl('hand');vor.remove();};
$('sbx2').onclick=()=>{if(offen&&!confirm('Es gibt ungespeicherte Änderungen. Trotzdem schließen? Sie bleiben, bis du die Seite neu lädst.'))return;zu();};
ob.onclick=()=>{z=PLAENE.get(LAY.id);if(!z)return;alt=[];an=true;document.body.classList.add('baut');$('tools').classList.remove('open');vor.addTo(map);regler();wahl(z.plan.teile.length?'hand':'viertel');};
addEventListener('beforeunload',e=>{if(offen)e.preventDefault();});
window.stadtZu=()=>{if(an)zu();}; // beim Kartenwechsel
})();
