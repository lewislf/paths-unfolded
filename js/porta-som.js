/* som de porta sintetizado (sem arquivo de áudio): rangido abrindo e a batida da porta fechando */
let ctx=null;
function ruido(dur){const n=ctx.sampleRate*dur|0,b=ctx.createBuffer(1,n,ctx.sampleRate),d=b.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=Math.random()*2-1;const s=ctx.createBufferSource();s.buffer=b;return s}
function rangido(t,dur){   // dobradiça: atrito que prende e solta (stick-slip), estalinhos em série soando em ressonâncias agudas da madeira
  const sr=ctx.sampleRate,n=sr*dur|0,b=ctx.createBuffer(1,n,sr),d=b.getChannelData(0);
  let fase=0;
  for(let i=0;i<n;i++){const u=i/n,taxa=28+50*Math.sin(Math.PI*u)**1.5+8*Math.sin(u*37);   // acelera no meio do giro e desacelera no fim
    fase+=taxa/sr;if(fase>=1){fase-=1;const a=.6+.4*Math.random();for(let k=0;k<sr*.0015&&i+k<n;k++)d[i+k]+=a*(Math.random()*2-1)*(1-k/(sr*.0015))}}
  const src=ctx.createBufferSource();src.buffer=b;
  const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=700;
  const g=ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.5,t+.06);g.gain.setValueAtTime(.5,t+dur*.75);g.gain.linearRampToValueAtTime(0,t+dur);
  src.connect(hp);
  for(const [f,q] of [[1450,14],[2350,12],[3600,9]]){const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.value=f;bp.Q.value=q;hp.connect(bp).connect(g)}
  g.connect(ctx.destination);src.start(t)}
function batida(t){   // porta fechando: baque grave e o estalo do trinco
  const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(140,t);o.frequency.exponentialRampToValueAtTime(70,t+.12);
  g.gain.setValueAtTime(.35,t);g.gain.exponentialRampToValueAtTime(.001,t+.16);o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+.32);
  const n=ruido(.06),lp=ctx.createBiquadFilter(),gn=ctx.createGain();lp.type='bandpass';lp.frequency.value=2500;
  gn.gain.setValueAtTime(.35,t+.02);gn.gain.exponentialRampToValueAtTime(.001,t+.08);n.connect(lp).connect(gn).connect(ctx.destination);n.start(t+.02)}
export function somPorta(){
  ctx??=new AudioContext();ctx.resume();const t=ctx.currentTime+.02;
  rangido(t,.55);batida(t+.75)}
