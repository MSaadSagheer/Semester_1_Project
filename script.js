/* ---------- 1. State & History ---------- */
const S=50,COLS=15,ROWS=8,M=30;
let tool='sel',pending=null,sel=null,running=false,result=null,errMsg='',infoMsg='',resStyle='box',srcType='V';
let flowSpeed=1,srcMenuOpen=false;

let comps=[
  {id:'V1',t:'V',a:'2,2',b:'2,5',v:12},
  {id:'SW1',t:'S',a:'2,2',b:'5,2',v:0,closed:true},
  {id:'R1',t:'R',a:'5,2',b:'9,2',v:1000,sym:'box'},
  {id:'R2',t:'R',a:'9,2',b:'9,5',v:2000,sym:'box'},
  {id:'W1',t:'W',a:'9,5',b:'2,5',v:0}
];
let grounds=new Set(['2,5']);
const count={V:2,I:1,DV:1,DI:1,R:3,C:1,IND:1,D:1,L:1,W:2,S:2};
const undoStack=[];

const px=k=>{const [x,y]=k.split(',').map(Number);return [M+x*S,M+y*S]};
const ptKey=(x,y)=>x+','+y;
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));

function pushUndo(){
  undoStack.push(JSON.stringify({comps,grounds:[...grounds],count,sel,resStyle,srcType}));
  if(undoStack.length>40)undoStack.shift();
}
function undo(){
  if(!undoStack.length)return;
  const snap=JSON.parse(undoStack.pop());
  comps=snap.comps;
  grounds=new Set(snap.grounds);
  Object.assign(count,snap.count);
  sel=snap.sel;
  if(snap.resStyle)resStyle=snap.resStyle;
  if(snap.srcType)srcType=snap.srcType;
  pending=null;
  infoMsg='Undid last action.';
  recompute();
}

/* ---------- Course Circuit Presets ---------- */
const PRESETS={
  divider:{
    comps:[
      {id:'V1',t:'V',a:'2,2',b:'2,5',v:12},
      {id:'SW1',t:'S',a:'2,2',b:'5,2',v:0,closed:true},
      {id:'R1',t:'R',a:'5,2',b:'9,2',v:1000},
      {id:'R2',t:'R',a:'9,2',b:'9,5',v:2000},
      {id:'W1',t:'W',a:'9,5',b:'2,5',v:0}
    ],
    grounds:['2,5']
  },
  parallel:{
    comps:[
      {id:'V1',t:'V',a:'2,2',b:'2,6',v:9},
      {id:'W1',t:'W',a:'2,2',b:'5,2',v:0},
      {id:'W2',t:'W',a:'5,2',b:'8,2',v:0},
      {id:'R1',t:'R',a:'5,2',b:'5,6',v:300},
      {id:'SW1',t:'S',a:'8,2',b:'8,4',v:0,closed:true},
      {id:'R2',t:'R',a:'8,4',b:'8,6',v:600},
      {id:'W3',t:'W',a:'8,6',b:'5,6',v:0},
      {id:'W4',t:'W',a:'5,6',b:'2,6',v:0}
    ],
    grounds:['2,6']
  },
  bridge:{
    comps:[
      {id:'V1',t:'V',a:'2,1',b:'2,6',v:10},
      {id:'W1',t:'W',a:'2,1',b:'7,1',v:0},
      {id:'R1',t:'R',a:'7,1',b:'5,3',v:1000},
      {id:'R2',t:'R',a:'7,1',b:'9,3',v:2000},
      {id:'R3',t:'R',a:'5,3',b:'7,5',v:1500},
      {id:'R4',t:'R',a:'9,3',b:'7,5',v:3000},
      {id:'SW1',t:'S',a:'5,3',b:'7,3',v:0,closed:true},
      {id:'R5',t:'R',a:'7,3',b:'9,3',v:500},
      {id:'W2',t:'W',a:'7,5',b:'7,6',v:0},
      {id:'W3',t:'W',a:'7,6',b:'2,6',v:0}
    ],
    grounds:['2,6']
  },
  super:{
    comps:[
      {id:'V1',t:'V',a:'2,2',b:'2,5',v:15},
      {id:'R1',t:'R',a:'2,2',b:'6,2',v:1000},
      {id:'R2',t:'R',a:'6,2',b:'6,5',v:2000},
      {id:'R3',t:'R',a:'6,2',b:'10,2',v:1000},
      {id:'V2',t:'V',a:'10,2',b:'10,5',v:5},
      {id:'W1',t:'W',a:'2,5',b:'6,5',v:0},
      {id:'W2',t:'W',a:'6,5',b:'10,5',v:0}
    ],
    grounds:['6,5']
  },
  norton:{
    comps:[
      {id:'I1',t:'I',a:'2,6',b:'2,2',v:0.02},
      {id:'W1',t:'W',a:'2,2',b:'6,2',v:0},
      {id:'R1',t:'R',a:'6,2',b:'6,6',v:1000},
      {id:'SW1',t:'S',a:'6,2',b:'9,2',v:0,closed:true},
      {id:'R2',t:'R',a:'9,2',b:'9,6',v:1000},
      {id:'W2',t:'W',a:'9,6',b:'6,6',v:0},
      {id:'W3',t:'W',a:'6,6',b:'2,6',v:0}
    ],
    grounds:['2,6']
  },
  dependent:{
    comps:[
      {id:'V1',t:'V',a:'2,2',b:'2,6',v:5},
      {id:'R1',t:'R',a:'2,2',b:'5,2',v:1000},
      {id:'R2',t:'R',a:'5,2',b:'5,6',v:1000},
      {id:'W1',t:'W',a:'5,6',b:'2,6',v:0},
      {id:'DV1',t:'DV',a:'9,2',b:'9,6',v:4,depMode:'VCVS',ctrl:'R2'},
      {id:'R3',t:'R',a:'9,2',b:'12,2',v:500},
      {id:'R4',t:'R',a:'12,2',b:'12,6',v:1500},
      {id:'W2',t:'W',a:'12,6',b:'9,6',v:0},
      {id:'W3',t:'W',a:'9,6',b:'5,6',v:0}
    ],
    grounds:['2,6']
  },
  diode_lc:{
    comps:[
      {id:'V1',t:'V',a:'2,2',b:'2,6',v:12},
      {id:'R1',t:'R',a:'2,2',b:'5,2',v:200},
      {id:'D1',t:'D',a:'5,2',b:'8,2',v:0.7},
      {id:'IND1',t:'IND',a:'8,2',b:'11,2',v:0.01},
      {id:'C1',t:'C',a:'8,2',b:'8,6',v:0.0001},
      {id:'L1',t:'L',a:'11,2',b:'11,6',v:1000,loadMode:'R'},
      {id:'W1',t:'W',a:'11,6',b:'8,6',v:0},
      {id:'W2',t:'W',a:'8,6',b:'2,6',v:0}
    ],
    grounds:['2,6']
  }
};

/* ---------- Helpers ---------- */
function parseVal(s){
  const m=/^\s*(-?\d*\.?\d+(?:[eE][+-]?\d+)?)\s*([kKMmuµnp]?)\s*(?:V|A|W|F|H|Ω|V\/V|A\/A|V\/A|A\/V)?\s*$/.exec(s);
  if(!m)return null;
  return parseFloat(m[1])*({k:1e3,K:1e3,M:1e6,m:1e-3,u:1e-6,'µ':1e-6,n:1e-9,p:1e-12}[m[2]]||1);
}
function fmt(x,u){
  if(Math.abs(x)<1e-15)return '0 '+u;
  for(const [s,q] of [[1e6,'M'],[1e3,'k'],[1,''],[1e-3,'m'],[1e-6,'µ'],[1e-9,'n'],[1e-12,'p']])
    if(Math.abs(x)>=s*0.9995)return (+(x/s).toPrecision(4))+' '+q+u;
  return x.toExponential(2)+' '+u;
}
function nextId(t){
  const prefix=t==='S'?'SW':t;
  if(!count[t])count[t]=1;
  while(comps.some(c=>c.id===prefix+count[t]))count[t]++;
  return prefix+count[t]++;
}
function getAngleDeg(c){
  const [x1,y1]=c.a.split(',').map(Number);
  const [x2,y2]=c.b.split(',').map(Number);
  let deg=Math.round(Math.atan2(y2-y1,x2-x1)*1800/Math.PI)/10;
  return ((deg%360)+360)%360;
}
function dirName(deg){
  const r=Math.round(deg);
  return ({0:'→ 0° (Right)',90:'↓ 90° (Down)',180:'← 180° (Left)',270:'↑ 270° (Up)'}[r])||(deg+'°');
}
function getCompSpan(c){
  const [ax,ay]=c.a.split(',').map(Number);
  const [bx,by]=c.b.split(',').map(Number);
  return Math.max(1,Math.round(Math.hypot(bx-ax,by-ay)));
}
function rotateComp(c,steps=1){
  const [ax,ay]=c.a.split(',').map(Number);
  const [bx,by]=c.b.split(',').map(Number);
  const n=((steps%4)+4)%4;
  if(n===0)return true;

  const cx=(ax+bx)/2,cy=(ay+by)/2;
  const span=getCompSpan(c);
  const half=span/2;
  const curIdx=Math.round(getAngleDeg(c)/90)%4;
  const nextIdx=(curIdx+n)%4;
  const dirs=[[1,0],[0,1],[-1,0],[0,-1]];
  const [ux,uy]=dirs[nextIdx];

  const baseX=ux!==0?Math.floor(cx-ux*half+1e-9):Math.round(cx);
  const baseY=uy!==0?Math.floor(cy-uy*half+1e-9):Math.round(cy);
  const x1=baseX,y1=baseY;
  const x2=baseX+ux*span,y2=baseY+uy*span;

  if(x1<0||x1>=COLS||y1<0||y1>=ROWS||x2<0||x2>=COLS||y2<0||y2>=ROWS){
    infoMsg=`Cannot rotate ${c.id} to ${dirName(nextIdx*90)} without leaving the grid.`;
    return false;
  }

  c.a=ptKey(x1,y1);
  c.b=ptKey(x2,y2);
  infoMsg=`Rotated ${c.id} in place to ${dirName(getAngleDeg(c))}.`;
  return true;
}

function getControllableElements(excludeId){
  return comps.filter(c=>c.id!==excludeId&&['R','L','D','C','IND','V','I','DV','DI','S','W'].includes(c.t));
}
function ensureDepDefaults(c){
  if(c.t!=='DV'&&c.t!=='DI')return;
  if(!c.depMode)c.depMode=c.t==='DV'?'VCVS':'VCCS';
  const avail=getControllableElements(c.id);
  if(!c.ctrl||!avail.some(x=>x.id===c.ctrl)){
    c.ctrl=avail.length?avail[0].id:'';
  }
}

