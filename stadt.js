// Stadt-Baukasten: malt aus einem Bauplan (data/stadt-<karte>.json) eine Stadt von oben.
// Bauplan: {grund, seed, haus, teile:[{t:'viertel'|'strasse'|…, p:[[x,y],…] oder k:[x,y,r], …}]}
const STADT=(()=>{
const TAU=Math.PI*2,rngOf=s=>{let a=s>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};};
const rgb=(q,f=1,a=1)=>`rgba(${q.map(v=>Math.max(0,Math.min(255,v*f))|0).join()},${a})`;
const LINIE=new Set(['strasse','fluss','mauer']);
const DACH={rot:[[176,70,44],[196,92,52],[150,58,44],[128,64,56]],blau:[[72,96,132],[88,116,148],[62,80,110],[96,108,124]],schiefer:[[92,92,100],[110,108,112],[78,80,92],[120,112,108]],gold:[[198,152,74],[212,172,96],[176,128,62],[190,140,90]],gruen:[[84,128,104],[104,146,116],[70,110,92],[122,140,104]],stroh:[[186,156,92],[204,176,112],[166,134,78],[150,122,80]],weiss:[[214,206,190],[228,220,204],[196,186,170],[204,190,176]],bunt:[[176,70,44],[196,92,52],[150,58,44],[198,152,74],[212,172,96],[92,112,140],[104,140,116],[186,156,92],[166,118,82]],lager:[[150,128,100],[172,146,112],[124,108,92],[164,96,72]]};
const ART={dicht:{f:560,luecke:.02,hof:.5},normal:{f:760,luecke:.04,hof:.4},villen:{f:1900,luecke:.06,hof:.5},huetten:{f:300,luecke:.10,hof:.25},hallen:{f:3000,luecke:.05,hof:.2}};
const GRUND={wiese:[126,142,78],wald:[92,118,66],sand:[206,176,112],schnee:[226,232,238],fels:[128,120,112],meer:[44,86,108],mahlstrom:[24,58,78]};
const kreis=([x,y,r],n=Math.max(24,r/6|0))=>Array.from({length:n},(_,i)=>[x+r*Math.cos(i/n*TAU),y+r*Math.sin(i/n*TAU)]);
const pts=q=>q.k?kreis(q.k):q.p;
const pfad=(c,p,zu)=>{c.beginPath();p.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));if(zu)c.closePath();};
const weich=(c,p)=>{c.beginPath();c.moveTo(p[0][0],p[0][1]);if(p.length<3){p.slice(1).forEach(q=>c.lineTo(q[0],q[1]));return;}for(let i=1;i<p.length-1;i++)c.quadraticCurveTo(p[i][0],p[i][1],(p[i][0]+p[i+1][0])/2,(p[i][1]+p[i+1][1])/2);const e=p[p.length-1];c.lineTo(e[0],e[1]);};
const flaeche=p=>{let a=0;for(let i=0,n=p.length;i<n;i++){const q=p[i],r=p[(i+1)%n];a+=q[0]*r[1]-r[0]*q[1];}return Math.abs(a/2);};
const vieleck=(x,y,p)=>{let r=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>y)!==(p[j][1]>y)&&x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0])r=!r;return r;};
// Teil eines Vielecks auf einer Seite einer Geraden (nx·x+ny·y >= d)
const schnitt=(p,nx,ny,d)=>{const o=[];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],u=nx*a[0]+ny*a[1]-d,v=nx*b[0]+ny*b[1]-d;if(u>=0)o.push(a);if(u*v<0){const t=u/(u-v);o.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}return o;};
// kleinstes gedrehtes Rechteck
const kasten=p=>{let best=null;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<2)continue;const ux=(b[0]-a[0])/l,uy=(b[1]-a[1])/l;let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;for(const q of p){const u=q[0]*ux+q[1]*uy,v=-q[0]*uy+q[1]*ux;if(u<u0)u0=u;if(u>u1)u1=u;if(v<v0)v0=v;if(v>v1)v1=v;}const f=(u1-u0)*(v1-v0);if(!best||f<best.f)best={f,ux,uy,u0,u1,v0,v1};}
  if(!best)return null;let {ux,uy,u0,u1,v0,v1}=best;if(v1-v0>u1-u0){[ux,uy,u0,u1,v0,v1]=[-uy,ux,v0,v1,-u1,-u0];}const u=(u0+u1)/2,v=(v0+v1)/2;return{x:u*ux-v*uy,y:u*uy+v*ux,w:u1-u0,h:v1-v0,ux,uy,f:best.f};};
const rdp=(p,e)=>{if(p.length<3)return p;const k=new Uint8Array(p.length);k[0]=k[p.length-1]=1;const st=[[0,p.length-1]];while(st.length){const [a,b]=st.pop(),A=p[a],B=p[b],l=Math.hypot(B[0]-A[0],B[1]-A[1])||1e-9;let m=0,mi=-1;for(let i=a+1;i<b;i++){const d=l<1e-6?Math.hypot(p[i][0]-A[0],p[i][1]-A[1]):Math.abs((B[0]-A[0])*(A[1]-p[i][1])-(A[0]-p[i][0])*(B[1]-A[1]))/l;if(d>m){m=d;mi=i;}}if(m>e){k[mi]=1;st.push([a,mi],[mi,b]);}}return p.filter((_,i)=>k[i]);};
const korn=(seed,n=512)=>{const e=document.createElement('canvas');e.width=e.height=n;const x=e.getContext('2d'),d=x.createImageData(n,n),r=rngOf(seed),v=new Float32Array(n*n);[[6,.4],[17,.35],[61,.25]].forEach(([g,a])=>{const w=Array.from({length:g*g},r),f=t=>t*t*(3-2*t);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const X=i*g/n,Y=j*g/n,p=X|0,q=Y|0,s=f(X-p),h=f(Y-q),W=(u,o)=>w[(o%g)*g+u%g];v[j*n+i]+=a*((W(p,q)*(1-s)+W(p+1,q)*s)*(1-h)+(W(p,q+1)*(1-s)+W(p+1,q+1)*s)*h);}});for(let i=0;i<n*n;i++){const g=v[i]+(r()-.5)*.09,h=g>.5;d.data[i*4]=d.data[i*4+1]=d.data[i*4+2]=h?255:0;d.data[i*4+3]=Math.min(255,Math.abs(g-.5)*300);}x.putImageData(d,0,0);return e;};
let KORN=null;
const textur=(c,a)=>{c.save();c.clip();c.globalAlpha=a;c.fillStyle=c.createPattern(KORN,'repeat');c.fillRect(0,0,99999,99999);c.restore();};

