// Temporary ink adjustments on the saved real field. The next simulation
// frame starts from the unaltered pixels (including partial alpha).
export function treatments() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let copy: HTMLCanvasElement | undefined
  const response = new Float32Array(256)
  let gain=0, key='', x=0, y=0, e=0, t=0, down=false
  return {
    busy:()=>!!key || !!gain || e>0,
    draw(ctx: CanvasRenderingContext2D,w:number,h:number,mx:number,my:number,dt:number,
         paper:boolean,target:number,shake='',moving=true) {
      const still=reduced.matches || !moving
      gain += (target-gain)*(still?1:1-Math.exp(-dt*13))
      if (Math.abs(gain-target)<.012) gain=target
      const on=!!shake && mx>=0 && mx<w && my>=0 && my<h
      if (key!==shake) {
        key=shake; e=shake ? .84 : 0; t=0; down=false
        x=w*.37; y=h*.16
      }
      if (on) {
        if (!down) {x=mx;y=my;e=1;t=0}
        e=Math.min(1,e+Math.hypot(mx-x,my-y)/125)
        const k=still?1:1-Math.exp(-dt*21)
        x+=(mx-x)*k; y+=(my-y)*k
      }
      down=on
      t+=dt
      e*=Math.exp(-dt*(on?2.9:4))
      if(e<.008)e=0
      ctx.save()
      ctx.globalAlpha=1
      ctx.globalCompositeOperation='source-over'
      const c=ctx.canvas
      function snapshot(){
        const s=copy??=document.createElement('canvas')
        if(s.width!==c.width||s.height!==c.height){s.width=c.width;s.height=c.height}
        const b=s.getContext('2d')!
        b.globalCompositeOperation='copy'
        b.drawImage(c,0,0)
        return s
      }
      // A flex travels across a small patch, then loses its energy.
      if (shake && !still && (e||on)) {
        const source=snapshot(), R=Math.min(185,w*.33,h*.24)
        const phase=t*18, strength=Math.min(1,e*1.15+(on ? .14 : 0))
        const rx=c.width/w, ry=c.height/h
        ctx.save()
        ctx.resetTransform()
        ctx.globalCompositeOperation='copy'
        ctx.beginPath()
        ctx.rect(Math.floor((x-R)*rx),Math.floor((y-R)*ry),Math.ceil(2*R*rx),Math.ceil(2*R*ry))
        ctx.clip()
        ctx.clearRect(0,0,c.width,c.height)
        ctx.globalCompositeOperation='source-over'
        const unit=Math.max(6,Math.round(9*rx))
        for(let v=Math.max(0,Math.floor((y-R)*ry));v<Math.min(c.height,(y+R)*ry);v+=unit){
          for(let u=Math.max(0,Math.floor((x-R)*rx));u<Math.min(c.width,(x+R)*rx);u+=unit){
            const dx=(u+unit/2)/rx-x,dy=(v+unit/2)/ry-y
            const d=Math.hypot(dx,dy)/R
            const a=Math.max(0,1-d*d)**2*strength
            const sx=a*rx*8*Math.sin(phase-d*7+dy*.024)
            const sy=a*ry*3.2*Math.cos(phase*.78-d*4)
            ctx.drawImage(source,u+sx,v+sy,unit,unit,u,v,unit,unit)
          }
        }
        ctx.restore()
      }
      if(gain){
        // Scale contrast from the actual background. All three channels
        // share one gain, tapering off before a saturated channel clips.
        const frame=ctx.getImageData(0,0,c.width,c.height), data=frame.data
        const r=paper?244:10,g=paper?242:10,b=paper?236:10
        const scale=2**gain
        for(let j=0;j<256;j++) response[j]=gain<0?scale:scale/(1+(scale-1)*j/245)
        for(let i=0;i<data.length;i+=4){
          if(!data[i+3])continue
          const dr=data[i]-r,dg=data[i+1]-g,db=data[i+2]-b
          const k=response[Math.max(Math.abs(dr),Math.abs(dg),Math.abs(db))]
          data[i]=r+dr*k;data[i+1]=g+dg*k;data[i+2]=b+db*k
          if(data[i+3]<248 && gain>0)data[i+3]*=response[data[i+3]]
        }
        ctx.putImageData(frame,0,0)
      }
      ctx.restore()
    }
  }
}