/* ---------- 2. Rendering ---------- */
function compSVG(c){
  const [x1,y1]=px(c.a),[x2,y2]=px(c.b);
  const mx=(x1+x2)/2,my=(y1+y2)/2,L=Math.hypot(x2-x1,y2-y1),ux=(x2-x1)/L,uy=(y2-y1)/L;
  const ang=Math.atan2(y2-y1,x2-x1)*180/Math.PI;
  const isSel=sel===c.id;
  let s=`<g class="${isSel?'sel':''}">`;

  if(c.t==='W'){
    s+=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  }else if(c.t==='R'){
    const style=c.sym||resStyle;
    if(style==='zigzag'){
      s+=`<g transform="translate(${mx} ${my}) rotate(${ang})">`+
         `<line x1="${-L/2}" y1="0" x2="-22" y2="0"/>`+
         `<polyline points="-22,0 -18.3,-7.5 -11,7.5 -3.7,-7.5 3.7,7.5 11,-7.5 18.3,7.5 22,0"/>`+
         `<line x1="22" y1="0" x2="${L/2}" y2="0"/></g>`;
    }else{
      s+=`<g transform="translate(${mx} ${my}) rotate(${ang})"><line x1="${-L/2}" x2="${L/2}"/><rect class="r" x="-22" y="-8" width="44" height="16" rx="2"/></g>`;
    }
  }else if(c.t==='C'){
    s+=`<g transform="translate(${mx} ${my}) rotate(${ang})">`+
       `<line x1="${-L/2}" y1="0" x2="-5" y2="0"/>`+
       `<line class="cap-plate" x1="-5" y1="-13" x2="-5" y2="13"/>`+
       `<line class="cap-plate" x1="5" y1="-13" x2="5" y2="13"/>`+
       `<line x1="5" y1="0" x2="${L/2}" y2="0"/></g>`;
  }else if(c.t==='IND'){
    s+=`<g transform="translate(${mx} ${my}) rotate(${ang})">`+
       `<line x1="${-L/2}" y1="0" x2="-24" y2="0"/>`+
       `<path class="ind-coil" d="M -24,0 A 6,8 0 0,1 -12,0 A 6,8 0 0,1 0,0 A 6,8 0 0,1 12,0 A 6,8 0 0,1 24,0"/>`+
       `<line x1="24" y1="0" x2="${L/2}" y2="0"/></g>`;
  }else if(c.t==='D'){
    s+=`<g transform="translate(${mx} ${my}) rotate(${ang})">`+
       `<line x1="${-L/2}" y1="0" x2="-11" y2="0"/>`+
       `<polygon class="diode-tri" points="-11,-10 11,0 -11,10"/>`+
       `<line class="diode-bar" x1="11" y1="-10" x2="11" y2="10"/>`+
       `<line x1="11" y1="0" x2="${L/2}" y2="0"/></g>`;
  }else if(c.t==='L'){
    s+=`<g transform="translate(${mx} ${my}) rotate(${ang})">`+
       `<line x1="${-L/2}" y1="0" x2="-22" y2="0"/>`+
       `<rect class="load-box" x="-22" y="-9" width="44" height="18" rx="3"/>`+
       `<line class="load-slash" x1="-15" y1="9" x2="-3" y2="-9"/>`+
       `<line class="load-slash" x1="-3" y1="9" x2="9" y2="-9"/>`+
       `<line class="load-slash" x1="9" y1="9" x2="21" y2="-9"/>`+
       `<line x1="22" y1="0" x2="${L/2}" y2="0"/></g>`;
  }else if(c.t==='S'){
    const lift=c.closed?0:-14;
    s+=`<g transform="translate(${mx} ${my}) rotate(${ang})">`+
       `<line x1="${-L/2}" y1="0" x2="-15" y2="0"/><line x1="15" y1="0" x2="${L/2}" y2="0"/>`+
       `<circle cx="-15" cy="0" r="3" style="fill:var(--ink)"/>`+
       `<circle cx="15" cy="0" r="3" style="fill:var(--ink)"/>`+
       `<line class="sw-arm" x1="-15" y1="0" x2="14" y2="${lift}"/></g>`;
  }else if(c.t==='I'){
    const dir=c.v<0?-1:1;
    s+=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`+
       `<g transform="translate(${mx} ${my}) rotate(${ang})">`+
       `<circle class="body" cx="0" cy="0" r="15"/>`+
       `<line class="i-shaft" x1="${-9*dir}" y1="0" x2="${5*dir}" y2="0"/>`+
       `<polygon class="i-arrow" points="${10*dir},0 ${3*dir},-4 ${3*dir},4"/>`+
       `</g>`;
  }else if(c.t==='DV'){
    s+=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`+
       `<polygon class="body dep-body" points="${mx},${my-17} ${mx+17},${my} ${mx},${my+17} ${mx-17},${my}"/>`+
       `<text class="pol dep-pol" x="${mx-ux*6.8}" y="${my-uy*6.8}">+</text>`+
       `<text class="pol dep-pol" x="${mx+ux*6.8}" y="${my+uy*6.8}">−</text>`;
  }else if(c.t==='DI'){
    const dir=c.v<0?-1:1;
    s+=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`+
       `<polygon class="body dep-body" points="${mx},${my-17} ${mx+17},${my} ${mx},${my+17} ${mx-17},${my}"/>`+
       `<g transform="translate(${mx} ${my}) rotate(${ang})">`+
       `<line class="di-shaft" x1="${-8*dir}" y1="0" x2="${4*dir}" y2="0"/>`+
       `<polygon class="di-arrow" points="${9*dir},0 ${2*dir},-3.5 ${2*dir},3.5"/>`+
       `</g>`;
  }else{
    s+=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/><circle class="body" cx="${mx}" cy="${my}" r="15"/>`+
       `<text class="pol" x="${mx-ux*6.5}" y="${my-uy*6.5}">+</text><text class="pol" x="${mx+ux*6.5}" y="${my+uy*6.5}">−</text>`;
  }

  // Labels (keep upright regardless of 0/90/180/270 orientation)
  if(c.t!=='W'){
    const isVert=Math.abs(uy)>Math.abs(ux);
    const nx=isVert?1:0,ny=isVert?0:-1;
    const isShape=c.t==='V'||c.t==='I'||c.t==='DV'||c.t==='DI';
    const pad=isVert?(isShape?23:26):(isShape?25:20);
    const lx=mx+nx*pad,ly=my+ny*pad;
    const anchor=isVert?'start':'middle';
    let valTxt='';
    let cls='lbl';

    if(c.t==='S'){
      valTxt=c.closed?'CLOSED':'OPEN';
      cls='sw-badge';
    }else if(c.t==='DV'||c.t==='DI'){
      ensureDepDefaults(c);
      const gainUnit=c.depMode==='VCVS'?'V/V':c.depMode==='CCVS'?'V/A':c.depMode==='VCCS'?'A/V':'A/A';
      valTxt=`${c.v}${gainUnit}·${c.ctrl||'?'}`;
      cls='lbl dep-lbl';
    }else if(c.t==='L'){
      const isPwr=c.loadMode==='P';
      valTxt=fmt(c.v,isPwr?'W':'Ω');
      cls='lbl load-lbl';
    }else if(c.t==='D'){
      valTxt=`Vf=${fmt(c.v,'V')}`;
      cls='lbl diode-lbl';
    }else if(c.t==='C'){
      valTxt=fmt(c.v,'F');
      cls='lbl cap-lbl';
    }else if(c.t==='IND'){
      valTxt=fmt(c.v,'H');
      cls='lbl ind-lbl';
    }else{
      const unit=c.t==='R'?'Ω':c.t==='I'?'A':'V';
      valTxt=fmt(c.v,unit);
    }
    s+=`<text class="${cls}" x="${lx}" y="${ly}" style="text-anchor:${anchor}">${esc(c.id)} · ${valTxt}</text>`;
  }

  // Live branch current & animated yellow dots + directional chevrons
  const br=running&&result&&result.branches.find(b=>b.id===c.id);
  if(br&&Math.abs(br.i)>1e-12){
    const fwd=(typeof br.dirAtoB==='number')?br.dirAtoB>0:((c.t==='V'||c.t==='DV'?-br.i:br.i)>0);
    const [sx,sy,ex,ey]=fwd?[x1,y1,x2,y2]:[x2,y2,x1,y1];
    const mag=Math.abs(br.i);
    const baseDur=Math.min(5.2,Math.max(0.45,0.005/mag));
    const dur=Math.max(0.14,baseDur/flowSpeed);
    const rad=Math.min(5.2,Math.max(2.9,3.3+Math.log10(mag*1000+1)*1.1));

    const fAng=Math.atan2(ey-sy,ex-sx)*180/Math.PI;
    const chevOffsets=c.t==='W'?[0.28,0.72]:[0.18,0.82];
    chevOffsets.forEach(t=>{
      if(L*Math.min(t,1-t)<14)return;
      const cx=sx+(ex-sx)*t,cy=sy+(ey-sy)*t;
      s+=`<polyline class="flow-chevron" points="-3.5,-4 2.5,0 -3.5,4" transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${fAng.toFixed(1)})"/>`;
    });

    const dotCount=Math.max(3,Math.min(6,Math.round(L/38)));
    for(let k=0;k<dotCount;k++){
      s+=`<circle class="flow" r="${rad.toFixed(1)}" cx="0" cy="0"><animateMotion dur="${dur.toFixed(2)}s" begin="${(-k*dur/dotCount).toFixed(2)}s" repeatCount="indefinite" path="M${sx} ${sy}L${ex} ${ey}"/></circle>`;
    }
    if(c.t!=='W'){
      const isVert=Math.abs(uy)>Math.abs(ux);
      const nx=isVert?-1:0,ny=isVert?0:1;
      const pad=isVert?22:20;
      const anchor=isVert?'end':'middle';
      const liveTxt=(c.t==='I'||c.t==='DI')?fmt(Math.abs(br.dv),'V'):c.t==='L'?`${fmt(mag,'A')} (${fmt(Math.abs(br.dv*br.i),'W')})`:fmt(mag,'A');
      s+=`<text class="live-i" x="${mx+nx*pad}" y="${my+ny*pad}" style="text-anchor:${anchor}">${liveTxt}</text>`;
    }
  }else if(br&&c.t==='D'&&!br.conducting){
    const isVert=Math.abs(uy)>Math.abs(ux);
    const nx=isVert?-1:0,ny=isVert?0:1;
    const pad=isVert?22:20;
    const anchor=isVert?'end':'middle';
    s+=`<text class="live-i" x="${mx+nx*pad}" y="${my+ny*pad}" style="text-anchor:${anchor}">OFF (${fmt(br.dv,'V')})</text>`;
  }else if(br&&c.t==='C'){
    const isVert=Math.abs(uy)>Math.abs(ux);
    const nx=isVert?-1:0,ny=isVert?0:1;
    const pad=isVert?22:20;
    const anchor=isVert?'end':'middle';
    s+=`<text class="live-i" x="${mx+nx*pad}" y="${my+ny*pad}" style="text-anchor:${anchor}">Vc=${fmt(Math.abs(br.dv),'V')}</text>`;
  }

  let handles='';
  if(isSel&&tool==='sel'){
    handles=`<circle class="ep-handle" data-ep="a" data-id="${esc(c.id)}" cx="${x1}" cy="${y1}" r="5"/>`+
            `<circle class="ep-handle" data-ep="b" data-id="${esc(c.id)}" cx="${x2}" cy="${y2}" r="5"/>`;
  }

  return s+`<line class="hit" data-id="${esc(c.id)}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>${handles}</g>`;
}