// ---------- Bauwerke: gezeichnet in einem Feld von -50 bis 50 ----------
const OL='rgba(32,20,12,.92)';
const dach=(c,x,y,w,h,q,l=1.4)=>{ // Satteldach, First waagerecht
  c.fillStyle=rgb(q,1.12);c.fillRect(x-w/2,y-h/2,w,h/2);c.fillStyle=rgb(q,.78);c.fillRect(x-w/2,y,w,h/2);c.strokeStyle=rgb(q,.6,.6);c.lineWidth=l*.4;c.beginPath();for(let i=1;i<w/3;i++){c.moveTo(x-w/2+i*3,y-h/2);c.lineTo(x-w/2+i*3,y+h/2);}c.stroke();
  c.strokeStyle=OL;c.lineWidth=l;c.strokeRect(x-w/2,y-h/2,w,h);c.strokeStyle=rgb(q,1.4);c.lineWidth=l*.7;c.beginPath();c.moveTo(x-w/2,y);c.lineTo(x+w/2,y);c.stroke();};
const dachS=(c,x,y,w,h,q,l)=>{c.save();c.translate(x,y);c.rotate(Math.PI/2);dach(c,0,0,h,w,q,l);c.restore();};
const spitz=(c,x,y,r,q,n=12,l=1.2)=>{for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1)/n*TAU;c.beginPath();c.moveTo(x,y);c.lineTo(x+r*Math.cos(a),y+r*Math.sin(a));c.lineTo(x+r*Math.cos(b),y+r*Math.sin(b));c.closePath();c.fillStyle=rgb(q,1+.28*Math.cos((a+b)/2+2.3));c.fill();}c.beginPath();c.arc(x,y,r,0,TAU);c.strokeStyle=OL;c.lineWidth=l;c.stroke();c.beginPath();c.arc(x,y,r*.14,0,TAU);c.fillStyle='#ecc766';c.fill();};
const rund=(c,x,y,r,q,l=1.2)=>{const g=c.createRadialGradient(x-r*.35,y-r*.35,r*.1,x,y,r);g.addColorStop(0,rgb(q,1.3));g.addColorStop(1,rgb(q,.72));c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=g;c.fill();c.strokeStyle=OL;c.lineWidth=l;c.stroke();};
const recht=(c,x,y,w,h,q,l=1.2)=>{c.fillStyle=rgb(q);c.fillRect(x-w/2,y-h/2,w,h);c.strokeStyle=OL;c.lineWidth=l;c.strokeRect(x-w/2,y-h/2,w,h);};
const ST=[206,198,182],BL=[86,112,150],RO=[164,66,46],GR=[108,106,112],GO=[206,164,82],TU=[78,148,134];
const baum=(c,x,y,r,q)=>{c.beginPath();c.arc(x+r*.28,y+r*.34,r,0,TAU);c.fillStyle='rgba(20,28,10,.35)';c.fill();c.beginPath();for(let i=0;i<=9;i++){const a=i/9*TAU,k=r*(i%2?1:.88);i?c.lineTo(x+k*Math.cos(a),y+k*Math.sin(a)):c.moveTo(x+k*Math.cos(a),y+k*Math.sin(a));}c.closePath();c.fillStyle=rgb(q);c.fill();c.strokeStyle='rgba(24,34,14,.8)';c.lineWidth=Math.max(.7,r*.13);c.stroke();c.beginPath();c.arc(x-r*.28,y-r*.28,r*.42,0,TAU);c.fillStyle=rgb(q,1.28,.8);c.fill();};
const BAU={
dom(c){for(const s of[-1,1])for(let i=0;i<7;i++){recht(c,-26+i*9,s*19,2.4,9,ST,.7);}dach(c,-1,0,78,22,BL,1.4);dachS(c,8,0,20,62,BL,1.4);dach(c,-1,-14,60,7,[176,170,160],.9);dach(c,-1,14,60,7,[176,170,160],.9);c.beginPath();c.arc(38,0,11,-Math.PI/2,Math.PI/2);c.closePath();c.fillStyle=rgb(BL,.95);c.fill();c.strokeStyle=OL;c.lineWidth=1.3;c.stroke();
  for(const y of[-13,13]){recht(c,-41,y,15,15,ST);spitz(c,-41,y,6.4,[120,136,168],8,1);}for(const [x,y] of[[8,-32],[8,32],[-2,-11],[-2,11],[18,-11],[18,11]])spitz(c,x,y,3.6,[120,136,168],8,.8);recht(c,8,0,20,20,ST);spitz(c,8,0,9.6,[132,150,184],12,1.2);},
halle(c){recht(c,0,0,84,60,ST,1.6);for(let i=0;i<9;i++)for(const s of[-1,1])rund(c,-36+i*9,s*26.5,2.1,[226,220,206],.6);recht(c,0,0,70,44,[190,182,166],1);rund(c,0,0,21,TU,1.6);c.strokeStyle=rgb(TU,.55);c.lineWidth=.8;for(let i=0;i<12;i++){c.beginPath();c.moveTo(0,0);c.lineTo(21*Math.cos(i/12*TAU),21*Math.sin(i/12*TAU));c.stroke();}rund(c,0,0,4,GO,1);},
forum(c){c.beginPath();c.arc(0,0,48,0,TAU);c.fillStyle=rgb([188,176,154]);c.fill();c.strokeStyle=OL;c.lineWidth=1.5;c.stroke();c.beginPath();c.arc(0,0,40,0,TAU);c.fillStyle=rgb([222,210,184]);c.fill();c.lineWidth=1;c.stroke();for(let i=0;i<36;i++){const a=i/36*TAU;rund(c,44*Math.cos(a),44*Math.sin(a),2,[238,230,212],.6);}c.strokeStyle='rgba(120,98,66,.4)';c.lineWidth=.8;for(const r of[14,26,34]){c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();}for(let i=0;i<12;i++){c.beginPath();c.moveTo(14*Math.cos(i/12*TAU),14*Math.sin(i/12*TAU));c.lineTo(40*Math.cos(i/12*TAU),40*Math.sin(i/12*TAU));c.stroke();}c.beginPath();c.moveTo(0,0);c.lineTo(17,20);c.lineTo(20,17);c.closePath();c.fillStyle='rgba(40,28,16,.4)';c.fill();recht(c,0,0,9,9,ST,1);c.save();c.rotate(Math.PI/4);recht(c,0,0,4,4,GO,.8);c.restore();},
rat(c){recht(c,0,0,90,64,[168,178,120],1);dach(c,0,-26,92,15,RO);dach(c,0,26,92,15,RO);dachS(c,-39,0,15,66,RO);dachS(c,39,0,15,66,RO);for(const [x,y] of[[-39,-26],[39,-26],[-39,26],[39,26]])spitz(c,x,y,9,[142,54,44]);recht(c,0,26,20,20,ST);spitz(c,0,26,8.6,GO,8);rund(c,0,-2,6,[92,146,168],1);},
archiv(c){for(let i=0;i<8;i++){c.save();c.rotate(i/8*TAU);dach(c,30,0,30,13,[84,96,136]);c.restore();}rund(c,0,0,23,ST,1.6);rund(c,0,0,17,[84,96,136],1.2);c.strokeStyle='rgba(240,230,200,.7)';c.lineWidth=1;for(let i=0;i<8;i++){c.beginPath();c.moveTo(0,0);c.lineTo(17*Math.cos(i/8*TAU),17*Math.sin(i/8*TAU));c.stroke();}rund(c,0,0,4,GO,1);},
schmiede(c){dach(c,-8,-20,74,24,GR);dach(c,-14,8,62,22,GR);dachS(c,32,8,22,58,[92,84,84]);for(const [x,y] of[[-30,-20],[-6,-20],[18,-20],[32,22]]){const g=c.createRadialGradient(x,y,1,x,y,11);g.addColorStop(0,'rgba(255,190,80,.95)');g.addColorStop(1,'rgba(255,110,20,0)');c.fillStyle=g;c.fillRect(x-12,y-12,24,24);rund(c,x,y,4,[70,60,58],1);}recht(c,-20,32,40,10,[110,86,60]);},
portal(c){rund(c,0,0,46,[150,146,150],1.6);c.strokeStyle='rgba(60,60,80,.6)';c.lineWidth=1;for(const r of[38,28]){c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();}const g=c.createRadialGradient(0,0,2,0,0,26);g.addColorStop(0,'#e8fbff');g.addColorStop(.5,'#6cc4e6');g.addColorStop(1,'#25527e');c.beginPath();c.arc(0,0,20,0,TAU);c.fillStyle=g;c.fill();c.strokeStyle=OL;c.stroke();for(let i=0;i<9;i++){const a=i/9*TAU;recht(c,33*Math.cos(a),33*Math.sin(a),6,6,[206,200,190],.9);}},
markt(c){const Q=[[196,62,52],[222,170,70],[74,128,86],[70,104,150]];let k=0;for(let j=-1;j<=1;j++)for(let i=-2;i<=2;i++){if(!i&&!j)continue;c.save();c.translate(i*19,j*24);c.rotate(((k*7)%5-2)*.09);const q=Q[k++%4];for(let s=0;s<5;s++){c.fillStyle=s%2?'#f2ead8':rgb(q);c.fillRect(-7+s*2.8,-5,2.8,10);}c.strokeStyle=OL;c.lineWidth=1;c.strokeRect(-7,-5,14,10);c.restore();}rund(c,0,0,7,ST);rund(c,0,0,4.6,[92,146,168],.8);},
turm(c){rund(c,0,0,40,ST,2);spitz(c,0,0,31,RO,14,1.6);},
burg(c){recht(c,0,0,84,84,[172,162,146],2);recht(c,0,0,66,66,[196,184,156],1);for(const [x,y] of[[-42,-42],[42,-42],[-42,42],[42,42]]){rund(c,x,y,13,ST,1.6);spitz(c,x,y,9,GR);}dach(c,0,-12,46,22,BL);dachS(c,-14,12,20,30,BL);spitz(c,14,10,10,BL);},
kaserne(c){recht(c,0,0,90,66,[190,172,134],1.4);for(const y of[-24,24])dach(c,0,y,84,13,GR);dachS(c,-36,0,12,34,GR);c.strokeStyle='rgba(90,70,40,.5)';c.lineWidth=.8;c.strokeRect(-22,-12,56,24);for(let i=0;i<5;i++)rund(c,-16+i*11,0,1.6,[120,60,50],.5);},
friedhof(c){recht(c,0,0,86,66,[104,124,80],1.6);for(let j=0;j<5;j++)for(let i=0;i<9;i++)if(!(i===4))recht(c,-36+i*9,-24+j*12,3,5,[206,204,198],.6);recht(c,0,0,5,62,[196,182,150],.4);},
abgrund(c){rund(c,0,0,46,ST,2);const g=c.createRadialGradient(0,0,4,0,0,34);g.addColorStop(0,'#04090d');g.addColorStop(1,'#1d3a48');c.beginPath();c.arc(0,0,34,0,TAU);c.fillStyle=g;c.fill();c.strokeStyle=OL;c.stroke();for(let i=0;i<16;i++)rund(c,40*Math.cos(i/16*TAU),40*Math.sin(i/16*TAU),2.2,[250,214,130],.6);recht(c,0,30,12,24,[128,96,62]);},
brunnen(c){rund(c,0,0,40,ST,2.4);rund(c,0,0,30,[88,146,172],1.4);rund(c,0,0,9,ST,1.4);},
statue(c){recht(c,0,0,50,50,ST,2);recht(c,0,0,34,34,[180,172,156],1.4);rund(c,0,0,11,[96,112,104],1.4);},
anker(c){recht(c,0,0,70,50,[112,108,112],2);for(const x of[-22,22])rund(c,x,0,14,[70,68,74],1.8);c.strokeStyle='#1e1c20';c.lineWidth=9;c.beginPath();c.moveTo(0,-24);c.lineTo(0,24);c.stroke();c.strokeStyle='#8d8a90';c.lineWidth=5;c.setLineDash([9,5]);c.stroke();c.setLineDash([]);},
zelte(c){const Q=[[196,172,132],[172,142,104],[150,120,92],[178,98,72]];let r=rngOf(5);for(let i=0;i<22;i++){const x=(r()-.5)*88,y=(r()-.5)*70,w=6+r()*5;c.save();c.translate(x,y);c.rotate(r()*3);dach(c,0,0,w*1.7,w*1.3,Q[i%4],.9);c.restore();}},
hafen(c){for(const y of[-26,0,26]){c.fillStyle='#7d5d3c';c.fillRect(-46,y-4,92,8);c.strokeStyle=OL;c.lineWidth=1.2;c.strokeRect(-46,y-4,92,8);}for(const [x,y] of[[-18,-13],[20,13],[24,-38]]){c.beginPath();c.moveTo(x-16,y);c.quadraticCurveTo(x-8,y-8,x+16,y);c.quadraticCurveTo(x-8,y+8,x-16,y);c.fillStyle='#8a6238';c.fill();c.stroke();}},
tempel(c){recht(c,0,0,80,52,ST,1.6);recht(c,0,0,70,42,[222,214,196],1);dach(c,0,0,58,30,GO);for(let i=0;i<8;i++)for(const s of[-1,1])rund(c,-31.5+i*9,s*18.5,2,[240,234,220],.6);},
gasthaus(c){dach(c,-8,-6,56,30,[156,98,52]);dachS(c,24,10,26,44,[156,98,52]);recht(c,-18,-12,5,5,[90,80,76]);for(const x of[-24,-10,2])rund(c,x,20,4,[150,110,70],1);},
haus(c){recht(c,0,0,84,72,[134,160,92],1.4);dach(c,-6,-8,42,26,[196,150,72]);recht(c,-16,-14,5,5,[90,80,76]);[[30,-22,9],[30,20,10],[-32,24,8]].forEach(q=>baum(c,...q,[92,132,66]));},
tor(c){recht(c,0,0,26,44,[150,142,128],1.6);for(const y of[-28,28]){rund(c,0,y,17,ST,1.8);spitz(c,0,y,12,RO);}},
muehle(c){rund(c,0,0,18,ST,1.6);spitz(c,0,0,13,RO);c.save();c.rotate(.5);for(let i=0;i<4;i++){c.rotate(Math.PI/2);c.fillStyle='rgba(240,230,205,.9)';c.fillRect(-4,8,8,36);c.strokeStyle=OL;c.lineWidth=1;c.strokeRect(-4,8,8,36);}c.restore();},
torzu(c){rund(c,0,0,44,[136,132,134],2);rund(c,0,0,27,[52,54,62],1.6);for(let i=0;i<9;i++){const a=i/9*TAU;recht(c,35*Math.cos(a),35*Math.sin(a),8,8,[186,180,170],1.1);}},
muendung(c){},
boot(c){c.beginPath();c.moveTo(-40,0);c.quadraticCurveTo(-18,-17,40,0);c.quadraticCurveTo(-18,17,-40,0);c.fillStyle='#8a6238';c.fill();c.strokeStyle=OL;c.lineWidth=3;c.stroke();c.beginPath();c.moveTo(-14,-13);c.quadraticCurveTo(14,-9,16,0);c.quadraticCurveTo(14,9,-14,13);c.closePath();c.fillStyle='#efe4c8';c.fill();c.stroke();},
riesenbaum(c){const r=rngOf(9),B=[];for(let i=0;i<46;i++){const a=r()*TAU,d=36*Math.sqrt(r());B.push([d*Math.cos(a),d*Math.sin(a),7+r()*5,d]);}B.sort((a,b)=>b[3]-a[3]).forEach(([x,y,q,d])=>baum(c,x,y,q,[84+(36-d)*.7,126+(36-d)*.6,62]));}
};
const BNAME={dom:'Kathedrale',halle:'Große Halle',forum:'Forum',rat:'Rathaus',archiv:'Archiv',burg:'Burg',tempel:'Tempel',markt:'Marktstände',gasthaus:'Gasthaus',haus:'Haus mit Garten',schmiede:'Schmiede',kaserne:'Kaserne',turm:'Turm',tor:'Tor',portal:'Portal',brunnen:'Brunnen',statue:'Statue',friedhof:'Friedhof',abgrund:'Abgrund',anker:'Kettenanker',hafen:'Hafen',zelte:'Zelte',muehle:'Windmühle',riesenbaum:'Riesenbaum',torzu:'Schlafendes Portal',boot:'Boot'};

