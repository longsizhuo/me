// OpenInvest wing rig, adapted from openinvest-site f4c4336 (2060 × 763).
import { ease } from './ease.js'

// All dimensions are in plate space. Positive z points towards the observer.
// At rest the inverse lens maps the two wing surfaces onto the original still.
const W=2060,H=763, CW=2340,CH=1515,F=3450
const NX=128,NY=54, STRIDE=6
const {sin,cos,abs,min,max}=Math
function lens(x,y,z){
 const q=1-z/F
 return [x*q,y*q,z]
}
function joint(pivot,flap,sweep,pitch){
 // Joint-local axes. Fold, feather the chord, then rotate the spar.
 const [ox,oy,oz]=pivot, c=cos(flap),s=sin(flap),a=cos(sweep),b=sin(sweep),h=cos(pitch),k=sin(pitch)
 return (v,w)=>{
   const x=v[0]-ox,y=v[1]-oy,z=v[2]-oz
   const u=x*a-z*b, depth=x*b+z*a, t=y*h-depth*k
   v[0]+=w*(u*c-t*s-x)
   v[1]+=w*(u*s+t*c-y)
   v[2]+=w*(y*k+depth*h-z)
 }
}
const root=lens(157,-68,0),elbow=lens(392,-111,4),wrist=lens(666,-189,-32)
function stroke(t){
 return -.26*ease(.042,.195,t)+1.03*ease(.195,.432,t)-.77*ease(.432,.744,t)
}
export function pose(p){
 const up=ease(.042,.198,p)*(1-ease(.198,.315,p))
 const drive=ease(.21,.443,p)*(1-ease(.443,.705,p))
 const returnWing=ease(.424,.571,p)*(1-ease(.571,.782,p))
 const shoulder=joint(root,stroke(p),.14*drive-.06*up,-.10*up+.17*drive)
 const arm=joint(elbow,.21*stroke(p-.026)-.27*returnWing,.155*drive-.25*returnWing,.25*drive-.18*returnWing)
 const tip=joint(wrist,.42*stroke(p-.060)+.22*returnWing,-.12*drive-.32*returnWing,-.30*drive+.27*returnWing)
 return {up,drive,returnWing,shoulder,arm,tip}
}