function draw(){
  let s='';
  const snapDots=new Set();
  if(drag){
    if(drag.type==='comp'){
      const c=comps.find(x=>x.id===drag.id);
      if(c){snapDots.add(c.a);snapDots.add(c.b);}
    }else if(drag.type==='ground'){
      snapDots.add(drag.pt);
    }
  }

  for(let i=0;i<COLS;i++)for(let j=0;j<ROWS;j++){
    const p=i+','+j,[x,y]=px(p);
    const isSnap=snapDots.has(p);
    const r=p===pending?6:isSnap?5.2:2.3;
    s+=`<circle class="dot${isSnap?' snap-hi':''}" cx="${x}" cy="${y}" r="${r}" ${p===pending?'style="fill:var(--acc)"':''}/>`+
       `<circle class="pth" data-p="${p}" cx="${x}" cy="${y}" r="13"/>`;
  }

  comps.forEach(c=>s+=compSVG(c));
  grounds.forEach(p=>{const [x,y]=px(p);
    s+=`<g><line x1="${x}" y1="${y}" x2="${x}" y2="${y+10}"/><line x1="${x-12}" y1="${y+10}" x2="${x+12}" y2="${y+10}"/>`+
       `<line x1="${x-8}" y1="${y+15}" x2="${x+8}" y2="${y+15}"/><line x1="${x-4}" y1="${y+20}" x2="${x+4}" y2="${y+20}"/>`+
       `<rect class="gh" data-g="${p}" x="${x-14}" y="${y}" width="28" height="24"/></g>`});

  if(running&&result&&!drag){
    result.nodes.forEach(n=>{
      const [x,y]=px(n.pt);
      s+=`<text class="nv" x="${x+4}" y="${y-15}">${n.name}: ${fmt(n.v,'V')}</text>`;
    });
  }

  const svg=$('svg');
  svg.innerHTML=s;
  const modeCls=['V','I','DV','DI','R','C','IND','D','L','W','S','G'].includes(tool)?'place':'edit';
  svg.setAttribute('class',modeCls+(drag?' dragging':''));
  document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('on',b.dataset.tool===tool));

  const isSrcActive=['V','I','DV','DI'].includes(tool);
  const srcNames={V:'Voltage (V)',I:'Current (I)',DV:'Dep. V',DI:'Dep. I'};
  $('src-group').classList.toggle('active',isSrcActive);
  $('src-btn').classList.toggle('on',isSrcActive);
  $('src-btn').textContent=`Source: ${srcNames[srcType]||'V'}`;
  $('src-menu').classList.toggle('open',srcMenuOpen);
  document.querySelectorAll('[data-src-choice]').forEach(btn=>{
    btn.classList.toggle('active-opt',btn.dataset.srcChoice===srcType);
  });

  $('res-group').classList.toggle('active',tool==='R');
  $('res-style').value=resStyle;
  $('undo').disabled=undoStack.length===0;
  const selObj=comps.find(x=>x.id===sel);
  $('rot').disabled=!selObj;

  const runBtn=$('run');
  runBtn.textContent=running?'■ Stop Live':'▶ Run';
  runBtn.classList.toggle('running',running);
  $('flow-badge').classList.toggle('show',running);
  $('flow-badge').textContent=`● Conventional Current (+ → −) · ${flowSpeed}×`;

  $('speed-ctrl').classList.toggle('visible',running);
  $('flow-speed').value=String(flowSpeed);

  const sdot=$('sdot');
  sdot.className='status-dot'+(errMsg?' bad':running?' live':'');

  const hint={
    sel:running?'Live mode: adjust ⚡ Speed in toolbar, drag parts, or click any switch to flip it.':'Drag any component (or its blue endpoint handles) to snap onto grid dots, click a switch to flip, or press R to rotate.',
    V:'Click two grid points to place an Independent DC Voltage Source (1st click = + terminal).',
    I:'Click two grid points to place an Independent DC Current Source (arrow points from 1st click to 2nd click).',
    DV:'Click two grid points to place a Dependent Voltage Source (VCVS / CCVS, 1st click = + terminal).',
    DI:'Click two grid points to place a Dependent Current Source (VCCS / CCCS, arrow from 1st to 2nd click).',
    R:`Click two grid points to place a ${resStyle==='zigzag'?'Zigzag (IEEE)':'Box (IEC)'} resistor.`,
    C:'Click two grid points to place a Capacitor (open circuit in DC steady-state; stores E = ½CV²).',
    IND:'Click two grid points to place an Inductor (0 V short in DC steady-state; stores E = ½LI²).',
    D:'Click two grid points to place a Diode (1st click = Anode +, 2nd click = Cathode −).',
    L:'Click two grid points to place an Electrical Load (Resistive Ω or Constant Power W).',
    W:'Click two grid points to place an ideal wire.',
    S:'Click two grid points to place an SPST switch.',
    G:'Click any grid point to toggle a ground node.',
    del:'Click a component or ground symbol to delete it.'
  }[tool];
  $('status').textContent=errMsg||infoMsg||hint;

  // Properties panel
  const pEl=$('props');
  if(!selObj){
    pEl.innerHTML='<h2>Properties</h2><p class="mut">Select any component on the grid to rename, rotate across all 4 directions (0° / 90° / 180° / 270°), configure sources, diodes, capacitors, inductors, or loads, or set values (<code>4.7k</code>, <code>100u</code>, <code>10m</code>).</p>';
  }else{
    const deg=getAngleDeg(selObj);
    const rotControls=`<div class="prop-grid" style="margin-top:10px">`+
      `<button class="btn-sm" id="prop-rot-ccw" title="Rotate 90° Counter-Clockwise">↺ -90°</button>`+
      `<button class="btn-sm" id="prop-rot" title="Rotate 90° Clockwise">↻ +90°</button>`+
      `<button class="btn-sm" id="prop-rot-180" title="Flip 180°">⇄ 180°</button>`+
      `<span class="mut" style="font-size:12px">Angle: <strong>${dirName(deg)}</strong></span></div>`;

    if(selObj.t==='W'){
      pEl.innerHTML=`<h2 class="part-title">${esc(selObj.id)} <span style="font-size:12px;color:var(--mut);font-weight:400">(Ideal Wire)</span></h2>`+
        `<div class="prop-grid"><label>Name<br><input id="cname" maxlength="12" value="${esc(selObj.id)}"></label></div>`+rotControls;
    }else if(selObj.t==='S'){
      pEl.innerHTML=`<h2 class="part-title">${esc(selObj.id)} <span style="font-size:12px;color:var(--mut);font-weight:400">(SPST Switch)</span></h2>`+
        `<div class="prop-grid"><label>Name<br><input id="cname" maxlength="12" value="${esc(selObj.id)}"></label>`+
        `<button class="btn-sm" id="prop-tog">${selObj.closed?'Open Switch':'Close Switch'}</button></div>`+rotControls;
    }else if(selObj.t==='DV'||selObj.t==='DI'){
      ensureDepDefaults(selObj);
      const isDV=selObj.t==='DV';
      const typeLabel=isDV?'Dependent Voltage Source':'Dependent Current Source';
      const gainUnit=selObj.depMode==='VCVS'?'V/V':selObj.depMode==='CCVS'?'V/A':selObj.depMode==='VCCS'?'A/V':'A/A';
      const avail=getControllableElements(selObj.id);
      const ctrlOptions=avail.length
        ?avail.map(x=>`<option value="${esc(x.id)}"${x.id===selObj.ctrl?' selected':''}>${esc(x.id)} (${x.t})</option>`).join('')
        :'<option value="">-- Place another part --</option>';
      const modeOptions=isDV
        ?`<option value="VCVS"${selObj.depMode==='VCVS'?' selected':''}>VCVS (Voltage-Controlled)</option><option value="CCVS"${selObj.depMode==='CCVS'?' selected':''}>CCVS (Current-Controlled)</option>`
        :`<option value="VCCS"${selObj.depMode==='VCCS'?' selected':''}>VCCS (Voltage-Controlled)</option><option value="CCCS"${selObj.depMode==='CCCS'?' selected':''}>CCCS (Current-Controlled)</option>`;
      pEl.innerHTML=`<h2 class="part-title">${esc(selObj.id)} <span style="font-size:12px;color:var(--mut);font-weight:400">(${typeLabel})</span></h2>`+
        `<div class="prop-grid">`+
        `<label>Name<br><input id="cname" maxlength="12" value="${esc(selObj.id)}" style="width:6.2em"></label>`+
        `<label>Control Type<br><select id="prop-dep-mode" style="margin-top:5px;padding:6px 10px">${modeOptions}</select></label>`+
        `<label>Controlling Part<br><select id="prop-dep-ctrl" style="margin-top:5px;padding:6px 10px">${ctrlOptions}</select></label>`+
        `<label>Gain (${gainUnit})<br><input id="val" value="${selObj.v}" style="width:6.5em"></label>`+
        `</div>`+rotControls;
    }else if(selObj.t==='L'){
      const isPwr=selObj.loadMode==='P';
      const valLabel=isPwr?'Rated Power (W)':'Load Resistance (Ω)';
      pEl.innerHTML=`<h2 class="part-title">${esc(selObj.id)} <span style="font-size:12px;color:var(--mut);font-weight:400">(Electrical Load)</span></h2>`+
        `<div class="prop-grid"><label>Name<br><input id="cname" maxlength="12" value="${esc(selObj.id)}"></label>`+
        `<label>${valLabel}<br><input id="val" value="${selObj.v}"></label>`+
        `<label>Load Model<br><select id="prop-load-mode" style="margin-top:5px;padding:6px 10px">`+
        `<option value="R"${!isPwr?' selected':''}>Resistive Load (Ω)</option>`+
        `<option value="P"${isPwr?' selected':''}>Constant Power (W)</option>`+
        `</select></label></div>`+rotControls;
    }else if(selObj.t==='D'){
      const br=running&&result&&result.branches.find(b=>b.id===selObj.id);
      const stateBadge=br?(br.conducting?`<span class="summary-pill" style="color:var(--ok);border-color:rgba(52,211,153,0.4)">ON · Forward Biased (${fmt(Math.abs(br.i),'A')})</span>`:`<span class="summary-pill" style="color:var(--err);border-color:rgba(251,113,133,0.4)">OFF · Reverse Biased</span>`):'';
      pEl.innerHTML=`<h2 class="part-title">${esc(selObj.id)} <span style="font-size:12px;color:var(--mut);font-weight:400">(Rectifier Diode)</span> ${stateBadge}</h2>`+
        `<div class="prop-grid"><label>Name<br><input id="cname" maxlength="12" value="${esc(selObj.id)}"></label>`+
        `<label>Forward Drop Vf (V)<br><input id="val" value="${selObj.v}"></label>`+
        `<button class="btn-sm" id="prop-flip-diode" title="Swap Anode (+) and Cathode (−)">⇄ Flip Anode/Cathode</button></div>`+rotControls;
    }else if(selObj.t==='C'){
      const br=running&&result&&result.branches.find(b=>b.id===selObj.id);
      const energy=br?(0.5*selObj.v*br.dv*br.dv):0;
      const statusTxt=br?`<p class="mut" style="margin-top:8px;font-size:12px">DC Steady-State: <strong>Open Circuit (0 A)</strong> &nbsp;|&nbsp; V<sub>C</sub> = <strong>${fmt(Math.abs(br.dv),'V')}</strong> &nbsp;|&nbsp; Stored Energy E = <strong>${fmt(energy,'J')}</strong></p>`:'';
      pEl.innerHTML=`<h2 class="part-title">${esc(selObj.id)} <span style="font-size:12px;color:var(--mut);font-weight:400">(Capacitor)</span></h2>`+
        `<div class="prop-grid"><label>Name<br><input id="cname" maxlength="12" value="${esc(selObj.id)}"></label>`+
        `<label>Capacitance (F)<br><input id="val" value="${selObj.v}"></label></div>${statusTxt}`+rotControls;
    }else if(selObj.t==='IND'){
      const br=running&&result&&result.branches.find(b=>b.id===selObj.id);
      const energy=br?(0.5*selObj.v*br.i*br.i):0;
      const statusTxt=br?`<p class="mut" style="margin-top:8px;font-size:12px">DC Steady-State: <strong>Short Circuit (0 V)</strong> &nbsp;|&nbsp; I<sub>L</sub> = <strong>${fmt(Math.abs(br.i),'A')}</strong> &nbsp;|&nbsp; Stored Energy E = <strong>${fmt(energy,'J')}</strong></p>`:'';
      pEl.innerHTML=`<h2 class="part-title">${esc(selObj.id)} <span style="font-size:12px;color:var(--mut);font-weight:400">(Inductor)</span></h2>`+
        `<div class="prop-grid"><label>Name<br><input id="cname" maxlength="12" value="${esc(selObj.id)}"></label>`+
        `<label>Inductance (H)<br><input id="val" value="${selObj.v}"></label></div>${statusTxt}`+rotControls;
    }else{
      const typeLabel=selObj.t==='V'?'Independent Voltage Source':selObj.t==='I'?'Independent Current Source':'Resistor';
      const valLabel=selObj.t==='V'?'Voltage (V)':selObj.t==='I'?'Current (A)':'Resistance (Ω)';
      const activeSym=selObj.sym||resStyle;
      const extraField=selObj.t==='R'
        ?`<label>Symbol Style<br><select id="prop-res-sym" style="margin-top:5px;padding:6px 10px">`+
          `<option value="box"${activeSym==='box'?' selected':''}>▭ Box (IEC)</option>`+
          `<option value="zigzag"${activeSym==='zigzag'?' selected':''}>⌇ Zigzag (IEEE)</option>`+
          `</select></label>`
        :(selObj.t==='V'||selObj.t==='I')
          ?`<label>Source Type<br><select id="prop-src-type" style="margin-top:5px;padding:6px 10px">`+
            `<option value="V"${selObj.t==='V'?' selected':''}>⚡ Voltage (V)</option>`+
            `<option value="I"${selObj.t==='I'?' selected':''}>➔ Current (I)</option>`+
            `</select></label>`
          :'';
      pEl.innerHTML=`<h2 class="part-title">${esc(selObj.id)} <span style="font-size:12px;color:var(--mut);font-weight:400">(${typeLabel})</span></h2>`+
        `<div class="prop-grid"><label>Name<br><input id="cname" maxlength="12" value="${esc(selObj.id)}"></label>`+
        `<label>${valLabel}<br><input id="val" value="${selObj.v}"></label>${extraField}</div>`+rotControls;
    }
  }

  renderResults();
}