// ---------- planen: alles ausrechnen, was fest steht ----------
const RB={dom:.62,forum:.52,portal:.5,torzu:.5,rat:.52,burg:.6,boot:0};
const dabei=(q,st)=>(q.ab||0)<=st&&(q.bis==null||st<=q.bis),leer=(q,st)=>Array.isArray(q.leer)?q.leer[Math.min(st,q.leer.length-1)]:q.leer||0;
function planen(plan,W,H){
  const T=(plan.teile||[]).map(q=>({...q})),von=t=>T.filter(q=>q.t===t),HG=plan.haus||1,luft=plan.grund==='mahlstrom',nass=luft||plan.grund==='meer',seed=plan.seed||1;
  const L={plan,W,H,HG,luft,nass,inseln:von('insel'),viertel:von('viertel'),strassen:von('strasse'),fluesse:von('fluss'),seen:von('see'),plaetze:von('platz'),parks:von('park'),felder:von('feld'),mauern:von('mauer'),bauten:von('bau')};
  const {inseln,viertel,strassen,fluesse,seen,plaetze,parks,felder,mauern,bauten}=L,rnd=rngOf(seed*7919+5);
  // Masken: wo darf ein Haus stehen, wo ist Wasser
  const ms=Math.max(.3,Math.min(.5,Math.sqrt(7e6/(W*H)))),mw=Math.ceil(W*ms),mh=Math.ceil(H*ms);
  const maske=(f,x0=0,y0=0,w=mw,h=mh)=>{const e=document.createElement('canvas');e.width=w;e.height=h;const x=e.getContext('2d',{willReadFrequently:true});x.translate(-x0,-y0);x.scale(ms,ms);x.lineJoin=x.lineCap='round';f(x);const d=x.getImageData(0,0,w,h).data,o=new Uint8Array(w*h);for(let i=0;i<o.length;i++)o[i]=d[i*4+3]>100?1:0;e.width=0;return o;};
  const zieh=(x,l,m)=>l.forEach(q=>{if(q.k)pfad(x,pts(q),true);else weich(x,q.p);x.lineWidth=q.b+m;x.stroke();}),fuell=(x,l,m)=>l.forEach(q=>{pfad(x,pts(q),true);x.fill();if(m>0){x.lineWidth=m*2;x.stroke();}});
  const M=(m,x,y)=>{const i=(x*ms)|0,j=(y*ms)|0;return i<0||j<0||i>=mw||j>=mh?0:m[j*mw+i];};
  const wasser=maske(x=>{zieh(x,fluesse,4);fuell(x,seen,2);}),land=nass?maske(x=>fuell(x,inseln,0)):null;
  // Brücken: überall, wo eine Straße über Wasser oder zwischen zwei Inseln durch die Luft führt
  L.bruecken=[];const hohl=(x,y)=>M(wasser,x,y)||(land&&!M(land,x,y));
  strassen.forEach(q=>{const p=q.k?[...pts(q),pts(q)[0]]:q.p;let an=null,pr=null;for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/3));for(let k=0;k<=n;k++){const z=[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n],m=hohl(z[0],z[1]);if(m&&!an)an=pr||z;if(!m&&an){L.bruecken.push([an,z,q.b]);an=null;}pr=z;}}});
  const mb=mauern.map(q=>({...q,b:q.b||16})),kreise=(x,f)=>bauten.forEach(q=>{x.beginPath();x.arc(q.x,q.y,q.s*(RB[q.w]??f),0,TAU);x.fill();});
  const sperr=maske(x=>{zieh(x,strassen,7);zieh(x,fluesse,20);fuell(x,seen,10);fuell(x,plaetze,4);fuell(x,parks,3);zieh(x,mb,22);kreise(x,.6);});
  // ---------- Häuser: Blöcke suchen, zerteilen, Dächer setzen ----------
  const haeuser=L.haeuser=[],baeume=L.baeume=[];
  viertel.forEach((q,vi)=>{
    const A=ART[q.art]||ART.normal,f=A.f*HG*HG,p=pts(q),D=DACH[q.dach]||DACH.rot,r=rngOf(seed*131+vi*977);
    // nur im Ausschnitt des Viertels rechnen, sonst wird es bei großen Karten langsam
    let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;p.forEach(([x,y])=>{x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);});
    const ox=Math.max(0,Math.floor(x0*ms)-2),oy=Math.max(0,Math.floor(y0*ms)-2),w=Math.min(mw,Math.ceil(x1*ms)+3)-ox,h=Math.min(mh,Math.ceil(y1*ms)+3)-oy;if(w<4||h<4)return;
    const m=maske(x=>{pfad(x,p,true);x.fill();},ox,oy,w,h);for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(sperr[(j+oy)*mw+i+ox])m[j*w+i]=0;
    const ab=new Uint16Array(w*h);for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){const o=j*w+i;ab[o]=m[o]?Math.min(ab[o-1],ab[o-w])+1:0;}for(let j=h-2;j>0;j--)for(let i=w-2;i>0;i--){const o=j*w+i;if(m[o])ab[o]=Math.min(ab[o],ab[o+1]+1,ab[o+w]+1);}
    const lab=new Int32Array(w*h);let n=0;const st=[],IX=(X,Y)=>{const i=((X*ms)|0)-ox,j=((Y*ms)|0)-oy;return i<0||j<0||i>=w||j>=h?-1:j*w+i;};
    for(let s=0;s<m.length;s++){if(!m[s]||lab[s])continue;n++;lab[s]=n;st.push(s);let cnt=0;while(st.length){const o=st.pop();cnt++;const x=o%w;if(x&&m[o-1]&&!lab[o-1]){lab[o-1]=n;st.push(o-1);}if(x<w-1&&m[o+1]&&!lab[o+1]){lab[o+1]=n;st.push(o+1);}if(o>=w&&m[o-w]&&!lab[o-w]){lab[o-w]=n;st.push(o-w);}if(o<m.length-w&&m[o+w]&&!lab[o+w]){lab[o+w]=n;st.push(o+w);}}
      if(cnt/ms/ms<f*.5)continue;
      const DX=[1,1,0,-1,-1,-1,0,1],DY=[0,1,1,1,0,-1,-1,-1],drin=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&lab[y*w+x]===n;let x=s%w,y=s/w|0,d=6,u=[],sx=x,sy=y,g=0;
      do{u.push([(x+ox+.5)/ms,(y+oy+.5)/ms]);let k=0;d=(d+6)%8;while(k<8&&!drin(x+DX[d],y+DY[d])){d=(d+1)%8;k++;}if(k===8)break;x+=DX[d];y+=DY[d];g++;}while((x!==sx||y!==sy)&&g<60000);
      let poly=rdp(u,3.2*Math.min(1,Math.sqrt(HG)+.2));if(poly.length<3)continue;
      const los=[],luecke=1.6*Math.min(1,HG+.2),teile=(P,t)=>{const F=flaeche(P);if(F<f*.32)return;const K=kasten(P);if(!K)return;if((F<f*(1.05+r()*.55)&&(K.w<K.h*2.4||F<f*.6))||t>20){los.push([P,K]);return;}const nx=K.ux,ny=K.uy,mi=K.x*nx+K.y*ny+(r()-.5)*K.w*.2,gs=F>f*46?6.5*Math.sqrt(HG):F>f*14?4.5*Math.sqrt(HG):0;const a=schnitt(P,nx,ny,mi+gs),b=schnitt(P,-nx,-ny,-(mi-gs));if(a.length>2)teile(a,t+1);if(b.length>2)teile(b,t+1);};
      teile(poly,0);
      const tief=Math.sqrt(f)*1.25*ms;
      los.forEach(([P,K])=>{const o=IX(K.x,K.y),innen=ab[o]>tief;if(r()<A.luecke||(innen&&r()<A.hof)){if(r()<.75)baeume.push([K.x,K.y,(3.5+r()*4.5)*Math.sqrt(HG)]);return;}
        let k=q.art==='villen'?.74+r()*.12:.93;const H0=K.h-luecke,W0=Math.min(K.w-luecke,H0*2.3);if(H0<6.5*HG)return;for(let v=0;v<4;v++,k*=.84){const w=W0*k,h=H0*k;if(w<5*HG||h<4*HG)return;let gut=true;for(const [a,b] of[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5],[0,-.5],[0,.5],[-.5,0],[.5,0]])if(lab[IX(K.x+a*w*K.ux-b*h*K.uy,K.y+a*w*K.uy+b*h*K.ux)]!==n){gut=false;break;}
          if(gut){haeuser.push({x:K.x,y:K.y,w,h,ux:K.ux,uy:K.uy,q:D[r()*D.length|0],f:.86+r()*.26,v:q.art==='villen',s:r(),z:r(),qv:q});if(q.art==='villen')for(let z=0;z<3;z++)if(r()<.7)baeume.push([K.x+(r()-.5)*K.w*.9,K.y+(r()-.5)*K.h*.9,(3+r()*4)*Math.sqrt(HG)]);return;}}});
    }
  });
  // Bäume: Parks, Wälder, Umland
  const zu=maske(x=>{zieh(x,strassen,8);zieh(x,fluesse,12);fuell(x,seen,6);fuell(x,plaetze,4);fuell(x,felder,2);zieh(x,mb,14);kreise(x,.58);});
  parks.forEach(q=>{const p=pts(q),F=flaeche(p),n=Math.min(6000,F/((q.wald?210:420)*(q.wald?Math.max(.8,HG):HG))),xs=p.map(a=>a[0]),ys=p.map(a=>a[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);for(let i=0;i<n*2;i++){const x=x0+rnd()*(x1-x0),y=y0+rnd()*(y1-y0);if(vieleck(x,y,p)&&!M(zu,x,y))baeume.push([x,y,(6+rnd()*6)*(q.wald?1:Math.sqrt(HG))]);}});
  if(plan.grund!=='sand'&&plan.grund!=='fels'){const v=maske(x=>fuell(x,viertel,6)),n=W*H/(plan.grund==='wald'?2600:13000)/Math.max(.6,HG);for(let i=0;i<n;i++){const x=rnd()*W,y=rnd()*H;if((!land||M(land,x,y))&&!M(v,x,y)&&!M(zu,x,y))baeume.push([x,y,(7+rnd()*8)*Math.sqrt(HG)]);}}
  baeume.sort((a,b)=>a[1]-b[1]);bauten.sort((a,b)=>a.y+a.s*.3-b.y-b.s*.3);
  return L;
}
// ---------- zeichnen: den Ausschnitt [x0,y0,x1,y1] in einem Maßstab ----------
function zeichnen(cv,L,[x0,y0,x1,y1],scale,st=0){
  KORN=KORN||korn(11);cv.width=Math.max(1,Math.round((x1-x0)*scale));cv.height=Math.max(1,Math.round((y1-y0)*scale));const c=cv.getContext('2d');c.scale(scale,scale);c.translate(-x0,-y0);c.lineJoin=c.lineCap='round';
  const {plan,W,H,HG,luft,nass,inseln,parks,felder,strassen,fluesse,seen,plaetze}=L,sicht=(x,y,r)=>x+r>x0&&x-r<x1&&y+r>y0&&y-r<y1,rnd=rngOf((plan.seed||1)*7919),g0=GRUND[plan.grund]||GRUND.wiese,gras=nass?GRUND.wiese:g0,gr=Math.min(W,H)/3200;
  const nah=l=>l.filter(q=>{const p=q._b||(q._b=(()=>{const a=pts(q),xs=a.map(z=>z[0]),ys=a.map(z=>z[1]),m=(q.b||0)+20;return[Math.min(...xs)-m,Math.min(...ys)-m,Math.max(...xs)+m,Math.max(...ys)+m];})());return p[2]>x0&&p[0]<x1&&p[3]>y0&&p[1]<y1;});
  c.fillStyle=rgb(g0);c.fillRect(0,0,W,H);c.beginPath();c.rect(0,0,W,H);textur(c,luft?.35:.22);
  if(luft){ // Mahlstrom tief unter der Insel
    const mx=W/2,my=H/2,R=Math.hypot(W,H)/2,g=c.createRadialGradient(mx,my,R*.2,mx,my,R);g.addColorStop(0,'rgba(3,12,20,.92)');g.addColorStop(.7,'rgba(10,34,50,.5)');g.addColorStop(1,'rgba(30,78,100,0)');c.fillStyle=g;c.fillRect(0,0,W,H);
    for(let i=0;i<230;i++){const a=rnd()*TAU,r=R*(.30+rnd()*.72),l=.12+rnd()*.5;c.beginPath();for(let k=0;k<=14;k++){const b=a+l*k/14,q=r*(1-.10*k/14);k?c.lineTo(mx+q*Math.cos(b),my+q*Math.sin(b)):c.moveTo(mx+q*Math.cos(b),my+q*Math.sin(b));}c.strokeStyle=`rgba(${rnd()<.4?'214,238,244':'96,160,180'},${.08+rnd()*.24})`;c.lineWidth=(1.5+rnd()*6)*gr;c.stroke();}
    // Ketten zum Meeresgrund: hinter der Insel
    L.bauten.filter(q=>q.w==='anker').forEach(q=>{const e=q.s/92,dx=q.x-W/2,dy=q.y-H/2,l=Math.hypot(dx,dy)||1,ux=dx/l,uy=dy/l;for(let i=0;i<90;i++){const d=l+i*30*e,x=W/2+ux*d,y=H/2+uy*d+i*i*.16*e;if(x<-60*e||y<-60*e||x>W+60*e||y>H+60*e)break;const s=Math.max(.35,1-i*.012)*e;if(!sicht(x,y,30*e))continue;c.save();c.translate(x,y);c.rotate(Math.atan2(uy,ux));c.beginPath();c.ellipse(0,0,21*s,(i%2?4.5:11)*s,0,0,TAU);c.strokeStyle='rgba(12,12,16,.95)';c.lineWidth=11*s;c.stroke();c.strokeStyle=rgb([128,126,134],1-i*.008);c.lineWidth=6*s;c.stroke();c.restore();}});
  }
  if(luft)for(let i=0;i<22;i++){const a=rnd()*TAU,e=Math.min(W,H)*(.49+rnd()*.13),x=W/2+e*Math.cos(a)*(W/H>1?W/H:1),y=H/2+e*Math.sin(a);for(let k=0;k<26;k++){const r=(40+rnd()*110)*gr,X=x+(rnd()-.5)*430*gr,Y=y+(rnd()-.5)*90*gr;if(!sicht(X,Y,r))continue;const g=c.createRadialGradient(X,Y,0,X,Y,r);g.addColorStop(0,'rgba(236,244,248,.15)');g.addColorStop(1,'rgba(236,244,248,0)');c.fillStyle=g;c.beginPath();c.arc(X,Y,r,0,TAU);c.fill();}}
  inseln.forEach(q=>{const p=pts(q),F=q._f||(q._f=flaeche(p)),mx=p.reduce((a,z)=>a+z[0],0)/p.length,my=p.reduce((a,z)=>a+z[1],0)/p.length,T=Math.min(150*gr,Math.sqrt(F)*.16);
    if(luft)for(let k=T;k>0;k-=T/50){const t=k/T,s=1-t*t*.17;c.save();c.translate(mx,my+k);c.scale(s,s);c.translate(-mx,-my);pfad(c,p,true);c.fillStyle=rgb([116,102,88],.98-t*.82+((k/(T/50)|0)%5===0?.09:0));c.fill();c.restore();}
    else for(const [w,a] of[[46,.10],[28,.16],[13,.3]]){pfad(c,p,true);c.strokeStyle=`rgba(190,226,226,${a})`;c.lineWidth=w;c.stroke();}
    pfad(c,p,true);c.fillStyle=rgb(gras);c.fill();textur(c,.24);c.strokeStyle=luft?'rgba(40,30,20,.9)':'rgba(214,196,150,.9)';c.lineWidth=luft?4*gr:9;c.stroke();});
  // Felder: Streifen in Erntefarben
  nah(felder).forEach((q,i)=>{const p=pts(q),r=rngOf(97+Math.round(p[0][0]*3+p[0][1])),Q=[[196,176,96],[170,164,84],[142,152,78],[206,188,120],[154,132,86]][r()*5|0],K=kasten(p);if(!K)return;c.save();pfad(c,p,true);c.fillStyle=rgb(Q);c.fill();c.clip();c.strokeStyle=rgb(Q,.8,.75);c.lineWidth=1.6;c.translate(K.x,K.y);c.transform(K.ux,K.uy,-K.uy,K.ux,0,0);c.beginPath();for(let y=-K.h;y<K.h;y+=6){c.moveTo(-K.w,y);c.lineTo(K.w,y);}c.stroke();c.restore();pfad(c,p,true);c.strokeStyle='rgba(74,82,40,.8)';c.lineWidth=2.4;c.stroke();});
  nah(L.viertel).forEach(q=>{const l=leer(q,st);pfad(c,pts(q),true);c.fillStyle=q.art==='villen'?rgb([142,152,96],1,.55):rgb([176-34*l,158-8*l,124-28*l],1,.72-.25*l);c.fill();textur(c,.16);});
  nah(parks).forEach(q=>{pfad(c,pts(q),true);c.fillStyle=rgb(q.wald?[96,122,64]:[112,140,74]);c.fill();textur(c,.24);if(!q.wald){c.strokeStyle='rgba(60,76,36,.7)';c.lineWidth=3*Math.min(1,HG+.2);c.stroke();}});
  // Straßen
  const zug=(l,f)=>l.forEach(q=>{if(q.k)pfad(c,pts(q),true);else weich(c,q.p);f(q);c.stroke();}),S=nah(strassen),Fl=nah(fluesse),Se=nah(seen),d=Math.min(1,HG+.3);
  zug(S,q=>{c.strokeStyle='rgba(112,86,52,.95)';c.lineWidth=q.b+5*d;});zug(S,q=>{c.strokeStyle='#d6bf90';c.lineWidth=q.b;});
  nah(plaetze).forEach(q=>{pfad(c,pts(q),true);c.fillStyle='#dcc89c';c.fill();textur(c,.2);c.strokeStyle='rgba(112,86,52,.95)';c.lineWidth=3*d;c.stroke();});zug(S,q=>{c.strokeStyle='#d6bf90';c.lineWidth=Math.max(1,q.b-3*d);});
  // Wasser
  zug(Fl,q=>{c.strokeStyle='rgba(70,56,40,.95)';c.lineWidth=q.b+11;});zug(Fl,q=>{c.strokeStyle=q.wild?'#8f9a68':'#c4b592';c.lineWidth=q.b+7;});Se.forEach(q=>{pfad(c,pts(q),true);c.strokeStyle='rgba(70,56,40,.95)';c.lineWidth=11;c.stroke();c.strokeStyle=q.wild?'#8f9a68':'#c4b592';c.lineWidth=7;c.stroke();});
  zug(Fl,q=>{c.strokeStyle='#3f7d95';c.lineWidth=q.b;});Se.forEach(q=>{pfad(c,pts(q),true);c.fillStyle='#3f7d95';c.fill();});zug(Fl,q=>{c.strokeStyle='rgba(126,190,204,.4)';c.lineWidth=q.b*.45;});Se.forEach(q=>{pfad(c,pts(q),true);textur(c,.22);});
  // Wasserfälle: wo ein Fluss über die Kante läuft
  if(luft)fluesse.filter(q=>q.fall&&q.p).forEach(q=>{const [x,y]=q.p[q.p.length-1];if(!sicht(x,y+q.fall*.6,q.fall))return;const r=rngOf(x|0),b=q.b;for(let i=0;i<Math.max(9,b/3);i++){const X=x+(r()-.5)*b*1.05,l=q.fall*(.55+r()*.5),g=c.createLinearGradient(0,y,0,y+l);g.addColorStop(0,'rgba(214,238,244,.95)');g.addColorStop(.6,'rgba(226,244,250,.6)');g.addColorStop(1,'rgba(236,248,252,0)');c.strokeStyle=g;c.lineWidth=2.5+r()*6;c.beginPath();c.moveTo(X,y-b*.2);c.quadraticCurveTo(X+(X-x)*.12,y+l*.5,X+(X-x)*.35,y+l);c.stroke();}
    for(let i=0;i<14;i++){const X=x+(r()-.5)*b*2.6,Y=y+q.fall*(.7+r()*.4),R=b*(.4+r()*.8),g=c.createRadialGradient(X,Y,0,X,Y,R);g.addColorStop(0,'rgba(236,246,250,.22)');g.addColorStop(1,'rgba(236,246,250,0)');c.fillStyle=g;c.beginPath();c.arc(X,Y,R,0,TAU);c.fill();}});
  L.bruecken.forEach(([a,b,br])=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<8||!sicht((a[0]+b[0])/2,(a[1]+b[1])/2,l))return;const ux=(b[0]-a[0])/l,uy=(b[1]-a[1])/l;c.save();c.translate((a[0]+b[0])/2,(a[1]+b[1])/2);c.rotate(Math.atan2(uy,ux));const w=l+20*d,h=br+7*d;if(l>260)for(let i=-Math.floor(l/2/110);i<=l/2/110;i++){c.fillStyle='rgb(146,134,116)';c.fillRect(i*110-13,-h/2-9,26,h+18);c.strokeStyle=OL;c.lineWidth=1.6;c.strokeRect(i*110-13,-h/2-9,26,h+18);}c.fillStyle='rgba(16,26,32,.4)';c.fillRect(-w/2+4,-h/2+7*d,w,h);c.fillStyle='#cdbf9f';c.fillRect(-w/2,-h/2,w,h);c.strokeStyle='rgba(120,98,66,.55)';c.lineWidth=1;c.beginPath();for(let i=6;i<w;i+=6){c.moveTo(-w/2+i,-h/2);c.lineTo(-w/2+i,h/2);}c.stroke();c.strokeStyle=OL;c.lineWidth=1.8*d;c.strokeRect(-w/2,-h/2,w,h);c.fillStyle='#e6dabd';c.fillRect(-w/2,-h/2,w,3*d);c.fillRect(-w/2,h/2-3*d,w,3*d);c.restore();});
  // Mauern
  L.mauern.forEach(q=>{const b=q.b||16,p=q.k?[...pts(q),pts(q)[0]]:q.zu?[...q.p,q.p[0]]:q.p;const w=(s,l,o=0)=>{c.save();c.translate(o,o*1.4);pfad(c,p);c.strokeStyle=s;c.lineWidth=l;c.stroke();c.restore();};w('rgba(20,16,10,.35)',b+4,5);w(OL,b+3);w('#a9a08e',b);w('#c9c0ac',b*.55);c.save();pfad(c,p);c.setLineDash([3,7]);c.lineCap='butt';c.strokeStyle='rgba(60,50,38,.75)';c.lineWidth=b;c.globalAlpha=.35;c.stroke();c.restore();
    let d=0;const st=b*11;for(let i=1;i<p.length;i++){const a=p[i-1],e=p[i],l=Math.hypot(e[0]-a[0],e[1]-a[1]);while(d<=l){const x=a[0]+(e[0]-a[0])*d/l,y=a[1]+(e[1]-a[1])*d/l;rund(c,x,y,b*.95,ST,2);spitz(c,x,y,b*.66,RO,10,1);d+=st;}d-=l;}});
  // Häuser: leer stehende sind verwittert oder noch gar nicht gebaut
  const HA=[],BQ=plan.grund==='schnee'?[[84,112,96],[104,130,112]]:[[84,122,58],[100,138,66],[72,108,54],[116,146,74]],GA=[];
  L.haeuser.forEach(b=>{if(!sicht(b.x,b.y,b.w))return;const l=leer(b.qv,st);if(b.z<l*.62){if(b.s<.4)GA.push([b.x,b.y,(3.5+b.s*8)*Math.sqrt(HG)]);return;}b.o=b.z<l;HA.push(b);});
  c.fillStyle='rgba(28,18,10,.42)';const sh=2.4*Math.sqrt(HG);HA.forEach(b=>{c.save();c.translate(b.x+sh,b.y+sh*1.3);c.transform(b.ux,b.uy,-b.uy,b.ux,0,0);c.fillRect(-b.w/2,-b.h/2,b.w,b.h);c.restore();});
  const fein=scale*HG>.22;
  HA.forEach(b=>{c.save();c.translate(b.x,b.y);c.transform(b.ux,b.uy,-b.uy,b.ux,0,0);const w=b.w,h=b.h,oben=(b.ux*.7+b.uy*-.45)>=0?1:-1,q=b.o?[(b.q[0]+3*122)/4,(b.q[1]+3*114)/4,(b.q[2]+3*98)/4]:b.q,l=1.05*Math.sqrt(HG),f=b.o?b.f*.92:b.f;
    c.fillStyle=rgb(q,f*(1+.16*oben));c.fillRect(-w/2,-h/2,w,h/2);c.fillStyle=rgb(q,f*(1-.16*oben));c.fillRect(-w/2,0,w,h/2);
    if(fein&&(b.v||b.s<.22&&w>h*1.25)){c.fillStyle=rgb(q,f*.94);for(const s of[-1,1]){c.beginPath();c.moveTo(s*w/2,-h/2);c.lineTo(s*(w/2-h/2),0);c.lineTo(s*w/2,h/2);c.closePath();c.fill();}}
    c.strokeStyle='rgba(38,22,14,.9)';c.lineWidth=l;c.strokeRect(-w/2,-h/2,w,h);if(fein){c.strokeStyle=rgb(q,f*1.34,.9);c.lineWidth=l*.7;c.beginPath();c.moveTo(-w/2+l,0);c.lineTo(w/2-l,0);c.stroke();
    if(!b.o&&b.s>.6&&w>11*HG){const z=2.6*HG;c.fillStyle='#8f8378';c.fillRect(w*.18,-h*.28,z,z);c.strokeStyle='rgba(38,22,14,.9)';c.lineWidth=l*.6;c.strokeRect(w*.18,-h*.28,z,z);}}
    c.restore();});
  const bm=b=>sicht(b[0],b[1],b[2]*2)&&baum(c,b[0],b[1],b[2],BQ[(b[0]*7|0)%BQ.length]);GA.forEach(bm);let bi=0;
  L.bauten.forEach(q=>{const y=q.y+q.s*.3;while(bi<L.baeume.length&&L.baeume[bi][1]<y)bm(L.baeume[bi++]);const fn=BAU[q.w];if(!fn||!dabei(q,st)||!sicht(q.x,q.y,q.s))return;c.save();c.translate(q.x,q.y);const s=q.s/100;c.save();c.translate(q.s*.03,q.s*.05);c.rotate((q.r||0)*Math.PI/180);c.fillStyle='rgba(24,16,8,.3)';if(!['zelte','markt','hafen','forum','abgrund','boot'].includes(q.w)){const [w,h]={dom:[90,30],halle:[88,64],rat:[96,72],archiv:[80,80],turm:[80,80],portal:[92,92],torzu:[92,92],brunnen:[80,80]}[q.w]||[84,60];c.fillRect(-w*s/2,-h*s/2,w*s,h*s);if(q.w==='dom')c.fillRect(-2*s,-36*s,20*s,72*s);}c.restore();c.rotate((q.r||0)*Math.PI/180);c.scale(s,s);fn(c);c.restore();});
  while(bi<L.baeume.length)bm(L.baeume[bi++]);
  const vg=c.createRadialGradient(W/2,H/2,Math.min(W,H)*.45,W/2,H/2,Math.hypot(W,H)*.56);vg.addColorStop(0,'rgba(10,8,4,0)');vg.addColorStop(1,'rgba(10,8,4,.42)');c.fillStyle=vg;c.fillRect(0,0,W,H);
  return HA.length;
}
function malen(plan,W,H,scale=1,st=0){const cv=document.createElement('canvas'),L=planen(plan,W,H);cv.haeuser=zeichnen(cv,L,[0,0,W,H],scale,st);return cv;}
return{malen,planen,zeichnen,dabei,rdp,pts,vieleck,LINIE,BNAME,BAU,ART,DACH,GRUND};
})();

