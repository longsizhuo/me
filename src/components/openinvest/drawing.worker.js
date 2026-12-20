// OpenInvest feather engraving, adapted from openinvest-site f4c4336.
// A spatial engraving built only from quills, vanes, overlapping contour fields
// and two amber irises. Units are those of the 2060 × 763 photographic plate.
const W=2060,H=763, {sin,cos,PI,pow,abs,sqrt,min,max}=Math
const tau=2*PI, ink='#061736', mist='#92d6ff', snow='#e6faff', azure='#378dfc'
const mix=(a,b,u)=>a+(b-a)*u
const plumes=[]
function etch(width, economical, print=false){
 let seed=1216
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const jitter=()=>rand()+rand()-1
 const image=new OffscreenCanvas(width,Math.round(H*width/W)), c=image.getContext('2d')
 c.scale(width/W,image.height/H)
 c.lineJoin='round';c.lineCap='round'
 const shape=(p,color,alpha=1)=>{
   if(!print){c.fillStyle=color;c.globalAlpha=alpha;c.fill(p);return}
   // Cut out the underlying quills before inking the next layer. The paper
   // itself stays transparent, including the face and the shoulder joints.
   c.globalAlpha=alpha;c.globalCompositeOperation='destination-out'
   c.fillStyle='#000';c.fill(p)
   c.globalCompositeOperation='source-over'
   c.fillStyle='#13509c'
   c.globalAlpha=(color==='#020910'||color==='#050f27')?.96:.017
   c.fill(p)
   c.lineWidth=2.3;c.strokeStyle='#769bff';c.globalAlpha=.67*alpha;c.stroke(p)
 }
 function line(p,col,a,w=1){
  if(print){
    c.strokeStyle=col===snow?'#c5d9ff':col===azure?'#9baeff':'#728ed8'
    c.globalAlpha=min(1,max(0,a*(w>1.2?.91:.39)))
    c.lineWidth=w>1.2?w*1.48:w*.81
  }else{c.strokeStyle=col;c.globalAlpha=min(1,max(0,a));c.lineWidth=w}
  c.stroke(p)
 }
 function arc(x,y,r,lo=0,hi=tau){
  let p=new Path2D();p.arc(x,y,r,lo,hi);return p
 }
 // Ruled surfaces with a coherent twisting profile. Gain at the fold imitates
 // directional reflections, and breaks in longer lines suggest the black bars.
 function vane(x,y,X,Y,bend,breadth,power=.8,kind=0){
  const dx=X-x,dy=Y-y,L=Math.hypot(dx,dy)
  const nx=-dy/L,ny=dx/L
  const long=kind===1,body=kind===2
  function at(t,z){
   const u=max(0,sin(PI*t))
   const profile=pow(u,long ? .73 : body ? .57 : .37)*(long?1.33-.84*t:.76+.4*t)
   const b=bend*u+z*breadth*profile
   return [x+t*dx+nx*b,y+t*dy+ny*b]
  }
  const seg=max(14,Math.floor(sqrt(L)*(economical?1:1.45)))
  function rail(z,t0=0,t1=1,slant=0,p=new Path2D()){
   for(let j=0;j<=seg;j++){
    const t=mix(t0,t1,j/seg), l=z+slant*(j/seg-.5)
    p.lineTo(...at(t,l))
   }
   return p
  }
  const p=rail(-1,1,0,0,rail(1));p.closePath()
  const shade=c.createLinearGradient(x,y,X,Y)
  shade.addColorStop(0,'#06162f');shade.addColorStop(.56,'#0a244f');shade.addColorStop(1,'#0f3763')
  shape(p,shade,.91)
  const n=Math.ceil(min(68,breadth*1.46))
  for(let i=0;i<n;i++){
   const z=2*((i+rand()*.8)/n)-1
   const ridge=pow(abs(z),3)+.6*pow(.5+.5*cos(z*12+.4),4)
   const a=(.11+.32*ridge+rand()*.26)*power
   const color=i%9===0?snow:(z<0?mist:i%2===0?azure:'#62b6fb')
   const t0=.28*rand(),t1=1-(i%5===0?.34:.07)*rand()
   line(rail(z,t0,t1,jitter()*.26),color,a,.6+rand()*.8)
  }
  for(let j=-1;j<=1;j+=2){
   const step=long?3:body?2.6:3.7
   for(let d=2*rand();d<L*.78;d+=step*(.45+rand())){
    const a=.08+.9*d/L,b=min(.991,a+.07+rand()*.13)
    const q=new Path2D()
    q.moveTo(...at(a,j*.025));q.quadraticCurveTo(...at(mix(a,b,.66),j*.4),...at(b,j*(.78+rand()*.32)))
    const spot=cos(31*b+2*rand()+.021*X-.013*Y)
    line(q,spot>.65?ink:snow,spot>.65 ? .55:power*(.09+.21*rand()),spot>.65?1.8:.7+rand()*.55)
   }
  }
  const tr=c.getTransform()
  // The moving glints use plate coordinates, independent of raster resolution.
  const scale=width/W
  if(!print)plumes.push({x:(tr.a*x+tr.e)/scale, y, dx:tr.a*dx/scale, dy, u:tr.a*nx/scale, v:ny, bend, breadth, power, phase:rand()})
  line(rail(.02,.13,.995),snow,.54*power,1.45)
  line(rail(-.05,.24,.84),azure,.65*power,1.15)
  line(rail(.97,.05,.998),snow,.73*power,1.25)
  line(rail(-1,.08,.995),mist,.56*power,1)
  line(p,azure,.57*power,.85)
 }
 function silk(a,b,n,gain=.8,noise=2,opaque=false){
  const cubic=v=>{const p=new Path2D();p.moveTo(v[0],v[1]);p.bezierCurveTo(...v.slice(2));return p}
  if(opaque){
   const p=cubic(a)
   p.lineTo(b[6],b[7]);p.bezierCurveTo(b[4],b[5],b[2],b[3],b[0],b[1]);p.closePath()
   shape(p,ink,.94)
  }
  for(let i=0;i<n;i++){
   const u=(i+rand()*.5)/n, q=pow(.5+.5*cos(17*u),3)
   const p=cubic(a.map((v,j)=>mix(v,b[j],u)+noise*jitter()*(j<2||j>=6?2.2:1)))
   const color=rand()<.14?azure:i%5===0?snow:mist
   line(p,color,gain*(.14+.32*q+.34*rand()),rand()*.94+.43)
  }
  line(cubic(a),snow,gain,1.4)
 }
 // Fan tail, then primary shafts fanning out from each wrist.
 const tail=[[743,639],[758,655],[797,668],[813,692],[867,719],[908,731],[961,744],[988,748],[1033,749],[1088,739],[1143,720],[1190,694],[1232,676],[1263,658]]
 for(const [i,[x,y]] of tail.entries())vane(1032+(x-1020)*.26,493,x,y,(i-7)*.9,35+i%3,.76)
 const endL=[[140,22],[65,9],[24,43],[6,101],[11,183],[37,263],[90,334],[164,388],[227,427],[279,452],[343,488],[399,512],[454,546],[501,563],[548,577],[622,585],[665,590],[725,583],[784,580],[855,560]]
 const endR=[[144,25],[71,7],[23,45],[8,107],[9,177],[43,267],[103,343],[177,397],[256,449],[317,471],[378,502],[415,517],[476,531],[530,562],[601,587],[647,592],[678,590],[724,592],[784,589],[851,580]]
 for(const side of [-1,1]){
  c.save()
  if(side>0){c.translate(W,0);c.scale(-1,1)}
  const tips=side<0?endL:endR
  for(let i=tips.length-1;i>=0;i--){
   const [tx,ty]=tips[i],a=i/(tips.length-1)
   const rx=276+540*pow(a,1.65),ry=177+187*a
   const long=i<=4
   vane(rx,ry,tx,ty,i<4?-32-i*2:i<9?-19:-12-4*sin(i),long?24+i*3.5:46-i*.24,1.08-.34*a,long?1:0)
  }
  // Intermediate coverts have their own curved row, with a brighter leading edge.
  for(let row=0;row<2;row++){
   const m=21+row*4
   for(let i=m;i>=0;i--){
    const p=i/m
    const x=348+490*p, y=176+141*p+23*p*p
    const tx=x-(155-row*71)*pow(1-p,1.68)-29-5*jitter()
    const ty=y+(177-row*63)*pow(sin(PI*.77*(p+.054)),.86)+10*jitter()
    vane(x,y,tx,ty,-8-jitter()*4,28-row*4,.81+.18*jitter(),2)
   }
  }
  silk([891,316,610,264,553,157,212,153],[889,408,660,356,432,253,221,167],52,.85,3)
  silk([861,393,580,288,490,213,255,187],[884,455,630,314,377,263,317,203],35,.57,4)
  silk([854,295,650,265,517,183,348,170],[895,371,604,257,591,265,336,193],31,.94,3)
  silk([712,297,581,250,440,188,321,176],[650,274,510,217,318,222,182,119],24,.87,3)
  c.restore()
 }
 // Breast and layered mantle.
 const breast=new Path2D('M846 298 Q1007 176 1199 296 C1286 386 1208 628 1019 659 C851 604 817 465 846 298Z')
 shape(breast,ink)
 for(let row=0;row<5;row++){
  const m=13+row*2, w=156+row*5
  for(let i=0;i<=m;i++){
   const a=i/m*2-1,d=abs(a),x=1027+a*w,y=661-row*52-88*d*d
   vane(x-a*18,max(299,y-112),x+9*jitter(),y+15*jitter(),a*11+7*jitter(),25,.63+.2*rand(),2)
  }
 }
 for(let s of [-1,1]){
  c.save()
  if(s>0){c.translate(2074,0);c.scale(-1,1)}
  silk([897,280,820,301,821,502,919,573],[938,284,835,315,856,500,970,582],37,.67,3)
  silk([910,335,791,479,994,575,1024,644],[906,304,881,458,948,540,1026,598],33,.5,4)
  c.restore()
 }
 // Facial discs. Both optical centres coincide with the natural owl's eyes.
 shape(new Path2D('M855 358 Q865 251 970 239 Q1038 216 1105 238 C1224 242 1280 445 1042 488 C915 490 863 453 855 358Z'),ink,.96)
 for(const s of [-1,1]){
  c.save()
  if(s>0){c.translate(2082,0);c.scale(-1,1)}
  const X=983,Y=350
  silk([916,262,822,333,856,470,1022,485],[934,264,897,350,875,432,1019,467],54,.74,5)
  silk([923,311,864,367,996,446,1030,479],[913,365,928,425,1009,467,1039,486],28,.7,4)
  for(let i=0;i<390;i++){
   const u=i/390, a=-2.21+u*4.93
   const x=Math.cos(a),y=Math.sin(a)
   const span=92+15*sin(a*2)+rand()*24
   const start=29+rand()*9
   const q=new Path2D()
   q.moveTo(X-x*start,Y+y*start)
   q.quadraticCurveTo(X-x*68-4*y,Y+y*60-8*x,X-x*span+4*jitter(),Y+y*span+4*jitter())
   line(q,i%8?mist:snow,(.12+rand()*.58)*(.6+.4*cos(a*7)**2),.63+.84*rand())
  }
  silk([1039,468,895,477,872,332,962,273],[1005,465,918,474,894,335,969,287],27,.62,3)
  silk([1040,460,983,404,939,450,899,377],[1043,438,990,381,942,426,917,380],28,.64,2)
  shape(arc(X,Y,30),'#061125')
  line(arc(X,Y,30),snow,.79,1.6)
  for(let i=0;i<290;i++){
    const a=tau*i/290, p=new Path2D(),r=21+5*rand()
    p.moveTo(X+12*cos(a),Y+12*sin(a))
    p.lineTo(X+r*cos(a+.06),Y+r*sin(a+.06))
    line(p,i%5===0?'#fff2b4':i%3===0?'#ed7a20':'#ffb23b',.58+.41*rand(),.8+rand()*.8)
  }
  if(print){
    c.globalCompositeOperation='destination-out'
    c.fillStyle='#000';c.globalAlpha=.92;c.fill(arc(X,Y,23))
    c.globalCompositeOperation='source-over'
  }
  shape(arc(X+2,Y-2,print?15:13),'#020910')
  line(arc(X,Y,24), '#ffcb78',.96,1.55)
  shape(arc(X-s*6,Y-8,3.5),snow,.98)
  // Upright ear tufts, converging at the bridge.
  silk([1019,339,977,273,851,264,888,145],[1024,337,980,281,970,168,888,145],56,1.03,3,true)
  silk([1031,348,948,317,911,243,886,142],[1032,344,987,290,974,278,893,156],33,.89,4)
  silk([910,217,935,291,965,301,1041,370],[910,205,962,275,953,342,1040,365],19,.88,2)
  c.restore()
 }
 silk([958,238,985,245,999,343,1041,361],[1109,237,1077,236,1084,345,1041,361],83,.79,5,true)
 silk([975,244,1005,224,1086,225,1107,244],[977,257,1018,231,1057,235,1108,254],23,.74,2)
 silk([963,237,1002,291,1011,286,1043,367],[1117,237,1075,296,1075,288,1043,367],45,.65,6)
 const bill=new Path2D('M1043 367 Q1068 390 1044 451 Q1023 400 1043 367')
 shape(bill,'#050f27')
 line(bill,mist,.87,1.45)
 silk([1043,370,1032,393,1038,421,1044,450],[1043,368,1049,393,1043,399,1044,433],9,.78,1)
 c.globalAlpha=1
 return image
}

// Etching each feather takes tens of thousands of strokes. Do this only
// once, off the scroll thread, and transfer both layers without copying.
self.onmessage = ({data: {width, economical}}) => {
  const engraving = etch(width, economical).transferToImageBitmap()
  const outline = etch(width, economical, true).transferToImageBitmap()
  const highlights = economical ? plumes.filter((_, i) => i % 2 === 0) : plumes
  self.postMessage({ engraving, outline, plumes: highlights }, [engraving, outline])
  self.close()
}
