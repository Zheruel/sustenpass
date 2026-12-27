// One animal holds much the same high note across a run of calls.
export function marmot(ctx,near,inside){
  const rate=24000,r=Math.random,count=2+Math.floor(r()*3),pitch=2690+378*r(),rasp=.09+.11*r()
  const level=.035*near*(inside?.31:1),bright=near*(inside?.4:1)
  const wall=.082+.05*r(),taps=[[.017,.19],[.035,.11],[wall,.085],[wall+.021,.06],[wall+.058,.035]]
  const out=new Float32Array(rate*3.4)
  let end=0
  for(let k=0,at=0;k<count;k++,at+=.75+.21*r()){
    const n=Math.floor(rate*((k?.186:.208)+.038*r())),hz=pitch*(.986+.028*r()),vol=level*(k?.71+.23*r():1)
    const rise=.11+.18*r(),fall=.27+.21*r(),curl=.24+.13*r(),drift=.09*(r()-.5)
    const start=Math.round(at*rate),tail=new Float32Array(n)
    let phase=0,air=0,waver=0,echo=0,voice=0
    for(let i=0;i<n;i++){
      const t=i/n,noise=r()*2-1
      air+=.65*(noise-air);waver+=.023*(noise-waver)
      // Scoop up quickly, hang at the crest, then slide away as the breath runs out.
      const bend=t<rise?.32*(1-t/rise)**2:curl*((t-rise)/(1-rise))**3+drift*Math.sin(Math.PI*(t-rise)/(1-rise))
      phase+=2*Math.PI*hz/rate*(1-bend+.064*waver)
      const env=Math.min(1,i/180)*Math.min(1,(1-t)/fall)**.48
      const tone=Math.sin(phase)+bright*(rasp*Math.sin(2*phase)+.045*Math.sin(3*phase))
      const sample=vol*env*(tone*(1+.45*waver)+(.095+.38*bend)*air)
      voice+=(.55+.45*bright)*(sample-voice)
      out[start+i]+=voice
      tail[i]=echo+=.54*(voice-echo)
    }
    for(const [delay,gain] of taps){
      const offset=start+Math.round(delay*rate)
      for(let i=0;i<n;i++)out[offset+i]+=gain*tail[i]
      end=offset+n
    }
  }
  if(!ctx)return out.slice(0,end)
  const buffer=ctx.createBuffer(1,end,rate)
  buffer.copyToChannel(out.subarray(0,end),0)
  return buffer
}