// Leaflet-Ebene: eine Übersicht der ganzen Stadt, und beim Hineinzoomen ein scharfer Ausschnitt darüber
const StadtBild=L.ImageOverlay.extend({_initImage(){const i=this._image=this._url;L.DomUtil.addClass(i,'leaflet-image-layer');if(this._zoomAnimated)L.DomUtil.addClass(i,'leaflet-zoom-animated');}});
const PLAENE=new Map(); // Karte -> {plan, bild, P (ausgerechneter Plan), st (Zustand)}
const LEERPLAN=()=>({v:1,grund:'wiese',seed:1+Math.floor(Math.random()*9999),haus:2,teile:[]});
const stufeVon=l=>{const z=PLAENE.get(l.id);return z&&z.st!=null?z.st:l.stufe||0;};
const uebersicht=l=>Math.min(1.25,Math.sqrt((innerWidth<700?5e6:9e6)/(l.w*l.h)));
function stadtMalen(l,neu=true){ // neu=false: nur der Zustand hat sich geändert, die Häuser bleiben stehen
  const z=PLAENE.get(l.id);if(neu||!z.P)z.P=STADT.planen(z.plan,l.w,l.h);
  const n=STADT.zeichnen(z.bild,z.P,[0,0,l.w,l.h],uebersicht(l),stufeVon(l));stadtDetail(true);
  if(window.stadtBereit)stadtBereit(l);return n;}