function renderResults(){
  const out=$('out'),pwr=$('pwr-card');
  if(!running){
    out.innerHTML='<h2>Node Voltages &amp; Currents</h2><p class="mut">Press <strong>Run</strong> to solve. Click any switch while running to flip it live.</p>';
    pwr.innerHTML='<h2>Power Balance Table</h2><p class="mut">Run the simulation to inspect power delivered vs. dissipated (P = V·I).</p>';
    return;
  }
  if(errMsg||!result){
    out.innerHTML='<h2>Solver Error</h2><p class="err">'+esc(errMsg)+'</p>';
    pwr.innerHTML='<h2>Power Balance Table</h2><p class="mut">Fix the circuit error above to calculate power.</p>';
    return;
  }
  out.innerHTML='<h2>Node Voltages &amp; Currents</h2>'+
    '<table><tr><th>Node</th><th>Voltage</th></tr>'+
    result.nodes.map(n=>`<tr><td>${n.name}</td><td class="num">${fmt(n.v,'V')}</td></tr>`).join('')+
    '</table><table style="margin-top:12px"><tr><th>Part</th><th>Flow / State</th><th>Current</th></tr>'+
    result.branches.filter(b=>b.t!=='W').map(b=>{
      const flowTxt=b.t==='C'?'Open (DC)':(b.t==='D'&&!b.conducting)?'Reverse (OFF)':`${b.from} → ${b.to}`;
      return `<tr><td>${esc(b.id)}</td><td>${flowTxt}</td><td class="num">${fmt(Math.abs(b.i),'A')}</td></tr>`;
    }).join('')+
    '</table>';

  let pSup=0,pAbs=0;
  const rows=result.branches.filter(b=>['V','I','DV','DI','R','L','D'].includes(b.t)).map(b=>{
    const p=b.dv*b.i;
    if(p>=0)pAbs+=p;else pSup+=-p;
    const role=p<-1e-12?'Delivered':(p>1e-12?'Dissipated':'Idle');
    return `<tr><td>${esc(b.id)}</td><td>${role}</td><td class="${p<0?'neg':'pwr'}">${fmt(Math.abs(p),'W')}</td></tr>`;
  }).join('');

  pwr.innerHTML=`<h2>Power Balance <span class="summary-pill">Total: ${fmt(pAbs,'W')}</span></h2>`+
    `<table><tr><th>Component</th><th>State</th><th>Power</th></tr>${rows}</table>`+
    `<p class="mut" style="margin-top:8px;font-size:12px">Delivered: <strong>${fmt(pSup,'W')}</strong> &nbsp;|&nbsp; Dissipated: <strong>${fmt(pAbs,'W')}</strong></p>`;
}

