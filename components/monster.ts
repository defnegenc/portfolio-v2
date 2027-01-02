import { forDark } from './color'

// A pressure front crosses the same lattice of type on each beat.
// A few struck columns carry the signal down after the front passes.
export function monsterField() {
  // Keep each front anchored for its whole lifetime. The opaque sheet
  // leaves broad bands above/below on phones and left/right on desktop.
  const start=Math.random(), offset=Math.random()
  let last=performance.now(), t=.34, x=-1, y=-1, strength=0
  return (ctx: CanvasRenderingContext2D,w:number,h:number,still:boolean,mx:number,my:number,pace:number,tint?:string)=>{
    const now=performance.now(), dt=Math.min(.08,(now-last)/1000)
    last=now
    const down=mx>=0 && my>=0 && mx<w && my<h
    if (!still) t+=dt*pace
    if (down) {
      const k=still||x<0 ? 1 : 1-Math.exp(-dt*14)
      x+=(mx-x)*k; y+=(my-y)*k
    }
    strength+=((down?1:0)-strength)*(still?1:1-Math.exp(-dt*6))
    ctx.clearRect(0,0,w,h)
    ctx.save()
    const ink=tint?forDark(tint):'#ff2039', step=w<650?11:13
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='400 '+(step+3)+'px "Fragment Mono", monospace'
    function ripple(cx:number,cy:number,f:number,amp:number,reach:number) {
      if(amp<.02)return
      const r=reach*(.07+f*.93),a=amp*Math.min(1,f*12,(1-f)*3.6)
      const glow=ctx.createRadialGradient(cx,cy,0,cx,cy,reach*.78)
      glow.addColorStop(0,ink);glow.addColorStop(1,'transparent')
      ctx.fillStyle=glow;ctx.globalAlpha=.17*a
      ctx.fillRect(cx-reach,cy-reach,2*reach,2*reach)
      for(let i=Math.max(0,Math.floor((cx-r-45)/step));i*step<Math.min(w,cx+r+45);i++){
        const px=i*step+step/2
        for(let j=Math.max(0,Math.floor((cy-r*.66-30)/step));j*step<Math.min(h,cy+r*1.34+60);j++){
          const py=j*step+step/2
          const d=Math.hypot(px-cx,(py-cy)/.66), lag=r-d+7*Math.sin(.055*px+.029*py)
          const seed=((i*349+j*67+i*j*29)%997)/997
          const front=Math.exp(-((lag/16)**2)),echo=.44*Math.exp(-(((lag-32)/9)**2))
          const rain=(i%6===2||i%11===1)&&py>cy && Math.abs(px-cx)<r*.76 ? Math.exp(-(((r*1.3-(py-cy)-Math.abs(px-cx)*.94)/38)**2)):0
          const v=Math.max(front,echo,rain)*a
          if(v<.045)continue
          ctx.fillStyle=tint?ink:seed<.05?'#4ef2ed':seed>.91?'#ff5c91':seed>.82?'#ff9129':ink
          ctx.globalAlpha=Math.min(1,v**.8*(.97+.42*seed))
          const glyph=seed>.953?'♥':seed>.47?'1':'0'
          ctx.fillText(glyph,px,py+front*2)
          if(v>.38) ctx.fillText(glyph,px,py+front*2)
        }
      }
    }
    const reach=Math.min(240,w*.46)
    for(let k=0;k<2;k++){
      const clock=t/2.5+k*.5
      const phase=still ? .57 : clock%1
      const beat=2*Math.floor(clock)-k+1
      const side=(beat+Math.floor(start*2))%2
      const along=(offset+beat*.618033989)%1
      const depth=(start+beat*.414213562)%1
      // Occasionally cross the shorter margin so all four sides light up.
      const cross=beat%5===3
      const horizontal=(w<=700)!==cross
      const span=horizontal?w:h, breadth=horizontal?h:w
      const pad=cross ? span*.38 : Math.min(span*.30,reach*(horizontal ? .75 : .63))
      const margin=w<=700 ? (horizontal?h*.29:w*.08) : (horizontal?64:Math.max(w*.055,(w-660)/2))
      const inset=margin*(.44+.12*depth)
      const u=pad+along*(span-2*pad), v=side?breadth-inset:inset
      ripple(horizontal?u:v,horizontal?v:u,phase,1-.36*strength,reach)
    }
    ripple(x,y,still ? .44 : (t/1.48)%1,strength,reach*.87)
    ctx.restore()
  }
}
