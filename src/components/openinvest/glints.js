// Moving highlights along the shafts traced in drawing.worker.js.
const { sin, cos, min, max, abs, pow, PI } = Math
const W = 2060
const mix = (a, b, t) => a + (b - a) * t
export function flare(ctx,plumes,t){
 const strength=ctx.globalAlpha
 ctx.lineCap='round'
 ctx.globalCompositeOperation='lighter'
 const clock=t*.33
 // Waves move out of the shoulders, then slide down individual shafts.
 for(const f of plumes){
  const {x,y,dx,dy,u,v,bend,breadth,power,phase}=f
  if(abs(x-1040)<194&&y<411)continue
  const offset=abs(x-1025)/1060
  const theta=clock*1.35-offset*.67+phase*.16-y*.00055
  const t0=theta-Math.floor(theta)
  for(const l of [-1,1]){
   const t1=t0+(l>0 ? .047 : 0)
   const fade=sin(PI*min(1,t1))
   if(fade<.07)continue
   ctx.strokeStyle=l>0?'#93d9ff':'#5298ef'
   for(let i=0;i<3;i++){
    const z=l*(.05+i*.31)
    const seg=.13+i*.047+phase*.11
    ctx.beginPath()
    for(let n=0;n<=8;n++){
     const q=max(.015,min(.987,t1-seg*(1-n/8)))
     const a=sin(q*PI), b=bend*a+z*breadth*pow(a,.53)*(.8+.24*q)
     ctx.lineTo(x+dx*q+u*b,y+dy*q+v*b)
    }
    ctx.globalAlpha=strength*min(.93,fade*fade*power*(i===0 ? .83 : .42))
    ctx.lineWidth=i===0?1.9:1.15
    ctx.stroke()
    if(i===0){
     ctx.lineWidth=5
     ctx.globalAlpha*=.16;ctx.stroke()
    }
   }
  }
 }
 // Long liquid glints along the leading edge.
 for(const side of [-1,1]){
  ctx.save()
  if(side===1){ctx.translate(W,0);ctx.scale(-1,1)}
  const L=clock+side*.032
  const position=1115-(L-Math.floor(L))*1400
  const g=ctx.createLinearGradient(position-260,0,position+100,0)
  g.addColorStop(0,'#52cbff00');g.addColorStop(.65,'#8ce4ff99')
  g.addColorStop(.87,'#effbff');g.addColorStop(1,'#acffff00')
  ctx.strokeStyle=g
  for(let i=0;i<19;i++){
   const z=i/18
   ctx.lineWidth=i%3===0?2:1
   ctx.globalAlpha=strength*(.52+.29*cos(i+t))
   ctx.beginPath();ctx.moveTo(884,308+z*101)
   ctx.bezierCurveTo(650,256+z*114,345,184+z*87,216+z*58,155+z*22)
   ctx.stroke()
  }
  ctx.restore()
 }
 for(const x of [983,1099]){
   const a=t*2.45
   ctx.beginPath();ctx.arc(x,350,25.1,a,a+.87)
   ctx.strokeStyle='#fff5c8';ctx.globalAlpha=strength*.91;ctx.lineWidth=2.5;ctx.stroke()
 }
}