/* ---------- 3. Solver (Modified Nodal Analysis with Iterative Diode & Constant Power Load) ---------- */
function solve(){
  const par=new Map();
  const find=k=>{if(!par.has(k))par.set(k,k);let r=k;while(par.get(r)!==r)r=par.get(r);par.set(k,r);return r};
  const uni=(a,b)=>par.set(find(a),find(b));

  comps.forEach(c=>{
    find(c.a);find(c.b);
    if(c.t==='W'||(c.t==='S'&&c.closed))uni(c.a,c.b);
  });

  if(!grounds.size)throw 'Missing ground: select the Ground tool and click a node to set 0 V.';
  const gs=[...grounds];
  gs.forEach(g=>uni(g,gs[0]));
  const gr=find(gs[0]);

  const activeParts=comps.filter(c=>['R','L','C','IND','D','V','I','DV','DI'].includes(c.t));
  if(!activeParts.length)throw 'Empty circuit: place at least one source and a passive/load component.';
  if(!activeParts.some(c=>find(c.a)===gr||find(c.b)===gr)){
    throw 'Missing ground connection: none of your circuit parts connect to Ground.';
  }

  // Validate dependent sources & determine which elements need explicit branch current unknowns
  const depParts=activeParts.filter(c=>c.t==='DV'||c.t==='DI');
  const currentSensedIds=new Set();
  depParts.forEach(c=>{
    ensureDepDefaults(c);
    const ctrlComp=comps.find(x=>x.id===c.ctrl);
    if(!ctrlComp)throw `Dependent source ${c.id}: controlling element "${c.ctrl||'none'}" not found in circuit.`;
    if(ctrlComp.id===c.id)throw `Dependent source ${c.id} cannot control itself.`;
    if((c.depMode==='CCVS'||c.depMode==='CCCS')&&activeParts.some(x=>x.id===ctrlComp.id)){
      currentSensedIds.add(ctrlComp.id);
    }
  });

  const idx=new Map(),reps=[];
  activeParts.forEach(c=>[c.a,c.b].forEach(k=>{
    const r=find(k);
    if(r!==gr&&!idx.has(r)){idx.set(r,idx.size);reps.push(k)}
  }));

  const deg=new Map();
  activeParts.forEach(c=>{
    const ra=find(c.a),rb=find(c.b);
    if(ra===rb&&(c.t==='V'||c.t==='DV'||c.t==='IND'))throw `Shorted branch (${c.id}): both terminals of ${c.id} are connected together.`;
    deg.set(ra,(deg.get(ra)||0)+1);
    deg.set(rb,(deg.get(rb)||0)+1);
  });
  for(const [r,d] of deg.entries()){
    if(d<2){
      const pt=r===gr?gs[0]:reps[idx.get(r)];
      const nName=r===gr?'GND':'N'+(idx.get(r)+1);
      throw `Floating node or open-circuited branch at ${nName} (${pt}): complete the closed loop.`;
    }
  }

  const diodes=activeParts.filter(c=>c.t==='D');
  const diodeState=new Map(diodes.map(d=>[d.id,true]));
  const effLoadG=new Map();
  activeParts.filter(c=>c.t==='L').forEach(c=>{
    effLoadG.set(c.id,c.loadMode==='P'?(Math.max(1e-6,Math.abs(c.v))/100):(1/c.v));
  });

  const maxOuter=Math.max(1,diodes.length*6+1);
  let lastX=null,branchParts=null,n=idx.size;

  for(let iter=0;iter<maxOuter;iter++){
    // Elements requiring explicit branch current variables in MNA: V, DV, IND, conducting Diodes, and current-sensed R/L
    branchParts=activeParts.filter(c=>
      c.t==='V'||c.t==='DV'||c.t==='IND'||
      (c.t==='D'&&diodeState.get(c.id))||
      (currentSensedIds.has(c.id)&&(c.t==='R'||c.t==='L'))
    );
    const N=n+branchParts.length;
    const bIdx=id=>n+branchParts.findIndex(q=>q.id===id);
    const ix=k=>{const r=find(k);return r===gr?-1:idx.get(r)};

    const hasConstPwrLoad=activeParts.some(c=>c.t==='L'&&c.loadMode==='P');
    const innerSteps=hasConstPwrLoad?18:1;

    for(let step=0;step<innerSteps;step++){
      const A=Array.from({length:N},()=>new Array(N).fill(0));
      const z=new Array(N).fill(0);

      activeParts.forEach(c=>{
        const i=ix(c.a),j=ix(c.b);
        if(c.t==='R'){
          if(currentSensedIds.has(c.id)){
            const k=bIdx(c.id);
            if(i>=0){A[i][k]+=1;A[k][i]+=1}
            if(j>=0){A[j][k]-=1;A[k][j]-=1}
            A[k][k]-=c.v;
          }else{
            const g=1/c.v;
            if(i>=0)A[i][i]+=g;
            if(j>=0)A[j][j]+=g;
            if(i>=0&&j>=0){A[i][j]-=g;A[j][i]-=g}
          }
        }else if(c.t==='L'){
          const g=effLoadG.get(c.id);
          if(currentSensedIds.has(c.id)){
            const k=bIdx(c.id);
            if(i>=0){A[i][k]+=1;A[k][i]+=1}
            if(j>=0){A[j][k]-=1;A[k][j]-=1}
            A[k][k]-=(1/g);
          }else{
            if(i>=0)A[i][i]+=g;
            if(j>=0)A[j][j]+=g;
            if(i>=0&&j>=0){A[i][j]-=g;A[j][i]-=g}
          }
        }else if(c.t==='C'){
          // Open circuit in DC steady-state (G = 0)
        }else if(c.t==='IND'){
          // Ideal short circuit (0 V drop) in DC steady-state
          const k=bIdx(c.id);
          if(i>=0){A[i][k]+=1;A[k][i]+=1}
          if(j>=0){A[j][k]-=1;A[k][j]-=1}
          z[k]=0;
        }else if(c.t==='D'){
          if(diodeState.get(c.id)){
            const k=bIdx(c.id);
            if(i>=0){A[i][k]+=1;A[k][i]+=1}
            if(j>=0){A[j][k]-=1;A[k][j]-=1}
            z[k]=c.v;
          }else{
            // Reverse-biased diode: tiny leakage conductance for numerical stability
            const gLeak=1e-12;
            if(i>=0)A[i][i]+=gLeak;
            if(j>=0)A[j][j]+=gLeak;
            if(i>=0&&j>=0){A[i][j]-=gLeak;A[j][i]-=gLeak}
          }
        }else if(c.t==='I'){
          if(i>=0)z[i]-=c.v;
          if(j>=0)z[j]+=c.v;
        }else if(c.t==='V'){
          const k=bIdx(c.id);
          if(i>=0){A[i][k]+=1;A[k][i]+=1}
          if(j>=0){A[j][k]-=1;A[k][j]-=1}
          z[k]=c.v;
        }else if(c.t==='DV'){
          const k=bIdx(c.id);
          if(i>=0){A[i][k]+=1;A[k][i]+=1}
          if(j>=0){A[j][k]-=1;A[k][j]-=1}
          const ctrl=comps.find(x=>x.id===c.ctrl);
          const gain=c.v;
          if(c.depMode==='VCVS'){
            const ca=ix(ctrl.a),cb=ix(ctrl.b);
            if(ca>=0)A[k][ca]-=gain;
            if(cb>=0)A[k][cb]+=gain;
          }else if(activeParts.some(x=>x.id===ctrl.id)){
            const kc=bIdx(ctrl.id);
            A[k][kc]-=gain;
          }
        }else if(c.t==='DI'){
          const ctrl=comps.find(x=>x.id===c.ctrl);
          const gain=c.v;
          if(c.depMode==='VCCS'){
            const ca=ix(ctrl.a),cb=ix(ctrl.b);
            if(i>=0&&ca>=0)A[i][ca]+=gain;
            if(i>=0&&cb>=0)A[i][cb]-=gain;
            if(j>=0&&ca>=0)A[j][ca]-=gain;
            if(j>=0&&cb>=0)A[j][cb]+=gain;
          }else if(activeParts.some(x=>x.id===ctrl.id)){
            const kc=bIdx(ctrl.id);
            if(i>=0)A[i][kc]+=gain;
            if(j>=0)A[j][kc]-=gain;
          }
        }
      });

      for(let c=0;c<N;c++){
        let p=c;
        for(let r=c+1;r<N;r++)if(Math.abs(A[r][c])>Math.abs(A[p][c]))p=r;
        if(Math.abs(A[p][c])<1e-12){
          throw 'Singular matrix: check for open-circuited current sources, parallel voltage sources in a shorted loop, or an isolated sub-circuit.';
        }
        [A[c],A[p]]=[A[p],A[c]];
        [z[c],z[p]]=[z[p],z[c]];
        for(let r=c+1;r<N;r++){
          const f=A[r][c]/A[c][c];
          if(f){for(let k=c;k<N;k++)A[r][k]-=f*A[c][k];z[r]-=f*z[c]}
        }
      }

      const x=new Array(N);
      for(let r=N-1;r>=0;r--){
        let s=z[r];
        for(let k=r+1;k<N;k++)s-=A[r][k]*x[k];
        x[r]=s/A[r][r];
      }
      lastX=x;

      if(hasConstPwrLoad){
        let maxDelta=0;
        activeParts.filter(c=>c.t==='L'&&c.loadMode==='P').forEach(c=>{
          const va=ix(c.a)<0?0:x[ix(c.a)],vb=ix(c.b)<0?0:x[ix(c.b)];
          const dv=Math.max(0.05,Math.abs(va-vb));
          const targetG=Math.min(1e4,Math.max(1e-7,Math.abs(c.v)/(dv*dv)));
          const prevG=effLoadG.get(c.id);
          const nextG=0.5*prevG+0.5*targetG;
          maxDelta=Math.max(maxDelta,Math.abs(nextG-prevG)/(prevG+1e-12));
          effLoadG.set(c.id,nextG);
        });
        if(maxDelta<1e-7)break;
      }
    }

    // Verify Diode Piece-Wise Linear (PWL) conduction states
    let diodeChanged=false;
    for(const d of diodes){
      const va=ix(d.a)<0?0:lastX[ix(d.a)],vb=ix(d.b)<0?0:lastX[ix(d.b)];
      if(diodeState.get(d.id)){
        const idCur=lastX[bIdx(d.id)];
        if(idCur<-1e-9){
          diodeState.set(d.id,false);
          diodeChanged=true;
        }
      }else{
        if((va-vb)>d.v+1e-6){
          diodeState.set(d.id,true);
          diodeChanged=true;
        }
      }
    }
    if(!diodeChanged)break;
  }

  const x=lastX;
  const ix=k=>{const r=find(k);return r===gr?-1:idx.get(r)};
  const bIdx=id=>n+branchParts.findIndex(q=>q.id===id);
  const volt=k=>{const i=ix(k);return i<0?0:x[i]};
  const nodes=[{name:'GND',v:0,pt:gs[0]},...reps.map((k,i)=>({name:'N'+(i+1),v:x[i],pt:k}))];
  const nName=k=>{const i=ix(k);return i<0?'GND':'N'+(i+1)};

  const getBranchCurrentAtoB=c=>{
    if(c.t==='R')return (volt(c.a)-volt(c.b))/c.v;
    if(c.t==='L')return (volt(c.a)-volt(c.b))*effLoadG.get(c.id);
    if(c.t==='C')return 0;
    if(c.t==='I')return c.v;
    if(['V','DV','IND'].includes(c.t))return x[bIdx(c.id)];
    if(c.t==='D')return diodeState.get(c.id)?x[bIdx(c.id)]:0;
    if(c.t==='W'||(c.t==='S'&&c.closed))return inferIdealBranchCurrent(c,comps,getBranchCurrentAtoB);
    if(c.t==='S'&&!c.closed)return 0;
    if(c.t==='DI'){
      const ctrl=comps.find(q=>q.id===c.ctrl);
      const ctrlSig=(c.depMode==='VCCS')?(volt(ctrl.a)-volt(ctrl.b)):getBranchCurrentAtoB(ctrl);
      return c.v*ctrlSig;
    }
    return 0;
  };

  const branches=comps.map(c=>{
    if(c.t==='R'){
      const i=getBranchCurrentAtoB(c);
      const dirAtoB=i>=0?1:-1;
      return {id:c.id,t:'R',from:i>=0?nName(c.a):nName(c.b),to:i>=0?nName(c.b):nName(c.a),i,dirAtoB,dv:volt(c.a)-volt(c.b)};
    }
    if(c.t==='L'){
      const i=getBranchCurrentAtoB(c);
      const dirAtoB=i>=0?1:-1;
      return {id:c.id,t:'L',from:i>=0?nName(c.a):nName(c.b),to:i>=0?nName(c.b):nName(c.a),i,dirAtoB,dv:volt(c.a)-volt(c.b)};
    }
    if(c.t==='C'){
      return {id:c.id,t:'C',from:nName(c.a),to:nName(c.b),i:0,dirAtoB:0,dv:volt(c.a)-volt(c.b)};
    }
    if(c.t==='IND'){
      const i=getBranchCurrentAtoB(c);
      const dirAtoB=i>=0?1:-1;
      return {id:c.id,t:'IND',from:i>=0?nName(c.a):nName(c.b),to:i>=0?nName(c.b):nName(c.a),i,dirAtoB,dv:0};
    }
    if(c.t==='D'){
      const conducting=diodeState.get(c.id);
      const i=conducting?getBranchCurrentAtoB(c):0;
      const dirAtoB=i>=0?1:-1;
      return {id:c.id,t:'D',conducting,from:nName(c.a),to:nName(c.b),i,dirAtoB,dv:volt(c.a)-volt(c.b)};
    }
    if(c.t==='I'||c.t==='DI'){
      const i=getBranchCurrentAtoB(c);
      const dirAtoB=i>=0?1:-1;
      return {id:c.id,t:c.t,from:i>=0?nName(c.a):nName(c.b),to:i>=0?nName(c.b):nName(c.a),i,dirAtoB,dv:volt(c.a)-volt(c.b)};
    }
    if(c.t==='V'||c.t==='DV'){
      const iSrc=getBranchCurrentAtoB(c);
      const outI=-iSrc;
      const dirAtoB=outI>=0?-1:1;
      return {id:c.id,t:c.t,from:outI>=0?nName(c.b):nName(c.a),to:outI>=0?nName(c.a):nName(c.b),i:iSrc,dirAtoB,dv:volt(c.a)-volt(c.b)};
    }
    if(c.t==='S'&&!c.closed){
      return {id:c.id,t:'S',from:nName(c.a),to:nName(c.b),i:0,dirAtoB:0,dv:volt(c.a)-volt(c.b)};
    }
    const iLink=getBranchCurrentAtoB(c);
    const dirAtoB=iLink>=0?1:-1;
    return {id:c.id,t:c.t,from:iLink>=0?nName(c.a):nName(c.b),to:iLink>=0?nName(c.b):nName(c.a),i:iLink,dirAtoB,dv:0};
  });

  return {nodes,branches};
}

function inferIdealBranchCurrent(target,allComps,getBranchCurrentAtoB){
  const subPar=new Map();
  const sFind=k=>{if(!subPar.has(k))subPar.set(k,k);let r=k;while(subPar.get(r)!==r)r=subPar.get(r);subPar.set(k,r);return r};
  const sUni=(a,b)=>subPar.set(sFind(a),sFind(b));
  allComps.forEach(c=>{
    sFind(c.a);sFind(c.b);
    if(c!==target&&(c.t==='W'||(c.t==='S'&&c.closed)))sUni(c.a,c.b);
  });
  const sideA=sFind(target.a),sideB=sFind(target.b);
  if(sideA===sideB)return 0;
  let iLeavingSideA=0;
  allComps.forEach(c=>{
    if(!['R','L','C','IND','D','V','I','DV','DI'].includes(c.t))return;
    const ra=sFind(c.a),rb=sFind(c.b);
    if((ra===sideA)===(rb===sideA))return;
    const iFromAtoB=getBranchCurrentAtoB(c);
    iLeavingSideA+=(ra===sideA)?iFromAtoB:-iFromAtoB;
  });
  return -iLeavingSideA;
}

