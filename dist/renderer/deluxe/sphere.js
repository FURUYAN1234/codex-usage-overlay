function createField(canvas){
 const c=canvas.getContext('2d'),tau=2*Math.PI
 let alert=false,running=true,active=0,t=0,yaw=0,pitch=0,drag=null,last=0,frame=0
 const unit=i=>{let v=Math.sin(i*319.43)*43674;return v-Math.floor(v)}
 const points=Array.from({length:420},(_,i)=>[unit(i+1),unit(i+600),unit(i+1500)])
 function glow(x,y,r,rgb,a){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'rgba('+rgb+','+a+')');g.addColorStop(1,'rgba('+rgb+',0)')
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
 }
 function draw(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const d=Math.min(devicePixelRatio,1.6)
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
  c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h)
  const low=document.getElementById('activity')?.offsetTop??h*.92,top=h*.09
  const r=Math.min(w*.297,(low-top)*.39),cy=(top+low)/2
  const light=canvas.id==='field'&&document.documentElement.dataset.theme==='light'
  c.save();c.translate(w*.5,cy);c.globalCompositeOperation=light?'source-over':'lighter'
  for(const [x,y,k] of points){
   c.fillStyle='rgba(104,180,255,'+(.08+k*.48*(.65+.35*Math.sin(t*2+k*81)))+')'
   c.fillRect((x-.5)*w,y*(h-93)-cy,1.45*k+.3,1.45*k+.3)
  }
  glow(-r*.43,-r*.24,r*1.47,'0,118,231',.17);glow(r*.56,r*.3,r*1.4,'104,26,235',.22)
  const orbit=(a,b,angle,speed,k)=>{
   c.save();c.rotate(angle)
   c.strokeStyle=light?'rgba(26,105,182,.43)':'rgba(93,178,255,.27)';c.lineWidth=.8;c.beginPath();c.ellipse(0,0,r*a,r*b,0,0,tau);c.stroke()
   let u=t*speed+k
   c.lineWidth=1.4;c.strokeStyle=k===1?'#927bff':'#4bcbff';c.beginPath();c.ellipse(0,0,r*a,r*b,0,u-.28,u);c.stroke()
   const x=r*a*Math.cos(u),y=r*b*Math.sin(u)
   glow(x,y,17,k===1?'171,101,255':'34,194,255',.94)
   c.beginPath();c.arc(x,y,3.1,0,tau);c.fillStyle='#e5ffff';c.fill()
   c.restore()
  }
  orbit(1.81,.6,-.31+.13*Math.sin(t*.3),.59,3.4)
  orbit(1.51,.79,.48+.12*Math.cos(t*.43),.41,1)
  for(let i=0;i<180;i++){
   const a=i*tau/180+t*.049,l=i%15===0?9:i%5===0?5:2,rr=r*1.14
   c.beginPath();c.moveTo(rr*Math.cos(a),rr*Math.sin(a));c.lineTo((rr+l)*Math.cos(a),(rr+l)*Math.sin(a))
   c.strokeStyle=light?(i%15===0?'#4f83be':'#abc7df'):(i%15===0?'#6797d9':'#243e62');c.lineWidth=1;c.stroke()
  }
  const a=t*.42+yaw,b=.43*Math.cos(t*.55)+pitch+.56,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b)
  const strength=active ? .112 : .068
  for(let i=0;i<=92;i++){
   const u=(i/92-.5)*Math.PI,cu=Math.cos(u),su=Math.sin(u)
   const rgb=light?(alert?(i<46?'212,74,18':'199,19,87'):i<46?'0,106,180':'85,44,203'):alert?(i<46?'255,200,78':'255,55,121'):i<46?'28,202,255':'145,81,255'
   c.beginPath()
   for(let j=0;j<=128;j++){
    const v=j/128*tau,sv=Math.sin(v),cv=Math.cos(v)
    const wave=Math.sin(3*v+u*4+t)*.75+Math.cos(4*u-t*1.4+2*sv)*.75+Math.sin(6*v-t*1.2+u*3)*.34
    const radius=r*(.91+strength*wave*cu+.021*Math.sin(9*u+t*1.2))
    const x=cu*cv*radius,z=cu*sv*radius,y=su*radius
    const x1=x*ca-z*sa,z1=x*sa+z*ca,y1=y*cb-z1*sb,z2=y*sb+z1*cb
    const sc=1/(1-z2/(r*5)),xx=(x1*.83+y1*.557)*sc,yy=(y1*.83-x1*.557)*sc
    j?c.lineTo(xx,yy):c.moveTo(xx,yy)
    if((i+j)%3===0){
     const bright=.34+.34*Math.sin(v*5+u*8-t*2)+.25*(z2/r+1)
     const s=(.5+bright)*sc
     c.fillStyle='rgba('+rgb+','+Math.max(.08,bright)+')';c.fillRect(xx,yy,s,s)
    }
   }
   c.strokeStyle='hsla('+((alert?325:183)+85*i/92)+',98%,61%,'+(.28+.23*Math.cos(u*9+t))+')'
   c.lineWidth=1;c.stroke()
  }
  glow(0,0,r*.67,'31,115,240',.44);glow(-r*.48,-r*.35,r*.51,'0,152,245',.27);glow(r*.52,r*.32,r*.57,'109,36,255',.32)
  for(let i=0;i<4;i++){
   const a=i*Math.PI/2+.18*Math.sin(t*.6),q=r*1.075
   c.strokeStyle=i%2?'#8064d5':'#41b8e2';c.beginPath();c.arc(0,0,q,a,a+.23);c.stroke()
  }
  c.restore()
 }
 function tick(ms){
  if(!running||document.hidden||document.body.classList.contains('mini')){frame=0;return}
  if(ms-last>=(active?38:72)){t+=Math.min(100,ms-last)*.001*(alert?2.7:active?1:.43);last=ms;draw()}
  frame=requestAnimationFrame(tick)
 }
 function resume(){if(!frame&&running)frame=requestAnimationFrame(tick)}
 canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,e.pointerId];canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{if(!drag)return;yaw+=(e.clientX-drag[0])*.012;pitch+=(e.clientY-drag[1])*.012;drag=[e.clientX,e.clientY,e.pointerId];draw()}
 const release=()=>{
  if(drag&&canvas.hasPointerCapture(drag[2]))canvas.releasePointerCapture(drag[2])
  drag=null
 }
 canvas.onlostpointercapture=()=>drag=null
 canvas.onpointerup=canvas.onpointercancel=release
 window.addEventListener('blur',release)
 new ResizeObserver(()=>{draw();resume()}).observe(canvas)
 new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
 document.addEventListener('visibilitychange',resume)
 return {alarm(v){alert=v;draw();resume()},set(n){if(n!==active){active=n;draw()}},play(v){running=v;draw();resume()}}
}