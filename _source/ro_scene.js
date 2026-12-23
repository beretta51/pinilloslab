/* ---------- Rooler, recreated from the app itself: the home turns and we go into the living room, a sofa that fits, new walls, the sun through a
   day of December, the measured plan. Every view of the home is a picture made by the app's own renderer (ro/a, ro/info.json: where things are on screen) ---------- */
const ROP=(()=>{try{
 const el=document.getElementById('scrr'),SY=ROSYM,I=ROINFO,NF=48,st=document.createElement('style');
 st.textContent=ROCSS+Object.keys(SY).map(k=>'.rox .sy-'+k+'{-webkit-mask-image:url('+SY[k].u+');mask-image:url('+SY[k].u+')}').join('');document.head.appendChild(st);
 const sy=(k,s,x)=>'<i class="sy sy-'+k+(x?' '+x:'')+'" style="width:'+(SY[k].w*s).toFixed(2)+'px;height:'+(SY[k].h*s).toFixed(2)+'px"></i>';
 const FLIP='arrow-trianglehead-left-and-right-righttriangle-left-righttriangle-right-semibold',
  TONE=['#4DC773','#F2F0EB','#E6DCC8','#C9B79A','#DCC6A0','#B88C66','#7A553B','#4C3729','#C9C9C7'],WOOD=['#D4B58E','#E6D8C0','#E9E3DA','#CC9A55','#A5623F','#7A553B','#4C3729','#A69D92'],
  WALL=[['White','#F2F0EB'],['Cream','#EFE6D3'],['Sand','#D9C7A8'],['Greige','#C9C2B6'],['Blush','#E3C4BA'],['Clay','#C98B6B'],['Mustard','#D8B354'],['Sage','#B7C4A9'],['Olive','#8E9775']],
  dots=(a,on)=>a.map((c,i)=>'<i style="background:'+c+'"'+(i===on?' class="on"':'')+'></i>').join(''),X=sy('xmark-semibold',14,'x'),
  bar=[['plus','Furniture'],['ruler','Measure'],['powerplug','Sockets'],['sun-max','Sunlight'],['square-grid-2x2','Tools']];
 /* the outline of what is selected: the hull of its box, as the app draws it */
 const hull=p=>{const s=p.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]),cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),half=q=>{const h=[];for(const v of q){while(h.length>1&&cr(h[h.length-2],h[h.length-1],v)<=0)h.pop();h.push(v)}h.pop();return h};return half(s).concat(half(s.slice().reverse()))},
  poly=p=>'<polygon points="'+hull(p).map(v=>v.join()).join(' ')+'" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="6" stroke-linejoin="round"/><polygon points="'+hull(p).map(v=>v.join()).join(' ')+'" fill="none" stroke="#2B33BF" stroke-width="3" stroke-linejoin="round"/>',
  TP=I.tape,im=(k,c)=>'<img alt="" class="'+(c||'')+'" data-k="'+k+'" src="'+ROIMG[k]+'">';
 el.innerHTML='<div class="rox"><div class="ro-sky"></div><div class="ro-w"><canvas width="432" height="940"></canvas>'+im('home')+im('day')+im('mustard','pt')+im('clay','pt')+I.sun.map(s=>im('s'+Math.round(s[0]*100))).join('')+
  '<svg class="tape" viewBox="0 0 402 874"><line x1="'+TP[0][0]+'" y1="'+TP[0][1]+'" x2="'+TP[1][0]+'" y2="'+TP[1][1]+'" stroke="#fff" stroke-width="4" stroke-linecap="round"/><line x1="'+TP[0][0]+'" y1="'+TP[0][1]+'" x2="'+TP[1][0]+'" y2="'+TP[1][1]+'" stroke="#2B33BF" stroke-width="2" stroke-linecap="round"/></svg>'+
  '<svg class="o1" viewBox="0 0 402 874">'+poly(I.sofa)+'</svg><svg class="o2" viewBox="0 0 402 874">'+poly(I.room)+'</svg></div>'+
  '<span class="ro-tp">5′ 6″</span><div class="ro-names">'+I.names[0].map(n=>'<span class="ro-n">'+n[0]+'</span>').join('')+'</div>'+im('plan','ro-plan')+
  '<div class="ro-sb"><span>9:41</span><span>'+sy('cellularbars-regular',15)+sy('wifi-regular',15)+sy('battery-100percent-regular',19)+'</span></div>'+
  '<span class="ro-p bk" style="left:12px;width:44px">'+sy('chevron-backward-bold',15)+'</span><span class="ro-p nm" style="left:62px;padding:0 12px;font-size:14px;gap:6px">Sample home'+sy('chevron-down-bold',9,'dn')+'</span>'+
  '<span class="ro-p wh off" style="left:12px;padding:0 15px 0 13px">'+sy('arrow-left-semibold',14)+'Whole home</span><span class="ro-p ro-sw" style="right:80px"><b class="d3 on">3D</b><b class="dp">Plan</b></span><span class="ro-p sh" style="right:12px;padding:0 12px">Share</span>'+
  '<div class="ro-up"><img alt="" src="'+ROIMG.mini+'">Go up to<br>Floor 2</div>'+
  '<div class="ro-bar">'+bar.map(b=>'<span><u>'+sy(b[0],20)+'</u>'+b[1]+'</span>').join('')+'</div>'+
  '<div class="ro-card c1 off" style="height:338px"><h4>Corner sofa</h4>'+X+'<div class="ok">'+sy('checkmark-circle-fill-semibold',15)+'It fits, and goes through the door with 4″ to spare</div><span class="lb" style="top:114px">Color</span><span class="nm" style="top:114px">Your own color</span><span class="wh" style="top:110px"><i style="background:#5E7F86"></i></span>'+
   '<div class="sws" style="top:149px">'+dots(TONE,-1)+'</div><span class="bt" style="left:20px;right:20px;top:202px">'+sy(FLIP,14)+'Corner on the other side</span><span class="bt k" style="left:20px;width:183px;top:268px">Try another</span><span class="bt" style="left:211px;width:70px;top:268px">Move</span><span class="bt" style="left:289px;width:69px;top:268px">More</span></div>'+
  '<div class="ro-card c2 off" style="height:343px"><h4>Living room</h4>'+X+'<span class="sub">288 ft² · 21′ 0″ × 13′ 9″</span><span class="lb" style="top:94px">Floor</span><span class="nm blue" style="top:94px">Wood'+sy('chevron-up-chevron-down',12)+'</span><span class="wh" style="top:90px"><i style="background:#D4B58E"></i></span><div class="sws" style="top:132px">'+dots(WOOD,0)+'</div>'+
   '<span class="lb" style="top:185px">Walls</span><span class="nm wn" style="top:185px">White</span><span class="wh ww" style="top:181px"><i></i></span><div class="sws wl" style="top:220px">'+dots(WALL.map(w=>w[1]),-1)+'</div><span class="bt k" style="left:20px;width:261px;top:273px">Add furniture here</span><span class="bt" style="left:289px;width:69px;top:273px">More</span></div>'+
  '<div class="ro-card c3 off" style="height:218px"><span class="tm"></span><span class="rs">Sunrise 7:50 AM · Sunset 5:18 PM</span><i class="sy sy-play-fill" style="right:67px;top:28px;width:14.5px;height:16.5px"></i>'+X+'<div class="ro-dial"><i class="nd"></i><span class="N"><b>N</b></span>'+sy('sun-max-fill-semibold',12,'su')+'</div>'+
   '<div class="ro-hr"><i></i></div><span class="mo">December'+sy('chevron-up-chevron-down',12)+'</span><span class="now">Now</span><span class="hint">Drag the N to where north is, so the sun comes in through the right windows.</span></div>'+
  '<span class="ro-tch"></span><i class="isl"></i></div>';
 const q=s=>el.querySelector(s),qa=s=>[...el.querySelectorAll(s)],root=q('.rox'),sky=q('.ro-sky'),world=q('.ro-w'),cv=q('canvas'),cx=cv.getContext('2d'),pic=k=>q('img[data-k="'+k+'"]'),day=pic('day'),hm=pic('home'),must=pic('mustard'),clay=pic('clay'),suns=I.sun.map(s=>pic('s'+Math.round(s[0]*100))),plan=pic('plan'),
  tape=q('.tape'),tp=q('.ro-tp'),o1=q('.o1'),o2=q('.o2'),names=q('.ro-names'),nm=qa('.ro-n'),c1=q('.c1'),c2=q('.c2'),c3=q('.c3'),bk=q('.bk'),hn=q('.ro-p.nm'),wh=q('.ro-p.wh'),swt=q('.ro-sw'),shr=q('.sh'),d3=q('.d3'),dp=q('.dp'),up=q('.ro-up'),bb=q('.ro-bar'),b4=qa('.ro-bar span')[3],
  wl=qa('.wl i'),wn=q('.wn'),wi=q('.ww i'),tm=q('.tm'),knob=q('.ro-hr i'),su=q('.su'),tch=q('.ro-tch');
 /* the hours of the slider: night, dusk, noon, over the 24 hours, around that day's sunrise and sunset */
 {const p=m=>(m/14.4).toFixed(2)+'%',N='rgb(28,33,112)',D='rgb(255,138,97)',M='rgb(133,153,247)',r=470,s=1038;q('.ro-hr').style.background='linear-gradient(90deg,'+[N+' 0',N+' '+p(r-60),D+' '+p(r),M+' '+p(r+90),M+' '+p(s-90),D+' '+p(s),N+' '+p(s+60),N+' 100%'].join()+')'}
 const S=(e,k,v)=>{const c=e._s||(e._s={});if(c[k]!==v){c[k]=v;e.style[k]=v}},C=(e,k,on)=>{on=!!on;const c=e._c||(e._c={});if(c[k]!==on){c[k]=on;e.classList.toggle(k,on)}},T=(e,v)=>{if(e._t!==v){e._t=v;e.textContent=v}},
  op=(e,o)=>{S(e,'opacity',o<=0?'0':o>=1?'1':o.toFixed(3));S(e,'display',o<=0?'none':'block')};
 const cl=(x,a,b)=>x<a?a:x>b?b:x,ez=x=>x<=0?0:x>=1?1:x*x*(3-2*x),win=(u,a,b)=>u>=a&&u<b,mix=(a,b,t)=>a+(b-a)*t;
 const fr=[];for(let i=0;i<NF;i++){const m=new Image();m.src=ROIMG['m'+(i<10?'0':'')+i];fr.push(m)}
 let shown=-1;const frame=i=>{if(i===shown)return;const m=fr[i];if(!m.complete||!m.naturalWidth){if(!m._w){m._w=1;m.onload=()=>{m._w=0;draw()}}return}shown=i;cx.drawImage(m,0,0,432,940)};
 /* the rooms' names, kept inside the screen and off each other */
 const NW=[95,102,69,44,85,68,71],NP=I.names.map(a=>{const p=a.map((n,i)=>[cl(n[1],NW[i]/2+8,394-NW[i]/2),n[2]-8]);for(let k=0;k<40;k++)for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++){const dx=(NW[i]+NW[j])/2+4-Math.abs(p[i][0]-p[j][0]),dy=34-Math.abs(p[i][1]-p[j][1]);if(dx>0&&dy>0){const s=(p[i][1]<=p[j][1]?1:-1)*dy/4;p[i][1]-=s;p[j][1]+=s}}return p});
 const DUR=[9.4,7.6,9.4,5.8];let sc=0,u=0,again=false;
 const draw=()=>{
  const A=sc===0,B=sc===1,D=sc===2,E=sc===3,
   f=A?Math.round(cl((u-1.5)/2.7,0,1)*(NF-1)):NF-1,close=!A||u>=4.35,
   sel=A?(u>=5.05?1:0):B?(u<.55?1:u<6.75?2:0):0,sun=D&&win(u,.6,8.5),
   hr=!D?12:12+6.5*ez((u-1.9)/4.7),k=(()=>{let i=0;while(i<I.sun.length-2&&hr>=I.sun[i+1][0])i++;return i})(),a=I.sun[k],b=I.sun[k+1],t=cl((hr-a[0])/(b[0]-a[0]),0,1),
   out=D?ez((u-8.5)/.5):0,on=D?ez((u-.6)/.4)*(1-out):0,night=sun&&hr>17.45,
   pl=E?ez((u-.5)/.3):A&&again?1-ez(u/.4):0,planUI=E&&u>=.5;
  /* the home: turning pictures, then the still of the living room with its walls and its light over it */
  if(!close||shown<0||(A&&u<4.7))frame(f);S(cv,'display',close&&u>4.7||!A?'none':'block');/* standing still, the whole home is a sharper picture too */op(hm,A?1-ez((u-1.6)/.12):0);op(day,A?ez((u-4.05)/.3):1);
  op(must,B?ez((u-1.95)/.35)*(u<4.4?1:0):0);op(clay,B?ez((u-3.95)/.35):D||E?1:0);
  suns.forEach((s,i)=>op(s,on<=0?0:i===k?on:i===k+1?t*on:0));
  const mc=(j,d)=>'rgb('+[0,1,2].map(i=>Math.round(mix(d[i],mix(a[j][i],b[j][i],t),on))).join()+')';
  S(sky,'background','linear-gradient('+mc(1,[112,135,242])+','+mc(2,[214,219,255])+')');
  S(world,'transform',sel?'translate(-16px,-62px) scale(1.08)':'none');
  op(o1,sel===1?1:0);op(o2,sel===2?1:0);const tv=close&&!planUI&&!(A&&u<4.5)&&sel!==1;op(tape,tv?1:0);op(tp,tv?1:0);
  {const z=sel?1.08:1,mx=(TP[0][0]+TP[1][0])/2*z-(sel?16:0),my=(TP[0][1]+TP[1][1])/2*z-(sel?62:0);S(tp,'transform','translate('+(mx-20).toFixed(1)+'px,'+(my-11).toFixed(1)+'px)')}
  const no=A?1-ez((u-1.55)/.45):0;op(names,no);if(no>0){const p=NP[Math.min(f,NP.length-1)];nm.forEach((e,i)=>S(e,'transform','translate('+(p[i][0]-NW[i]/2).toFixed(1)+'px,'+(p[i][1]-15).toFixed(1)+'px)'))}
  op(plan,pl);
  /* what is over it */
  const whole=A&&u<4.2;C(bk,'off',!whole);C(hn,'off',!whole);C(wh,'off',whole);C(swt,'off',sel>0);C(shr,'off',sel>0);C(d3,'on',!planUI);C(dp,'on',planUI);C(up,'off',!(whole||planUI));C(bb,'off',sel>0||sun);
  if(b4._p!==planUI){b4._p=planUI;b4.innerHTML='<u>'+sy(planUI?'arrow-left-and-right':'sun-max',20)+'</u>'+(planUI?'Sizes':'Sunlight');b4.className=planUI?'blue':''}
  C(c1,'off',sel!==1);C(c2,'off',sel!==2);C(c3,'off',!sun);C(root,'night',night);
  const w=B?(u<1.95?0:u<3.95?6:5):0;if(B){wl.forEach((e,i)=>C(e,'on',i===w));T(wn,WALL[w][0]);S(wi,'backgroundColor',WALL[w][1])}
  if(D){const m=Math.round(hr*60),h=Math.floor(m/60),az=mix(a[3],b[3],t)-53,x=30*Math.sin(az*Math.PI/180),y=-30*Math.cos(az*Math.PI/180);T(tm,((h+11)%12+1)+':'+String(m%60).padStart(2,'0')+(h<12?' AM':' PM')+' · December');S(knob,'transform','translateX('+(hr/24*240).toFixed(1)+'px)');S(su,'transform','translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px)');S(su,'opacity',hr>17.3?'.35':'1')}
  /* the finger */
  let p=null;if(A&&win(u,4.7,5.15))p=[232,356];else if(B){if(win(u,.2,.65))p=[318,278];else if(win(u,1.6,2.1))p=[334,734];else if(win(u,3.6,4.1))p=[287,734];else if(win(u,6.35,6.85))p=[355,533]}
  else if(D){if(win(u,.25,.7))p=[278,803];else if(win(u,1.55,6.9))p=[130+hr/24*240,710];else if(win(u,8.05,8.6))p=[355,657]}else if(E&&win(u,.15,.65))p=[290,88];
  if(p)S(tch,'transform','translate('+p[0].toFixed(1)+'px,'+p[1].toFixed(1)+'px)');C(tch,'on',!!p)};
 const put=domScreen(el);
 const go=(k,l)=>{again=k===0&&!!l;sc=k;u=0;/* have the next pictures ready before they are asked for */(k===0?[day]:k===1?[must,clay].concat(suns.slice(0,2)):k===2?suns.concat(plan):[]).forEach(e=>e.decode&&e.decode().catch(()=>{}))};
 const o={n:4,mesh:null,get sc(){return sc},
  tick(dt,active){if(!active){if(sc||u){go(0);draw()}return}u+=dt;if(u>=DUR[sc])go((sc+1)%4,1);draw()},
  next(){go((sc+1)%4,1);draw()},seek(a,b){again=false;sc=a;u=b;draw()},
  place(cam,W,H,on){put(o.mesh,cam,W,H,on)}};
 draw();window.__rop=o;return o}catch(e){window.__roerr=String(e&&e.stack||e);return null}})();