function recompute(){
  errMsg='';
  if(running){
    try{result=solve()}
    catch(e){result=null;errMsg=String(e)}
  }else{
    result=null;
  }
  draw();
}

/* ---------- 4. Interaction & Events (Click + Drag-to-Dot Snap + Hierarchical Source Menu) ---------- */
let drag=null,suppressNextClick=false;

function svgGridCoords(e){
  const svg=$('svg');
  const rect=svg.getBoundingClientRect();
  const vb=svg.viewBox.baseVal;
  const sx=(e.clientX-rect.left)*(vb.width/rect.width);
  const sy=(e.clientY-rect.top)*(vb.height/rect.height);
  return {gx:(sx-M)/S,gy:(sy-M)/S};
}
const clampGrid=(v,max)=>Math.max(0,Math.min(max,Math.round(v)));

$('svg').addEventListener('pointerdown',e=>{
  if(e.button!==0||tool!=='sel')return;
  const ep=e.target.dataset.ep,id=e.target.dataset.id,g=e.target.dataset.g;

  if(id){
    const c=comps.find(x=>x.id===id);
    if(!c)return;
    sel=id;
    infoMsg='';
    const {gx,gy}=svgGridCoords(e);
    const [ax,ay]=c.a.split(',').map(Number);
    const [bx,by]=c.b.split(',').map(Number);
    drag={
      type:'comp',
      id,
      ep:ep||null,
      startGx:gx,
      startGy:gy,
      origA:[ax,ay],
      origB:[bx,by],
      snapBefore:JSON.stringify({comps,grounds:[...grounds],count,sel,resStyle,srcType}),
      moved:false
    };
    $('svg').setPointerCapture(e.pointerId);
    draw();
  }else if(g){
    const {gx,gy}=svgGridCoords(e);
    const [ox,oy]=g.split(',').map(Number);
    drag={
      type:'ground',
      pt:g,
      orig:[ox,oy],
      startGx:gx,
      startGy:gy,
      snapBefore:JSON.stringify({comps,grounds:[...grounds],count,sel,resStyle,srcType}),
      moved:false
    };
    $('svg').setPointerCapture(e.pointerId);
    draw();
  }
});

$('svg').addEventListener('pointermove',e=>{
  if(!drag)return;
  const {gx,gy}=svgGridCoords(e);

  if(drag.type==='comp'){
    const c=comps.find(x=>x.id===drag.id);
    if(!c)return;
    let na,nb;

    if(drag.ep==='a'){
      const nx=clampGrid(gx,COLS-1),ny=clampGrid(gy,ROWS-1);
      if(nx===drag.origB[0]&&ny===drag.origB[1])return;
      na=ptKey(nx,ny);
      nb=ptKey(drag.origB[0],drag.origB[1]);
    }else if(drag.ep==='b'){
      const nx=clampGrid(gx,COLS-1),ny=clampGrid(gy,ROWS-1);
      if(nx===drag.origA[0]&&ny===drag.origA[1])return;
      na=ptKey(drag.origA[0],drag.origA[1]);
      nb=ptKey(nx,ny);
    }else{
      let dx=Math.round(gx-drag.startGx);
      let dy=Math.round(gy-drag.startGy);
      const minX=Math.min(drag.origA[0],drag.origB[0]);
      const maxX=Math.max(drag.origA[0],drag.origB[0]);
      const minY=Math.min(drag.origA[1],drag.origB[1]);
      const maxY=Math.max(drag.origA[1],drag.origB[1]);
      dx=Math.max(-minX,Math.min((COLS-1)-maxX,dx));
      dy=Math.max(-minY,Math.min((ROWS-1)-maxY,dy));
      na=ptKey(drag.origA[0]+dx,drag.origA[1]+dy);
      nb=ptKey(drag.origB[0]+dx,drag.origB[1]+dy);
    }

    if(c.a!==na||c.b!==nb){
      c.a=na;
      c.b=nb;
      drag.moved=true;
      infoMsg=`Snapped ${c.id} to (${c.a}) — (${c.b}).`;
      recompute();
    }
  }else if(drag.type==='ground'){
    const nx=clampGrid(gx,COLS-1),ny=clampGrid(gy,ROWS-1);
    const nextPt=ptKey(nx,ny);
    if(nextPt!==drag.pt){
      grounds.delete(drag.pt);
      grounds.add(nextPt);
      drag.pt=nextPt;
      drag.moved=true;
      infoMsg=`Snapped Ground to (${nextPt}).`;
      recompute();
    }
  }
});

function finishDrag(e){
  if(!drag)return;
  const wasMoved=drag.moved;
  if(wasMoved){
    undoStack.push(drag.snapBefore);
    if(undoStack.length>40)undoStack.shift();
    suppressNextClick=true;
  }
  drag=null;
  if(e&&e.pointerId!==undefined){
    try{$('svg').releasePointerCapture(e.pointerId);}catch(_){}
  }
  recompute();
}

$('svg').addEventListener('pointerup',finishDrag);
$('svg').addEventListener('pointercancel',finishDrag);

$('svg').addEventListener('click',e=>{
  if(suppressNextClick){suppressNextClick=false;return;}
  const p=e.target.dataset.p,id=e.target.dataset.id,g=e.target.dataset.g;
  infoMsg='';

  if(tool==='G'&&p){
    pushUndo();
    grounds.has(p)?grounds.delete(p):grounds.add(p);
    recompute();
  }else if(['V','I','DV','DI','R','C','IND','D','L','W','S'].includes(tool)&&p){
    if(!pending){pending=p;draw()}
    else if(pending!==p){
      pushUndo();
      const n=nextId(tool);
      const defVal=tool==='V'?10:tool==='I'?0.01:tool==='DV'?2:tool==='DI'?0.01:tool==='R'?1000:tool==='C'?0.0001:tool==='IND'?0.01:tool==='D'?0.7:tool==='L'?1000:0;
      const item={id:n,t:tool,a:pending,b:p,v:defVal};
      if(tool==='S')item.closed=true;
      if(tool==='R')item.sym=resStyle;
      if(tool==='L')item.loadMode='R';
      if(tool==='DV'||tool==='DI'){
        item.depMode=tool==='DV'?'VCVS':'VCCS';
        const avail=getControllableElements(n);
        item.ctrl=avail.length?avail[0].id:'';
      }
      comps.push(item);
      sel=n;pending=null;
      recompute();
    }else{pending=null;draw()}
  }else if(tool==='sel'&&id){
    const c=comps.find(x=>x.id===id);
    if(c&&c.t==='S'){
      pushUndo();
      c.closed=!c.closed;
      sel=id;
      infoMsg=`${c.id} flipped ${c.closed?'CLOSED':'OPEN'}.`;
      recompute();
    }else{
      sel=id;draw();
    }
  }else if(tool==='del'){
    if(id){
      pushUndo();
      comps=comps.filter(c=>c.id!==id);
      if(sel===id)sel=null;
      recompute();
    }else if(g){
      pushUndo();
      grounds.delete(g);
      recompute();
    }
  }
});

/* Hierarchical Source Menu interactions */
$('src-btn').addEventListener('click',e=>{
  e.stopPropagation();
  srcMenuOpen=!srcMenuOpen;
  draw();
});
$('src-caret').addEventListener('click',e=>{
  e.stopPropagation();
  srcMenuOpen=!srcMenuOpen;
  draw();
});
document.querySelectorAll('.src-cat-btn').forEach(btn=>{
  btn.addEventListener('click',e=>{
    e.stopPropagation();
    const targetId=btn.dataset.cat;
    ['cat-indep','cat-dep'].forEach(id=>{
      const el=$(id);
      if(id===targetId)el.classList.toggle('expanded');
      else el.classList.remove('expanded');
    });
  });
});
document.querySelectorAll('[data-src-choice]').forEach(btn=>{
  btn.addEventListener('click',e=>{
    e.stopPropagation();
    srcType=btn.dataset.srcChoice;
    tool=srcType;
    srcMenuOpen=false;
    pending=null;
    errMsg='';
    const labels={
      V:'Independent Voltage Source (V)',
      I:'Independent Current Source (I)',
      DV:'Dependent Voltage Source (VCVS/CCVS)',
      DI:'Dependent Current Source (VCCS/CCCS)'
    };
    infoMsg=`Selected ${labels[srcType]}. Click two grid dots to place.`;
    draw();
  });
});
document.addEventListener('click',e=>{
  if(srcMenuOpen&&!$('src-group').contains(e.target)){
    srcMenuOpen=false;
    draw();
  }
});

$('bar').addEventListener('click',e=>{
  const t=e.target.dataset.tool;
  if(t){
    tool=t;
    srcMenuOpen=false;
    pending=null;infoMsg='';errMsg='';
    draw();
  }
});

$('res-style').onchange=e=>{
  pushUndo();
  resStyle=e.target.value;
  comps.forEach(c=>{if(c.t==='R')c.sym=resStyle;});
  tool='R';
  pending=null;
  infoMsg=`Resistor symbol style set to ${resStyle==='zigzag'?'Zigzag (IEEE)':'Box (IEC)'}.`;
  draw();
};

/* Flow Speed Controls (Visible only while simulation is running) */
const SPEED_STEPS=[0.25,0.5,1,1.5,2,4];
$('flow-speed').onchange=e=>{
  flowSpeed=parseFloat(e.target.value)||1;
  infoMsg=`Current dot flow speed set to ${flowSpeed}×.`;
  draw();
};
$('speed-cycle-btn').onclick=()=>{
  const idx=SPEED_STEPS.indexOf(flowSpeed);
  flowSpeed=SPEED_STEPS[(idx+1)%SPEED_STEPS.length];
  infoMsg=`Current dot flow speed set to ${flowSpeed}×.`;
  draw();
};

function applyRotate(steps){
  const c=comps.find(x=>x.id===sel);
  if(!c)return;
  pushUndo();
  if(rotateComp(c,steps))recompute();
  else{undoStack.pop();draw()}
}

$('rot').onclick=()=>applyRotate(1);
$('undo').onclick=undo;

$('clear').onclick=()=>{
  pushUndo();
  comps=[];grounds.clear();sel=null;pending=null;running=false;result=null;errMsg='';infoMsg='Board cleared.';
  draw();
};

$('run').onclick=()=>{
  running=!running;
  srcMenuOpen=false;
  infoMsg='';
  recompute();
};

