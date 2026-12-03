(()=>{let ctx=null,mestre=null,ligada=true,prox=0,passo=0;
  const ACORDES=[[57,60,64],[53,57,60],[48,52,55],[55,59,62]];   // lá menor, fá, dó, sol
  const hz=m=>440*2**((m-69)/12);
  function eco(){const n=ctx.sampleRate*2.5|0,b=ctx.createBuffer(2,n,ctx.sampleRate);
    for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n)**3}
    const cv=ctx.createConvolver();cv.buffer=b;return cv}
  function nota(m,t,dur,vol){
    const o=ctx.createOscillator(),o2=ctx.createOscillator(),g=ctx.createGain(),g2=ctx.createGain();
    o.type='triangle';o2.type='sine';o.frequency.value=hz(m);o2.frequency.value=hz(m)*2.002;g2.gain.value=.25;   // o harmônico dá o brilho de caixinha
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.015);g.gain.exponentialRampToValueAtTime(.0005,t+dur);
    o.connect(g);o2.connect(g2).connect(g);g.connect(mestre);o.start(t);o2.start(t);o.stop(t+dur+.05);o2.stop(t+dur+.05)}
  function agenda(){
    const b=60/66/2;   // colcheia a 66 bpm
    while(prox<ctx.currentTime+3){   // 3 s de folga: em aba de fundo o navegador só roda o timer a cada 1 s ou mais
      const ac=ACORDES[Math.floor(passo/16)%4],k=passo%16;
      if(k==0)ac.forEach(m=>nota(m-12,prox,b*14,.045));                                   // o acorde, grave e longo
      if(k%2==0)nota(ac[[0,1,2,1][(k/2)%4]]+12,prox,b*5,.03);                              // arpejo
      if((k==6||k==14)&&Math.random()<.55)nota(ac[Math.floor(Math.random()*3)]+24,prox,b*6,.022);   // uma nota solta de vez em quando
      prox+=b;passo++}}
  function liga(){
    if(!ctx){ctx=new AudioContext();mestre=ctx.createGain();mestre.gain.value=0;
      const ec=eco(),seco=ctx.createGain(),molhado=ctx.createGain();seco.gain.value=.7;molhado.gain.value=.45;
      mestre.connect(seco).connect(ctx.destination);mestre.connect(ec).connect(molhado).connect(ctx.destination);
      prox=ctx.currentTime+.1;setInterval(()=>{if(ligada)agenda()},250)}
    ctx.resume();if(ligada&&prox<ctx.currentTime)prox=ctx.currentTime+.1;
    mestre.gain.setTargetAtTime(ligada?.9:0,ctx.currentTime,.6)}
  addEventListener('pointerdown',liga);
  addEventListener('keydown',e=>{if(e.code=='KeyM'&&!e.repeat&&ctx)ligada=!ligada;liga()});
})();