// The contour of each primary comes from the alpha channel. The face and tail
// have their own convex volume and are excluded from the wing skeleton.
function lattice(){
 const points=[],indices=[],data=new Float32Array((NX+1)*(NY+1)*STRIDE)
 for(let i=0;i<=NY;i++)for(let j=0;j<=NX;j++){
   const u=j/NX,v=i/NY,x=abs((u-.5)*W),y=(v-.5)*H
   const mantle=ease(142,269,x)*(1-(1-ease(205,315,x))*ease(55,187,y))
   const chord=(y+45+x*x*.00024)/248
   const airfoil=30-79*chord*chord-152*(x/1030)**2
   const breast=118*max(0,1-(x/256)**2-((y+48)/346)**2)
   const rest=lens(x,y,breast*(1-mantle)+airfoil*mantle)
   points.push({rest,side:u>=.5?1:-1,shoulder:mantle,arm:ease(314,492,x),tip:ease(581,792,x),chord})
   const n=i*(NX+1)+j
   data[n*STRIDE+3]=u;data[n*STRIDE+4]=v
   if(i&&j)indices.push(n-NX-2,n-NX-1,n,n-NX-2,n,n-1)
 }
 const xyz=[0,0,0]
 return {data,indices:new Uint16Array(indices),project(state){
   let n=0
   for(const point of points){
     const {rest,side,shoulder,arm,tip,chord}=point
     xyz[0]=rest[0];xyz[1]=rest[1];xyz[2]=rest[2]
     if(tip)state.tip(xyz,tip)
     if(arm)state.arm(xyz,arm)
     if(shoulder)state.shoulder(xyz,shoulder)
     const k=F/(F-xyz[2])
     data[n++]=side*k*xyz[0]/(CW/2);data[n++]=-k*xyz[1]/(CH/2);data[n++]=-xyz[2]/1200
     n+=2
     data[n++]=1+shoulder*(state.drive*(.04-.13*chord-.10*tip)-.085*state.up-.08*arm*state.returnWing)
   }
 }}
}
function renderer(gl,mesh){
 const program=gl.createProgram()
 function shader(type,source){
   const s=gl.createShader(type)
   gl.shaderSource(s,source);gl.compileShader(s);gl.attachShader(program,s);gl.deleteShader(s)
 }
 shader(gl.VERTEX_SHADER,`#version 300 es
 layout(location=0) in vec3 pos;
 layout(location=1) in vec3 tex;
 out vec3 uv;
 void main(){ gl_Position=vec4(pos,1.); uv=tex; }`)
 shader(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 in vec3 uv;
 uniform sampler2D plumage;
 out vec4 color;
 void main(){
   vec4 c=texture(plumage,uv.xy);
   if(c.a<.004)discard;
   color=vec4(min(c.rgb*uv.z,vec3(c.a)),c.a);
 }`)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null
 gl.useProgram(program)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW)
 for(let i=0;i<2;i++){
   gl.enableVertexAttribArray(i)
   gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,12*i)
 }
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
 for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE)
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
 gl.enable(gl.DEPTH_TEST)
 return (source,state,refresh)=>{
   mesh.project(state)
   gl.viewport(0,0,gl.canvas.width,gl.canvas.height)
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
   gl.bufferData(gl.ARRAY_BUFFER,mesh.data,gl.DYNAMIC_DRAW)
   if(refresh)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
   gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_SHORT,0)
 }
}

// Browsers without WebGL use the same projected vertices and visibility
// test. Limit only this software raster to a smaller output surface.
function software(canvas,mesh){
 const ctx=canvas.getContext('2d')
 if(!ctx)return null
 const atlas=document.createElement('canvas')
 atlas.width=1024;atlas.height=Math.round(1024*H/W)
 const ink=atlas.getContext('2d',{willReadFrequently:true})
 if(!ink)return null
 let texture,output,z
 const {data,indices}=mesh
 return (source,state,refresh)=>{
   mesh.project(state)
   const w=canvas.width,h=canvas.height
   if(refresh||!texture){
     ink.clearRect(0,0,atlas.width,atlas.height)
     ink.drawImage(source,0,0,atlas.width,atlas.height)
     texture=ink.getImageData(0,0,atlas.width,atlas.height).data
   }
   if(!output||output.width!==w){
     output=ctx.createImageData(w,h)
     z=new Float32Array(w*h)
   }
   const dest=output.data
   dest.fill(0);z.fill(2)
   for(let n=0;n<data.length;n+=STRIDE){
     data[n]=(1+data[n])*w*.5
     data[n+1]=(1-data[n+1])*h*.5
   }
   const tw=atlas.width-1,th=atlas.height-1
   for(let n=0;n<indices.length;n+=3){
     const a=indices[n]*STRIDE,b=indices[n+1]*STRIDE,c=indices[n+2]*STRIDE
     const x0=data[a],y0=data[a+1],x1=data[b],y1=data[b+1],x2=data[c],y2=data[c+1]
     const bx=x1-x0,by=y1-y0,cx=x2-x0,cy=y2-y0
     const d=bx*cy-by*cx
     if(abs(d)<.0001)continue
     const left=max(0,Math.ceil(min(x0,x1,x2))),right=min(w-1,max(x0,x1,x2))
     const top=max(0,Math.ceil(min(y0,y1,y2))),bottom=min(h-1,max(y0,y1,y2))
     for(let y=top;y<=bottom;y++){
       for(let x=left;x<=right;x++){
         const j=((x-x0)*cy-(y-y0)*cx)/d,k=(bx*(y-y0)-by*(x-x0))/d,i=1-j-k
         if(min(i,j,k)<-.00001)continue
         const pixel=y*w+x,depth=i*data[a+2]+j*data[b+2]+k*data[c+2]
         if(depth>=z[pixel])continue
         const u=Math.round(tw*(i*data[a+3]+j*data[b+3]+k*data[c+3]))
         const v=Math.round(th*(i*data[a+4]+j*data[b+4]+k*data[c+4]))
         const src=(v*atlas.width+u)*4,target=pixel*4,alpha=texture[src+3]
         if(alpha<1)continue
         z[pixel]=depth
         const shade=i*data[a+5]+j*data[b+5]+k*data[c+5]
         dest[target]=texture[src]*shade;dest[target+1]=texture[src+1]*shade
         dest[target+2]=texture[src+2]*shade;dest[target+3]=alpha
       }
     }
   }
   ctx.putImageData(output,0,0)
 }
}

export function wingbeat(source,schedule){
 const surface=document.createElement('canvas')
 surface.className='wing-volume'
 surface.setAttribute('aria-hidden','true')
 surface.style.cssText='inset:auto;top:'+((1-CH/H)*50)+'%;left:'+((1-CW/W)*50)+'%;width:'+100*CW/W+'%;height:'+100*CH/H+'%;display:none'
 let gl,draw,coat='',disabled=false
 function rest(){
   delete surface.dataset.draws
   surface.style.display='none'
   source.style.opacity=''
 }
 function lost(e){
   e.preventDefault();rest();disabled=true;draw=null
 }
 function restore(){
   gl=undefined;disabled=false;coat='';schedule()
 }
 surface.addEventListener('webglcontextlost',lost)
 surface.addEventListener('webglcontextrestored',restore)
 return {
   render(p,state,repaint){
     if(p<=.042||p>=.804||disabled){rest();return false}
     if(!draw){
       gl=surface.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true,preserveDrawingBuffer:true})
       const mesh=lattice()
       draw=gl?renderer(gl,mesh):software(surface,mesh)
       if(!draw){disabled=true;rest();return false}
       source.after(surface)
     }
     const w=Math.round(CW*Math.min(gl?W:928,source.width)/W)
     if(surface.width!==w){
       surface.width=w;surface.height=Math.round(w*CH/CW);coat=''
     }

     const id=String(p)
     draw(source,state,repaint || id!==coat)
     coat=id
     if(gl && !surface.dataset.draws) surface.dataset.draws='1'
     surface.style.display='block'
     source.style.opacity='0'
     return true
   },
   destroy(){
     rest()
     surface.removeEventListener('webglcontextlost',lost)
     surface.removeEventListener('webglcontextrestored',restore)
     gl?.getExtension('WEBGL_lose_context')?.loseContext()
     surface.remove()
   }
 }
}