$('props').addEventListener('click',e=>{
  const c=comps.find(x=>x.id===sel);
  if(!c)return;
  if(e.target.id==='prop-rot')applyRotate(1);
  else if(e.target.id==='prop-rot-ccw')applyRotate(-1);
  else if(e.target.id==='prop-rot-180')applyRotate(2);
  else if(e.target.id==='prop-tog'&&c.t==='S'){
    pushUndo();
    c.closed=!c.closed;
    recompute();
  }else if(e.target.id==='prop-flip-diode'&&c.t==='D'){
    pushUndo();
    [c.a,c.b]=[c.b,c.a];
    infoMsg=`Flipped ${c.id} anode and cathode terminals.`;
    recompute();
  }
});

$('props').addEventListener('change',e=>{
  const c=comps.find(x=>x.id===sel);
  if(!c)return;
  if(e.target.id==='cname'){
    const name=e.target.value.trim();
    if(!name)infoMsg='Component name cannot be empty.';
    else if(comps.some(x=>x!==c&&x.id.toLowerCase()===name.toLowerCase()))infoMsg=`"${name}" is already used.`;
    else{
      pushUndo();
      const oldId=c.id;
      c.id=name;sel=name;infoMsg='';
      comps.forEach(q=>{if((q.t==='DV'||q.t==='DI')&&q.ctrl===oldId)q.ctrl=name;});
      recompute();return;
    }
    draw();
  }else if(e.target.id==='val'){
    const v=parseVal(e.target.value);
    if(v===null||((c.t==='R'||c.t==='L'||c.t==='C'||c.t==='IND')&&v<=0)||(c.t==='D'&&v<0)){
      infoMsg='Enter a valid positive number (e.g. 4.7k, 100u, 10m).';
    }else{pushUndo();c.v=v;infoMsg='';recompute();return}
    draw();
  }else if(e.target.id==='prop-res-sym'&&c.t==='R'){
    pushUndo();
    c.sym=e.target.value;
    resStyle=e.target.value;
    infoMsg=`Updated ${c.id} symbol to ${c.sym==='zigzag'?'Zigzag (IEEE)':'Box (IEC)'}.`;
    draw();
  }else if(e.target.id==='prop-load-mode'&&c.t==='L'){
    pushUndo();
    c.loadMode=e.target.value;
    if(c.loadMode==='P'&&c.v>500)c.v=10;
    else if(c.loadMode==='R'&&c.v<10)c.v=1000;
    infoMsg=`Updated ${c.id} to ${c.loadMode==='P'?'Constant Power Load (W)':'Resistive Load (Ω)'}.`;
    recompute();
  }else if(e.target.id==='prop-src-type'&&(c.t==='V'||c.t==='I')){
    const nextT=e.target.value;
    if(nextT!==c.t){
      pushUndo();
      const oldPrefix=c.t;
      c.t=nextT;
      srcType=nextT;
      if(new RegExp('^'+oldPrefix+'\\d+$').test(c.id)){
        const newId=nextId(nextT);
        c.id=newId;
        sel=newId;
      }
      if(nextT==='I'&&Math.abs(c.v)>=1)c.v=0.01;
      else if(nextT==='V'&&Math.abs(c.v)<0.1)c.v=10;
      infoMsg=`Converted ${c.id} to Independent ${nextT==='I'?'Current Source (A)':'Voltage Source (V)'}.`;
      recompute();
    }
  }else if(e.target.id==='prop-dep-mode'&&(c.t==='DV'||c.t==='DI')){
    pushUndo();
    c.depMode=e.target.value;
    infoMsg=`Updated ${c.id} control mode to ${c.depMode}.`;
    recompute();
  }else if(e.target.id==='prop-dep-ctrl'&&(c.t==='DV'||c.t==='DI')){
    pushUndo();
    c.ctrl=e.target.value;
    infoMsg=`Set ${c.id} controlling element to ${c.ctrl}.`;
    recompute();
  }
});

/* Presets */
$('preset-sel').onchange=e=>{
  const key=e.target.value;
  if(!key||!PRESETS[key])return;
  pushUndo();
  const p=JSON.parse(JSON.stringify(PRESETS[key]));
  comps=p.comps.map(c=>c.t==='R'?{...c,sym:resStyle}:c);
  grounds=new Set(p.grounds);
  sel=null;pending=null;running=true;infoMsg='Loaded course circuit.';
  e.target.value='';
  recompute();
};

/* Save, Export PNG, Full-Workspace Screenshot, Print */
$('save').onclick=()=>{
  const data=JSON.stringify({comps,grounds:[...grounds],count,resStyle,srcType},null,2);
  const blob=new Blob([data],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='ms-dc-circuit.json';
  a.click();
  URL.revokeObjectURL(a.href);
  infoMsg='Saved schematic to ms-dc-circuit.json.';
  draw();
};

$('export-png').onclick=()=>{
  const svg=$('svg');
  const clone=svg.cloneNode(true);
  clone.setAttribute('xmlns','http://www.w3.org/2000/svg');
  const style=document.createElementNS('http://www.w3.org/2000/svg','style');
  style.textContent=`
    svg{background:#0b111e;font-family:system-ui,sans-serif}
    line,rect,polyline,path,circle.body,polygon.body{stroke:#e2e8f0;stroke-width:2.2;fill:none;stroke-linecap:round;stroke-linejoin:round}
    rect.r,circle.body,polygon.body{fill:#131c2e}
    rect.load-box{fill:rgba(245,158,11,0.16);stroke:#f59e0b;stroke-width:2.3}
    line.load-slash{stroke:#fbbf24;stroke-width:1.6}
    polygon.diode-tri{fill:rgba(244,114,182,0.22);stroke:#f472b6;stroke-width:2.2}
    line.diode-bar{stroke:#f472b6;stroke-width:2.6}
    line.cap-plate{stroke:#38bdf8;stroke-width:2.8}
    path.ind-coil{stroke:#34d399;stroke-width:2.3;fill:none}
    polygon.body.dep-body{stroke:#a78bfa}
    line.i-shaft{stroke:#a78bfa;stroke-width:2.4}
    polygon.i-arrow{fill:#a78bfa;stroke:#a78bfa;stroke-width:1}
    line.di-shaft{stroke:#38bdf8;stroke-width:2.4}
    polygon.di-arrow{fill:#38bdf8;stroke:#38bdf8;stroke-width:1}
    .sw-arm{stroke:#f472b6;stroke-width:2.6}
    text{fill:#e2e8f0;font-size:12px;text-anchor:middle;dominant-baseline:central}
    text.pol{fill:#7dd3fc;font-weight:700;font-size:13px}
    text.pol.dep-pol{fill:#c4b5fd}
    text.lbl{fill:#e2e8f0;paint-order:stroke fill;stroke:#0b111e;stroke-width:5px}
    text.lbl.dep-lbl{fill:#c4b5fd}
    text.lbl.load-lbl{fill:#fcd34d}
    text.lbl.diode-lbl{fill:#f9a8d4}
    text.lbl.cap-lbl{fill:#7dd3fc}
    text.lbl.ind-lbl{fill:#6ee7b7}
    text.sw-badge{fill:#f472b6;font-weight:700;font-size:11px;paint-order:stroke fill;stroke:#0b111e;stroke-width:4px}
    text.live-i{fill:#fbbf24;font-weight:600;font-size:11px;paint-order:stroke fill;stroke:#0b111e;stroke-width:4px}
    text.nv{fill:#34d399;font-weight:700;font-size:12px;paint-order:stroke fill;stroke:#0b111e;stroke-width:4px}
    .dot{fill:#364863}.pth,.hit,.gh,.flow,.flow-chevron{display:none}
  `;
  clone.insertBefore(style,clone.firstChild);
  const xml=new XMLSerializer().serializeToString(clone);
  const img=new Image();
  img.onload=()=>{
    const canvas=document.createElement('canvas');
    canvas.width=1520;canvas.height=820;
    const ctx=canvas.getContext('2d');
    ctx.drawImage(img,0,0,1520,820);
    const a=document.createElement('a');
    a.download='ms-dc-circuit.png';
    a.href=canvas.toDataURL('image/png');
    a.click();
    infoMsg='Exported schematic as ms-dc-circuit.png.';
    draw();
  };
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);
};