let DET=null,dwarte=0;
function stadtDetail(neu){
  clearTimeout(dwarte);const z=LAY.stadt&&PLAENE.get(LAY.id);
  if(!z||!z.P||(DET&&DET.l!==LAY.id)||neu){if(DET){map.removeLayer(DET.o);DET=null;}if(!z||!z.P)return;}
  const dp=Math.min(2,devicePixelRatio||1),k=2**(map.getZoom()-NZ)*dp;if(k<uebersicht(LAY)*1.12){if(DET){map.removeLayer(DET.o);DET=null;}return;}
  dwarte=setTimeout(()=>{if(!LAY.stadt||PLAENE.get(LAY.id)!==z)return;
    const b=map.getPixelBounds(),f=2**(NZ-map.getZoom()),rx=(b.max.x-b.min.x)*f*.12,ry=(b.max.y-b.min.y)*f*.12,B=[Math.max(0,b.min.x*f-rx),Math.max(0,b.min.y*f-ry),Math.min(LAY.w,b.max.x*f+rx),Math.min(LAY.h,b.max.y*f+ry)];if(B[2]-B[0]<2||B[3]-B[1]<2)return;
    const c=document.createElement('canvas');STADT.zeichnen(c,z.P,B,Math.min(k,Math.sqrt(9e6/((B[2]-B[0])*(B[3]-B[1])))),stufeVon(LAY));
    const o=new StadtBild(c,L.latLngBounds(P(B[0],B[1]),P(B[2],B[3])),{pane:'tilePane',zIndex:5}).addTo(map);if(DET)map.removeLayer(DET.o);DET={o,l:LAY.id};},neu?0:130);
}
function stadtEbene(l,bounds){
  setTimeout(()=>stadtDetail(true));let z=PLAENE.get(l.id);if(z)return new StadtBild(z.bild,bounds,{pane:'tilePane'});
  const b=document.createElement('canvas');b.width=b.height=8;z={plan:LEERPLAN(),bild:b,neu:true};PLAENE.set(l.id,z);
  fetch('api/stadt?layer='+l.id,{cache:'no-store'}).then(r=>r.json()).then(d=>{if(d&&d[0]){z.plan=d[0];z.neu=false;}}).catch(()=>{}).then(()=>{setTimeout(()=>stadtMalen(l),30);});
  return new StadtBild(b,bounds,{pane:'tilePane'});
}