/* Full-Workspace Screenshot Capture (Schematic + Live Dots + Results Tables + License) */
function captureScreenshot(){
  const svg=$('svg');
  const clone=svg.cloneNode(true);
  clone.setAttribute('xmlns','http://www.w3.org/2000/svg');

  // Freeze animated yellow current dots at mid-path positions so they appear crisply in the screenshot
  clone.querySelectorAll('circle.flow').forEach((dot,idx)=>{
    const anim=dot.querySelector('animateMotion');
    if(anim){
      const pathStr=anim.getAttribute('path')||'';
      const m=/M([-\d.]+)\s+([-\d.]+)L([-\d.]+)\s+([-\d.]+)/.exec(pathStr);
      if(m){
        const sx=parseFloat(m[1]),sy=parseFloat(m[2]),ex=parseFloat(m[3]),ey=parseFloat(m[4]);
        const t=((idx%4)+0.5)/4;
        dot.setAttribute('cx',(sx+(ex-sx)*t).toFixed(1));
        dot.setAttribute('cy',(sy+(ey-sy)*t).toFixed(1));
      }
      anim.remove();
    }
  });

  const style=document.createElementNS('http://www.w3.org/2000/svg','style');
  style.textContent=`
    svg{background:#0b111e;font-family:system-ui,-apple-system,sans-serif}
    line,rect,polyline,path,circle.body,polygon.body{stroke:#e2e8f0;stroke-width:2.2;fill:none;stroke-linecap:round;stroke-linejoin:round}
    rect.r,circle.body,polygon.body{fill:#131c2e}
    rect.load-box{fill:rgba(245,158,11,0.16);stroke:#f59e0b;stroke-width:2.3}
    line.load-slash{stroke:#fbbf24;stroke-width:1.6}
    polygon.diode-tri{fill:rgba(244,114,182,0.22);stroke:#f472b6;stroke-width:2.2}
    line.diode-bar{stroke:#f472b6;stroke-width:2.6}
    line.cap-plate{stroke:#38bdf8;stroke-width:2.8}
    path.ind-coil{stroke:#34d399;stroke-width:2.3;fill:none}
    polygon.body.dep-body{stroke:#a78bfa}
    line.i-shaft{stroke:#a78bfa;stroke-width:2.4}
    polygon.i-arrow{fill:#a78bfa;stroke:#a78bfa;stroke-width:1}
    line.di-shaft{stroke:#38bdf8;stroke-width:2.4}
    polygon.di-arrow{fill:#38bdf8;stroke:#38bdf8;stroke-width:1}
    .sw-arm{stroke:#f472b6;stroke-width:2.6}
    text{fill:#e2e8f0;font-size:12px;text-anchor:middle;dominant-baseline:central}
    text.pol{fill:#7dd3fc;font-weight:700;font-size:13px}
    text.pol.dep-pol{fill:#c4b5fd}
    text.lbl{fill:#e2e8f0;paint-order:stroke fill;stroke:#0b111e;stroke-width:5px}
    text.lbl.dep-lbl{fill:#c4b5fd}
    text.lbl.load-lbl{fill:#fcd34d}
    text.lbl.diode-lbl{fill:#f9a8d4}
    text.lbl.cap-lbl{fill:#7dd3fc}
    text.lbl.ind-lbl{fill:#6ee7b7}
    text.sw-badge{fill:#f472b6;font-weight:700;font-size:11px;paint-order:stroke fill;stroke:#0b111e;stroke-width:4px}
    text.live-i{fill:#fbbf24;font-weight:600;font-size:11px;paint-order:stroke fill;stroke:#0b111e;stroke-width:4px}
    text.nv{fill:#34d399;font-weight:700;font-size:12px;paint-order:stroke fill;stroke:#0b111e;stroke-width:4px}
    .flow{fill:#fbbf24;stroke:#0b111e;stroke-width:0.8}
    .flow-chevron{fill:none;stroke:#fbbf24;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round;opacity:0.9}
    .dot{fill:#364863}.pth,.hit,.gh,.ep-handle{display:none}
  `;
  clone.insertBefore(style,clone.firstChild);

  const xml=new XMLSerializer().serializeToString(clone);
  const img=new Image();
  img.onload=()=>{
    const dpr=2;
    const W=820;
    const nodeRows=(running&&result)?result.nodes.length:0;
    const branchRows=(running&&result)?result.branches.filter(b=>b.t!=='W').length:0;
    const pwrRows=(running&&result)?result.branches.filter(b=>['V','I','DV','DI','R','L','D'].includes(b.t)).length:0;
    const tableLines=Math.max(nodeRows+branchRows+2,pwrRows+2);
    const panelH=(running&&result)?Math.max(150,74+tableLines*22):76;
    const H=104+410+18+panelH+44;

    const canvas=document.createElement('canvas');
    canvas.width=W*dpr;
    canvas.height=H*dpr;
    const ctx=canvas.getContext('2d');
    ctx.scale(dpr,dpr);

    const rRect=(x,y,w,h,r)=>{
      ctx.beginPath();
      ctx.moveTo(x+r,y);
      ctx.arcTo(x+w,y,x+w,y+h,r);
      ctx.arcTo(x+w,y+h,x,y+h,r);
      ctx.arcTo(x,y+h,x,y,r);
      ctx.arcTo(x,y,x+w,y,r);
      ctx.closePath();
    };

    // Background
    ctx.fillStyle='#080c14';
    ctx.fillRect(0,0,W,H);

    // Header
    ctx.fillStyle='#f8fafc';
    ctx.font='800 20px system-ui,-apple-system,sans-serif';
    ctx.fillText('MS DC CIRCUIT SIMULATOR',30,36);
    const titleW=ctx.measureText('MS DC CIRCUIT SIMULATOR').width;

    // Badge
    const badgeX=30+titleW+12;
    rRect(badgeX,20,126,22,11);
    ctx.fillStyle='rgba(56,189,248,0.18)';
    ctx.fill();
    ctx.strokeStyle='rgba(56,189,248,0.45)';
    ctx.lineWidth=1;
    ctx.stroke();
    ctx.fillStyle='#7dd3fc';
    ctx.font='700 10px system-ui,-apple-system,sans-serif';
    ctx.fillText('MNA NODAL SOLVER',badgeX+11,34);

    // Timestamp
    ctx.fillStyle='#94a3b8';
    ctx.font='500 11.5px system-ui,-apple-system,sans-serif';
    ctx.textAlign='right';
    ctx.fillText(new Date().toLocaleString(),W-30,35);
    ctx.textAlign='left';

    // Status Banner
    rRect(30,54,W-60,34,9);
    ctx.fillStyle='rgba(19,26,38,0.92)';
    ctx.fill();
    ctx.strokeStyle='rgba(148,163,184,0.22)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(46,71,4.5,0,Math.PI*2);
    ctx.fillStyle=errMsg?'#fb7185':running?'#34d399':'#38bdf8';
    ctx.fill();

    ctx.fillStyle='#cbd5e1';
    ctx.font='500 12px system-ui,-apple-system,sans-serif';
    const statusTxt=$('status').textContent||'Schematic snapshot';
    ctx.fillText(statusTxt.slice(0,82),58,75);

    if(running){
      ctx.textAlign='right';
      ctx.fillStyle='#fde68a';
      ctx.font='600 11.5px system-ui,-apple-system,sans-serif';
      ctx.fillText(`● Current Flow (${flowSpeed}×)`,W-44,75);
      ctx.textAlign='left';
    }

    // Schematic Board Frame
    rRect(30,100,760,410,12);
    ctx.save();
    ctx.clip();
    ctx.drawImage(img,30,100,760,410);
    ctx.restore();
    ctx.strokeStyle='rgba(56,189,248,0.3)';
    ctx.lineWidth=1.2;
    ctx.stroke();

    // Bottom Cards
    const topY=526;
    if(running&&result){
      const colW=(W-76)/2;
      rRect(30,topY,colW,panelH,11);
      ctx.fillStyle='rgba(19,26,38,0.9)';
      ctx.fill();
      ctx.strokeStyle='rgba(148,163,184,0.2)';
      ctx.stroke();

      ctx.fillStyle='#93c5fd';
      ctx.font='700 11.5px system-ui,-apple-system,sans-serif';
      ctx.fillText('NODE VOLTAGES & BRANCH CURRENTS',46,topY+24);

      let cy=topY+48;
      ctx.font='600 12px system-ui,-apple-system,sans-serif';
      result.nodes.forEach(n=>{
        ctx.fillStyle='#e2e8f0';
        ctx.fillText(n.name,46,cy);
        ctx.fillStyle='#34d399';
        ctx.fillText(fmt(n.v,'V'),140,cy);
        cy+=21;
      });
      cy+=6;
      result.branches.filter(b=>b.t!=='W').forEach(b=>{
        ctx.fillStyle='#e2e8f0';
        const fTxt=b.t==='C'?'Open':(b.t==='D'&&!b.conducting)?'OFF':`${b.from} → ${b.to}`;
        ctx.fillText(`${b.id} (${fTxt})`,46,cy);
        ctx.fillStyle='#34d399';
        ctx.fillText(fmt(Math.abs(b.i),'A'),210,cy);
        cy+=21;
      });

      const rx=30+colW+16;
      rRect(rx,topY,colW,panelH,11);
      ctx.fillStyle='rgba(19,26,38,0.9)';
      ctx.fill();
      ctx.strokeStyle='rgba(148,163,184,0.2)';
      ctx.stroke();

      ctx.fillStyle='#93c5fd';
      ctx.font='700 11.5px system-ui,-apple-system,sans-serif';
      ctx.fillText('POWER BALANCE (P = V · I)',rx+16,topY+24);

      let py=topY+48;
      let pAbs=0;
      ctx.font='600 12px system-ui,-apple-system,sans-serif';
      result.branches.filter(b=>['V','I','DV','DI','R','L','D'].includes(b.t)).forEach(b=>{
        const p=b.dv*b.i;
        if(p>=0)pAbs+=p;
        const role=p<-1e-12?'Delivered':(p>1e-12?'Dissipated':'Idle');
        ctx.fillStyle='#e2e8f0';
        ctx.fillText(`${b.id} · ${role}`,rx+16,py);
        ctx.fillStyle=p<0?'#7dd3fc':'#fbbf24';
        ctx.fillText(fmt(Math.abs(p),'W'),rx+205,py);
        py+=21;
      });
      ctx.fillStyle='#94a3b8';
      ctx.font='500 11.5px system-ui,-apple-system,sans-serif';
      ctx.fillText(`Total Dissipated: ${fmt(pAbs,'W')}`,rx+16,py+6);
    }else{
      rRect(30,topY,W-60,panelH,11);
      ctx.fillStyle='rgba(19,26,38,0.9)';
      ctx.fill();
      ctx.strokeStyle='rgba(148,163,184,0.2)';
      ctx.stroke();
      ctx.fillStyle='#94a3b8';
      ctx.font='500 12.5px system-ui,-apple-system,sans-serif';
      ctx.fillText(errMsg?`Solver Error: ${errMsg}`:'Schematic Mode — Press Run to include live node voltages, branch currents, and power balance.',48,topY+42);
    }

    // License Attribution Footer
    ctx.fillStyle='#94a3b8';
    ctx.font='500 11.5px system-ui,-apple-system,sans-serif';
    ctx.textAlign='center';
    ctx.fillText('© 2026 MS DC CIRCUIT SIMULATOR — All Rights Reserved to Muhammad Saad Sagheer.',W/2,H-16);
    ctx.textAlign='left';

    const dataUrl=canvas.toDataURL('image/png');
    const a=document.createElement('a');
    a.download='ms-dc-circuit-screenshot.png';
    a.href=dataUrl;
    a.click();

    if(navigator.clipboard&&window.ClipboardItem){
      canvas.toBlob(blob=>{
        if(blob){
          navigator.clipboard.write([new ClipboardItem({'image/png':blob})])
            .then(()=>{infoMsg='Screenshot saved (ms-dc-circuit-screenshot.png) & copied to clipboard!';draw();})
            .catch(()=>{infoMsg='Screenshot saved as ms-dc-circuit-screenshot.png.';draw();});
        }
      },'image/png');
    }else{
      infoMsg='Screenshot saved as ms-dc-circuit-screenshot.png.';
      draw();
    }
  };
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);
}

$('screenshot-btn').onclick=captureScreenshot;

function printCircuit(){
  pending=null;
  sel=null;
  srcMenuOpen=false;
  infoMsg='';
  draw();
  setTimeout(()=>window.print(),40);
}
$('print-btn').onclick=printCircuit;

/* Keyboard shortcuts */
document.addEventListener('keydown',e=>{
  if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return;
  const k=e.key.toLowerCase();
  if(e.key==='Escape'){pending=null;sel=null;srcMenuOpen=false;draw()}
  else if((e.ctrlKey||e.metaKey)&&k==='z'){e.preventDefault();undo()}
  else if((e.ctrlKey||e.metaKey)&&k==='s'){e.preventDefault();$('save').click()}
  else if((e.ctrlKey||e.metaKey)&&k==='p'){e.preventDefault();printCircuit()}
  else if(k==='1'){tool='sel';pending=null;draw()}
  else if(k==='2'){tool=srcType;pending=null;draw()}
  else if(k==='3'){tool='R';pending=null;draw()}
  else if(k==='c'){tool='C';pending=null;draw()}
  else if(k==='i'){tool='IND';pending=null;draw()}
  else if(k==='d'){tool='D';pending=null;draw()}
  else if(k==='l'){tool='L';pending=null;draw()}
  else if(k==='4'){tool='W';pending=null;draw()}
  else if(k==='5'){tool='S';pending=null;draw()}
  else if(k==='6'){tool='G';pending=null;draw()}
  else if(k==='7'||e.key==='Delete'||e.key==='Backspace'){
    if(sel&&tool==='sel'){
      pushUndo();comps=comps.filter(c=>c.id!==sel);sel=null;recompute();
    }else{tool='del';pending=null;draw()}
  }else if(k==='r'&&sel){applyRotate(e.shiftKey?-1:1)}
});

draw();
