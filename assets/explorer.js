'use strict';
// studio-ui
const $=id=>document.getElementById(id);
const all=q=>[...document.querySelectorAll(q)];
const put=(id,value)=>{$(id).textContent=value};
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
const motionQuery=matchMedia('(prefers-reduced-motion: reduce)');
const {DATA,DESIGN,PHASES,IMAGES,MODEL_FILES}=JSON.parse($('project').textContent);
const thumbURL=key=>'assets/thumbs/'+key+'.webp';
const visionURL=key=>'assets/vision/'+key+'.webp';

// A missing responsive source can still use the full illustration or its thumbnail.
function recoverVision(){
  const art=$('visionArt'),small=$('smallVisionArt');
  if(!art.complete||art.naturalWidth)return;
  if(art.currentSrc.endsWith('-small.webp'))small.removeAttribute('srcset');
  else if(!art.src.includes('/thumbs/'))art.src=thumbURL(art.dataset.asset);
  else{art.style.visibility='hidden';return}
  pictureWait(art,art.closest('.hero'));
}

// Wait for the actual section, even on browsers that load lazy images far below the fold.
const nearView='IntersectionObserver' in window ? new IntersectionObserver(entries=>{
  for(const entry of entries){
    if(!entry.isIntersecting)continue;
    const image=entry.target;
    nearView.unobserve(image);
    image.src=visionURL(image.dataset.asset);
  }
},{rootMargin:'120px 0px'}) : null;
// A new request owns only its own view. Finishing an older request cannot
// remove a newer indicator. Cached media never needs to show the mark.
const pendingViews=new WeakMap();
function loadingMark(host,label,delay=140){
  pendingViews.get(host)?.();
  const badge=document.createElement('div');
  badge.className='fireflyWait';
  badge.setAttribute('role','status');
  badge.append($('firstLight').querySelector('svg').cloneNode(true),document.createTextNode(label));
  const show=()=>{
    host.setAttribute('aria-busy','true');
    host.append(badge);
  };
  const startTimer=delay?setTimeout(show,delay):null;
  if(!delay)show();
  const expiry=setTimeout(finish,20000);
  function finish(){
    if(pendingViews.get(host)!==finish)return;
    clearTimeout(startTimer);clearTimeout(expiry);
    host.removeAttribute('aria-busy');
    badge.remove();
    pendingViews.delete(host);
  }
  pendingViews.set(host,finish);
  return finish;
}
function imageReady(image){
  if(image.decode)return image.decode().catch(()=>{});
  if(image.complete)return Promise.resolve();
  return new Promise(resolve=>{
    function done(){
      image.removeEventListener('load',done);
      image.removeEventListener('error',done);
      resolve();
    }
    image.addEventListener('load',done);
    image.addEventListener('error',done);
  });
}
function pictureWait(image,host){
  const done=loadingMark(host,'Loading image…');
  imageReady(image).then(done);
}
function galleryWait(){
  const grid=$('gallery');
  if(!grid.clientWidth)return;
  const row=Array.from(grid.querySelectorAll('button:not([hidden]) img')).slice(0,2);
  const done=loadingMark(grid,'Opening the gallery…');
  // Let the browser schedule the visible lazy thumbnails before checking them.
  requestAnimationFrame(()=>Promise.all(row.map(imageReady)).then(done));
}
function openingReady(){
  const first=$('firstLight'),image=$('visionArt'),hero=image.closest('.hero');
  image.addEventListener('error',recoverVision);
  image.addEventListener('load',()=>image.style.visibility='');
  recoverVision();
  function reveal(){first.hidden=true}
  if(hero.closest('[data-page]').hidden){reveal();return}
  // Slow connections can still use the menu and text while the orchard loads.
  const fallback=setTimeout(()=>{
    reveal();
    if(!image.complete)pictureWait(image,hero);
  },1800);
  imageReady(image).then(()=>{clearTimeout(fallback);reveal()});
}

function pressed(q,k,value){all(q).forEach(el=>el.setAttribute('aria-pressed',String(el.dataset[k]===value)))}
function modal(title,html,photo=false){
  const d=$('dialog');d.classList.toggle('photo',photo);put('modalTitle',title);$('modalBody').innerHTML=html;
  if(!d.open)d.showModal();d.scrollTop=0;
}

// The film travels with the folder. Only open the local MP4 on a visitor's click.
function setupFilm(){
  const box=$('filmDialog'),video=$('filmVideo'),full=$('filmFull'),file=$('filmFile');
  const canExpand=(video.requestFullscreen && document.fullscreenEnabled) ||
                  video.webkitEnterFullscreen || video.webkitRequestFullscreen;
  let localURL;
  function release(){
    video.pause();
    video.removeAttribute('src');
    video.load();
    if(localURL)URL.revokeObjectURL(localURL);
    localURL=null;
  }
  function unavailable(){
    if(!box.open || !video.hasAttribute('src'))return;
    video.hidden=full.hidden=true;
    $('filmError').hidden=false;
    $('chooseFilm').focus({preventScroll:true});
  }
  function play(src){
    video.hidden=false;
    full.hidden=!canExpand;
    full.disabled=true;
    $('filmError').hidden=true;
    video.src=src;
    video.play().catch(error=>{
      // Browser playback preferences may require a second click on native controls.
      if(error.name==='NotAllowedError' && box.open)video.focus();
      else if(error.name!=='AbortError')unavailable();
    });
  }
  $('watchFilm').onclick=()=>{
    video.poster=$('filmPoster').src;
    box.showModal();
    play('Extras/FIREFLY.mp4');
  };
  video.onloadedmetadata=()=>{full.disabled=false};
  video.onerror=unavailable;
  full.onclick=async()=>{
    try{
      if(video.requestFullscreen && document.fullscreenEnabled)await video.requestFullscreen();
      else if(video.webkitEnterFullscreen)video.webkitEnterFullscreen();
      else video.webkitRequestFullscreen();
    }catch{video.focus()}
  };
  $('chooseFilm').onclick=()=>file.click();
  file.onchange=()=>{
    if(!file.files.length)return;
    release();
    localURL=URL.createObjectURL(file.files[0]);
    file.value='';
    play(localURL);
    video.focus();
  };
  $('filmClose').onclick=()=>box.close();
  box.onclick=e=>{
    if(e.target!==box)return;
    const r=box.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)box.close();
  };
  box.onclose=()=>{if(!box.open)release()};
  window.addEventListener('pagehide',()=>{if(box.open){video.pause();box.close()}});
}
setupFilm();

// Local solar time, east / north / up. Seasonal reference days have fixed
// declination. The projection and light map use the same world-space basis.
const solarStudy={latitude:44,season:'equinox',hour:12};
const studyDays={winter:['Winter solstice',-23.44],equinox:['Equinox',0],summer:['Summer solstice',23.44]};
const lightViews=new Set();
function sunAt(hour){
  const rad=Math.PI/180,phi=solarStudy.latitude*rad,delta=studyDays[solarStudy.season][1]*rad;
  const H=(hour-12)*15*rad,meridian=Math.cos(delta)*Math.cos(H);
  const x=-Math.cos(delta)*Math.sin(H);
  const y=Math.cos(phi)*Math.sin(delta)-Math.sin(phi)*meridian;
  const z=Math.sin(phi)*Math.sin(delta)+Math.cos(phi)*meridian;
  const h=Math.hypot(x,y),altitude=Math.atan2(z,h)/rad;
  const azimuth=(Math.atan2(x,y)/rad+360)%360;
  const span=Math.acos(clamp(-Math.tan(phi)*Math.tan(delta),-1,1))/rad/15;
  return {sun:[x,y,z],across:[-y/h,x/h,0],rising:[-z*x/h,-z*y/h,h],
    altitude,azimuth,sunrise:12-span,sunset:12+span};
}
function solarClock(h){
  const t=Math.round(60*h);
  return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
}
function skyAt(hour){
  const sun=sunAt(hour),a=sun.altitude;
  const n=clamp((5-a)/17,0,1),night=n*n*(3-2*n);
  const amber=Math.exp(-(((a-3)/8)**2));
  const label=a<-12?'Night':a<=1e-6?(hour<12?'Dawn':'Dusk'):
    Math.abs(hour-12)<.025?'Noon':a<7?(hour<12?'Sunrise':'Golden hour'):hour<12?'Morning':'Afternoon';
  const color=(a,b,c)=>'rgb('+a.map((v,i)=>Math.round((v+(b[i]-v)*amber)*(1-night)+c[i]*night)).join(',')+')';
  return {...sun,night,amber,label,zenith:color([128,184,211],[148,146,185],[10,27,51]),
    horizon:color([252,245,218],[255,175,90],[57,78,98]),ground:color([110,139,81],[163,138,75],[23,45,49])};
}
function lightBackdrop(el,hour){
  const sky=skyAt(hour);
  el.style.background='linear-gradient('+sky.zenith+','+sky.horizon+' 56%,'+sky.ground+' 77%)';
  el.classList.toggle('dusk',sky.night>.45);
  return sky;
}
function lightControl(key){
  return '<div class="sunTrack"><button class="sunMark" type="button" aria-label="Switch between solar noon and dusk">☀</button><input type="range" aria-label="Local solar time" min="3" max="21" step="0.05" id="'+key+'" value="12"><button class="sunInfo" type="button" aria-haspopup="dialog" aria-controls="sunStudy"></button><button type="button" class="sunPlay" aria-label="Play a day of light" title="Play a day of light">▶</button></div>';
}
function changeLight(hour){
  solarStudy.hour=clamp(hour,3,21);
  const sky=skyAt(solarStudy.hour);
  for(const apply of lightViews)apply(solarStudy.hour,sky);
}
function showSunStudy(el){
  const box=$('sunStudy'),lat=$('sunLatitude'),season=$('sunSeason'),clock=$('sunClock');
  lat.value=solarStudy.latitude;season.value=solarStudy.season;clock.value=solarStudy.hour;
  const report=()=>{
    const s=skyAt(+clock.value),degrees=n=>n.toFixed(1)+'°';
    $('sunNow').textContent=solarClock(+clock.value)+' · '+s.label;
    $('sunBearing').textContent=s.altitude>1e-6?degrees(s.azimuth):'Below horizon';
    $('sunHeight').textContent=degrees(s.altitude);
    $('shadeBearing').textContent=s.altitude>1e-6?degrees((s.azimuth+180)%360):'No direct sun';
    $('sunHours').textContent=solarClock(s.sunrise)+' – '+solarClock(s.sunset);
    for(const b of box.querySelectorAll('[data-solar-hour]'))b.setAttribute('aria-pressed',String(Math.abs(+b.dataset.solarHour-clock.value)<.025));
  };
  function apply(){
    if(!lat.checkValidity())return;
    solarStudy.latitude=lat.valueAsNumber;solarStudy.season=season.value;
    changeLight(+clock.value);report();
  }
  lat.oninput=season.onchange=clock.oninput=apply;
  box.onkeydown=e=>e.stopPropagation();
  for(const b of box.querySelectorAll('[data-solar-hour]'))b.onclick=()=>{clock.value=b.dataset.solarHour;apply()};
  $('sunDone').onclick=()=>{if(lat.reportValidity()){apply();box.close();el.focus({preventScroll:true})}};
  box.onclick=e=>{
    const b=box.getBoundingClientRect();
    if(e.target===box&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))box.close();
  };
  const stage=el.closest('.mapImage')?$('freeView'):$('stage');
  $('sunFallback').hidden=stage.dataset.shadow==='map';
  report();box.showModal();
}
function daylight(keys,update){
  const items=keys.map(id=>$(id));
  let frame=0,previous;
  const apply=(hour,sky)=>{
    const label=solarClock(hour)+' · '+sky.label;
    const title=label+' · Solar time · '+solarStudy.latitude+'° N · '+studyDays[solarStudy.season][0];
    for(const el of items){
      el.value=hour;el.title=title;el.setAttribute('aria-valuetext',title);
      const rise=(sky.sunrise-3)*100/18,set=(sky.sunset-3)*100/18;
      const strip='linear-gradient(90deg,#272c4c 0%,#ed995b '+rise+'%,#90c6dc 50%,#f8bb60 '+set+'%,#272c4c 100%)';
      if(el.style.getPropertyValue('--sunstrip')!==strip)el.style.setProperty('--sunstrip',strip);
      const toNoon=sky.altitude<=1e-6;
      el.previousElementSibling.textContent=toNoon?'☾':'☀';
      el.previousElementSibling.title=toNoon?'Go to solar noon':'Go to dusk';
      const info=el.nextElementSibling;
      info.textContent=solarClock(hour)+' ▾';
      info.title=title+' · Sun settings';
      info.setAttribute('aria-label','Sun settings · '+title);
    }
    update(hour,sky);
  };
  function status(active){
    for(const el of items){
      const btn=el.parentElement.querySelector('.sunPlay'),label=active?'Pause daylight':'Play a day of light';
      btn.setAttribute('aria-label',label);btn.title=label;btn.textContent=active?'Ⅱ':'▶';btn.hidden=motionQuery.matches;
    }
  }
  function stop(){if(frame)cancelAnimationFrame(frame);frame=0;status(false)}
  function advance(now){
    if(document.hidden||motionQuery.matches){stop();return}
    if(!previous||now-previous>=40){
      changeLight(solarStudy.hour+(previous?Math.min(now-previous,150):0)*.00058);
      previous=now;
    }
    if(solarStudy.hour>=21){stop();return}
    frame=requestAnimationFrame(advance);
  }
  function toggle(){
    if(frame){stop();return}
    if(motionQuery.matches)return;
    if(solarStudy.hour>=20.95||solarStudy.hour===12)changeLight(Math.max(3,Math.floor(sunAt(12).sunrise)-.5));
    previous=0;status(true);frame=requestAnimationFrame(advance);
  }
  for(const el of items){
    el.oninput=()=>{stop();changeLight(+el.value)};
    el.parentElement.querySelector('.sunPlay').onclick=toggle;
    el.nextElementSibling.onclick=()=>{stop();showSunStudy(el.nextElementSibling)};
    el.previousElementSibling.onclick=()=>{stop();const s=sunAt(solarStudy.hour);changeLight(s.altitude<=1e-6?12:Math.min(21,Math.round((s.sunset+.4)*20)/20))};
  }
  lightViews.add(apply);apply(solarStudy.hour,skyAt(solarStudy.hour));status(false);
  motionQuery.addEventListener('change',stop);
  return {stop,change:changeLight,toggle,get hour(){return solarStudy.hour}};
}

function compass(el,c){
  const angle=Math.atan2(c.r[1],c.u[1])*180/Math.PI;
  el.setAttribute('transform','rotate('+angle+' 20 20)');
}

// Optional landscape study. Geometry lives only in the rendering buffer, outside
// the authored model, its bounds and the geometry download. All distances in m.
function woodland(mesh,wide=false){
  const cache=woodland.cache??=new Map();
  if(!cache.has(wide))cache.set(wide,growWoodland(wide));
  const field=cache.get(wide),vertices=new Float32Array(mesh.vertices.length+field.length);
  vertices.set(mesh.vertices);vertices.set(field,mesh.vertices.length);
  return {...mesh,vertices};
}
function growWoodland(wide){
  const {sin,cos,abs,min,max,PI,hypot}=Math,turn=2*PI;
  let seed=20261214;
  function random(){seed=Math.imul(1664525,seed)+1013904223|0;return (seed>>>0)/4294967296}
  const signed=()=>2*random()-1,limit=n=>max(0,min(n,1));
  const tint=(c,t)=>[t*c[0],t*c[1],t*c[2]],blend=(a,b,t)=>[a[0]*(1-t)+b[0]*t,a[1]*(1-t)+b[1]*t,a[2]*(1-t)+b[2]*t];
  const polar=(p,a,r,z)=>[p[0]+cos(a)*r,p[1]+sin(a)*r,p[2]+z];
  // Ground uses tag 2, meadow 2.25. One constant bearing per tree lets the
  // orbital viewer clear foreground crowns coherently as the camera turns.
  let tag=2,buf=new Float32Array(30*(wide?116000:90000)),at=0;
  function putVertex(p,c,n){
    buf[at++]=p[0];buf[at++]=p[1];buf[at++]=p[2];
    buf[at++]=n[0];buf[at++]=n[1];buf[at++]=n[2];
    buf[at++]=c[0];buf[at++]=c[1];buf[at++]=c[2];buf[at++]=tag;
  }
  const sky=[0,0,1];
  function tri(a,b,c,paint,mid=paint,end=paint,n=sky){
    if(at+30>buf.length){const next=new Float32Array(buf.length+30*20000);next.set(buf);buf=next}
    putVertex(a,paint,n);putVertex(b,mid,n);putVertex(c,end,n);
  }
  const level=wide?.045:.03,core=wide?22:7.65;
  const pathX=y=>{const d=max(0,-y-(wide?10:6.35));return .4*min(7,d)*(sin(d*.3)-.1)};
  const pathW=y=>1.01+.17*cos((y+6.35)*.62);
  function terrain(x,y){
    const slope=limit((hypot(x-(wide?5:0),y-(wide?2:0))-core)*.15);
    const nearTrail=y>-5?0:limit((pathW(y)+3.64-abs(x-pathX(y)))*.67)*limit(-y-5);
    const approach=wide?0:.12*nearTrail*limit(1+(y+6.25)*.36);
    const relief=.4+.37*cos(x*.42+y*.22)+.31*sin(y*.74-x*.16)+.58*cos(x*.16-y*.29);
    const bedding=limit(1.3-hypot(max(0,abs(abs(x)-4.9)-1.1),max(0,abs(y+3.7)-.36))*1.48);
    const grade=level+approach+slope*max(0,relief)*(1-.98*nearTrail);
    return min(.104+5*slope,grade+(.104-grade)*bedding);
  }
  const building=(x,y)=>min(max(abs(x),abs(y),(abs(x)+abs(y))*.7071)-6.4,wide?hypot(x-15,y)-5.4:100);
  const fieldNoise=(x,y)=>.5+.22*sin(x*1.27+sin(y*1.8))+.18*cos(y*1.75+x*1.33)+.1*sin(x*4.2-y*3.2);
  const forest=[];
  function plant(a,r,h,type,detail){
    const x=r*cos(a)+(wide?5:0),y=r*sin(a)+(wide?2:0);
    if(y<-6&&abs(x-pathX(y))<pathW(y)+1.25)return;
    forest.push([x,y,h,type,detail]);
  }
  for(let layer=0;layer<3;layer++){
    const count=(wide?[32,48,56]:[19,32,50])[layer];
    for(let i=0;i<count;i++){
      const a=(i+.33*signed())*turn/count,r=(wide?24:12)+layer*(wide?6:7)+signed()*1.5;
      const birch=random()<(layer===0?.46:.19);
      plant(a,r,5.6+layer*1.7+random()*5.2,birch,2-layer);
      if(layer===0&&birch)plant(a+1.2/r,r+.55,4.3+random()*3.2,true,1);
    }
  }
  // Coarse and fine colour variation under a soft canopy shadow.
  function shade(x,y){
    let occlusion=.0;
    for(const [tx,ty,h] of forest){
      const dx=x-tx,dy=y-ty;
      if(abs(dx)>7||abs(dy)>7)continue;
      const shadow=1-(dx*dx+dy*dy)*18/(h*h);
      if(shadow>0)occlusion=max(occlusion,shadow);
    }
    const contact=limit(1-building(x,y)*1.5);
    const light=.83+.22*fieldNoise(x*.57,y*.57)+.075*signed();
    return light*(1-.32*occlusion*(.64+.57*fieldNoise(x*2,y*2)))*(1-.33*contact);
  }
  const dense=[.104,.193,.069],dry=[.47,.48,.181];
  function ground(x,y){
    const d=building(x,y),noise=fieldNoise(x,y);
    const stone=limit((.89-d)*2.25+signed()*.14);
    const base=blend(dense,dry,limit(noise*.62+fieldNoise(.4*x,.4*y)*.47));
    const color=blend(base,[.44,.406,.3],stone);
    return [[x,y,terrain(x,y)],tint(color,shade(x,y))];
  }
  const half=53,center=wide?2:0;
  let previous;
  const spacing=i=>i*(wide?.43:.245)+.00022*i*i*i;
  for(let j=-half;j<=half;j++){
    const row=[];
    for(let i=-half;i<=half;i++){
      const c=ground(spacing(i)+signed()*.07,center+spacing(j)+signed()*.07);
      if(previous&&row.length){
        const k=row.length,a=previous[k-1],b=previous[k],d=row[k-1];
        tri(a[0],b[0],d[0],a[1],b[1],d[1]);tri(d[0],b[0],c[0],d[1],b[1],c[1]);
      }
      row.push(c);
    }
    previous=row;
  }
  // Graded gravel ramp descending from the existing south entrance.
  function pathPoint(y,q){
    const x=pathX(y)+q*pathW(y);
    return [x,y,terrain(x,y)+(wide?.027:.018)+max(0,-y-core)*.001];
  }
  const stone=[.619,.528,.36],pebble=[.68,.606,.457];
  previous=null;
  for(let i=0;i<164;i++){
    const y=-(wide?9.12:6.27)-i*.185,row=[];
    for(let j=0;j<=6;j++){
      const q=(j-3)/3+.03*signed();
      const p=pathPoint(y,q),c=tint(stone,(.96-.27*abs(q)**3+.073*signed())*shade(p[0],p[1]));
      if(previous&&j>0){
        const [a,b]=[previous[j-1],previous[j]],d=row[j-1];
        tri(a[0],d[0],b[0],a[1],d[1],b[1]);tri(p,b[0],d[0],c,b[1],d[1]);
      }
      row.push([p,c]);
    }
    previous=row;
  }
  for(let i=0;i<1050;i++){
    const y=-(wide?9.14:6.3)-random()**2*11,q=signed()*1.1,p=pathPoint(y,q);
    const r=.014+random()*.042;p[2]+=.006;
    tri(p,polar(p,0,r,0),polar(p,1.1,r,.003),tint(pebble,(.78+.32*signed())*shade(p[0],p[1])));
  }
  tag=2.25;
  const flowerColors=[[.98,.64,.093],[.99,.94,.75],[.59,.35,.77],[.99,.86,.57],[.75,.33,.13]];
  const fern=[.071,.17,.047],leaf=[.42,.535,.139],straw=[.71,.64,.26];
  // Softly varying drifts of grasses, bright heads and occasional seed spires.
  for(let patch=0;patch<(wide?302:202);patch++){
    const a=random()*turn,r=(wide?6:5.7)+random()**1.4*(wide?15:7.8);
    const px=r*cos(a),py=r*sin(a),flower=flowerColors[patch%flowerColors.length];
    const tall=.19+random()*.33,bloom=random()>.38;
    for(let i=0;i<22;i++){
      const x=px+signed()*.82,y=py+signed()*.78;
      if(building(x,y)<.69||y<-4.8&&abs(x-pathX(y))<pathW(y)+.035||abs(y+3.72)<.44&&abs(x)>3.68&&abs(x)<6.11)continue;
      if(wide){
        // Clear the two south entrances, linking walk, work court and gardens.
        if(x>-2&&x<18&&y>-10&&y<-4 || x>5&&x<13&&y<6 || x>-8&&x<4&&y>4&&y<15)continue;
      }
      const p=[x,y,terrain(x,y)-.026],h=tall*(.48+random()*.66),light=shade(x,y);
      const root=tint(fern,.89*light),tips=tint(blend(leaf,straw,random()*.57),light*(.86+.38*random()));
      for(let j=0;j<4;j++){
        const dir=random()*turn,b=polar(p,dir,.037,0),v=polar(b,dir,h*(.16+.4*random()),h*(.52+.45*random()));
        const width=.012+h*.028;
        tri(polar(b,dir-1.57,width,0),polar(b,dir+1.57,width,0),v,root,root,tips);
      }
      if(!bloom||random()<.42)continue;
      const v=polar(p,random()*turn,h*.27,h*1.15),c=tint(flower,.82+.24*random());
      tri(p,polar(p,0,.019,0),v,root,root,tips);
      if(patch%5===2){
        tri(polar(v,0,.042,0),polar(v,PI,.042,0),polar(v,0,.012,.17),c,c,blend(c,[1,.83,1],.52));
        tri(polar(v,1.57,.037,.02),polar(v,-1.57,.038,.02),polar(v,0,.012,.17),c);
      }else{
        const dir=random()*turn,w=.027+random()*.034;
        for(let j=0;j<4;j++){
          const f=dir+j*PI/2;
          tri(v,polar(v,f-.81,w,.017),polar(v,f+.81,w,.039),[.94,.57,.075],c,c);
        }
      }
    }
  }
  function branch(a,b,r,tip,c,segments=5){
    for(let i=0;i<segments;i++){
      const t=i*turn/segments,u=(i+1)*turn/segments;
      const v=polar(a,t,r,0),w=polar(a,u,r,0),s=polar(b,t,tip,0);
      const n=[cos((u+t)/2),sin((u+t)/2),.04];
      tri(v,w,s,c,c,c,n);tri(w,polar(b,u,tip,0),s,c,c,c,n);
    }
  }
  // Uneven evergreen whorls. Folded boughs have dark cores, lateral
  // fingers and bright upturned ends instead of stacked cone silhouettes.
  function fir(p,h,lod){
    const bark=[.134,.083,.042],needles=blend([.039,.113,.071],[.125,.261,.158],random());
    const spread=h*(.159+.074*random()),bare=.13+.23*random(),rows=6+lod*3;
    const bend=signed()*.38;
    const center=t=>[p[0]+bend*t*t,p[1]+.15*sin(3*t),p[2]+h*t];
    branch(p,center(.95),.014*h,.013,bark);
    for(let j=0;j<rows;j++){
      const f=j/rows,t=bare+(1-bare)*f,base=center(t),trunk=center(t+(1-bare)*1.95/rows);
      const r=spread*(.14+.89*(1-f)**.74),arms=5+lod*2,spin=random()*turn;
      const dark=tint(needles,.42+.38*f);
      for(let k=0;k<arms;k++){
        const a=spin+(k+.18*signed())*turn/arms,radius=r*(.94+.26*signed());
        const dip=radius*(.14+.13*signed()-.34*f),wing=.82*PI/arms;
        const l=polar(base,a-wing,radius*.71,-dip-radius*.09),b=polar(base,a+wing,radius*.83,-dip-radius*.13);
        const tip=polar(base,a,radius,-dip+.02),ridge=polar(base,a,radius*.55,.13*radius-dip*.51);
        const sun=.92-.17*cos(a)-.14*sin(a)+.28*f+.15*signed();
        const mid=tint(needles,sun),light=tint(needles,sun*1.32);
        tri(trunk,l,ridge,dark,mid,light);tri(trunk,ridge,b,dark,mid,mid);
        tri(ridge,l,tip,mid,mid,light);tri(ridge,tip,b,light,mid,dark);
        if(lod>0)for(let side of [-1,1]){
          const s=polar(base,a+side*.54*wing,radius*(.91+.1*random()),-dip+.011);
          tri(ridge,side<0?l:b,s,mid,dark,light);
        }
      }
    }
  }
  // White-barked trees. Fine sprays let light through between leaf clusters.
  function birch(p,h,lod){
    const bark=[.759,.708,.57],grey=[.211,.19,.142],joints=6+lod*3;
    const foliage=blend([.126,.274,.07],[.436,.514,.144],random());
    const tx=signed()*.89,ty=signed()*.92;
    const center=f=>[p[0]+tx*f+.09*sin(f*6),p[1]+ty*f+.088*sin(f*8.1),p[2]+h*f];
    for(let j=0;j<joints;j++){
      const f=j/joints,q=(j+1)/joints,rad=h*.014;
      branch(center(f),center(q),rad*(1-f),rad*(1-q),j%3===1?tint(bark,.85):bark);
      if(lod>0)for(let k=0;k<3;k++){
        const v=(j+random())/joints,m=center(v),a=turn*random(),r=rad*(1-v)*1.13;
        tri(polar(m,a-.83,r,0),polar(m,a+.65,r,.021),polar(m,a,r,.052),grey);
      }
    }
    const arms=7+lod*3;
    for(let j=0;j<arms;j++){
      const t=j/arms,a=j*2.4+signed()*.34,f=.29+.54*t,span=h*(.141+.06*random())*(1-.52*t);
      const base=center(f),v=polar(base,a,span,h*(.137+random()*.087));
      const elbow=polar(base,a+.15*signed(),span*.48,h*.11);
      branch(base,elbow,.035,.021,tint(bark,.62),3);branch(elbow,v,.021,.008,grey,3);
      const bright=tint(foliage,(.78+.35*t-.14*sin(a)-.11*cos(a))*(1+.15*signed()));
      const dark=tint(bright,.47),lime=blend(bright,[.65,.689,.17],.26),swath=h*(.143-.064*t);
      const count=6+lod*2;
      for(let k=0;k<count;k++){
        const angle=k*turn/count+a,w=swath*(.78+.31*signed()),dir=PI/count;
        const tip=polar(v,angle,w,-(.24+.57*random())*swath),cap=polar(v,angle,w*.56,swath*.27);
        const l=polar(v,angle-dir*1.3,w*.86,-swath*.12),b=polar(v,angle+dir*1.3,w*.79,-swath*.09);
        const c=tint(bright,.9+.22*signed());
        tri(v,l,cap,dark,c,lime);tri(v,cap,b,dark,c,lime);
        tri(l,tip,cap,c,dark,lime);tri(cap,tip,b,lime,dark,c);
        if(lod>0)for(let q=0;q<lod*2;q++){
          const u=angle+signed()*.49;
          const x=polar(v,u,w*(.87+.34*signed()),swath*(.44*signed()-.15));
          tri(x,polar(x,u+1.4,.21*swath,.08*swath),polar(x,u,.19*swath,-.28*swath),c,lime,c);
        }
      }
    }
  }
  for(const [x,y,h,deciduous,lod] of forest){
    tag=4+(Math.atan2(y,x)+turn)%turn;
    (deciduous?birch:fir)([x,y,terrain(x,y)-.073],h,lod);
  }
  return buf.subarray(0,at);
}

// Free exploration uses the seven V2 anchors, projected into the same
// camera as the site geometry. Retain the source plates for direct comparison.
function homesteadView(host){
  const canvas=$('freeView'),markers=all('#pins button'),engine=sceneEngine();
  const angles={arrival:[-90,47],rear:[90,56]};
  const stations={lodge:[-66,28],home:[-106,33],biochar:[111,36],fish:[-90,76],water:[-90,77],garden:[-57,42],solar:[-130,35]};
  let camera={yaw:-90,pitch:47,zoom:.95,x:6.5,y:1.7,z:1},target=null;
  let busy=false,mesh,closed,opened,site,draw,frame=0,flat=false,angle='arrival',soft=false;
  const light=daylight(['sunSite'],hour=>{lightBackdrop(host,hour);queue()});
  function queue(){if(!frame&&mesh&&!flat&&host.clientWidth)frame=requestAnimationFrame(render)}
  async function loadScene(){
    if(busy||mesh||flat)return;
    busy=true;
    loadingMark(host,'Opening FIREFLY…',0);
    try{
      const model=await engine.readModel('homestead');
      draw=engine.gpu(canvas);
      if(!draw){draw=engine.software(canvas);soft=true}
      site=model;setRoof(true);
      host.classList.add('ready');queue();
    }catch(error){
      console.warn('Using the source site plates.',error);
      setFlat(true);$('siteMode').hidden=true;
    }finally{busy=false}
  }
  function setRoof(roof){
    if(!site)return;
    mesh=roof?closed:opened;
    if(mesh)return;
    mesh=engine.surfaces(site,{woodland:!soft,walls:true,north:true,shell:true,equipment:true,growing:true,ground:true,roof});
    if(!soft)mesh=woodland(mesh,true);
    if(roof)closed=mesh;else opened=mesh;
  }
  function render(now){
    frame=0;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h||flat||!mesh)return;
    if(target){
      const t=clamp((now-target.start)/1100,0,1),u=t*t*(3-2*t);
      for(const k of Object.keys(camera))camera[k]=target.from[k]+u*(target.to[k]-target.from[k]);
      if(t===1)target=null;else queue();
    }
    const ratio=Math.min(soft?1:1.7,devicePixelRatio||1);
    const W=Math.round(w*ratio),H=Math.round(h*ratio);
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
    const {yaw,pitch,zoom,x,y,z}=camera;
    const c=engine.project(mesh.cloud,yaw,pitch,zoom,W,H);
    const dot=(r,p)=>r[0]*p[0]+r[1]*p[1]+r[2]*p[2];
    const focus=[x,y,z];
    c.x=W*.5-dot(c.r,focus)*c.k;c.y=H*.48+dot(c.u,focus)*c.k;
    c.hour=light.hour;compass($('siteNeedle'),c);
    c.homeX=15;draw(mesh,c,false,skyAt(c.hour).night);
    pendingViews.get(host)?.();
    const taken=[];
    const active=markers.find(m=>m.getAttribute('aria-pressed')==='true');
    for(const el of [active,...markers.filter(m=>m!==active)].filter(Boolean)){
      const anchor=DATA.hotspots.arrival[el.dataset.place].worldAnchor_m;
      const X=(c.x+c.k*dot(c.r,anchor))/ratio,Y=(c.y-c.k*dot(c.u,anchor))/ratio;
      el.hidden=X<20||X>w-20||Y<18||Y>h-52||taken.some(([a,b])=>Math.hypot(a-X,b-Y)<(w<520?32:39));
      if(el.hidden)continue;
      taken.push([X,Y]);el.style.left=X+'px';el.style.top=Y+'px';
    }

  }
  function fly(to,animate=true){
    to.yaw=camera.yaw+(((to.yaw-camera.yaw)%360+540)%360-180);
    if(!animate||!mesh||motionQuery.matches){camera=to;target=null}
    else target={from:{...camera},to,start:performance.now()};
    queue();
  }
  function view(id,animate=false){
    angle=id;setRoof(true);
    const [yaw,pitch]=angles[id];
    fly({yaw,pitch,zoom:.95,x:6.5,y:1.7,z:1},animate);
    if(host.clientWidth)loadScene();
    if(flat||!mesh)sourceMarkers();
  }
  function focus(id){
    if(flat&&$('siteMode').hidden)return;
    if(flat)setFlat(false);
    setRoof(!['fish','water'].includes(id));
    const [yaw,pitch]=stations[id],[x,y,z]=DATA.hotspots.arrival[id].worldAnchor_m;
    pressed('[data-angle]','angle','');
    fly({yaw,pitch,x,y,z:Math.min(z,1.55),zoom:['fish','water'].includes(id)?3.05:1.94});
  }
  function sourceMarkers(){
    for(const el of markers){
      const p=DATA.hotspots[angle][el.dataset.place];el.hidden=!p.inFrame;
      // At small widths the projected roof and entry can coincide. Keep the
      // active anchor exact and let the numbered choices expose the others.
      const active=markers.find(b=>b.getAttribute('aria-pressed')==='true');
      const a=DATA.hotspots[angle][active?.dataset.place];
      if(a&&el!==active&&Math.hypot((a.x-p.x)*host.clientWidth,(a.y-p.y)*host.clientHeight)<36)el.hidden=true;
      if(angle==='rear'&&el.dataset.place==='solar'&&active!==el)el.hidden=true;
      if(angle==='rear'&&active?.dataset.place==='solar'&&el.dataset.place==='lodge')el.hidden=true;
      el.style.left=(p.x*100)+'%';el.style.top=(p.y*100)+'%';
    }
  }
  function setFlat(value){
    flat=value;light.stop();
    if(flat)pictureWait($('site'),host);
    else if(busy&&!mesh)loadingMark(host,'Opening FIREFLY…');
    host.classList.toggle('flat',flat);
    put('siteMode',flat?'3D tour':'Still views');
    $('siteMode').setAttribute('aria-pressed',flat);
    pressed('[data-angle]','angle',angle);
    view(angle);
  }
  $('siteMode').onclick=()=>setFlat(!flat);
  $('siteFit').onclick=()=>{view(angle,true);pressed('[data-angle]','angle',angle)};
  let drag=null;
  canvas.onpointerdown=e=>{
    target=null;drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(!drag)return;
    camera.yaw-=(e.clientX-drag.x)*.38;camera.pitch=clamp(camera.pitch+(e.clientY-drag.y)*.32,10,85);
    drag={x:e.clientX,y:e.clientY};queue();
  };
  canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=()=>drag=null;
  canvas.onkeydown=e=>{
    if(e.key==='Home'){view(angle,true);return}
    const move={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,6],ArrowDown:[0,-6]}[e.key];
    if(!move)return;
    e.preventDefault();target=null;camera.yaw+=move[0];camera.pitch=clamp(camera.pitch+move[1],10,85);queue();
  };
  new ResizeObserver(()=>{if(host.clientWidth){loadScene();queue()}}).observe(host);
  return {focus,view,get hour(){return light.hour},show:()=>{loadScene();queue()},stop:()=>{light.stop();target=null}};
}

function start(){
  const state={route:'vision',stop:-1,place:'lodge',angle:'arrival',gallery:'all',selected:0};
  const pages=all('[data-page]'),nav=all('nav [data-route]'),dialog=$('dialog');
  const systems=livingSystems(),lodges=lodgeStudio();
  let roam;
  const visits=[
    ['Two doors, one garden path','homestead',()=>{angle('arrival');place('lodge')}],
    ['Inside FIREFLY','lodges',()=>{lodges.setHour(roam.hour);lodges.open('firefly',1)}],
    ['Fish and food','systems',()=>systems.choose('fish',0,true)],
    ['Living Water Filter','systems',()=>systems.choose('water',0,true)],
    ['Your own front door','lodges',()=>lodges.open('home',1)]
  ];
  function route(key,auto=true){
    if($('filmDialog').open)$('filmDialog').close();
    if(key==='firefly')key='homestead';if(key==='pilot')key='next';
    if(!pages.some(s=>s.dataset.page===key))key='vision';
    if(key!=='vision')$('firstLight').hidden=true;
    const enteringSystems=key==='systems'&&state.route!=='systems';
    state.route=key;
    pages.forEach(s=>s.hidden=s.dataset.page!==key);
    nav.forEach(b=>{if(b.dataset.route===key)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
    if(key==='gallery')galleryWait();
    if(key==='homestead')roam.show();else roam.stop();
    if(key!=='systems')systems.resetMotion();else if(auto&&enteringSystems)systems.resume();
    if(key!=='lodges')lodges.stop();else if(auto)lodges.open(lodges.state.id,lodges.state.stop);
    const dest=nav.find(b=>b.dataset.route===key);
    document.title='SOLAR PUNK HOMESTEAD REAL*LIFE · '+dest.textContent;
    try{history.replaceState(null,'','#'+(key==='homestead'?'firefly':key))}catch{}
    window.scrollTo(0,0);
    if(state.stop===-1)$('main').focus({preventScroll:true});
  }
  function visit(i){
    if(i<0||i>=visits.length){
      state.stop=-1;$('tour').hidden=true;document.body.classList.remove('guided');systems.pause(false);lodges.queue();
      if(state.route==='systems')systems.paint();return;
    }
    state.stop=i;$('tour').hidden=false;document.body.classList.add('guided');
    put('count',`Stop ${i+1} of 5`);put('visitName',visits[i][0]);put('next',i===4?'Finish':'Next →');
    $('back').disabled=i===0;pressed('[data-visit]','visit',String(i));
    route(visits[i][1],false);visits[i][2]();$('next').focus({preventScroll:true});
  }
  function free(key){
    if(state.stop!==-1)visit(-1);
    if(key==='homestead'){angle('arrival');place('lodge')}
    route(key);
  }
  function audience(i){
    const p=DATA.audiencePaths[i];pressed('[data-audience]','audience',String(i));
    put('audTitle',p.startingQuestion);put('audCopy',p.body);
  }
  function angle(id,fly=false){
    state.angle=id;pressed('[data-angle]','angle',id);
    $('site').src=visionURL(id==='rear'?'contextRear':'contextArrival');
    $('site').alt=(id==='rear'?'Northern service court':'Arrival')+' · FIREFLY in its proposed homestead setting.';
    roam.view(id,fly);
  }
  function place(id){
    state.place=id;const p=DATA.places.find(p=>p.id===id);
    put('placeTag',p.kicker);put('placeName',p.title);put('placeBody',p.body);put('placeInfo',p.connection);put('placeLink',p.actionLabel+' →');
    pressed('[data-place]','place',id);
  }
  const collection=DATA.gallery.items;
  const indexOfArt=key=>collection.findIndex(item=>item.asset===key);
  const paired=DATA.gallery.paired.map(indexOfArt),allShots=collection.map((_,i)=>i);
  const sequence=k=>{
    if(k==='vision')return vision.map(([asset])=>indexOfArt(asset));
    if(k==='paired')return paired;
    if(k.startsWith('study-'))return DATA.pairs[k.slice(6)].assets.map(indexOfArt);
    return allShots.filter(i=>k==='all'||collection[i].kind===k);
  };
  function setArt(el,key){
    const shot=collection[indexOfArt(key)];
    el.alt=shot.alt;
    if(el.id==='visionArt'){
      if(el.dataset.asset===key)return;
      $('smallVisionArt').srcset='assets/vision/'+key+'-small.webp';
      el.src=visionURL(key);
    }else if(nearView && !el.hasAttribute('src')){
      nearView.observe(el);
    }else el.src=visionURL(key);
    el.dataset.asset=key;
  }
  function gallery(k){
    state.gallery=k;pressed('[data-filter]','filter',k);
    const host=$('gallery'),list=sequence(k),pair=k==='paired';
    host.classList.toggle('paired',pair);
    put('galleryNote',pair?(list.length/2)+' pairs of concept art and model views. Follow the path from FIREFLY to the earthen lodge.':list.length+' views.');
    // Keep document order and keyboard order identical to the lightbox sequence.
    host.replaceChildren(...(pair?[...list,...allShots.filter(i=>!list.includes(i))]:allShots).map((i,n)=>{
      const btn=tiles[i];btn.hidden=!list.includes(i);
      btn.querySelector('.meta').textContent=String(pair?1+Math.floor(n/2):list.indexOf(i)+1).padStart(2,'0')+' / '+collection[i].label;
      return btn;
    }));
    galleryWait();
  }
  function openImage(i,source=state.gallery){
    state.source=source;
    const shot=collection[i];state.selected=i;
    modal(shot.title,`<div id="artFrame" tabindex="0" role="region" aria-label="Image detail"><img id="full" alt=""></div><p id="alt"></p><div class="line"><button id="older">← Previous</button><button id="newer">Next →</button><button id="zoomArt" aria-pressed="false">Zoom in</button><span class="meta">${shot.label}</span></div>`,true);
    if(['conceptHall','livingCutaway','fireflyCutaway','fishInterior','wetInterior','fireflyPlan','05-hall','tableLight','waterAisle','waterRoof','fishLight','filterLight','algaeLight','fireflyInterior'].includes(shot.asset)){
      const entry=document.createElement('button');
      entry.className='gold';entry.dataset.livingDetail=['conceptHall','05-hall'].includes(shot.asset)?'room':'cutaway';
      entry.dataset.target=shot.asset==='algaeLight'?'algae':['fishInterior','fishLight'].includes(shot.asset)?'fish':['wetInterior','filterLight'].includes(shot.asset)?'water':'lodge';
      entry.textContent='Explore inside FIREFLY →';entry.setAttribute('aria-haspopup','dialog');
      $('zoomArt').after(entry);
    }
    pictureVisit.attach(shot);
    const picture=$('full'),frame=$('artFrame'),zoom=$('zoomArt');
    picture.src=IMAGES[shot.asset];picture.alt=shot.alt;put('alt',shot.body);
    pictureWait(picture,frame);
    picture.onerror=()=>{picture.alt='Could not load this image. Close it and try again.'};
    zoom.onclick=picture.onclick=e=>{
      const rect=picture.getBoundingClientRect(),at=e.target===picture;
      const u=at?(e.clientX-rect.left)/rect.width:.5,v=at?(e.clientY-rect.top)/rect.height:.5;
      frame.style.setProperty('--artSize',(picture.naturalWidth||1600)+'px');
      const on=frame.classList.toggle('zoom');
      zoom.setAttribute('aria-pressed',String(on));zoom.textContent=on?'Fit image':'Zoom in';
      frame.scrollLeft=on?u*frame.scrollWidth-frame.clientWidth/2:0;
      frame.scrollTop=on?v*frame.scrollHeight-frame.clientHeight/2:0;
    };
    $('older').onclick=()=>stepImage(-1);$('newer').onclick=()=>stepImage(1);
  }
  function stepImage(sign){
    const list=sequence(state.source),n=list.indexOf(state.selected);
    openImage(list[(n+sign+list.length)%list.length],state.source);$(sign===1?'newer':'older').focus({preventScroll:true});
  }
  const vision=DATA.gallery.vision;
  let plate=0;
  function changeArt(delta){
    plate=(plate+delta+vision.length)%vision.length;
    const [key,caption]=vision[plate];
    setArt($('visionArt'),key);
    if(delta)pictureWait($('visionArt'),$('visionArt').closest('.hero'));
    const count=n=>String(n).padStart(2,'0');
    put('artTitle',count(plate+1)+' / '+count(vision.length)+' · '+caption+' ↗');
  }
  $('seeTable').onclick=()=>openImage(indexOfArt('gardenLunch'),'paired');
  $('artBack').onclick=()=>changeArt(-1);$('artNext').onclick=()=>changeArt(1);
  $('artTitle').onclick=()=>{openImage(indexOfArt(vision[plate][0]),'vision')};
  function previewHome(material){
    const key=material==='earth'?'earthGarden':'woodGarden';
    setArt($('homeArt'),key);
    put('finishStory',collection[indexOfArt(key)].body);
    $('homePicture').dataset.art=key;
    pressed('[data-preview]','preview',material);
  }
  all('[data-preview]').forEach(b=>b.onclick=()=>{setHomeFinish(b.dataset.preview);previewHome(b.dataset.preview);lodges.queue()});
  all('#homeFinishes button').forEach(b=>b.addEventListener('click',()=>previewHome(b.dataset.finish)));
  all('img[loading=lazy][data-asset]').forEach(el=>setArt(el,el.dataset.asset));
  changeArt(0);previewHome('earth');
  all('button[data-art]').forEach(el=>el.onclick=()=>openImage(indexOfArt(el.dataset.art),'paired'));
  $('audiences').innerHTML=DATA.audiencePaths.map((p,i)=>`<button data-audience="${i}">${['Later life','Farm school','Rural homestead'][i]}</button>`).join('');
  $('dots').innerHTML=visits.map(([title],i)=>`<button data-visit="${i}" aria-label="Stop ${i+1}, ${title}">${i+1}</button>`).join('');
  const labels=['FIREFLY','Biochar & heat','Fish and algae','Living Water Filter','Garden & soil','Solar & computing','Earthen home'];
  $('pins').innerHTML=DATA.places.map((p,i)=>`<button data-place="${p.id}" data-short="${labels[i]}" aria-label="${i+1}. ${labels[i]}">${i+1}</button>`).join('');
  $('choices').innerHTML=DATA.places.map((p,i)=>`<button data-place="${p.id}">${i+1} · ${labels[i]}</button>`).join('');
  $('gallery').innerHTML=DATA.gallery.items.map((p,i)=>`<button data-kind="${p.kind}" ${p.asset.endsWith("Plan")?"data-plan":""} data-image="${i}"><img loading="lazy" src="${thumbURL(p.asset)}" alt=""><span class="meta">${String(i+1).padStart(2,'0')} / ${p.label}</span><strong>${p.title}</strong></button>`).join('');
  const tiles=all('#gallery button');
  $('siteTime').outerHTML=lightControl('sunSite');
  roam=homesteadView(document.querySelector('.mapImage'));
  $('guide').onclick=()=>visit(0);$('explore').onclick=()=>free('homestead');
  $('back').onclick=()=>visit(state.stop-1);$('next').onclick=()=>visit(state.stop+1);
  $('exit').onclick=()=>{visit(-1);$('main').focus({preventScroll:true})};
  $('placeLink').onclick=()=>{
    const p=DATA.places.find(x=>x.id===state.place);if(state.stop!==-1)visit(-1);
    if(p.model){route('lodges',false);lodges.setHour(roam.hour);lodges.open(p.model,0)}
    else{route('systems',false);systems.choose(p.story,p.id==='garden'?1:0,true)}
  };
  document.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    const d=b.dataset;
    if(d.open){
      if(state.stop!==-1)visit(-1);route('lodges',false);
      if(d.eye!==undefined)lodges.walkIn(+d.eye,d.open);else lodges.open(d.open);
    }
    if(d.route)free(d.route);if(d.visit!==undefined)visit(+d.visit);if(d.place){place(d.place);if($('siteMode').getAttribute('aria-pressed')!=='true')roam.focus(d.place);else roam.view(state.angle)}if(d.angle)angle(d.angle,true);
    if(d.audience!==undefined)audience(+d.audience);if(d.filter)gallery(d.filter);if(d.image!==undefined){openImage(+d.image,state.route==='gallery'?state.gallery:'study-'+lodges.state.id)}
  });
  $('close').onclick=()=>dialog.close();dialog.onclick=e=>{if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)dialog.close()};
  document.addEventListener('keydown',e=>{
    if($('sunStudy').open || $('filmDialog').open)return;
    if(dialog.open){if($('artFrame')&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();stepImage(e.key==='ArrowLeft'?-1:1)}return}
    if(e.key==='Escape'){if(state.route==='systems'&&systems.closePin())return;if(state.stop!==-1)visit(-1)}
  });
  function fromHash(){
    const key=location.hash.slice(1);if(key==='main')return;
    if(state.stop!==-1)visit(-1);
    if(key==='walk'){
      route('lodges',false);
      lodges.open('homestead',0).then(()=>pictureVisit.show('gardenWalk'));
    }else if(key==='home'){route('lodges',false);lodges.open('home')}
    else if(key.startsWith('model=')){
      const p=new URLSearchParams(key),shot=p.get('view');route('lodges',false);
      if(p.get('model')==='firefly'&&shot==='board')lodges.blackboard();
      else if(p.get('model')==='firefly'&&['walk','live'].includes(shot))lodges.walkIn(0,'firefly',shot==='walk');
      else lodges.open(p.get('model'),Object.hasOwn(DESIGN.CAMERA,shot)?shot:Math.max(0,DESIGN.TOUR_ORDER.indexOf(shot)));
    }else route(key||'vision');
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden){systems.pause();lodges.stop();roam.stop()}});
  motionQuery.addEventListener('change',()=>{systems.resetMotion();lodges.stop();$('orbit').disabled=motionQuery.matches});
  window.addEventListener('hashchange',fromHash);
  audience(0);angle('arrival');place('lodge');gallery('paired');fromHash();
  function locate(id){
    free('homestead');place(id);roam.focus(id);
  }
  return {state,route,visit,free,systems,lodges,place,angle,gallery,openImage,locate,stopSite:roam.stop};
}

// studio-3d1

let homeFinish='earth';
function setHomeFinish(value) {
 homeFinish=value==='cordwood'?'cordwood':'earth';
 for(const el of document.querySelectorAll('[data-finish]'))el.setAttribute('aria-pressed',String(el.dataset.finish===homeFinish));
 document.documentElement.dataset.houseFinish=homeFinish;

}

// Close-range display mesh for the six FIREFLY cameras and the approach.
// The plan, construction geometry, original files and other lodges stay intact.
function dressedFirefly(model){
  if(dressedFirefly.cache)return dressedFirefly.cache;
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit=v=>{let len=Math.hypot(...v)||1;return v.map(x=>x/len)};
  const diff=(p,q)=>[p[0]-q[0],p[1]-q[1],p[2]-q[2]];
  const cross=(a,b)=>unit([a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]);
  let count=0,size=696000,data=new Float32Array(size*10),locals=new Float32Array(size*4);
  function reserve(n){
    if(n+count<=size)return;
    size=3*Math.ceil(Math.max(n+count,size*1.23)/3);
    const a=new Float32Array(size*10),b=new Float32Array(size*4);
    a.set(data);b.set(locals);data=a;locals=b;
  }
  function vertex(p,n,rgb,tag,uv){
    let i=count*10,j=count*4;count++;
    data[i++]=p[0];data[i++]=p[1];data[i++]=p[2];
    data[i++]=n[0];data[i++]=n[1];data[i++]=n[2];
    data[i++]=rgb[0];data[i++]=rgb[1];data[i++]=rgb[2];data[i]=tag;
    if(uv){locals[j++]=uv[0];locals[j++]=uv[1];locals[j++]=uv[2]||0;locals[j]=uv[3]||0}
  }
  const detail={tri(a,b,c,rgb,tag,n,m,k,uv,st,rt){
    reserve(3);
    n=n||cross(diff(b,a),diff(c,a));
    vertex(a,n,rgb,tag,uv);vertex(b,m||n,rgb,tag,st);vertex(c,k||n,rgb,tag,rt);
  }};
  const shoal=LAB.shoal.map(f=>({...f})),glass=[];
  // Derive the grain from the longest edge of each individual timber, including
  // diagonal knee braces. End faces carry a separate ring pattern.
  for(const [id,m] of model.meshes.entries()){
    if(m.context||m.annotation||replaceFoliage(id)||replaceService(id)||handFinished(id)||(id>=665&&id<=681)||
      (id>=shoal[0].first&&id<=shoal.at(-1).last))continue;
    const v=m.points;
    let axis=null;
    if(v.length===8){
      const edges=[1,3,4].map(i=>diff(v[i],v[0]));
      axis=unit(edges.sort((p,q)=>dot(q,q)-dot(p,p))[0]);
    }
    for(const [j,face] of m.faces.entries()){
      const rgb=m.colors[m.colorIds[j]]||m.colors[0];
      const a=v[face[0]],n=cross(diff(v[face[1]],a),diff(v[face[2]],a));
      const along=axis&&Math.abs(dot(axis,n))<.83;
      const side=along?cross(n,axis):null;
      const uv=along?p=>[dot(p,side)+id*.734,dot(p,axis)+id*.267,id,1]:
        p=>[Math.abs(n[0])>.8?p[1]:p[0],Math.abs(n[2])>.8?p[1]:p[2],id,axis?-1:0];
      for(let k=2;k<face.length;k++){
        const b=v[face[k-1]],c=v[face[k]];
        if(rgb[3]<.95){
          // A thin water surface or a sheet of glass should blend only once.
          if((id===986||id===992)&&Math.min(a[2],b[2],c[2])<1.15)continue;
          if(m.category==='walls'&&Math.hypot(...a.slice(0,2))>5.7&&dot(a,n)<0)continue;
          for(const p of [a,b,c])glass.push(...p,...n,...rgb);
        }else detail.tri(a,b,c,rgb,1,n,n,n,uv(a),uv(b),uv(c));
      }
    }
  }
  for(const f of shoal){
    f.start=count*10;
    addFish(detail,f,model.meshes[f.first]);
    f.end=count*10;
  }
  addWaterLine(detail);
  addJoinery(detail);
  addBlackboard(detail);
  addFurnishings(detail);
  addFoliage(detail);
  // Ground, approach and meadow keep their grading. Replace distant proxy
  // conifers with branching orchard trees, including in the shadow map.
  const cache=woodland.cache??=new Map();
  if(!cache.has(false))cache.set(false,growWoodland(false));
  const field=cache.get(false);
  let end=0;
  while(end<field.length&&field[end+9]<3)end+=30;
  reserve(end/10);data.set(field.subarray(0,end),count*10);count+=end/10;
  addGrove(detail);
  // A sky enclosure outside the modeled woodland. Sky is evaluated by ray
  // direction, never projected onto interior walls or the floor.
  for(let j=0;j<16;j++){
    const point=(i,z)=>[38*Math.cos(i*Math.PI/8),38*Math.sin(i*Math.PI/8),z];
    const a=point(j,-6),b=point(j+1,-6),c=point(j+1,31),d=point(j,31);
    detail.tri(a,b,c,[0,0,0],29);detail.tri(c,d,a,[0,0,0],29);detail.tri(c,d,[0,0,31],[0,0,0],29);
  }
  return dressedFirefly.cache={homeX:100,vertices:data.subarray(0,count*10),locals:locals.subarray(0,count*4),
    glass:new Float32Array(glass),edges:new Float32Array(0),cloud:[[-7,-7,0],[7,7,7],[-7,7,0],[7,-7,7]],shoal};
}

// Round pipe, fittings and slip collars follow the existing blue circuit only.
function addWaterLine(detail){
  const paths=[[-4.38,1.39,1.2075],[-4.38,-.52,1.2075],[-4.38,-1.62,1.2075],[-2.97,-1.62,1.2075],[-2.97,-1.62,.7475],[-2.97,-3.75,.7475],[-3.28,-3.75,.7475],[-3.28,-3.75,.3875],[-3.28,1.39,.3875],[-3.62,1.39,.3875]];
  const blue=[.012,.217,.376],joint=[.018,.102,.15],ring=[.281,.47,.45];
  function section(p,q,lo,hi,r,rgb){
    const axis=p.findIndex((x,i)=>x!==q[i]),s=(axis+1)%3,t=(s+1)%3,sgn=Math.sign(q[axis]-p[axis]);
    function side(i){
      const a=Math.PI*i/10,n=[0,0,0];n[s]=Math.cos(a);n[t]=Math.sin(a);
      const point=d=>p.map((x,j)=>x+(axis===j?sgn*d:r*n[j]));
      return [n,point(lo),point(hi)];
    }
    let [u,a,b]=side(0);
    for(let i=1;i<=20;i++){
      const [v,c,d]=side(i);
      detail.tri(a,b,c,rgb,28,u,u,v);detail.tri(b,c,d,rgb,28,u,v,v);
      const cap=[...p];cap[axis]+=lo*sgn;detail.tri(cap,a,c,rgb,28);
      cap[axis]+=sgn*(hi-lo);detail.tri(cap,b,d,rgb,28);
      u=v;a=c;b=d;
    }
  }
  for(let j=1;j<paths.length;j++){
    const p=paths[j-1],q=paths[j];
    section(p,q,0,Math.hypot(...p.map((x,i)=>q[i]-x)),.044,blue);
    for(const [a,b] of [[p,q],[q,p]]){
      section(a,b,-.024,.071,.055,joint);
      section(a,b,.049,.061,.057,ring);
    }
  }
}

// Turned rims, shaped stool tops, curved glazed mugs and soft window seats.
// Use small lathed profiles to avoid angular silhouettes at close range.
function handFinished(i){
  return i===775||i===779||i===783||i===787||i===791||i===795||
    i>=684&&i<=773&&(i-684)%6===0||i>=1776&&i<=1880&&(i-1776)%7===0||
    i>=1890&&i<=1925&&(i-1890)%9!==0||i>=1931&&i<=1936;
}
function addFurnishings(detail){
  const {cos,sin,PI,hypot,abs,pow,sign}=Math,T=2*PI;
  function band(prev,next,rgb,tag){
    for(let j=1;j<next.length;j++){
      const a=prev[j-1],b=prev[j],c=next[j-1],d=next[j];
      if(a!==b)detail.tri(a.p,b.p,c.p,rgb,tag,a.n,b.n,c.n,a.uv,b.uv,c.uv);
      if(c!==d)detail.tri(c.p,b.p,d.p,rgb,tag,c.n,b.n,d.n,c.uv,b.uv,d.uv);
    }
  }
  function surface(n,steps,rgb,tag,sample){
    let prev;
    for(let i=0;i<=steps;i++){
      const row=[];
      for(let j=0;j<=n;j++)row.push(sample(i,j*T/n));
      if(prev)band(prev,row,rgb,tag);
      prev=row;
    }
  }
  function lathe(x,y,profile,rgb,tag,n){
    for(let k=0;k<profile.length-1;k++){
      const [r,h]=profile[k],[rr,hh]=profile[k+1],len=hypot(rr-r,hh-h),nz=(r-rr)/len,nr=(hh-h)/len;
      function ring(radius,z){
        const row=[],centre={p:[x,y,z],n:[0,0,nz],uv:[x,y,0,0]};
        for(let i=0;i<=n;i++){
          const t=i*T/n,X=x+cos(t)*radius,Y=y+sin(t)*radius;
          row.push(radius?{p:[X,Y,z],n:[nr*cos(t),nr*sin(t),nz],uv:abs(nz)>.5?[Y,X,0,0]:[z,t*radius,0,1]}:centre);
        }
        return row;
      }
      band(ring(r,h),ring(rr,hh),rgb,tag);
    }
  }
  const glaze=[.025,.207,.21],clay=[.583,.208,.097],almond=[.893,.788,.623],maple=[.606,.344,.143];
  for(let i=0;i<3;i++)for(let j=0;j<5;j++){
    const tone=clay.map(v=>v*(.89+.16*sin(i*5+j)));
    lathe(-2.49+.34*i,-.47+j*.36,[[.092,.98],[.108,.99],[.13,1.068],[.145,1.073],[.145,1.103],[.139,1.11],[.116,1.11],[.115,1.106]],tone,34,21);
  }
  function seat(x,y,r,z,h,n){
    const b=r>.4?.014:.008;
    lathe(x,y,[[0,z],[r-b,z],[r-.003,z+.33*b],[r,z+b],[r,z+h-b],[r-.003,z+h-.003],[r-b,z+h],[0,z+h]],maple,35,n);
  }
  seat(3.5,0,1.05,.82,.085,72);
  for(let i=0;i<6;i++){
    if(i===4)continue;
    const a=i*T/6,c=cos(a),s=sin(a);
    const X=3.5+c*1.39,Y=s*1.39;
    seat(X,Y,.23,.55,.05,32);
    for(let b=0;b<3;b++){
      const xp=X+.155*cos(b*T/3),yp=Y+.155*sin(b*T/3);
      lathe(xp,yp,[[.024,.458],[.034,.466],[.032,.484],[.036,.526],[.049,.55]],maple,35,12);
    }
    if(i===1)continue;
    const px=3.5+.74*c,py=.74*s;
    lathe(px,py,[[.063,.91],[.096,.914],[.123,.93],[.124,.934],[.119,.936],[.093,.921],[0,.92]],almond,36,32);
    const x=px-.291*s,y=py+.291*c,rgb=i===0||i===3?glaze:clay;
    lathe(x,y,[[.04,.906],[.049,.916],[.053,.93],[.053,1.002],[.055,1.012],[.054,1.018],[.048,1.018],[.047,.998]],rgb,36,24);
    lathe(x,y,[[.048,1.006],[0,1.006]],[.119,.046,.018],36,24);
    surface(8,13,rgb,36,(k,t)=>{
      const ang=(k/13-.5)*PI,r=.049+.034*cos(ang),h=.96+.036*sin(ang);
      const n=[cos(t)*cos(ang)*c-s*sin(t),cos(t)*cos(ang)*s+c*sin(t),cos(t)*sin(ang)];
      return {p:[x+r*c+n[0]*.006,y+r*s+n[1]*.006,h+n[2]*.006],n,uv:[0,0,0,0]};
    });
  }
  for(const y of [-1.15,1.15])for(const k of [-1,0,1]){
    const soft=(v,e)=>sign(v)*pow(abs(v),e);
    const rgb=k?(k*y>0?[.577,.311,.134]:[.722,.622,.442]):[.229,.343,.134];
    surface(32,16,rgb,37,(j,t)=>{
      const b=(j/16-.5)*(PI-.002),a=soft(cos(t),.39),l=soft(sin(t),.39),z=soft(sin(b),.47);
      const f=soft(cos(b),.47),wx=k?.098:.25,wy=k?.215:.959,wz=k?.18:.046;
      const px=f*a*wx,py=f*l*wy,pz=wz*z;
      const n=[soft(cos(t),1.61)*cos(b)/wx,soft(sin(t),1.61)*cos(b)/wy,soft(sin(b),1.53)/wz];
      const mag=hypot(...n);
      return {p:[(k?5.868+.24*pz:5.73)+px,y+k*.61+py,(k?.89:.675)+pz],n:n.map(v=>v/mag),uv:[py,k?pz:px,k?px/.098:pz/.046,k]};
    });
  }
}

// The original amber and copper runs, rectangular amber indicators and the
// north lever are replaced only in the walk. Indices are from scene-review06.
function replaceService(i){
  return (i>=890&&i<=902)||(i>=948&&i<=956)||(i>=1464&&i<=1465)||
    (i>=912&&i<=928&&!(i%2))||(i>=931&&i<=947&&(i%2)===1);
}
// FIREFLY interior details. The source model is in metres, Z up. Each piece
// is fitted against a face in scene-review06, with no changes to that mesh.
function addJoinery(detail){
  const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],S=[0,-1,0];
  const {cos,sin,PI,hypot}=Math,T=2*PI;
  const scale=(v,k)=>v.map(x=>x*k);
  const move=(p,v,d)=>p.map((x,i)=>x+v[i]*d);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=v=>scale(v,1/hypot(...v));
  const colour=s=>s.match(/../g).map(h=>(parseInt(h,16)/255)**1.52);
  const pine=colour('cc8445'),oak=colour('b96d33'),cedar=colour('93502a'),elm=colour('69351c'),peg=colour('532f20');
  const bronze=colour('8f5e32'),brass=colour('c98e49'),iron=colour('42423a'),black=colour('273631'),tin=colour('778482');
  const cream=colour('ffdfac'),green=colour('1c554f');
  let serial=0;
  // A milled section extruded in the grain direction. Metre UVs follow the
  // perimeter round the eased edges so a growth ring turns with the corner.
  function rail(o,a,b,length,width,depth,c,bevel=0,tag=20){
    const n=cross(a,b),x=width*.5,y=depth*.5,t=length*.5;
    const k=Math.min(bevel,x*.8,y*.8),phase=(++serial*1.618034)%7;
    const section=k?[
      [-x+k,-y],[x-k,-y],[x,-y+k],[x,y-k],[x-k,y],[-x+k,y],[-x,y-k],[-x,-y+k]
    ]:[[-x,-y],[x,-y],[x,y],[-x,y]];
    const end=section.map(([u,v])=>move(move(o,b,u),n,v));
    const L=end.map(p=>move(p,a,-t)),R=end.map(p=>move(p,a,t)),sn=section.length;
    const uv=section.map(([u,v])=>[u,v,phase,1]);
    const base=scale(a,-1),cap=tag===20?25:tag;
    for(let j=1;j<sn-1;j++){
      detail.tri(L[0],L[j+1],L[j],c,cap,base,base,base,uv[0],uv[j+1],uv[j]);
      detail.tri(R[0],R[j],R[j+1],c,cap,a,a,a,uv[0],uv[j],uv[j+1]);
    }
    let s=0;
    for(let j=0;j<sn;j++){
      const i=(j+1)%sn,u=section[i][0]-section[j][0],v=section[i][1]-section[j][1];
      const normal=unit(move(scale(b,v),n,-u)),next=s+hypot(u,v);
      const A=[s,-t,phase,1],B=[next,-t,phase,1],C=[next,t,phase,1],D=[s,t,phase,1];
      detail.tri(L[j],L[i],R[i],c,tag,normal,normal,normal,A,B,C);
      detail.tri(L[j],R[i],R[j],c,tag,normal,normal,normal,A,C,D);
      s=next;
    }
  }
  // Turned hardware. A profile is a sequence of [radius, signed axial offset].
  // The buried back of a stud has no cap. Distinct profiles share a hard edge.
  function turn(o,axis,profile,count,c,tag=21,cap=true){
    const u=Math.abs(axis[2])>.9?X:unit(cross(axis,Z)),v=cross(axis,u);
    const radial=Array.from({length:count+1},(_,i)=>move(scale(u,cos(i*T/count)),v,sin(i*T/count)));
    const ring=([r,h])=>radial.map(d=>move(move(o,axis,h),d,r));
    let a=ring(profile[0]);
    for(let j=1;j<profile.length;j++){
      const b=ring(profile[j]),[rw,hw]=profile[j-1],[rz,hz]=profile[j];
      const normals=radial.map(d=>unit(move(scale(d,hz-hw),axis,rw-rz)));
      const at=(i,z)=>[i*T*(rw+rz)*.5/count,z,0,1];
      for(let i=0;i<count;i++){
        const n=normals[i],m=normals[i+1];
        detail.tri(a[i],a[i+1],b[i+1],c,tag,n,m,m,at(i,hw),at(i+1,hw),at(i+1,hz));
        detail.tri(a[i],b[i+1],b[i],c,tag,n,m,n,at(i,hw),at(i+1,hz),at(i,hz));
      }
      a=b;
    }
    if(cap){
      const [r,h]=profile[profile.length-1],mid=move(o,axis,h),uv=i=>[r*cos(i*T/count),r*sin(i*T/count),0,1];
      for(let i=0;i<count;i++)detail.tri(a[i],a[i+1],mid,c,tag,axis,axis,axis,uv(i),uv(i+1),[0,0,0,1]);
    }
  }
  const pin=(p,n,r=.011,c=bronze,tag=21)=>turn(p,n,[[r,-.004],[r*.82,.004]],8,c,tag);
  const top=(p,r=.011)=>pin(p,Z,r,iron);
  const signs=[-1,1];

  // Sill nosings, interior skirting and pegged knee braces. Skip both doors.
  for(let j=0;j<8;j++){
    const angle=j*PI/4,R=[cos(angle),sin(angle),0],A=[-R[1],R[0],0],inside=scale(R,-1);
    const pt=(u,d,z)=>move(move([0,0,z],A,u),R,d);
    const cuts=j===6?[-2.61,-1.76,-.8,.8,1.76,2.61]:
      j===2?[-2.61,-1.53,-.45,.55,1.75,2.61]:[-2.61,-1.57,-.52,.52,1.57,2.61];
    for(let i=0;i<5;i++){
      if((j===6&&i===2)||(j===2&&i===3))continue;
      const a=cuts[i]+(i===0?.077:0),b=cuts[i+1]-(i===4?.077:0);
      const w=b-a,u=(a+b)/2;
      rail(pt(u,6.231,.669),A,Z,w-.006,.029,.025,cedar);
      rail(pt(u,6.241,.185),A,Z,w-.007,.085,.023,elm);
      rail(pt(u,6.268,.734),A,Z,w-.063,.036,.053,pine,.006);
      rail(pt(u,6.273,1.965),A,Z,w-.096,.038,.039,cedar);
    }
    // The inner faces of the corner posts lie 115 mm behind the wall axes.
    rail(pt(-2.62,6.201,1.397),Z,A,2.51,.176,.036,oak,.009);
    for(const z of [.297,2.42,2.545])pin(pt(-2.62,6.183,z),inside,.022,peg,25);
    for(const side of signs){
      for(const t of [.30,.76]){
        const at=side*(2.60-.89*t);
        pin(pt(at,6.25,2.60+.86*t),inside,.019,peg,25);
      }
      pin(pt(side*1.77,6.2,3.475),inside,.025,elm,25);
    }
    rail(pt(0,6.20,3.368),A,Z,5.088,.042,.033,cedar,.005);
  }

  // Horizontal cedar courses on both raised beds. Leave the buried returns
  // of the blue loop visible along the outer side of the west bed.
  for(const x of [-2.25,2.25]){
    const y=-2.7;
    for(const s of signs){
      for(let i=0;i<3;i++){
        const z=.204+.144*i;
        rail([x+s*.696,y,z],Y,Z,2.67,.136,.026,i===1?oak:cedar,.004);
        rail([x,y+s*1.396,z],X,Z,1.277,.136,.026,i===1?oak:cedar,.004);
      }
      rail([x+s*.671,y,.642],Y,X,2.845,.104,.029,pine,.006);
      rail([x,y+s*1.371,.642],X,Y,1.232,.105,.029,pine,.006);
      for(let i=0;i<5;i++)top([x+s*.67,y+(i-2)*.655,.6565],.013);
      for(const t of signs){
        top([x+t*.485,y+s*1.373,.6565],.013);
        rail([x+s*.664,y+t*1.348,.354],Z,X,.438,.115,.144,oak,.006);
        for(const z of [.209,.493]){
          pin([x+s*.7215,y+t*1.341,z],[s,0,0],.014,iron);
          pin([x+s*.659,y+t*1.42,z],[0,t,0],.013,iron);
        }
      }
    }
  }

  // Edge-glued worktop, board-and-batten seed cabinet and a handled flat.
  {
    const x=-2.15,y=.25;
    for(const s of signs){
      const face=[s,0,0];
      for(let i=0;i<13;i++)rail([x+s*.561,y+(i-6)*.142,.527],Z,Y,.741,.138,.034,i%3?oak:pine,.003);
      for(let i=0;i<7;i++)rail([x+(i-3)*.146,y+s*.95,.527],Z,X,.74,.141,.024,i%3?cedar:oak,.003);
      for(const z of [.213,.841]){
        rail([x+s*.583,y,z],Y,Z,1.749,.087,.038,cedar,.005);
        rail([x,y+s*.972,z],X,Z,1.026,.087,.027,cedar,.005);
      }
      for(const t of signs){
        rail([x+s*.548,y+t*.92,.523],Z,Y,.78,.122,.113,oak,.007);
        for(const z of [.211,.84])pin([x+s*.6045,y+t*.923,z],face,.013,iron);
      }
      rail([x+s*.653,y,.946],Y,Z,1.995,.071,.024,pine,.005);
      rail([x,y+s*.999,.945],X,Z,1.284,.071,.021,pine,.005);
    }
    // Single carrying tray around the three-by-five grid of terracotta pots.
    for(const s of signs){
      rail([x+s*.504,y,1.028],Y,Z,1.796,.097,.024,cedar,.004);
      rail([x,y+s*.91,.997],X,Z,1.026,.039,.026,oak,.004);
      rail([x,y+s*.91,1.07],X,Z,1.026,.038,.026,oak,.006);
      for(const t of signs){
        rail([x+t*.31,y+s*.91,1.033],X,Z,.404,.037,.026,oak);
        for(const z of [1.0,1.067])pin([x+t*.49,y+s*.923,z],[0,s,0],.007,iron);
      }
    }
  }

  // Linen drum diffusers over the existing three pendants. A rolled rim,
  // socket and spun brass finial sit on the original cord axis.
  for(const [x,y] of [[0,-3.6],[3.5,0],[-2.15,.25]]){
    const p=[x,y,2.57];
    turn(p,Z,[[.228,.008],[.228,.294]],32,cream,22,false);
    turn(p,[0,0,-1],[[.226,-.012],[.226,.006]],32,cream,22);
    for(const z of [.005,.292])
      turn(p,Z,[[.215,z-.013],[.232,z-.008],[.233,z+.006],[.215,z+.011]],32,bronze,21,false);
    turn(p,Z,[[.069,.337],[.071,.354],[.044,.367],[.031,.424],[.02,.433]],16,iron);
    turn(p,Z,[[.035,.388],[.035,.399]],16,brass,21,false);
    turn(p,[0,0,-1],[[.028,.002],[.027,.011],[.016,.020]],12,brass);
  }
  // The west cord terminates under the lantern, the east under a rafter.
  // Continue the original drops to the existing timber rather than leaving
  // the old ends exposed in a low-angle view.
  turn([-2.15,.25,0],Z,[[.012,4.883],[.012,7.161]],10,elm,21,false);
  turn([-2.15,.25,0],Z,[[.012,7.064],[.066,7.093],[.066,7.169]],16,bronze,21,false);
  turn([3.5,0,0],Z,[[.012,4.81],[.038,4.841],[.038,4.916]],12,bronze,21,false);

  // Follow the 32-sided vessel rims exactly. The retaining strips stay
  // clear of the open water. Studs sit on alternating collar facets.
  const gunmetal=colour('415b5a');
  for(const y of [-.52,1.39]){
    const p=[-4.38,y,0];
    turn(p,Z,[[.822,1.148],[.82,1.158],[.806,1.16],[.803,1.149]],32,gunmetal,21,false);
    turn(p,Z,[[.797,.231],[.802,.237],[.802,.251],[.797,.257]],32,bronze,21,false);
    for(let i=0;i<16;i++){
      const a=(i*2+.5)*T/32,n=[cos(a),sin(a),0];
      pin(move([-4.38,y,1.126],n,.821),n,.011,brass);
      pin(move([-4.38,y,.244],n,.798),n,.009,tin);
    }
  }
  // Separate closed green column. Lock the lid over the existing uprights
  // with short folded brass clips and a pivot pin at each keeper.
  {
    const x=-4.66,y=-2.81;
    turn([x,y,0],Z,[[.50,1.532],[.514,1.536],[.507,1.548],[.443,1.548]],36,gunmetal,21,false);
    turn([x,y,0],Z,[[.144,1.585],[.154,1.59],[.154,1.60],[.144,1.602]],24,brass,21,false);
    for(let i=0;i<12;i++){
      const a=i*T/12,n=[cos(a),sin(a),0],t=[-n[1],n[0],0];
      const at=(d,z)=>move([x,y,z],n,d);
      // Keep the metalwork within the lip's radius of 550 mm.
      rail(at(.50,1.366),Z,t,.109,.044,.022,bronze,.003,21);
      rail(at(.518,1.375),Z,t,.066,.021,.018,brass,.003,21);
      turn(move(at(.515,1.394),t,-.026),t,[[.009,0],[.009,.052]],8,iron);
      pin(at(.51,1.328),n,.008,iron);
      pin(at(.529,1.506),Z,.009,brass);
      rail(at(.511,1.497),n,t,.073,.041,.018,bronze,0,21);
    }
  }

  // Amber and dry compartments have different base trim. The amber mark
  // remains unbroken. This door casing sits on the dry side of the gap.
  for(const [x,len,c] of [[-1.625,3.744,green],[2.02,2.754,cedar]]){
    rail([x,2.669,2.742],X,Z,len,.112,.037,c,.006);
    rail([x,2.672,.194],X,Z,len,.103,.031,c,.005);
    for(const s of signs){
      const u=x+s*(len/2-.034);
      rail([u,2.668,1.442],Z,X,2.50,.070,.036,c,.005);
      for(const z of [.352,2.532])pin([u,2.65,z],S,.011,brass);
    }
  }
  for(let i=0;i<8;i++)rail([.808+i*.142,2.676,1.266],Z,X,2.22,.137,.029,i%3?oak:pine,.004);
  for(const x of [.735,1.889])rail([x,2.644,1.254],Z,X,2.217,.065,.08,cedar,.005);
  rail([1.309,2.637,2.433],X,Z,1.326,.155,.112,elm,.009);
  rail([1.309,2.586,2.424],X,Z,1.262,.097,.038,oak,.005);
  rail([.862,2.654,1.172],Z,X,.254,.069,.027,iron,.005,21);
  for(const z of [1.087,1.257])rail([.862,2.612,z],Y,X,.067,.023,.021,brass,0,21);
  rail([.862,2.581,1.172],Z,X,.194,.026,.026,bronze,.006,21);

  // Preserve all the original orthogonal pipe centre lines. Join successive
  // tangents with swept quarter circles and socketed ends, including risers.
  function serviceRun(path,metal){
    const bends=.063, bore=.041, sections=16;
    const vectors=path.slice(1).map((p,i)=>move(p,path[i],-1));
    const axes=vectors.map(unit);
    for(let i=0;i<axes.length;i++){
      const a=axes[i],p=path[i],q=path[i+1],b=axes[i+1],len=hypot(...vectors[i]);
      turn(p,a,[[bore,i?bends:0],[bore,b?len-bends:len]],sections,metal,26,false);
      for(const [base,d,hasJoint] of [[p,a,i>0],[q,scale(a,-1),!!b]]){
        const center=move(base,d,hasJoint?.085:.025);
        turn(center,d,[[.038,-.031],[.05,-.024],[.05,.015],[.045,.021],[.039,.022]],12,
          hasJoint?metal:brass,26,false);
        turn(center,d,[[.049,-.004],[.054,-.002],[.054,.007],[.049,.009]],12,bronze,21,false);
      }
      if(!b)continue;
      const out=cross(a,b),pivot=move(move(q,a,-bends),b,bends);
      let previous;
      for(let j=0;j<=6;j++){
        const angle=PI*j/12,r=move(scale(a,sin(angle)),b,-cos(angle));
        const arc=move(pivot,r,bends),ring=[];
        for(let k=0;k<=sections;k++){
          const t=T*k/sections,n=move(scale(r,cos(t)),out,sin(t));
          ring.push([move(arc,n,bore),n,[t*bore,angle*bends,0,1]]);
        }
        const face=(u,v,w)=>detail.tri(u[0],v[0],w[0],metal,26,u[1],v[1],w[1],u[2],v[2],w[2]);
        if(previous)for(let k=0;k<sections;k++){
          face(previous[k],ring[k],ring[k+1]);
          face(previous[k],ring[k+1],previous[k+1]);
        }
        previous=ring;
      }
    }
  }
  serviceRun([[-2.84,3.38,1.22],[-2.84,3.38,1.44],[-1.79,3.38,1.44],[-1.79,3.38,1.12],
    [-1.79,4.6,1.12],[-1.79,4.6,1.44],[-2.84,4.6,1.44],[-2.84,4.6,1.22]],colour('dc831c'));
  serviceRun([[1.4,4.4,2.086],[1.4,4.4,2.41],[2.65,4.4,2.41],[2.65,4.8,2.41],
    [1.4,4.8,2.41],[1.4,4.8,2.086]],colour('bb552b'));

  // Thin folded panels over the planted cell. Keep the gravel bed open.
  const teal=colour('27544c');
  for(const s of signs){
    const x=-1.79+s*.383,y=3.97+s*.945;
    rail([x,3.97,.53],Y,Z,1.872,.742,.018,teal,.004,27);
    rail([-1.79,y,.53],X,Z,.756,.742,.017,teal,.004,27);
    for(const z of [.226,.868]){
      rail([x+s*.009,3.97,z],Y,Z,1.891,.053,.022,green,.006,21);
      rail([-1.79,y+s*.008,z],X,Z,.767,.053,.022,green,.006,21);
    }
    rail([x,3.97,1.011],Y,X,1.898,.061,.021,oak,.005);
    rail([-1.79,y,1.011],X,Y,.695,.061,.021,oak,.005);
    for(const t of [-.901,-.313,.313,.901]){
      rail([x+s*.011,3.97+t,.546],Z,Y,.689,.051,.024,teal,.004,21);
      for(const z of [.228,.87])pin([x+s*.023,3.97+t,z],[s,0,0],.011,brass);
    }
    for(const t of [-.889,0,.889])top([x,3.97+t,1.0215]);
  }

  // Escutcheon, spindle and turned lever on the north service door.
  const rose=[-.60,6.267,1.172];
  turn(rose,S,[[.042,-.012],[.052,.002],[.048,.014],[.027,.019],[.024,.058],[.016,.064]],20,bronze,26);
  for(const z of [1.137,1.207])pin([-.60,6.255,z],S,.0055,brass);
  turn([-.59,6.213,1.172],[-1,0,0],[[.014,0],[.018,.025],[.012,.045],[.016,.128],[.013,.148],[.006,.156]],14,brass,26);

  // Individual oak staves, inset covers and forged hoops.
  for(const y of [3.38,4.60]){
    const p=[-2.84,y,0];
    for(let j=0;j<18;j++){
      const a=(j+.5)*T/18,n=[cos(a),sin(a),0],v=[-n[1],n[0],0];
      rail(move([-2.84,y,.65],n,.443),Z,v,.992,.151,.016,j%3?cedar:oak,.004);
    }
    turn(p,Z,[[.411,1.229],[.413,1.236]],36,oak,20);
    turn(p,Z,[[.074,1.232],[.074,1.249],[.059,1.258]],16,bronze);
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      top([-2.84+.437*cos(a),y+.437*sin(a),1.23],.011);
    }
    turn(p,Z,[[.456,1.201],[.473,1.228],[.468,1.241],[.433,1.224]],18,bronze,21,false);
    for(const z of [.245,.94]){
      turn(p,Z,[[.444,z-.004],[.46,z+.003],[.46,z+.032],[.445,z+.04]],18,brass,21,false);
      for(let j=-2;j<3;j++){
        const a=(j+.5)*T/18,n=[cos(a),sin(a),0];
        pin(move([-2.84,y,z+.017],n,.4526),n,.009,iron);
      }
    }
  }

  // Vent fields, glints on the rail fasteners, and short brass unions on
  // the copper loop. Work in front of the fascias and inside the 4.167 m
  // front limit set by the original rack handles.
  for(const x of [1.4,2.65]){
    for(const s of signs){
      rail([x+s*.406,4.203,1.111],Z,X,1.93,.048,.063,black,.004,21);
      rail([x,4.202,1.108+s*.899],X,Z,.765,.122,.06,black,.006,21);
    }
    for(let j=0;j<9;j++){
      const z=.3515+.18*j;
      rail([x,4.2,z],X,Z,.766,.129,.049,gunmetal,.004,21);
      rail([x+.091,4.176,z],X,Z,.515,.101,.01,iron,0,23);
      rail([x-.28,4.177,z],X,Z,.154,.063,.009,black,.003,21);
      rail([x-.28,4.171,z],X,Z,.115,.039,.008,brass,.003,26);
      for(const s of signs)rail([x+.091,4.172,z+s*.052],X,Z,.526,.007,.008,tin,.002,21);
      pin([x-.18,4.1775,z],S,.009,colour('8ae389'),24);
      for(const s of signs){
        pin([x+s*.361,4.1775,z],S,.012,iron);
        pin([x+s*.406,4.1715,z],S,.009,tin);
      }
    }
  }
}

// Only the close camera exchanges the original plant proxies for these meshes.
// Indices refer to complete FIREFLY parts, also the beginning of the site.
function replaceFoliage(i){
  return i>=478&&i<=567 || i>=575&&i<=664 ||          // young growth in each bed
         i>=684&&i<=773&&(i-684)%6!==0 ||             // leave each clay pot
         i>=797&&i<=803 || i>=841&&i<=889 ||         // table pot and planted cell
         i>=1065&&i<=1180 ||                         // tank stones and fronds
         i>=1185&&i<=1456 ||                         // stones and rushes, retain rim
         i>=1474&&i<=1620 || i>=1629&&i<=1775 ||     // salad, retain timber rails
         i>=1776&&i<=1880&&(i-1776)%7>=2 ||           // leave the pot rims and soil
         i>=1881&&i<=1889 || i>=1937&&i<=2080;       // second growth, sedges
}
function addFoliage(detail){
  let seed=238011;
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const range=(lo,hi)=>lo+(hi-lo)*random(),pick=a=>a[Math.floor(a.length*random())];
  const {sin,cos,PI,hypot,pow,abs}=Math,tau=2*PI,turn=2.3999632297;
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const unit=([x,y,z])=>{const f=1/hypot(x,y,z);return [x*f,y*f,z*f]};
  const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
  const off=(p,a,d,h=0)=>[p[0]+d*cos(a),p[1]+d*sin(a),p[2]+h];
  const shade=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
  const mix=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
  const green=[.131,.274,.034],straw=[.385,.415,.066],pollen=[.99,.483,.026];
  // Normals come from the bent surface rather than each little triangle.
  // Leaf coordinates are signed distance across, distance along, occlusion, rib pigment.
  function grid(rows,cols,vertex,rgb,tag){
    const stride=cols+1,data=[];
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++)data.push(vertex(j/rows,i/cols));
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const k=j*stride+i,o=data[k];
      if(o[2])continue;
      const along=sub(data[j<rows?k+stride:k][0],data[j?k-stride:k][0]);
      const across=sub(data[i<cols?k+1:k][0],data[i?k-1:k][0]);
      o[2]=unit(cross(along,across));
    }
    function emit(a,b,c){
      detail.tri(a[0],b[0],c[0],rgb,tag,a[2],b[2],c[2],a[1],b[1],c[1]);
    }
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const k=j*stride+i,a=data[k],b=data[k+stride],c=data[k+stride+1],d=data[k+1];
      if((i+j)%2){emit(a,b,d);emit(b,c,d)}
      else{emit(a,b,c);emit(a,c,d)}
    }
  }
  // A tapered stem follows a centreline. A separate ring frame at each sample
  // lets the petiole continue into the raised midrib without a sharp elbow.
  function stem(at,width,tip,steps,rgb,sides=4){
    const delta=unit(sub(at(1),at(0)));
    const reference=abs(delta[0])<.78?[1,0,0]:[0,1,0];
    grid(steps,sides,(t,u)=>{
      const axis=unit(sub(at(t+.001),at(t-.001)));
      const a=unit(cross(axis,reference)),b=cross(axis,a);
      const rr=width+(tip-width)*t,ca=cos(tau*u),sa=-sin(tau*u);
      const normal=[a[0]*ca+b[0]*sa,a[1]*ca+b[1]*sa,a[2]*ca+b[2]*sa],p=at(t);
      return [[p[0]+normal[0]*rr,p[1]+normal[1]*rr,p[2]+normal[2]*rr],[u,t,.69+.31*t,0],normal];
    },rgb,13);
  }
  // The blade starts nearly vertical and rolls forward like an arch. Each
  // leaf has independently curled margins, a slight twist and a bowed stalk.
  function leaf(base,angle,length,width,start,end,pigment,rgb,ruffle,small=false){
    const stalk=pigment===1||pigment===2,stemEnd=stalk ? .236 : 0;
    const dx=cos(angle),dy=sin(angle),phase=tau*random(),lean=range(-.11,.11);
    const twist=range(-.47,.47),curve=start-end,rad=length/curve;
    function spine(t){
      const q=start-t*curve,s=rad*(sin(start)-sin(q)),h=rad*(cos(q)-cos(start));
      const bow=lean*length*t*t;
      return [base[0]+s*dx-bow*dy,base[1]+s*dy+bow*dx,base[2]+h];
    }
    if(stalk)stem(t=>spine(t*.52),.011,.0036,4,
      pigment===1?[.625,.019,.033]:[.895,.488,.042],5);
    grid(small?6:ruffle>.7?12:10,small?2:4,(f,u)=>{
      // Crowded stations at the two ends smooth the outline of the tip.
      const v=u*2-1,e=abs(v),t=f*.62+.19*(1-cos(PI*f));
      // On lettuce the final portion of the leaf has a broad, fluted rim.
      const fluted=small||stalk ? 0 : Math.pow(t,6);
      const s=stemEnd+(1-stemEnd)*t-fluted*(.071*v*v+.020*sin(phase+v*7)),p=spine(s);
      const theta=start-s*curve,roll=twist*(s-.24)+.078*sin(s*9+phase);
      const wave=sin(phase+t*22+v*2.1)+.46*cos(t*40-v+phase);
      const profile=.026+pow(Math.max(0,sin(PI*t)),small ? .8 : stalk ? .54 : .42)*
        (stalk?1.2-.47*t:.56+.77*t)+.326*fluted;
      const w=width*profile;
      const crossWidth=w*v*(1+ruffle*.13*wave*e);
      const cup=.34*v*v+.075*sin(t*15+phase+v*3)*e;
      const crimp=ruffle*(.177*e*e*wave+.069*sin(t*29-abs(v)*6+phase)*e);
      const lift=w*(cup+crimp);
      const lateral=crossWidth*cos(roll)-lift*sin(roll);
      const n=lift*cos(roll)+crossWidth*sin(roll);
      p[0]-=dy*lateral+n*dx*sin(theta);p[1]+=dx*lateral-n*dy*sin(theta);p[2]+=n*cos(theta);
      return [p,[v,t,.62+.32*t+.096*e,pigment]];
    },rgb,11);
  }

  // The row rhythm follows the floor plan. Red and gold chard frame the
  // lettuce heads. The oldest leaves open outward around a paler heart.
  const lettuce=[
    [[.163,.374,.029],[.60,.771,.124]],       // lime oakleaf
    [[.031,.165,.057],[.215,.397,.063]],      // ruby chard
    [[.055,.226,.045],[.241,.485,.092]],      // yellow chard
    [[.074,.268,.054],[.49,.663,.137]],       // upright romaine
    [[.233,.031,.026],[.49,.341,.063]]        // bronze lettuce
  ];
  function rosette(base,id){
    const chard=id===1||id===2,burgundy=id===4,cosType=id===3;
    const size=range(.94,1.18),n=chard?9:cosType?13:15,a=random()*tau;
    stem(t=>[base[0],base[1],base[2]+.076*t],.038,.009,2,[.31,.42,.04],6);
    for(let i=0;i<n;i++){
      const f=i/(n-1),angle=a+i*turn+range(-.16,.16);
      const length=(chard ? .436 : cosType ? .36 : .313)*size*range(.88,1.07)*(1-.32*f*f);
      const width=(chard ? .099 : cosType ? .084 : .107)*size*range(.84,1.14)*(1-.34*f*f);
      const root=off(base,angle,(1-f)*(chard ? .023 : .034),.065*f);
      const start=1.21+.39*f+range(-.12,.075);
      const end=-.52+1.87*f+range(-.17,.1)+(cosType ? .19 : 0);
      const col=mix(...lettuce[id],pow(f,burgundy?3:1.6));
      leaf(root,angle,length,width,start,Math.min(end,start-.07),id,shade(col,range(.84,1.13)),
        chard ? .52 : cosType ? .36 : burgundy ? 1 : .82);
    }
  }
  function soil(x){
    const humus=[.145,.063,.032];
    grid(28,14,(f,u)=>{
      const px=x+1.263*(u-.5),py=-2.7+2.662*(.5-f);
      const rise=.654+.019*random()+.003*sin(14*px+4*py);
      return [[px,py,Math.max(.653,rise)],[f,u,.84+.16*random(),0]];
    },humus,14);
    // Bits of leaf litter and grit break up the silhouette near the rim.
    for(let j=0;j<310;j++){
      const base=[x+range(-.597,.597),range(-3.993,-1.41),.666];
      const a=random()*tau,L=range(.006,.027),w=range(.003,.011);
      const tip=off(base,a,L*.24,range(.002,.013)),normal=[0,0,1];
      const rgb=pick([[.29,.148,.059],[.137,.076,.031],[.43,.285,.137],[.204,.103,.054]]);
      const uv=[0,.5,.85,0];
      for(let k=0;k<4;k++){
        const r=i=>off(base,a+i*PI/2,i%2?w:L,-.001);
        detail.tri(tip,r(k),r(k+1),rgb,13,normal,normal,normal,uv,uv,uv);
      }
    }
  }
  const beds=[[2,0,4,1,3,3,1,0,2,0,1,3,0,4,2],[0,4,0,1,3,1,0,3,4,2,3,2,1,0,3]];
  for(let k=0;k<2;k++){
    const cx=k?2.25:-2.25;
    soil(cx);
    for(let i=0;i<3;i++)for(let j=0;j<5;j++){
      rosette([cx+(i-1)*.397+range(-.031,.031),-2.7+(j-2)*.515+range(-.032,.032),.645],
        beds[k][i*5+j]);
    }
  }

  // Paired basil leaves rotate a quarter turn between stem nodes.
  for(let i=0;i<3;i++)for(let j=0;j<5;j++){
    const p=[-2.15+(i-1)*.34,.25+(j-2)*.36,1.108],a=tau*random(),size=range(.69,1.13);
    const stalk=t=>off(p,a,.025*size*t*t,.158*size*t);
    stem(stalk,.0048,.0027,3,[.421,.581,.105]);
    for(let n=0;n<4;n++)for(const sign of [-1,1]){
      const root=stalk(.27+n*.24);
      const angle=a+n*PI/2+(sign>0?PI:0)+range(-.14,.14);
      leaf(root,angle,size*(.157-.02*n),size*(.051-.006*n),.74+.17*n,
        range(-.87,-.59)+.35*n,3,[.105+.034*n,.333+.049*n,.036],.14,true);
    }
  }

  // Bowed blades and fine flowering umbels in the separate planted cell.
  function sedge(p,height,spread,n){
    const base=range(0,tau);
    for(let i=0;i<n;i++){
      const a=base+i*turn,d=range(.27,1)*spread,h=height*range(.56,1.11);
      const width=range(.0058,.014),drop=range(.08,.84),wave=range(-.72,.72);
      const rgb=shade(pick([green,straw,[.175,.347,.035],[.092,.196,.018],[.251,.396,.052]]),range(.78,1.2));
      const root=off(p,a,range(.002,.066));
      grid(8,1,(t,u)=>{
        const rise=h*t*(1.61+.57*drop-(.61+1.26*drop)*t);
        const blade=off(root,a+wave*.23*t,d*t*t,rise);
        const w=width*(.032+.968*(1-t*t*t));
        return [off(blade,a+PI/2+wave*t,(2*u-1)*w),[2*u-1,t,.51+.54*t,0]];
      },rgb,12);
    }
  }
  function seedhead(p,angle,height){
    const stalk=t=>off(p,angle,.093*t*t,height*t);
    stem(stalk,.0037,.0021,4,[.25,.314,.054],4);
    const crown=stalk(1);
    for(let i=0;i<8;i++){
      const a=i*turn+angle,reach=range(.016,.067),tip=off(crown,a,reach,.067-.54*reach);
      stem(t=>mix(crown,tip,t),.0015,.0008,1,straw,3);
      for(let j=0;j<3;j++){
        const end=off(tip,a+2.09*j,.013,range(.006,.017));
        stem(t=>mix(tip,end,t),.0018,.0033,1,pick([[.514,.28,.064],straw,[.791,.525,.161]]),3);
      }
    }
  }
  for(let i=0;i<12;i++){
    const d=Math.abs(i-5.5)/5.5,py=3.16+i*.147;
    const p=[-1.96+range(-.033,.045),py,.977];
    sedge(p,.389+.379*d,.205,15);
    if(i%2===0||i===11)seedhead(p,.33+i*turn,.391+.411*d+range(-.033,.047));
    sedge([-1.592,py+.023,.977],.257+.216*d,.204,12);
  }

  // A hand-picked cluster of cream and yellow blooms for the small teal vase.
  const pot=[3.5,0,1.103];
  // The inherited teal cylinder is closed on top. A rolled lip and inset
  // dark surface give the stems a visible opening above the original cap.
  stem(t=>[3.5,0,1.102+.017*t],.13,.122,1,[.012,.213,.248],24);
  grid(1,24,(t,u)=>[off(pot,tau*u,.122-.012*t,.016-.006*t),[u,t,1,0],[0,0,1]],
       [.042,.338,.364],13);
  grid(1,24,(t,u)=>[off(pot,tau*u,.111-.11095*t,.01),[u,t,.88,0],[0,0,1]],
       [.006,.043,.04],13);
  for(let j=0;j<14;j++){
    const a=j*turn,d=range(.036,.20),h=range(.24,.392)-d*.49;
    const stalk=t=>off(pot,a,d*(.17+t*.83),h*t);
    stem(stalk,.0035,.0019,2,green,3);
    for(let k=0;k<5;k++){
      const angle=a+(k%2?1:-1)*range(.6,1.81);
      leaf(stalk(.18+k*.135),angle,range(.064,.101),range(.016,.033),1.01,-.34,3,shade(green,range(.8,1.29)),.15,true);
    }
    const base=stalk(1),length=range(.019,.046);
    const rgb=pick([[.961,.834,.561],[.97,.894,.724],[.975,.715,.101],[.981,.523,.029]]);
    for(let k=0;k<8;k++){
      const angle=a+k*tau/8;
      grid(3,2,(t,u)=>{
        const petal=off(base,angle,t*length,.031*t-.021*t*t+.008*sin(angle)*t);
        return [off(petal,angle+PI/2,(2*u-1)*length*(.056+.332*sin(PI*t*.9))),
                [u,t,.78+.22*t,0]];
      },rgb,15);
    }
    stem(t=>[base[0],base[1],base[2]+.015*t],.012,.0006,2,pollen,7);
  }

  // Small heirloom tomatoes on the cream serving board opposite the loaf.
  // Each fruit has six gently lobed shoulders and a leafy star-shaped calyx.
  const board=(x,y,h=0)=>[3.32+.949*x-.315*y,-.51+.315*x+.949*y,.935+h];
  function tomato(x,y,r,rgb){
    const p=board(x,y,r*.825),angle=random()*tau;
    grid(9,16,(t,u)=>{
      const phi=(t-.5)*3.09,a=angle+tau*u;
      const lobe=.035*cos(6*a),d=r*cos(phi)*(1+lobe);
      const h=r*(.84*sin(phi)-.159*pow(t,20)+lobe*.6*t*t);
      const norm=unit([cos(a)*cos(phi),sin(a)*cos(phi),1.19*sin(phi)]);
      return [off(p,a,d,h),[u,t,.59+.41*sin(t*PI*.67),1],norm];
    },rgb,15);
    const crown=off(p,angle,0,r*.674);
    stem(t=>off(crown,angle,.146*r*t,.458*r*t),.0036,.0017,2,green,4);
    for(let i=0;i<6;i++){
      const a=angle+i*tau/6,len=r*range(.51,.8);
      grid(4,2,(t,u)=>{
        const d=len*t,h=r*(.14*sin(PI*t)+.063*t);
        const w=(2*u-1)*(.12-.11*t)*r;
        return [off(off(crown,a,d,h),a+PI/2,w),[u,t,.72+.28*t,0]];
      },green,13);
    }
  }
  tomato(-.042,-.033,.053,[.76,.031,.009]);
  tomato(.048,.019,.051,[.941,.063,.012]);
  tomato(.119,-.042,.038,[.885,.268,.014]);
  tomato(.012,-.095,.029,[.651,.016,.007]);
  tomato(-.073,.06,.038,[.941,.144,.01]);
  tomato(.121,.07,.034,[.688,.024,.009]);
  const sprig=t=>board(-.14+.149*t,.063+.026*t,.004+.011*t);
  stem(sprig,.0031,.0014,3,green,4);
  for(let i=0;i<6;i++){
    const root=i<3?board(-.128,.009,.006):sprig(.71+.13*(i-3));
    leaf(root,[2.69,4.13,5.13,.91,1.89,.33][i],range(.056,.081),.026,
      .49,-.41,3,shade([.081,.306,.024],range(.81,1.14)),.29,true);
  }

  // Water-smoothed stones. The lower edge sits beneath the substrate. Stagger
  // the shoulders so the outline stays soft without drawing buried triangles.
  const gravel=[[.239,.206,.165],[.424,.328,.205],[.562,.472,.338],[.111,.115,.093],
                [.144,.147,.133],[.292,.302,.227],[.204,.16,.112],[.335,.255,.173]];
  function pebble(x,y,z,r,h,large){
    const a=tau*random(),c=cos(a),s=sin(a),w=r*range(.69,.96),tilt=range(-.19,.19);
    const phase=tau*random(),n=large?8:7,rgb=shade(pick(gravel),range(.79,1.09));
    const at=(u,v,f)=>[x+c*u-s*v,y+s*u+c*v,z+h*f];
    const top=[at(tilt*r,0,1),[0,0,1],[x,y,1,phase]];
    function ring(f){
      const out=[],radius=Math.sqrt(1-f*f);
      for(let k=0;k<n;k++){
        const q=k*tau/n+f*.29,dx=cos(q),dy=sin(q);
        const scale=radius*(1+.067*sin(3*q+phase)+.031*sin(2*q-.8*phase));
        const p=at(r*(dx*scale+tilt*f),w*dy*scale,f+.053*sin(q+phase)*radius);
        const normal=unit([radius*(c*dx/r-s*dy/w),radius*(s*dx/r+c*dy/w),f/h]);
        out.push([p,normal,[x,y,.54+.46*f,phase]]);
      }
      return out;
    }
    const emit=(a,b,c)=>detail.tri(a[0],b[0],c[0],rgb,33,a[1],b[1],c[1],a[2],b[2],c[2]);
    let low=ring(-.17);
    for(const f of large?[.46,.843]:[.696]){
      const high=ring(f);
      for(let k=0;k<n;k++){
        const j=(k+1)%n;
        emit(low[k],low[j],high[k]);emit(low[j],high[j],high[k]);
      }
      low=high;
    }
    for(let k=0;k<n;k++)emit(low[k],low[(k+1)%n],top);
  }
  for(let i=0;i<7;i++)for(let j=0;j<18;j++){
    const x=-2.089+i*.099+range(-.011,.011),y=3.115+j*.099+range(-.015,.015);
    const r=range(.038,.061);
    pebble(x,y,.98,r,r*range(.43,.87),false);
  }
  // Twisted ribbon leaves rise behind the swimming lanes. The little foreground
  // clumps stay low enough that the shoal remains visible at seated eye level.
  for(const center of [-.52,1.39]){
    const shift=tau*random();
    for(let i=0;i<37;i++){
      const a=shift+turn*i,d=.626*Math.sqrt((i+.5)/37);
      const r=range(.045,.093);
      pebble(-4.38+d*cos(a),center+d*sin(a),.28,r,r*range(.49,.97),true);
    }
    for(let i=0;i<7;i++){
      const a=1.27+i*.593+range(-.085,.085),d=range(.49,.564);
      const base=[-4.38+d*cos(a),center+d*sin(a),.276];
      const height=(.24+.187*sin(i*PI/6))*range(.82,1.13);
      const rock=off(base,a+.82,.037);
      pebble(rock[0],rock[1],.28,.092,range(.082,.141),true);
      for(let j=0;j<9;j++){
        const bend=j*turn+a,H=range(.52,1.04)*height,reach=range(.04,.129);
        const twist=range(-2.9,2.9),phase=random()*tau,w=range(.011,.027);
        const rgb=shade(pick([[.071,.347,.167],[.265,.526,.108],[.144,.465,.138],
                              [.044,.249,.158],[.29,.481,.061]]),range(.87,1.19));
        grid(8,1,(t,u)=>{
          const v=2*u-1;
          const p=off(base,bend,.012+reach*t*t+.021*t*sin(7*t+phase),H*t);
          const width=w*(.12+.88*pow(Math.max(0,sin(PI*t)),.54));
          return [off(p,bend+PI/2+twist*t,v*width),[v,t,.57+.64*t,0]];
        },rgb,12);
      }
    }
  }
}

// Deciduous planting outside FIREFLY. The fruit trees have low, spreading
// forks. Beyond them the wood closes in and the trunks grow straighter.
// The walk and the downloaded building keep their original coordinates.
function addGrove(detail){
  const {cos,sin,abs,max,min,hypot,PI}=Math,turn=2*PI,golden=2.39996323;
  let seed=301166;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const rand=(a,b)=>a+rnd()*(b-a),jitter=r=>rand(-r,r);
  const sat=t=>max(0,min(1,t));
  const times=(v,s)=>[v[0]*s,v[1]*s,v[2]*s];
  const add=(a,b,s=1)=>[a[0]+s*b[0],a[1]+s*b[1],a[2]+s*b[2]];
  const between=(a,b,t)=>add(times(a,1-t),b,t);
  const unit=a=>times(a,1/(hypot(...a)||1));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const polar=(p,a,d,h)=>[p[0]+d*cos(a),p[1]+d*sin(a),p[2]+h];
  const up=[0,0,1];

  // Use the same height field as growWoodland(false). The buried end of
  // each trunk passes through the coarse terrain triangles at the tree line.
  function trail(y){
    const d=max(0,-y-6.35);
    return .4*min(7,d)*(sin(d*.3)-.1);
  }
  function grade(x,y){
    const slope=sat((hypot(x,y)-7.65)*.15);
    const path=y>-5?0:sat((4.65+.17*cos((y+6.35)*.62)-abs(x-trail(y)))*.67)*sat(-y-5);
    const rise=.4+.37*cos(x*.42+y*.22)+.31*sin(y*.74-x*.16)+.58*cos(x*.16-y*.29);
    return .03+.12*path*sat(1+(y+6.25)*.36)+slope*max(0,rise)*(1-.98*path);
  }
  // Transport a cross section along the knots of a limb. The bark
  // coordinates follow the bend, including where a branch runs sideways.
  function limb(points,radii,n,rgb){
    let axis,ring,normal,distance=0;
    const phase=23*rnd();
    for(let j=0;j<points.length;j++){
      const p=points[j],a=points[max(0,j-1)],b=points[min(points.length-1,j+1)];
      const tangent=unit(add(b,a,-1));
      if(!axis)axis=abs(tangent[0])<.8?[1,0,0]:[0,1,0];
      const side=unit(cross(tangent,axis));
      axis=unit(cross(side,tangent));
      const next=[],norms=[];
      for(let k=0;k<n;k++){
        const theta=turn*k/n,dir=add(times(axis,cos(theta)),side,sin(theta));
        norms.push(dir);next.push(add(p,dir,radii[j]));
      }
      if(j){
        const end=distance+hypot(...add(p,a,-1));
        const uv=(k,d,r)=>[phase+turn*k*r/n,d,.69+.31*sat(d/.47),phase];
        for(let k=0;k<n;k++){
          const m=(k+1)%n;
          const u=uv(k,distance,radii[j-1]),v=uv(k+1,distance,radii[j-1]);
          const w=uv(k,end,radii[j]),t=uv(k+1,end,radii[j]);
          detail.tri(ring[k],ring[m],next[k],rgb,16,normal[k],normal[m],norms[k],u,v,w);
          detail.tri(next[k],ring[m],next[m],rgb,16,norms[k],normal[m],norms[m],w,v,t);
        }
        distance=end;
      }
      ring=next;normal=norms;
    }
  }
  // Each spray grows from a branch tip, in its own plane. No camera-facing
  // rotation. Local coordinates describe a stem with paired leaflets, used
  // by groveCut in both the light and camera passes.
  function tuft(origin,bearing,size,count,green,flower){
    const offset=rnd()*turn;
    for(let i=0;i<count;i++){
      const a=offset+golden*i+jitter(.24);
      const direction=unit([cos(a)+.44*cos(bearing),sin(a)+.44*sin(bearing),rand(-.65,1.2)]);
      const rise=unit(add(direction,up,.24)),w=unit(cross(rise,up)),tilt=jitter(1.26);
      const across=add(times(w,cos(tilt)),cross(w,rise),sin(tilt));
      const h=size*rand(.76,1.21),half=rand(.38,.58)*h;
      const p=add(origin,rise,-h*.09),q=add(p,rise,h);
      const p0=add(p,across,-half),p1=add(p,across,half),p2=add(q,across,half),p3=add(q,across,-half);
      const center=unit(add(times(direction,.66),up,.86));
      const n0=unit(add(center,across,-.63)),n1=unit(add(center,across,.63));
      const n2=unit(add(n1,rise,.50)),n3=unit(add(n0,rise,.50));
      const shade=rand(.69,1.15),rgb=times(green,shade),tag=flower&&rnd()<.61?18:17;
      const id=rnd()*83,reach=.86+.14*rise[2];
      const u=[-1,0,.55,id],v=[1,0,.55,id],t=[1,1,reach,id],s=[-1,1,reach,id];
      detail.tri(p0,p1,p2,rgb,tag,n0,n1,n2,u,v,t);
      detail.tri(p0,p2,p3,rgb,tag,n0,n2,n3,u,t,s);
    }
  }
  const palette=[
    [.29,.42,.064],[.185,.341,.062],[.353,.453,.095],
    [.143,.297,.049],[.236,.369,.083],[.229,.388,.039]
  ];
  // The larger branches carry shorter, leafy fruiting spurs. Keep these
  // in a second pass so adding fruit never relocates a tree or a shrub.
  const spurs=[],hedge=[];
  function apple(p,r){
    const shade=rnd(),rgb=between([.63,.049,.009],[.961,.288,.043],shade);
    const ring=(height,scale)=>Array.from({length:6},(_,i)=>{
      const a=turn*i/6;
      return [polar(p,a,r*scale,r*height),unit([cos(a),sin(a),height])];
    });
    const upper=ring(.52,.95),lower=ring(-.50,.79);
    const crown=polar(p,0,0,.92*r),base=polar(p,0,0,-.98*r);
    const top=[0,0,1,-1],mid=[0,0,.85,-1],low=[0,0,.65,-1];
    for(let i=0;i<6;i++){
      const j=(i+1)%6,[a,n]=upper[i],[b,m]=upper[j],[c,k]=lower[i],[d,l]=lower[j];
      detail.tri(a,b,crown,rgb,19,n,m,up,mid,mid,top);
      detail.tri(a,c,b,rgb,19,n,k,m,mid,low,mid);
      detail.tri(c,d,b,rgb,19,k,l,m,low,low,mid);
      detail.tri(d,c,base,rgb,19,l,k,[0,0,-1],low,low,low);
    }
  }
  function tree(x,y,h,tier,bloom=false){
    const base=[x,y,grade(x,y)],start=rnd()*turn;
    const green=times(palette[Math.floor(rnd()*palette.length)],[1,.91,.77][tier]);
    const bark=between([.106,.059,.036],[.323,.216,.119],rnd());
    const r=rand(.029,.042)*h*(1-.08*tier),width=h*rand(.51,.63)*(1-.14*tier);
    const arms=[7,6,5][tier],fork=.245+rand(-.045,.027)+.047*tier;
    const leader=[polar(base,0,0,-.52),polar(base,start,.36*r,.1)];
    const radii=[r*1.83,r*1.28];
    for(let i=0;i<arms;i++){
      const t=i/arms,step=(i===0?fork:(.81-fork)/arms)*h;
      leader.push(polar(leader.at(-1),start+i*1.35+jitter(.4),r*rand(.37,1.08),step));
      radii.push(r*(.95-.79*t));
    }
    const crown=polar(leader.at(-1),start,.05*h,.13*h);
    leader.push(crown);radii.push(.019);
    limb(leader,radii,[8,6,5][tier],bark);
    const size=h*[.196,.218,.246][tier];
    tuft(crown,start,size,9,green,bloom);
    for(let i=0;i<arms;i++){
      const f=i/arms,a=start+i*golden+jitter(.3);
      const root=leader[i+2],length=width*(1-.56*f)*rand(.86,1.08);
      const elevation=h*rand(.21,.36)*(1-.5*f);
      const joint=polar(root,a+jitter(.47),length*.29,elevation*.37);
      const elbow=polar(joint,a+jitter(.27),length*.35,elevation*.13);
      const tip=polar(elbow,a+jitter(.39),length*.36,elevation*.5);
      const thick=r*(.62-.34*f);
      limb([root,joint,elbow,tip],[thick,thick*.71,thick*.39,.012],[5,4,3][tier],bark);
      if(tier<2)spurs.push([elbow,a,size,green,bloom,tier,i]);
      tuft(tip,a,size,[8,7,6][tier],green,bloom);
      const splits=[4,3,2][tier];
      for(let k=0;k<splits;k++){
        const t=(k+rnd()*.4+.18)/splits;
        const from=t<.5?between(joint,elbow,2*t):between(elbow,tip,2*t-1);
        const b=a+(k%2?-1:1)*rand(.70,1.63);
        const spread=length*rand(.29,.61),rise=h*rand(.087,.24);
        const mid=polar(from,b,spread*.55,rise*.66);
        const end=polar(mid,b+jitter(.58),spread*.45,rise*.34);
        if(tier===2)limb([from,end],[thick*.39,.009],3,bark);
        else limb([from,mid,end],[thick*.41,thick*.23,.008],3,bark);
        tuft(end,b,size*rand(.76,1.03),[6,5,5][tier],green,bloom);
      }
    }
  }
  // The outer edges of the glazing frame the nearer trunks from the south
  // threshold. Leave the approach and a broad gap in the southern sky open.
  const orchard=[
    [10.7,-4.7,5.3],[11.56,1.85,5.72],[7.9,7.6,5.05,1],[2.5,11.8,6.6],
    [-3.5,12.55,5.6,1],[-8.45,7.9,5.6],[-11.12,2.3,5.35,1],
    [-12.05,-3.25,6.3],[-8.6,-8.8,4.95],[-4.9,-12.85,4.65,1],[8.5,-11.8,5.14]
  ];
  for(const [x,y,h,bloom] of orchard)tree(x,y,h,0,!!bloom);
  for(let tier=1;tier<=2;tier++){
    const count=tier===1?20:31;
    for(let i=0;i<count;i++){
      const a=turn*(i+.34*tier+jitter(.23))/count;
      const radius=tier===1?rand(16.4,20.5):rand(23.4,29.5);
      const x=cos(a)*radius,y=sin(a)*radius;
      if(y<0&&abs(x-trail(y))<3.8)continue;
      tree(x,y,tier===1?rand(5.8,8.35):rand(7.1,12.1),tier,tier===1&&rnd()<.39);
    }
  }
  // Small drifts of flowers and saplings below the fruit trees. Grass and
  // ground outside these patches belong to the continuous landscape mesh.
  for(let i=0;i<136;i++){
    const a=rand(0,turn),r=rand(8.36,18.5),x=r*cos(a),y=r*sin(a);
    if(y<-4.8&&abs(x-trail(y))<3.1)continue;
    const shrub=i%4===0,green=palette[i%palette.length];
    const flower=i%3?[.977,.716,.142]:[.969,.918,.764];
    for(let j=0;j<8;j++){
      const px=x+jitter(.88),py=y+jitter(.88);
      const p=[px,py,grade(px,py)-.08],h=rand(.39,.83)*(shrub?1.54:.8);
      const tip=polar(p,rand(0,turn),h*.26,h);
      const bottom=[0,0,.41,0],top=[0,1,.95,0];
      if(shrub){
        limb([p,tip],[.018,.006],3,[.23,.134,.07]);
        tuft(tip,a,.62,4,green,i%3===0);
        hedge.push([p,tip,a,green,i%3===0]);
      }else{
        detail.tri(p,polar(p,a,.026,0),tip,green,19,up,up,up,bottom,bottom,top);
        const w=rand(.026,.057);
        for(let k=0;k<4;k++){
          const b=a+k*PI/2;
          detail.tri(tip,polar(tip,b-.67,w,.018),polar(tip,b+.67,w,.027),flower,19,up,up,up,top,top,top);
        }
      }
    }
  }
  for(const [p,a,size,green,bloom,tier,i] of spurs){
    const b=a+jitter(1.7);
    tuft(p,b,size*.78,tier===0?6:4,green,bloom);
    if(tier>0||i>3||bloom)continue;
    const tip=polar(p,b,.24,-.22);
    limb([p,tip],[.022,.008],3,[.151,.08,.032]);
    tuft(tip,b,.36,3,green,false);
    for(const dir of [b-1.24,b+1.24,b+PI]){
      const r=rand(.047,.066);
      const end=polar(tip,dir,r*1.32,-rand(.046,.12));
      const uv=[0,0,.86,0];
      detail.tri(tip,polar(tip,dir+1.57,.014,0),end,[.191,.137,.025],19,up,up,up,uv,uv,uv);
      apple(end,r);
    }
  }
  // Side shoots branch almost to the roots, with the lowest leaves
  // shading into the meadow. Preserve the openings between patches.
  for(const [p,q,a,green,bloom] of hedge){
    tuft(between(p,q,.31),a+PI,.59,3,green,false);
    tuft(between(p,q,.65),a+1.6,.57,3,green,bloom);
  }
  // The lower woodland edge breaks up the skyline between the nearer
  // fruit trees. Keep the branches light enough to see sunlit grass below.
  for(let i=0;i<17;i++){
    const a=(i+.16+jitter(.22))*turn/17,r=rand(14.1,19.7);
    const x=cos(a)*r,y=sin(a)*r;
    if(y<0&&abs(x-trail(y))<4)continue;
    const p=[x,y,grade(x,y)-.2],green=palette[i%palette.length];
    for(let j=0;j<5;j++){
      const b=a+j*golden,mid=polar(p,b,.45,rand(.41,.94));
      const tip=polar(mid,b,rand(.35,.97),rand(.55,1.21));
      limb([p,mid,tip],[.041,.021,.007],3,[.195,.105,.058]);
      tuft(mid,b,.97,4,green,false);
      tuft(tip,b,1.03,6,green,i%3===1);
    }
  }
}

// Walking view only. Fit the new skin and paired fins to each authored
// swimmer's heading and centre. poseSchool bends all of them together.
function addFish(detail,fish,mesh){
  const {x,y,heading,scale}=fish;
  const {sin,cos,PI,hypot}=Math,ca=cos(heading),sa=sin(heading);
  const z=mesh.points.slice(0,6).reduce((s,p)=>s+p[2],0)/6;
  const pigment=mesh.colors[0].slice(0,3);
  const warm=pigment[0]>pigment[1]*1.16;
  const fin=warm?[.737,.269,.067]:[.348,.393,.228];
  const variation=(fish.first*.07113)%1;
  const N=p=>{const d=hypot(...p)||1;return [p[0]/d,p[1]/d,p[2]/d]};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const diff=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const rotate=([u,v,w])=>[u*ca-v*sa,u*sa+v*ca,w];
  function vertex(p,n,uv){
    const q=rotate(p);
    return [[x+scale*q[0],y+scale*q[1],z+scale*q[2]],rotate(N(n)),uv];
  }
  function tri(a,b,c,rgb=pigment,tag=30){
    detail.tri(a[0],b[0],c[0],rgb,tag,a[1],b[1],c[1],a[2],b[2],c[2]);
  }
  // Longitudinal station, half width, half depth, vertical shift. The
  // rounded belly and high shoulder meet at a narrow caudal peduncle.
  const form=[
    [-.32,.017,.032,.009],[-.282,.023,.039,.009],[-.23,.038,.062,.006],
    [-.167,.06,.095,.003],[-.09,.081,.128,-.001],[-.01,.094,.149,-.003],
    [.067,.102,.159,-.002],[.135,.099,.153,-.002],[.194,.088,.134,-.002],
    [.248,.07,.106,-.004],[.295,.052,.072,-.01],[.333,.031,.041,-.014],
    [.35,.014,.015,-.018]
  ];
  const n=14;
  const sections=form.map(([u,w,h,m])=>Array.from({length:n},(_,i)=>{
    const a=2*PI*i/n;
    return [u,w*cos(a)*(1-.08*sin(a)),m+h*sin(a)];
  }));
  const skin=sections.map((ring,j)=>ring.map((p,i)=>{
    const axial=diff(sections[Math.min(j+1,sections.length-1)][i],sections[Math.max(0,j-1)][i]);
    const arc=diff(ring[(i+1)%n],ring[(i+n-1)%n]);
    return vertex(p,cross(arc,axial),[...p,variation]);
  }));
  for(let i=0;i<n;i++){
    const next=(i+1)%n;
    for(let j=1;j<skin.length;j++){
      const a=skin[j-1],b=skin[j];
      tri(a[i],a[next],b[i]);tri(b[i],a[next],b[next]);
    }
    for(const side of [-1,1]){
      const k=side===1?skin.length-1:0,[u,,,m]=form[k];
      const hub=vertex([u,0,m],[side,0,0],[u,0,m,variation]);
      tri(hub,skin[k][side===1?i:next],skin[k][side===1?next:i]);
    }
  }
  // A fin is a flexible ruled membrane. Each ray has a short base within
  // the body and an exposed end along the curved trailing edge.
  function fan(count,kind,profile){
    const rays=Array.from({length:count+1},(_,i)=>profile(i/count));
    let previous;
    rays.forEach(([base,tip],i)=>{
      const a=rays[Math.max(0,i-1)],b=rays[Math.min(count,i+1)];
      const span=diff(tip,base);
      const pair=[base,tip].map((p,k)=>vertex(p,cross(span,diff(b[k],a[k])),[i/count,k,kind,variation]));
      if(previous){
        tri(previous[0],previous[1],pair[0],fin,31);
        tri(pair[0],previous[1],pair[1],fin,31);
      }
      previous=pair;
    });
  }
  fan(14,0,t=>{
    const u=2*t-1,tail=Math.abs(u);
    return [[-.291,0,.009+.033*u],[-.453-.099*tail**1.46-.013*u,.018+.019*u*u,.006+.163*u]];
  });
  fan(10,1,t=>[[.114-.341*t,0,.131-.096*t*t],
    [.097-.352*t,.008*sin(PI*t),.158-.104*t*t+.085*sin(PI*t**.69)]]);
  fan(6,2,t=>[[-.079-.122*t,0,-.109+.043*t],
    [-.092-.158*t,-.006,-.136+.055*t-.047*sin(PI*t)]]);
  for(const s of [-1,1]){
    fan(8,3,t=>[[.13-.045*t,s*.087,.004-.045*t],
      [-.038-.103*sin(t*2.37),s*(.129+.041*sin(t*PI)),-.028-.098*t]]);
    fan(5,4,t=>[[.068-.056*t,s*.039,-.107],
      [-.02-.075*t,s*(.061+.021*sin(PI*t)),-.155-.026*sin(PI*t)]]);
    // Shallow convex eye, inset into the tapering cheek at the rim.
    const eye=(u,v,d)=>vertex([.233+.03*u,s*(.076-.010*u-.006*v+d),.036+.029*v],
      [.31+.59*u,s,.18+.59*v],[u,v,s,variation]);
    const pupil=eye(0,0,.011);
    const rim=Array.from({length:12},(_,i)=>eye(cos(PI*i/6),sin(PI*i/6),0));
    for(let i=0;i<12;i++)tri(pupil,rim[i],rim[(i+1)%12],[.089,.078,.037],32);
  }
}

// School slate on the SOUTH face of the filter partition. Metres, Z up.
// Wall 826 starts at y=2.680. Rail 831 projects to y=2.590 and tops out
// at z=1.080. The inside edges of the teal jambs are -3.428 and +0.178.
function addBlackboard(detail){
  const x0=-3.385,x1=.135,z0=1.087,z1=2.687,front=2.638;
  const rgb=hex=>hex.match(/../g).map(pair=>(parseInt(pair,16)/255)**1.52);
  const slate=rgb('263e37'),oak=rgb('bc773b'),heart=rgb('97552b'),walnut=rgb('61341e');
  const brass=rgb('d6a55d'),patina=rgb('88532e');
  const {cos,sin,PI}=Math;
  const tri=(a,b,c,col,tag,u,v,w)=>detail.tri(a,b,c,col,tag,null,null,null,u,v,w);
  const quad=(a,b,c,d,col,tag,u,v,w,t)=>{
    tri(a,b,c,col,tag,u,v,w);
    tri(a,c,d,col,tag,u,w,t);
  };
  const uv=(s,t,seed=0)=>[s,t,seed,1];

  // Full 3.520 x 1.600 writing field. A viewer in the aisle looks along
  // +Y. Texture coordinates start at the top left and increase downwards.
  quad([x0,front,z0],[x1,front,z0],[x1,front,z1],[x0,front,z1],
       slate,38,uv(0,1),uv(1,1),uv(1,0),uv(0,0));

  // Continuous mitres. The frame steps up from a dark narrow rebate to
  // a rounded oak face. Its shallow lower bead sits clear of the amber rail.
  const rim=(d,y)=>[[x0-d,y,z0-.16*d],[x1+d,y,z0-.16*d],[x1+d,y,z1+d],[x0-d,y,z1+d]];
  const moulding=[[0,front],[.003,2.632],[.006,2.632],[.009,2.625],
    [.012,2.621],[.030,2.621],[.034,2.623],[.037,2.627],[.037,2.646],[0,2.646]];
  let prior=rim(...moulding[0]),s=0;
  for(let i=1;i<moulding.length;i++){
    const ring=rim(...moulding[i]);
    const t=s+Math.hypot(moulding[i][0]-moulding[i-1][0],moulding[i][1]-moulding[i-1][1]);
    for(let j=0;j<4;j++){
      const k=(j+1)%4,axis=j%2?2:0,seed=.823*(j+1);
      const tex=(p,u)=>uv(u,p[axis],seed);
      quad(prior[j],ring[j],ring[k],prior[k],i<3?walnut:i>7?heart:oak,20,
        tex(prior[j],s),tex(ring[j],t),tex(ring[k],t),tex(prior[k],s));
    }
    prior=ring;s=t;
  }

  // A prism along the board or tray, using a chamfered cross section in
  // the depth/height plane. Offsets and UV distances are in metres.
  function rail(x,y,z,length,width,height,bevel,col,tag=20,angle=0){
    const b=width/2,h=height/2,k=bevel,L=length/2;
    const section=[[-b+k,-h],[b-k,-h],[b,-h+k],[b,h-k],[b-k,h],[-b+k,h],[-b,h-k],[-b,-h+k]];
    const end=d=>section.map(([a,c])=>[x+cos(angle)*d-sin(angle)*a,y+sin(angle)*d+cos(angle)*a,z+c]);
    const left=end(-L),right=end(L),cap=tag===20?25:tag;
    const cut=section.map(([a,b])=>uv(a,b,x));
    let run=0;
    for(let i=0;i<8;i++){
      const k=(i+1)%8;
      const next=run+Math.hypot(section[k][0]-section[i][0],section[k][1]-section[i][1]);
      quad(left[i],left[k],right[k],right[i],col,tag,
        uv(run,-L,x),uv(next,-L,x),uv(next,L,x),uv(run,L,x));
      run=next;
    }
    for(let i=1;i<7;i++){
      tri(left[0],left[i+1],left[i],col,cap,cut[0],cut[i+1],cut[i]);
      tri(right[0],right[i],right[i+1],col,cap,cut[0],cut[i],cut[i+1]);
    }
  }
  // The backing fills the space from slate to plaster. The top trim
  // begins at 2.686, so the back stops just below it.
  rail(-1.625,2.661,1.884,3.566,.038,1.596,.002,walnut);

  // Slightly domed brass tacks seated in dark collars at the four corners.
  function tack(x,y,z,r){
    const n=12,profile=[[1.19,-.0008],[1.16,.001],[.91,.0015],[.83,.003],[.57,.004]];
    const ring=([d,h])=>Array.from({length:n},(_,i)=>[x+r*d*cos(2*PI*i/n),y-h,z+r*d*sin(2*PI*i/n)]);
    const texture=p=>uv(p[0]-x,p[2]-z);
    let a=ring(profile[0]);
    for(let j=1;j<profile.length;j++){
      const b=ring(profile[j]);
      for(let i=0;i<n;i++){
        const k=(i+1)%n;
        quad(a[i],a[k],b[k],b[i],j<3?patina:brass,21,texture(a[i]),texture(a[k]),texture(b[k]),texture(b[i]));
      }
      a=b;
    }
    for(let i=0;i<n;i++){
      const k=(i+1)%n;
      tri(a[i],a[k],[x,y-.00425,z],brass,21,texture(a[i]),texture(a[k]),uv(0,0));
    }
  }
  for(const side of [-1,1]){
    const x=side<0?x0:x1;
    tack(x+.021*side,2.621,z0+.037,.007);
    tack(x+.021*side,2.621,z1-.039,.007);
    tack(x-.046*side,2.621,z1+.021,.007);
  }

  // Short chalk trough. A rear fillet rests just above the stripe. The
  // forward overhang is held by two small oak cheeks on its front face.
  const cx=-.86;
  rail(cx,2.611,1.083,1.128,.055,.005,.001,heart);
  rail(cx,2.534,1.070,1.14,.114,.026,.004,oak);
  rail(cx,2.479,1.080,1.148,.015,.021,.003,heart);
  for(const side of [-1,1]){
    rail(cx+.531*side,2.555,1.046,.041,.072,.028,.005,heart);
    rail(cx+.564*side,2.533,1.083,.017,.089,.02,.004,oak);
    tack(cx+.532*side,2.4715,1.080,.0045);
  }

  // Dusty, slightly worn ends on the two loose sticks of school chalk.
  function chalk(x,y,length,r,angle,col){
    const steps=12,z=1.083+r*cos(PI/steps);
    const point=(along,across,rise)=>[x+along*cos(angle)-across*sin(angle),y+along*sin(angle)+across*cos(angle),z+rise];
    let previous;
    for(const [d,k] of [[-length/2,.76],[-length/2+.002,1],[length/2-.003,1],[length/2,.67]]){
      const ring=Array.from({length:steps},(_,i)=>{
        const a=(i+.5)*2*PI/steps;
        return point(d,r*k*cos(a),r*k*sin(a));
      });
      for(let i=0;i<steps;i++){
        const j=(i+1)%steps;
        if(previous)quad(previous[i],previous[j],ring[j],ring[i],col,34);
        if(k<1)tri(point(d,0,0),ring[d<0?j:i],ring[d<0?i:j],col,34);
      }
      previous=ring;
    }
  }
  chalk(-1.143,2.543,.094,.009,.10,rgb('fff4d7'));
  chalk(-1.021,2.518,.065,.008,-.18,rgb('82cfcb'));

  // Beech hand block with a dark recessed binding and five felt laminations.
  const a=-.069;
  for(let j=-2;j<=2;j++){
    const d=.0134*j;
    rail(-.581-sin(a)*d,2.538+cos(a)*d,1.092,.157,.0124,.018,.002,rgb('494237'),37,a);
  }
  rail(-.581,2.538,1.103,.160,.068,.006,.0015,walnut,20,a);
  rail(-.581,2.538,1.117,.165,.072,.024,.006,rgb('c48a54'),20,a);
}

// Each entry gives the advance and the path of the chalk, lift by lift.
// A baseline sits at 100, shoulders at about 36 and tails can reach 133.
// Pairs, quartets and sextets after the starting point denote lines,
// quadratic arcs and cubic arcs. The paths run in handwriting order.
function chalkLettering(){
  const hand={
    W:[107,
      [[0,2],[5,39,12,76,19,98],[20,103,23,97],[36,55,44,24],
       [46,17,48,24],[56,66,65,97],[67,102,69,97],[86,51,96,-1]]],
    a:[64,
      [[44,47],[39,31,16,31,6,54],[-6,78,2,104,19,100],[33,98,44,78,44,56]],
      [[45,37],[44,56,43,75,45,91],[46,99,49,102,55,96]]],
    b:[63,
      [[1,1],[0,51,-1,78,1,99]],
      [[1,65],[9,29,45,24,49,58],[53,87,30,111,9,96],[5,94,3,91,2,88]]],
    c:[57,
      [[45,46],[37,29,13,34,4,56],[-8,87,10,111,35,97],[42,93,47,87]]],
    d:[65,
      [[45,46],[34,28,13,35,4,56],[-6,83,4,106,23,99],[34,95,41,81,44,65]],
      [[46,0],[45,35,42,75,45,92],[46,100,49,102,55,97]]],
    e:[59,
      [[2,69],[17,67,38,63,44,54],[51,41,36,29,19,39],
       [-4,52,-8,91,14,99],[27,104,41,96,49,86]]],
    f:[42,
      [[43,8],[34,-3,19,-2,15,17],[11,36,14,72,12,101]],
      [[0,45],[21,42,37,41]]],
    g:[62,
      [[44,46],[33,28,13,34,4,56],[-5,79,3,103,20,98],[33,95,41,80,44,63]],
      [[45,37],[44,60,49,90,43,112],[38,135,12,139,2,123]]],
    h:[62,
      [[2,1],[0,31,0,71,0,99],[4,64,17,35,34,37],[56,39,39,85,50,99]]],
    i:[26,
      [[3,37],[2,52,0,76,2,91],[3,100,8,103,14,97]],
      [[4,12],[4,15]]],
    k:[57,
      [[1,2],[1,46,0,99]],
      [[42,37],[23,56,2,72]],
      [[18,60],[29,77,38,94,49,100]]],
    l:[28,
      [[3,2],[1,36,-1,79,2,92],[3,101,10,102,16,96]]],
    m:[93,
      [[0,37],[1,70,0,99],[3,65,13,36,26,37],[41,37,35,80,36,98],
       [40,65,50,35,65,37],[85,39,70,83,81,99]]],
    n:[62,
      [[0,37],[1,71,0,99],[3,68,17,35,34,37],[55,39,39,81,50,99]]],
    o:[63,
      [[34,37],[16,30,0,50,1,75],[2,105,31,109,45,84],
       [56,64,48,38,31,36]]],
    p:[63,
      [[1,38],[2,71,0,108,1,132]],
      [[2,66],[9,33,36,26,47,49],[60,79,31,115,7,94],[4,91,3,88]]],
    r:[45,
      [[0,38],[1,66,0,99],[3,60,18,29,39,39]]],
    s:[53,
      [[42,44],[31,29,4,36,4,52],[4,69,44,65,42,84],
       [41,101,14,107,0,92]]],
    t:[45,
      [[16,12],[15,33,12,75,16,91],[19,104,29,101,38,92]],
      [[0,44],[17,42,37,41]]],
    u:[63,
      [[2,37],[0,61,-5,98,14,100],[32,102,43,68,44,38],
       [43,59,42,84,46,94],[48,100,51,101,55,97]]],
    w:[85,
      [[0,39],[5,67,12,87,17,98],[19,102,22,97],[31,76,37,51],
       [38,47,40,52],[45,76,53,98],[55,102,58,97],[72,70,75,37]]],
    y:[60,
      [[0,38],[2,64,0,98,17,98],[32,98,44,64,45,38],
       [45,67,47,93,40,112],[33,134,12,139,1,124]]],
    '.':[25,[[4,96],[4,100]]]
  };
  const pairs={We:-10,mu:-3,us:2,st:3,th:5,hi:-1,ig:-3,ca:1,an:3,
               nd:-2,re:-3,ea:1,ou:1,ur:4,wi:1,ng:-1,fl:12,ly:-3,
               er:2,ri:4,'h.':1};
  // Sample the native pen strokes here so playback only needs line segments.
  function trace(nodes,put){
    const points=[put(...nodes[0])];
    let [x,y]=nodes[0];
    for(const seg of nodes.slice(1)){
      let distance=0,px=x,py=y;
      for(let k=0;k<seg.length;k+=2){
        distance+=Math.hypot(seg[k]-px,seg[k+1]-py);
        px=seg[k];py=seg[k+1];
      }
      const steps=Math.ceil(distance/2.8);
      for(let k=1;k<=steps;k++){
        const t=k/steps,v=1-t;
        const coord=(start,i)=>seg.length===2 ? v*start+t*seg[i] :
          seg.length===4 ? v*v*start+2*t*v*seg[i]+t*t*seg[i+2] :
          v*v*v*start+3*v*v*t*seg[i]+3*v*t*t*seg[i+2]+t*t*t*seg[i+4];
        points.push(put(coord(x,0),coord(y,1)));
      }
      x=px;y=py;
    }
    return points;
  }
  const quote=['We must think as big as we can','and spread our wings and fly','or perish.'];
  return quote.map((line,row)=>{
    let pen=0;
    const strokes=[];
    for(let i=0;i<line.length;i++){
      const ch=line[i];
      if(ch===' '){pen+=36;continue}
      pen+=pairs[line.slice(i-1,i+1)]||0;
      const [width,...paths]=hand[ch];
      // The writer's hand rolls slightly with successive letters, then
      // takes a fresh bearing at each word. All lines share one scale.
      const beat=i+row*31,slant=.119+.027*Math.sin(beat*1.71);
      const baseline=1.39*Math.sin(.009*pen+row)+.85*Math.cos(2.19*beat);
      const tilt=.024*Math.sin(beat*1.58+row);
      const breathe=1+.021*Math.cos(beat*1.98),span=1+.033*Math.sin(beat*1.34);
      const put=(x,y)=>[pen+x*span+slant*(100-y),100+(y-100)*breathe+baseline+x*tilt];
      for(const path of paths)strokes.push(trace(path,put));
      pen+=width*span+5;
    }
    return strokes;
  });
}

// Blackboard art is a texture in the walking model. The supplied contact sheet
// stays intact. All three views use its original pixel coordinates, also when
// someone opens a cover to read the smaller type.
const CHALK_BOOKS=[
  {title:'The Living University',rect:[0,2,651,931],cx:625,tilt:-.036},
  {title:'Levels of Regenerative Agriculture',rect:[683,15,659,918],cx:1100,tilt:.012},
  {title:'Imagining, Designing and Teaching Regenerative Futures: Art-Science Approaches and Inspirations From Around the World',rect:[1384,9,611,924],cx:1575,tilt:.038}
];
const CHALK_END=10.2;
function chalkArt(){
  if(chalkArt.cache)return chalkArt.cache;
  const sheet=new Image();
  const layer=document.createElement('canvas');
  layer.width=2048;layer.height=1024;
  const g=layer.getContext('2d');
  const fade=(a,b,t)=>{const k=clamp((t-a)/(b-a),0,1);return k*k*(3-2*k)};
  const white='#fffbe9',sun='#ffd479',mint='#a4dfc9',blue='#b2def1';
  const lettering=chalkLettering().map(strokes=>{
    let length=0,low=Infinity,high=-Infinity;
    for(const path of strokes){
      length+=22; // lift the chalk between strokes
      for(const [i,p] of path.entries()){
        if(i)length+=Math.hypot(p[0]-path[i-1][0],p[1]-path[i-1][1]);
        p.push(length);
        low=Math.min(low,p[0]);high=Math.max(high,p[0]);
      }
    }
    return {strokes,length,mid:(low+high)/2};
  });
  // A sibling file:// image would taint the canvas used as a WebGL texture.
  // Bring in the original PNG as data only when the blackboard is needed.
  const ready=loadAssetData('assets/art/books.js').then(src=>{
    sheet.src=src;
    return sheet.decode();
  });
  function mark(points,col,width=4,opacity=1){
    g.save();g.globalAlpha*=opacity;g.lineWidth=width;g.strokeStyle=col;
    g.beginPath();g.moveTo(...points[0]);
    for(const p of points.slice(1)){
      if(p.length===6)g.bezierCurveTo(...p);
      else if(p.length===4)g.quadraticCurveTo(...p);
      else g.lineTo(...p);
    }
    g.stroke();g.restore();
  }
  function star(x,y,size,tint){
    mark([[x-size*.75,y],[x+size*.75,y]],tint,3.5);
    mark([[x,y-size],[x,y+size]],tint,3.5);
    mark([[x-size*.25,y-size*.25],[x+size*.25,y+size*.25]],tint,4);
  }
  // Fine clusters of leaves on a pair of curved stems. Side shoots follow
  // the stem's tangent and unfurl as the books land on the slate.
  function leaves(x,y,sign,k,turn,scale,n){
    g.save();g.translate(x,y);g.scale(sign*scale,scale);g.rotate(turn);
    const at=t=>[290*t-136*t*t,-321*t-24*t*t];
    const top=at(k);
    mark([[0,0],[145*k,-160.5*k,...top]],mint,4,.86);
    for(let j=0;j<n;j++){
      if(j<2&&turn>.5)continue;
      const f=(j+.31)/n,open=fade(f-.045,f+.102,k);
      if(!open)continue;
      const p=at(f),side=j%2?-1:1;
      const size=(1.23-.43*f+.095*Math.sin(j*5.3))*open;
      g.save();g.translate(...p);g.rotate(.56-.47*f+side*(.87+.14*Math.cos(j)));g.scale(size,size);
      const c=j%3===0?sun:mint;
      mark([[0,0],[-9,-37,-2,-70]],c,3.8,.95);
      mark([[0,-7],[-31,-28,-14,-52,-2,-70],[14,-45,14,-26,0,-7]],c,3.6,.92);
      for(let a=0;a<3;a++)mark([[-4,-16-a*9],[-12,-28-a*9]],c,2.4,.6);
      g.restore();
    }
    g.restore();
  }
  // A shallow, forked tail and long swept wings for the chalk swallows.
  function swallow(x,y,angle,scale,color,beat){
    g.save();g.translate(x,y);g.rotate(angle);g.scale(scale,scale);
    const h=1+.26*beat;
    const plumage=[[-65,2],[-36,-5,-19,-6],[-18,-24*h,-47,-77*h,-91,-106*h],
      [-44,-104*h,5,-46*h,13,-12],[30,-21,35,-18,42,-10],[61,-8],[42,-2],
      [23,10,12,10],[6,33*h,-24,81*h,-64,100*h],[-38,64*h,-19,43*h,-15,10],
      [-63,19,-104,66],[-71,17,-47,4],[-121,-11],[-65,2]];
    mark(plumage,color,5);
    mark([[-76,-97*h],[-24,-67*h,-10,-26*h,-5,-7]],color,3.4);
    mark([[-54,88*h],[-27,51*h,-8,25*h,-5,5]],color,3.4);
    mark([[-52,1],[-18,-1,4,9,29,-3]],color,3.4);
    for(let i=0;i<4;i++)mark([[-15-i*9,-38*h-i*10*h],[-5-i*9,-27*h-i*10*h]],color,2.6,.7);
    mark([[29,-10],[30,-10]],color,4.5);
    g.restore();
  }
  function wordLine(row,t,from,to,y,col){
    const {strokes,length,mid}=lettering[row];
    const progress=clamp((t-from)/(to-from),0,1),until=progress*length;
    if(!progress)return;
    g.save();g.translate(-mid,y);
    let tip;
    for(const [i,path] of strokes.entries()){
      if(path[0][2]>until)break;
      const ink=[];
      for(const [j,[x,v,d]] of path.entries()){
        if(d>until){
          const a=path[j-1],f=(until-a[2])/(d-a[2]);
          ink.push([a[0]+f*(x-a[0]),a[1]+f*(v-a[1])]);break;
        }
        ink.push([x,v]);
      }
      const width=10.35+.46*Math.cos(i*2.8);
      mark(ink,col,width+3,.14);mark(ink,col,width,.986);
      tip=ink.at(-1);
    }
    if(tip&&progress<1){
      // The live chalk point leaves a few flecks falling into the tray.
      g.save();g.translate(...tip);g.fillStyle=col;
      for(let i=0;i<16;i++){
        const f=(i*.3336+t*1.8)%1;
        g.globalAlpha=.67*(1-f);
        g.fillRect(-f*(19+13*Math.sin(4*i)),6+f*f*(27+18*Math.cos(i)),2.3,2.3);
      }
      g.rotate(.37);g.globalAlpha=.9;g.fillStyle='#0a171a88';g.fillRect(1,-7,46,15);
      g.fillStyle=col;g.fillRect(0,-8,43,13);g.fillStyle='#fff';g.fillRect(1,-8,41,3);
      g.restore();
    }
    g.restore();
  }
  function print(book,i,t){
    const from=8.04+i*.51,p=fade(from,from+.64,t);
    if(!p||!sheet.naturalWidth)return;
    const [x,y,w,h]=book.rect,H=486,W=H*w/h;
    g.save();g.translate(book.cx,690+103*(1-p));g.rotate(book.tilt+(1-p)*(i-1)*.103);
    const scale=.87+.13*p;g.scale(scale,scale);g.globalAlpha=p;
    g.shadowColor='#05130ed9';g.shadowOffsetY=10;g.shadowOffsetX=2;g.shadowBlur=14;
    g.fillStyle='#fffae9';g.fillRect(-W/2-8,-H/2-9,W+16,H+19);
    g.shadowColor='transparent';
    g.drawImage(sheet,x,y,w,h,-W/2,-H/2,W,H);
    // A brass drawing pin presses each print against the slate.
    g.translate(0,-H/2-4);g.fillStyle='#27180398';g.beginPath();g.arc(2,5,10,0,7);g.fill();
    const brass=g.createRadialGradient(-3,-4,1,0,0,11);
    brass.addColorStop(0,'#ffffdf');brass.addColorStop(.4,'#ffcf70');brass.addColorStop(1,'#976132');
    g.fillStyle=brass;g.beginPath();g.arc(0,0,10,0,7);g.fill();
    g.restore();
  }
  let stamp=-1,loaded=false;
  function frame(seconds){
    const tick=Math.min(Math.round(seconds*30),CHALK_END*30);
    if(tick===stamp)return layer;
    stamp=tick;
    const t=tick/30;
    g.setTransform(2048/2200,0,0,1024/1000,0,0);
    g.clearRect(0,0,2200,1000);g.lineCap='round';g.lineJoin='round';
    g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
    const landing=fade(7.18,8.04,t);
    const growth=.29+.71*fade(6.2,8.47,t);
    leaves(75,940,1,growth,-.15,1.1,9);
    leaves(78,939,1,growth,.58,.842,9);
    leaves(2123,940,-1,growth,.08,.99,9);
    leaves(2123,940,-1,growth,.69,.77,8);
    g.save();
    g.translate(1100,243-200*landing);
    const size=1.026-.287*landing;
    g.scale(size,size);
    wordLine(0,t,.14,2.73,0,white);
    wordLine(1,t,2.91,5.41,174,sun);
    wordLine(2,t,5.7,6.78,348,white);
    g.restore();
    const flight=fade(5.16,7.97,t);
    if(flight>0){
      g.save();g.globalAlpha=fade(5.16,5.75,t);
      const fly=(a,b)=>Math.sin(Math.PI*2*(flight*a+b));
      for(let j=0;j<3;j++){
        const p=fade(5.16+j*.32,7.4+j*.29,t);
        if(!p)continue;
        const x=2059-p*6-j*69*landing, y=551-(422-j*94)*p;
        swallow(x,y,-.77+j*.13,(.64-.135*j)*p,j===0?white:j===1?sun:blue,fly(2.6,j*.34));
      }
      g.restore();
    }
    g.save();g.globalAlpha=fade(6.58,7.87,t);
    for(const [x,y,s] of [[148,163,22],[272,272,14],[193,363,9],[2095,299,19],[1948,423,11],[1849,85,13]])star(x,y,s,sun);
    g.restore();
    if(landing>0){
      g.save();g.globalAlpha=landing;
      swallow(228,198,-.47,.63,mint,0);
      swallow(322,95,-.58,.35,white,.4);
      for(const sign of [-1,1]){
        const X=1100+sign*239;
        mark([[X,344],[X+sign*73,339,X+sign*191,342]],sun,3.3);
        mark([[X+sign*25,354],[X+sign*121,350]],sun,2.5,.76);
      }
      g.restore();
    }
    CHALK_BOOKS.forEach((b,i)=>print(b,i,t));
    return layer;
  }
  ready.then(()=>{stamp=-1;loaded=true});
  return chalkArt.cache={frame,ready,sheet,get stamp(){return stamp+(loaded?1000:0)}};
}

// Move the eye above the open edge of the nursery bench, looking back at
// the actual board. Leave a small margin below it for the transport controls.
function chalkCamera(c,aspect,t,margin){
  if(t<=0)return;
  const mix=(a,b)=>a+(b-a)*t;
  const [x,y,z]=c.eye;
  const ex=-1.424,ey=-.135,ez=1.82;
  const d=Math.hypot(-1.625-ex,2.638-ey);
  const lens=2*d*Math.min(aspect*.896/3.52,(.872-margin)/1.60);
  const yaw=Math.atan2(2.638-ey,-1.625-ex);
  const pitch=Math.atan2(1.887-ez,d)-Math.atan2(margin,lens);
  const old=Math.atan2(c.v[1],c.v[0]);
  const a=old+t*Math.atan2(Math.sin(yaw-old),Math.cos(yaw-old));
  const b=mix(Math.asin(c.v[2]),pitch);
  const u=Math.cos(a),v=Math.sin(a),h=Math.cos(b),k=Math.sin(b);
  c.f=mix(c.f,lens);
  c.r=[v,-u,0];c.u=[-u*k,-v*k,h];c.v=[h*u,h*v,k];
  c.eye=[mix(x,ex),mix(y,ey),mix(z,ez)];
}

function slateTexture(gl,un){
  const map=gl.createTexture();
  let previousLayer=-1;
  gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,map);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
  gl.activeTexture(gl.TEXTURE0);
  return (active,seconds)=>{
    gl.uniform1i(un('boardMap'),3);gl.uniform1f(un('lesson'),seconds);
    if(!active)return;
    const art=chalkArt(),layer=art.frame(seconds);
    if(previousLayer===art.stamp)return;
    gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,map);
    if(previousLayer<0)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,layer);
    else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,layer);
    // The distant view and small screens need actual minification, especially
    // for the fine lettering on the covers once they have appeared.
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.activeTexture(gl.TEXTURE0);
    previousLayer=art.stamp;
  };
}

// The blackboard is a place within the walk. Its view borrows the existing
// camera, then restores the exact seat, direction, magnification and hour.
function schoolBoard(viewport,canvas,queue,stop){
  const open=$('boardOpen'),deck=$('boardDeck'),play=$('boardPlay'),show=$('boardShow');
  const reader=$('bookReader'),page=$('bookPage'),back=$('boardBack'),targets=$('bookTargets');
  const buttons=CHALK_BOOKS.map((book,i)=>{
    const b=document.createElement('button');
    b.setAttribute('aria-label','Enlarge '+book.title);b.title=book.title;
    b.setAttribute('aria-haspopup','dialog');b.style.setProperty('--rotation',book.tilt+'rad');
    b.onclick=()=>read(i);targets.append(b);return b;
  });
  const spoken='We must think as big as we can and spread our wings and fly or perish.';
  let selected=0,focus=false,playing=false,seconds=0,travel=0,previous=0,leave=false;
  let inside=false,voiced=false,complete=false,flat=false,hit=null,pointer=null,returnTo;
  let timer=0;
  function read(i){
    if(!chalkArt().sheet.naturalWidth){chalkArt().ready.then(()=>{if(focus)read(i)});return}
    selected=(i+3)%3;
    const book=CHALK_BOOKS[selected],[x,y,w,h]=book.rect;
    const image=chalkArt().sheet;
    page.width=w;page.height=h;
    page.getContext('2d').drawImage(image,x,y,w,h,0,0,w,h);
    put('bookName',book.title);put('bookNumber',(selected+1)+' of 3');
    if(!reader.open)reader.showModal();
  }
  $('bookClose').onclick=()=>reader.close();
  $('bookPrev').onclick=()=>read(selected-1);
  $('bookNext').onclick=()=>read(selected+1);
  reader.addEventListener('keydown',e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      read(selected+(e.key==='ArrowLeft'?-1:1));e.preventDefault();
    }
    e.stopPropagation();
  });
  reader.onclick=e=>{
    const b=reader.getBoundingClientRect();
    if(e.target===reader&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))reader.close();
  };
  function controls(){
    const end=seconds>=CHALK_END;
    const action=end?'↻ Replay':playing?'Ⅱ Pause':'▷ Play';
    if(play.textContent!==action)play.textContent=action;
    const label=end?'Books ↗':'Show books';
    if(show.textContent!==label)show.textContent=label;
    if(end)show.setAttribute('aria-haspopup','dialog');else show.removeAttribute('aria-haspopup');
    targets.hidden=!end||leave;
    if(focus&&seconds>=6.82&&!voiced){
      put('boardVoice',spoken);voiced=true;
    }
    if(focus&&end&&!complete){
      put('boardVoice',spoken+' Select any of the three covers to enlarge it.');complete=true;
    }
  }
  function clear(reset=false){
    open.hidden=true;deck.hidden=true;hit=pointer=null;
    canvas.style.cursor='';
    focus=leave=playing=inside=false;travel=previous=0;
    clearTimeout(timer);timer=0;
    viewport.classList.remove('atBoard');delete viewport.dataset.board;
    if(reader.open)reader.close();
    $('flatBoard')?.remove();
    if(reset||seconds<CHALK_END)seconds=0;
  }
  function begin(){
    if(focus)return;
    stop();
    returnTo=document.activeElement;
    focus=true;leave=playing=voiced=complete=false;previous=0;
    viewport.classList.add('atBoard');canvas.style.cursor='';
    open.hidden=true;deck.hidden=false;
    put('boardVoice','FIREFLY blackboard');
    if(motionQuery.matches){seconds=CHALK_END;travel=1}
    else {seconds=seconds>=CHALK_END?CHALK_END:0;travel=0;playing=seconds===0}
    controls();queue();back.focus({preventScroll:true});
    viewport.scrollIntoView({block:'nearest'});
    chalkArt().ready.then(queue);
  }
  function restore(){
    const el=returnTo;
    clear(false);queue();
    if(el===open)requestAnimationFrame(()=>{if(!open.hidden)open.focus({preventScroll:true})});
    else canvas.focus({preventScroll:true});
  }
  back.onclick=()=>{
    if(motionQuery.matches||flat||!travel){restore();return}
    leave=true;playing=false;previous=0;deck.hidden=true;queue();
  };
  play.onclick=()=>{
    if(seconds>=CHALK_END){
      seconds=0;voiced=complete=false;put('boardVoice','');playing=true;
    }else playing=!playing;
    previous=0;controls();queue();
  };
  show.onclick=()=>{
    if(seconds>=CHALK_END){read(0);return}
    playing=false;seconds=CHALK_END;travel=1;controls();queue();
  };
  open.onclick=begin;
  viewport.addEventListener('keydown',e=>{
    if(!focus)return;
    if(e.key==='Escape'){e.preventDefault();back.click()}
    if(e.target===canvas&&e.key===' '){e.preventDefault();play.click()}
    if(e.target===canvas||e.key==='Escape')e.stopImmediatePropagation();
  },true);
  function onSlate(e){
    if(!hit||focus)return false;
    const b=canvas.getBoundingClientRect();
    const x=e.clientX-b.left,y=e.clientY-b.top;
    return hit.every(([x0,y0],j)=>{
      const [x1,y1]=hit[(j+1)%4];return (x1-x0)*(y-y0)-(y1-y0)*(x-x0)>=0;
    });
  }
  canvas.addEventListener('pointerdown',e=>{
    pointer=e.isPrimary&&e.button===0&&onSlate(e)?[e.clientX,e.clientY]:null;
  });
  canvas.addEventListener('pointermove',e=>{
    if(pointer&&Math.hypot(e.clientX-pointer[0],e.clientY-pointer[1])>6)pointer=null;
    if(!e.buttons)canvas.style.cursor=onSlate(e)?'zoom-in':'';
  });
  canvas.addEventListener('pointerup',e=>{
    if(pointer&&onSlate(e))begin();
    pointer=null;
  });
  canvas.addEventListener('pointercancel',()=>{pointer=null});
  document.addEventListener('visibilitychange',()=>{
    previous=0;if(!document.hidden&&inside)queue();
  });
  motionQuery.addEventListener('change',()=>{
    if(motionQuery.matches&&(focus||playing)){
      if(leave){restore();return}
      seconds=CHALK_END;playing=false;if(focus)travel=1;controls();queue();
    }
  });
  // Project the four actual writing corners. This handles glancing views,
  // portrait screens, seats, pinches and zoom without fixed hotspots.
  function frame(c,now,walk,mag,arriving,software){
    flat=software;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const dt=previous?Math.max(0,Math.min(.18,(now-previous)*.001)):0;previous=now;
    const smooth=t=>t*t*(3-2*t);
    const boardWidth=Math.min(w*.9,Math.max(45,h-99)*2.2),boardHeight=boardWidth/2.2;
    if(focus){
      if(leave){
        travel=Math.max(0,travel-dt/.7);
        if(!travel){restore();return}
      }else travel=flat?1:Math.min(1,travel+dt/1.72);
      const margin=Math.min(.28,(h<400?57:72)/h);
      chalkCamera(c,w/h,smooth(travel),margin);
    }
    function point(u,v){
      if(flat)return [w*.5+(u-.5)*boardWidth,h*.44+(v-.5)*boardHeight];
      const a=-3.385+u*3.52-c.eye[0],b=2.638-c.eye[1],z=2.687-v*1.6-c.eye[2];
      const dot=r=>a*r[0]+b*r[1]+z*r[2],depth=dot(c.v);
      if(depth<=.06)return [-9999,-9999];
      const k=c.f*h*.5/depth;
      return [w*.5+dot(c.r)*k,h*.5-dot(c.u)*k];
    }
    const [x,y]=point(.5,.5);
    const visible=(walk===0||walk===2||walk===3)&&!arriving&&!focus&&
      x>=45&&x<w-45&&y>73&&y<h-85&&(flat||c.eye[1]<2.52);
    hit=visible&&!flat?[point(0,0),point(1,0),point(1,1),point(0,1)]:null;
    const large=hit&&Math.hypot(hit[1][0]-hit[0][0],hit[1][1]-hit[0][1])>Math.min(.276*w,.51*h);
    // Ordinary room zoom can start the writing in place. An explicit tap
    // takes the viewer right up to the board, even from the end of the aisle.
    if(visible&&large&&mag>1.32&&!seconds&&!playing){
      chalkArt().ready.then(queue);
      if(motionQuery.matches)seconds=CHALK_END;else {playing=true;previous=0}
    }
    inside=true;
    if(!focus){
      open.hidden=!visible&&(!flat||walk!==0||arriving);
      if(!open.hidden){
        const [bx,by]=seconds>0||playing?point(.5,1):[x,y];
        open.style.left=clamp(bx,66,w-66)+'px';
        open.style.top=clamp(by+(seconds>0||playing?26:0),86,Math.max(86,h-152))+'px';
      }
    }
    if(playing&&(!focus?visible:travel>=1)&&!document.hidden){
      seconds=Math.min(CHALK_END,seconds+dt);
      if(seconds>=CHALK_END)playing=false;
    }
    c.lesson=seconds;
    const phase=leave?'return':focus&&travel<1?'approach':seconds>=CHALK_END?'books':seconds>=8?'reveal':playing?'writing':focus?'paused':'ready';
    if(viewport.dataset.board!==phase)viewport.dataset.board=phase;
    if(focus){
      controls();
      if(flat){
        const layer=chalkArt().frame(seconds);
        if(!layer.isConnected){layer.id='flatBoard';viewport.insertBefore(layer,deck)}
        layer.style.width=boardWidth+'px';layer.style.height=boardHeight+'px';
      }
      if(!targets.hidden)buttons.forEach((btn,i)=>{
        const {cx,rect,tilt}=CHALK_BOOKS[i],dx=(486*rect[2]/rect[3]+16)/4400;
        const [X,Y]=point(cx/2200,.69),left=point(cx/2200-dx,.69),right=point(cx/2200+dx,.69);
        const top=point(cx/2200,.436),bottom=point(cx/2200,.944);
        Object.assign(btn.style,{left:X+'px',top:Y+'px',width:(right[0]-left[0])+'px',height:(bottom[1]-top[1])+'px'});
        btn.style.setProperty('--rotation',(tilt+Math.atan2(right[1]-left[1],right[0]-left[0]))+'rad');
      });
    }
    clearTimeout(timer);
    if(!document.hidden){
      if(leave||focus&&travel<1)queue();
      else if(playing&&(focus||visible))timer=setTimeout(queue,16);
    }
  }
  return {clear,frame,begin,get active(){return focus}};
}

// Classic scripts let the same on-demand data work in an extracted ZIP and over HTTP.
function loadAssetData(url){
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=url;
    script.onload=script.onerror=()=>{
      script.remove();
      if(script.payload)resolve(script.payload);
      else reject(new Error('Unable to load '+url));
    };
    document.head.append(script);
  });
}

// The site, Lodges and comparison canvases share one geometry table.
let geometryRequest;
function geometryTable(){
  if(!geometryRequest){
    geometryRequest=loadAssetData('assets/models/geometry.js').then(data=>{
      const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
      const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
      return new Response(stream).json();
    }).catch(error=>{geometryRequest=null;throw error});
  }
  return geometryRequest;
}

function sceneEngine(){
  // Projection adapted from April Zhu's Colorfigures. The MIT notice accompanies this file.
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const basis=(yaw,pitch)=>{
    const t=yaw*Math.PI/180,p=pitch*Math.PI/180,ct=Math.cos(t),st=Math.sin(t),cp=Math.cos(p),sp=Math.sin(p);
    return [[-st,ct,0],[-sp*ct,-sp*st,cp],[cp*ct,cp*st,sp]];
  };
  const cross=(a,b,c)=>{
    let x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
    const n=[y*w-z*v,z*u-x*w,x*v-y*u],l=Math.hypot(...n)||1;
    return n.map(c=>c/l);
  };
  async function readModel(name){
    const [components,models,forms]=await geometryTable();
    const [bounds,keys]=models[name];
    const meshes=keys.map(key=>{
      let [category,north,hide,annotation,context,deltas,form]=components[key];
      let [faces,colors,colorIds]=forms[form],points=[],p=[0,0,0];
      for(let i=0;i<deltas.length;i+=3){
        for(let c=0;c<3;c++)p[c]+=deltas[i+c];
        points.push(p.map(x=>x/1e6));
      }
      return {category,north,hide,annotation,context,points,faces,colors,colorIds};
    });
    return {meshes,bounds,homeX:name==='home'?0:name==='homestead'?15:100};
  }
  function surfaces(model,layers){
    const vertices=[],glass=[],edges=[],polys=[],cloud=[];
    const shoal=layers.swim?LAB.shoal.map(f=>({...f})):[];
    let fish=0;
    for(const [ordinal,m] of model.meshes.entries()){
      const g=m.category;
      if(layers.woodland&&m.context&&g==="landscape"||m.annotation||!layers.roof&&['roof','service_roof'].includes(g)||!layers.walls&&g==='walls'||!layers.shell&&g==='service_shell'||!layers.equipment&&g==='service_equipment'||!layers.north&&(m.hide||m.north&&['structure','walls','service_shell'].includes(g))||!layers.growing&&['learning','propagation','growing'].includes(g)||!layers.ground&&(m.context||g==='landscape'))continue;
      if(shoal[fish]?.first===ordinal)shoal[fish].start=vertices.length;
      if(!m.context)cloud.push(...m.points);
      const shown=new Set();
      for(let i=0;i<m.faces.length;i++){
        const f=m.faces[i],c=m.colors[m.colorIds[i]]||m.colors[0],ps=f.map(idx=>m.points[idx]);
        if(f.length<3||!c)continue;
        const n=cross(...ps.slice(0,3)),color=c.length===4?c:[...c,1];
        const target=color[3]<.95?glass:vertices;
        for(let j=2;j<f.length;j++)for(const v of [ps[0],ps[j-1],ps[j]])target.push(...v,...n,...color);
        for(let j=0;j<f.length;j++){
          const a=f[j],b=f[(j+1)%f.length],key=Math.min(a,b)*100000+Math.max(a,b);
          if(!shown.has(key)){shown.add(key);edges.push(...m.points[a],...m.points[b])}
        }
        polys.push([ps,n,color,m.context]);
      }
      if(shoal[fish]?.last===ordinal)shoal[fish++].end=vertices.length;
    }
    return {homeX:model.homeX,vertices:new Float32Array(vertices),glass:new Float32Array(glass),edges:new Float32Array(edges),polys,cloud,shoal};
  }
  function project(cloud,yaw,pitch,zoom,W,H,dx=0,dy=0){
    const [r,u,v]=basis(yaw,pitch);
    let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
    for(const p of cloud){
      const x=dot(p,r),y=dot(p,u);
      left=Math.min(left,x);right=Math.max(right,x);bottom=Math.min(bottom,y);top=Math.max(top,y);
    }
    const w=Math.max(.01,right-left),h=Math.max(.01,top-bottom);
    const k=Math.min((W-2*Math.abs(dx))*.86/w,(H-2*Math.abs(dy))*.78/h)*zoom;
    return {r,u,v,k,x:W/2+dx-(left+right)/2*k,y:H/2+dy+(bottom+top)/2*k};
  }
  function gpu(canvas){
    const gl=canvas.getContext('webgl',{antialias:true,alpha:true,preserveDrawingBuffer:true});
    if(!gl)return null;
    const pg=gl.createProgram();
    function shader(kind,src){
      const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(pg,s);gl.deleteShader(s);
    }
    shader(gl.VERTEX_SHADER,`
      attribute vec3 pos, normal;
      attribute vec4 tint,detailCoord;
      uniform vec3 rightDir, upDir, viewDir, eye;
      uniform vec4 frame;
      uniform vec2 lens;
      uniform float edge, interior, depthPass, spread;
      uniform vec3 sun, across, rising;
      varying vec3 world, norm, shadeCoord;
      varying vec4 color,local;
      varying float cover;
      void main(){
        world=pos;
        norm=normal;
        color=tint;
        local=detailCoord;
        if(depthPass>.5&&abs(tint.a-29.)<.5){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec3 sunPos=vec3(dot(pos,across)/spread,dot(pos,rising)/spread,-dot(sun,pos)/56.);
        shadeCoord=sunPos*.5+.5;
        cover=1.;
        if(depthPass>.5 && depthPass<1.5){gl_Position=vec4(sunPos,1.);return;}
        gl_Position=vec4(dot(rightDir,pos)*frame.x+frame.z,dot(upDir,pos)*frame.y+frame.w,
          -dot(viewDir,pos)*.017-edge*.00012,1.);
        if(interior>.5){
          vec3 q=pos-eye;
          float depth=dot(viewDir,q);
          gl_Position=vec4(dot(rightDir,q)*lens.x,dot(upDir,q)*lens.y,
                           depth*1.001143-.080046-edge*.0001,depth);
        }else if(edge<.5 && tint.a>3. && tint.a<10.5){
          vec2 bearing=vec2(cos(tint.a-4.),sin(tint.a-4.));
          if(dot(viewDir.xy,bearing)>0.)
            cover=max(smoothstep(.81,.865,viewDir.z),smoothstep(.918,.938,abs(dot(rightDir.xy,bearing))));
        }
      }
    `);
    shader(gl.FRAGMENT_SHADER,`
      #ifdef GL_ES
      precision highp float;
      #endif
      varying vec3 world, norm, shadeCoord;
      varying vec4 color,local;
      varying float cover;
      uniform float detailed, depthPass, pixel, night, amber, ink, edge, interior;
      uniform vec3 sun, viewDir, eye;
      uniform sampler2D lightMap,boardMap;
      uniform float lesson;

      float grain(vec2 p){
        vec3 s=fract(p.xyx*vec3(.1031,.11369,.13787));
        s+=dot(s,s.yzx+19.19);
        return fract((s.x+s.y)*s.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(grain(i),grain(i+vec2(1.,0.)),f.x),
          mix(grain(i+vec2(0.,1.)),grain(i+1.),f.x),f.y);
      }
            // Metres wrapped around the wall. The signed angle starts over the south door jamb.
      uniform float facade,houseX;
      vec3 rammedEarth(vec2 p){
        float x=p.x,z=p.y;
        float aggregate=noise(p*137.)*.42+noise(p*71.)*.33+noise(p*28.)*.25;
        float coarse=noise(p*vec2(2.6,8.3))-.5;
        vec2 steppe=p*vec2(.62,2.3);
        float strata=z+.03*coarse+.015*(aggregate-.5)+.125*(noise(vec2(x*.86,z*2.1))-.5);
        // The elevation and thickness of each pour vary independently.
        float b0=.39+.13*noise(vec2(x*.43,61.))+.04*noise(vec2(x*2.,44.));
        float b1=.59+.22*noise(vec2(x*.34,17.))+.035*noise(vec2(x*2.,59.));
        float b2=.90+.13*noise(vec2(x*.59,78.))+.035*noise(vec2(x*2.,35.));
        float b3=1.19+.12*noise(vec2(x*.39,44.))+.047*noise(vec2(x*1.73,51.));
        float b4=1.33+.26*noise(vec2(x*.40,22.))+.032*noise(vec2(x*1.77,117.));
        float b5=1.69+.14*noise(vec2(x*.63,45.))+.021*noise(vec2(x*2.65,67.));
        float b6=1.83+.27*noise(vec2(x*.25,84.))+.039*noise(vec2(x*1.36,68.));
        float b7=2.15+.12*noise(vec2(x*.5,40.))+.054*noise(vec2(x*2.6,82.));
        float b8=2.4+.16*noise(vec2(x*.25,18.))+.035*noise(vec2(x*2.22,3.));
        float b9=2.61+.19*noise(vec2(x*.53,71.))+.038*noise(vec2(x*1.2,79.));
        vec3 clay=vec3(.86,.38,.23),carbon=vec3(.36,.283,.239),ochre=vec3(.92,.674,.432);
        vec3 color=mix(carbon,clay,smoothstep(b0-.055,b0+.034,strata));
        color=mix(color,vec3(.69,.35,.209),smoothstep(b1-.05,b1+.027,strata));
        color=mix(color,mix(ochre,clay,.21),smoothstep(b2-.06,b2+.036,strata));
        color=mix(color,mix(carbon,ochre,.22),smoothstep(b3-.024,b3+.047,strata));
        color=mix(color,clay,smoothstep(b4-.072,b4+.065,strata));
        color=mix(color,mix(ochre,clay,.34),smoothstep(b5-.044,b5+.045,strata));
        color=mix(color,mix(clay,carbon,.31),smoothstep(b6-.024,b6+.067,strata));
        color=mix(color,mix(carbon,ochre,.19),smoothstep(b7-.077,b7+.06,strata));
        color=mix(color,vec3(.75,.401,.231),smoothstep(b8-.024,b8+.046,strata));
        color=mix(color,mix(ochre,clay,.28),smoothstep(b9-.057,b9+.012,strata));
        float minerals=noise(vec2(x*3.2,strata*111.))-.5;
        color+=vec3(.19,.12,.075)*(noise(steppe)-.5);
        color*=1.+.37*(aggregate-.5)+.144*coarse+.14*minerals;
        return color;
      }
      vec3 cordwood(vec2 p){
        // Staggered larger rounds, smaller infill pieces and a split-log course.
        vec2 cell=p*vec2(2.95,3.30);
        float grit=noise(p*151.)*.31+noise(p*72.)*.42+noise(p*16.)*.27;
        vec3 plaster=vec3(.79,.663,.493)*(.88+.24*grit);
        vec2 delta=vec2(0.);
        float d=4.,seed=0.,ratio=1.;
        for(int j=-1;j<=1;j++){
          float row=floor(cell.y)+float(j),stagger=mod(row,2.)*.5;
          vec2 base=vec2(floor(cell.x-stagger)+stagger+.5,row+.5);
          for(int i=-1;i<=1;i++){
            vec2 b=base+vec2(float(i),0.);
            float s=grain(b+41.);
            vec2 centre=b+vec2(grain(b)-.5,grain(b+77.)-.5)*.126;
            vec2 uv=(cell-centre)*vec2(1.,.89);
            float r=.340+.116*s;
            if(s<.24){
              float side=sign(uv.x);
              uv.x-=.222*side;
              r=.20;
              s=grain(b+side*71.);
            }
            uv.x*=.95+.12*grain(b+64.);
            float dist=length(uv)/r;
            if(dist<d){d=dist;seed=s;delta=uv/r;ratio=r;}
            // Fill the interstices with younger branches.
            vec2 smallP=(cell-b-vec2(.5,.268))*vec2(1.,.89);
            float rs=.048+.064*grain(b+5.),smallD=length(smallP)/rs;
            if(smallD<d){d=smallD;seed=grain(b-11.);delta=smallP/rs;ratio=rs;}
          }
        }
        float angle=atan(delta.y,delta.x+.000001);
        d*=1.+.025*sin(angle*3.+seed*14.)+.023*sin(angle*5.)+.055*(grit-.5);
        float ring=length(delta-vec2(seed-.5,grain(vec2(seed,9.))-.5)*.24);
        ring+=.029*noise(delta*3.5+seed)+.017*(grit-.5);
        float rings=fract((ring*(28.+seed*17.)+1.2*sin(ring*5.))*ratio);
        float grainLines=smoothstep(.58,.93,rings)*(1.-smoothstep(.94,1.,rings));
        float crack=abs(atan(sin(angle-6.28*seed),cos(angle-6.28*seed))+.18*(noise(vec2(ring*9.,seed))-.5));
        float check=(1.-smoothstep(.008,.045,crack))*smoothstep(.25+seed*.34,.88,d);
        vec3 heart=mix(vec3(.72,.363,.185),vec3(.988,.757,.445),grain(vec2(17.,seed)));
        vec3 endgrain=mix(heart,vec3(1.,.825,.543),smoothstep(.62,.9,ring)*.74);
        endgrain*=.98+.22*(grit-.5)-.19*grainLines-.66*check;
        vec3 bark=vec3(.324,.172,.098)*(.68+.67*grit+.22*seed);
        vec3 barkEdge=mix(bark,endgrain,1.-smoothstep(.826,.898,d));
        plaster*=.72+.28*smoothstep(.85,1.15,d);
        return mix(barkEdge,plaster,smoothstep(.945,1.035,d));
      }

      // Procedural finishes use model-space metres. Keep the two octagons and
      // the translated lodge on the same material scale in every camera.
      uniform vec3 rightDir,upDir;
      uniform float swimTime;
      uniform vec4 frame;
      uniform vec2 lens,screen,depthGrid;
      uniform sampler2D contactMap,roughnessMap;

      // A small, repeating field of random values. Linear sampling and mip
      // levels keep the finest fibres and gravel from sparkling at a distance.
      vec3 speck(vec2 p){return texture2D(roughnessMap,p/256.).rgb;}
      bool paint(vec3 swatch){return all(lessThan(abs(color.rgb-swatch),vec3(.0004)));}
      float line(float x,float width){return 1.-smoothstep(.0,width,abs(fract(x+.5)-.5));}
      float squared(vec2 v){return dot(v,v);}
      float pool(vec2 q,float radius){return exp(-squared(q)/radius);}
      float rough(vec2 p){return .54*speck(p*6.4).r+.32*speck(p*19.).b+.14*speck(p*78.).g;}

      // Screen-space contact shadows. Reconstruct neighbours from the actual
      // z-buffer, so hidden roofs, service walls and plants leave no imprint.
      float contact(vec3 face) {
        if (depthGrid.x<1.) return 1.;
        float depth=dot(world-eye,viewDir);
        vec2 slope=frame.xy*.5;
        vec3 ray=viewDir;
        if(interior>.5){
          slope=.5*lens/depth;
          ray=(world-eye)/depth;
        }
        vec2 centre=gl_FragCoord.xy/screen;
        float angle=1.53*grain(gl_FragCoord.xy);
        vec2 axis=vec2(cos(angle),sin(angle));
        float occlusion=0.;
        for(int i=0;i<14;i++){
          float f=(float(i)+.5)/14.;
          vec2 aim=centre+axis*(.026+.41*f*f)*slope;
          vec2 at=(floor(aim*depthGrid)+.5)/depthGrid;
          vec2 packDepth=texture2D(contactMap,at).rg;
          float neighbour=(packDepth.x+packDepth.y/255.-.5)*128.;
          vec2 offset=(at-centre)/slope;
          if(interior>.5)offset*=neighbour/depth;
          vec3 delta=rightDir*offset.x+upDir*offset.y+ray*(neighbour-depth);
          float dist2=dot(delta,delta);
          float proximity=1.-smoothstep(.007,.36,dist2);
          occlusion+=max(0.,(dot(face,delta)-.004)*inversesqrt(.00018+dist2)-.085)*proximity;
          axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
        }
        return max(.47,1.-.106*occlusion);
      }

      // A continuous grain, with finer pores, uneven growth rings and a little
      // sapwood variation. The oak floor has staggered end cuts and bevels.
      vec3 timber(vec3 base,vec2 q,bool boards) {
        float edgeShade=1.,hue=.5;
        if (boards) {
          float strip=q.x*5.2;
          float id=floor(strip);
          float along=q.y*.43+grain(vec2(id,2.));
          hue=grain(vec2(id,floor(along)));
          float side=line(strip,.026),tip=line(along,.0026);
          edgeShade=1.-.318*max(side,tip)+.13*line(strip-.025,.024);
          q.y+=hue*8.;
          q.x+=3.5*hue;
        }
        float wiggle=speck(q*vec2(8.,2.)).g-.5;
        q.x+=.022*wiggle+.009*(speck(q*vec2(17.,3.7)).b-.5);
        float curl=speck(q*vec2(28.,1.95)).r;
        float ring=speck(q*vec2(136.,3.2)+curl*.9).g;
        float fibre=speck(q*vec2(310.,8.3)).r;
        float pores=speck(q*vec2(510.,63.)).b;
        float oak=.176*(curl-.5)+.176*(ring-.5)+.22*(fibre-.5)+.16*(pores-.5);
        vec3 wood=base+vec3(.13,.103,.057)*(hue-.5);
        wood+=vec3(.085,.061,.029)*smoothstep(.55,.75,curl);
        return wood*(.978+oak-.037*line(q.x*57.+.68*curl,.22))*edgeShade;
      }

      vec3 cloth(vec3 base,vec2 q) {
        vec3 weave=speck(q*320.);
        float warp=speck(q*vec2(240.,31.)).r;
        float creases=speck(q*vec2(13.,4.5)).g;
        return base*(.74+.16*weave.r+.12*weave.g+.13*warp+.1*creases);
      }

      // Reflected gradient and a broken tree-line. Water catches the same
      // sky with a shallower, rippled normal. No image or remote environment.
      vec3 scenery(vec3 ray) {
        vec2 pos=ray.xy*5.+world.xy*.26;
        float grove=.25*speck(pos*1.3).g+.17*speck(pos*3.4).r+.08*speck(pos*14.).b;
        float shade=smoothstep(-.45,.65,ray.z);
        float sky=smoothstep(.08,.16,ray.z-grove+.22);
        vec3 trees=mix(vec3(.044,.114,.086),vec3(.48,.56,.24),grove*1.7);
        vec3 blue=mix(vec3(.98,.91,.71),vec3(.34,.67,.86),shade);
        vec3 tint=mix(trees,blue,sky);
        tint=mix(tint,tint*vec3(1.31,.81,.57),amber*.68);
        return mix(tint,mix(vec3(.02,.05,.08),vec3(.29,.33,.43),sky),night);
      }
      vec3 tankWater(vec3 V,vec3 face,out float alpha,float sunlight) {
        vec3 d=world-vec3(-4.38,world.y<.43?-.52:1.39,0.);
        vec2 q=d.xy;
        vec3 n=face;
        if(abs(face.z)<.5){
          vec2 r=normalize(q);
          n=vec3(dot(r,V.xy)>0.?r:-r,0.);
          q=vec2(atan(r.y,r.x),d.z);
        }
        vec3 ripples=speck(q*vec2(14.,21.)+vec2(.17,.13)*swimTime)-.5;
        vec3 fine=speck(q*vec2(30.,42.)+.85*ripples.rg)-.5;
        vec3 wave=normalize(n+(.22*ripples+.11*fine)*(.16+.84*abs(n.z)));
        float edge=pow(1.-min(1.,abs(dot(n,V))),3.);
        float rim=smoothstep(1.04,1.12,d.z);
        vec3 ray=reflect(-V,wave);
        float raySun=pow(max(0.,dot(sun,ray)),66.)*sunlight;
        vec3 lake=mix(vec3(.009,.173,.247),vec3(.018,.51,.574),smoothstep(.26,1.15,d.z));
        lake+=vec3(.08,.21,.19)*smoothstep(.17,.39,ripples.g+.55*fine.r);
        float gleam=smoothstep(.1,.37,ripples.r+.66*fine.g)*rim;
        vec3 reflection=scenery(ray);
        vec3 c=lake*(1.-.44*night)+vec3(.36,.26,.09)*night*rim;
        c=mix(c,reflection,.086+.314*edge+.28*abs(n.z));
        c+=vec3(.68,.91,.94)*(.40*gleam+raySun)*(1.-night*.79);
        alpha=.364+.102*edge+.061*rim+.14*gleam+.118*(1.-smoothstep(.28,1.14,d.z));
        return c;
      }
      vec3 garden(vec3 base,vec2 p) {
        vec3 wide=speck(p*.83);
        vec3 mid=speck(p*3.6+wide.rg*.26);
        vec3 small=speck(p*vec2(32.,52.)+mid.gb);
        vec3 fine=speck(p*vec2(75.,132.)+small.rg);
        float moss=.25*wide.r+.31*mid.g+.28*small.r+.16*fine.g;
        vec3 grass=mix(vec3(.116,.237,.108),vec3(.562,.687,.225),smoothstep(.2,.84,moss));
        grass+=vec3(.39,.41,.22)*(fine.r-.5)+vec3(.17,.184,.056)*(small.g-.5);
        float head=smoothstep(.74,.94,fine.b)*smoothstep(.23,.64,mid.b);
        grass+=mix(vec3(.68,.43,.1),vec3(.59,.5,.54),mid.x)*head;
        return mix(base,grass,.72);
      }

      // Long grain follows a timber's own axis, including the knee braces overhead.
// Pores and fibres use mipmapped noise to keep moving surfaces quiet.
vec3 fineTimber(vec3 wood,vec2 board){
  vec2 id=floor(board*vec2(2.6,.77));
  vec2 centre=(id+.22+.56*speck(id*3.79).rg)/vec2(2.6,.77);
  vec2 d=(board-centre)*vec2(1.,.54);
  float knot=length(d);
  float bite=(1.-smoothstep(.012,.073,knot))*smoothstep(.32,.52,speck(id*3.79).b);
  float drift=speck(board*vec2(5.,.82)).r-.5;
  board.x+=.023*drift-.81*bite*d.x+.006*(speck(board*vec2(13.,1.76)).g-.5);
  vec3 fig=speck(board*vec2(31.,1.44));
  float ring=speck(board*vec2(105.,2.25)+fig.rg*.72).r;
  float late=smoothstep(.57,.91,ring);
  float fibre=speck(board*vec2(312.,7.)+fig.bg*.51).b;
  float pore=speck(board*vec2(590.,61.)).g;
  float eye=bite*((1.-smoothstep(.005,.016,knot))*.37+.083*sin(540.*knot));
  vec3 hue=mix(wood*vec3(.86,.81,.71),wood*vec3(1.09,1.12,1.2),fig.b);
  return mix(hue,vec3(dot(hue,vec3(.26,.6,.14))),.173)*(1.051+.235*drift-.118*late+.16*(fibre-.5)+.105*(pore-.5)-eye);
}
vec3 orchardSky(vec3 ray){
  float high=smoothstep(.015,.82,ray.z);
  float warm=pow(max(0.,dot(ray,sun)),5.);
  vec3 sky=mix(vec3(1.,.961,.822),vec3(.263,.585,.821),high);
  vec2 c=ray.xy/max(.12,ray.z+.14);
  float cloud=smoothstep(.42,.753,rough(c*.43)+.23*(rough(c*1.81)-.5));
  sky=mix(sky,vec3(1.,.983,.938),cloud*.84);
  sky=mix(sky,vec3(1.,.702,.393),amber*(.24+.61*warm));
  sky+=vec3(.31,.21,.11)*warm;
  // Two receding ridges across the openings between the nearby orchard trees.
  vec2 p=normalize(ray.xy+vec2(.0001))*5.;
  float ridge=.041+.114*noise(p*.72)+.023*noise(p*2.9)+.019*speck(p*21.).g;
  vec2 distant=vec2(atan(ray.y,ray.x),ray.z)*vec2(26.,35.);
  float crown=rough(distant*.38);
  float crags=.44*rough(distant*.084)+.56*rough(distant*.81);
  float bank=.023+.059*noise(p*1.12)+.008*noise(p*21.)+.032*crown;
  vec3 hills=mix(vec3(.594,.686,.649),vec3(.918,.909,.775),crags);
  sky=mix(hills,sky,smoothstep(ridge-.008,ridge+.008,ray.z));
  vec3 forest=mix(vec3(.236,.326,.184),vec3(.72,.788,.42),.43*crown+.57*crags);
  forest=mix(forest,vec3(.914,.868,.68),.224+.171*smoothstep(.0,.074,ray.z));
  sky=mix(forest,sky,smoothstep(bank-.004,bank+.003,ray.z));
  return mix(sky,sky*vec3(.16,.262,.437)+vec3(.026,.019,.025),night);
}
// Approximate reflections of the bands of windows around the octagon.
// Use the ray from each point, so these slide across water as the eye moves.
vec3 windowLight(vec3 ray){
  vec2 a=world.xy;
  float d=dot(a,ray.xy);
  float t=(-d+sqrt(max(0.,d*d+dot(ray.xy,ray.xy)*(45.-dot(a,a)))))/max(.001,dot(ray.xy,ray.xy));
  vec3 at=world+t*ray;
  float az=atan(at.y,at.x+.0001);
  float post=line(az*6.366,.114);
  float crossbar=1.-smoothstep(.04,.112,abs(at.z-1.965));
  float panel=smoothstep(.61,.81,at.z)*(1.-smoothstep(3.29,3.51,at.z));
  float bar=max(post,crossbar);
  vec3 pane=mix(vec3(.882,.948,.751),vec3(.981,.971,.912),smoothstep(.9,3.4,at.z));
  vec3 timber=mix(vec3(.256,.158,.087),vec3(.138,.177,.121),smoothstep(.22,.55,ray.z));
  vec3 interior=mix(timber,pane,panel*(1.-.83*bar));
  return mix(interior,interior*vec3(.318,.248,.202),night);
}
vec3 clearTank(vec3 V,vec3 face,out float alpha,float light){
  vec2 d=world.xy-vec2(-4.38,world.y<.43?-.52:1.39);
  float h=world.z;
  bool top=abs(face.z)>.5;
  vec3 n=top?face:vec3(normalize(d),0.);
  bool rear=dot(n,V)<0.;
  vec2 uv=top?world.xy:vec2(atan(n.y,n.x),h);
  vec2 ripple=speck(uv*vec2(8.,13.)+swimTime*vec2(.29,.48)).rg-.5;
  ripple+=.53*(speck(uv*vec2(21.,27.)+ripple*.75-swimTime*vec2(.73,.29)).gb-.5);
  vec3 wave=normalize(n+vec3(ripple*vec2(.142,.096),0.)*(top?1.:.026));
  vec3 ray=reflect(-V,wave);
  float edge=pow(1.-min(1.,abs(dot(wave,V))),3.);
  vec3 reflected=windowLight(ray);
  vec3 teal=mix(vec3(.009,.15,.174),vec3(.028,.507,.525),smoothstep(.25,1.32,h));
  float gleam=pow(max(0.,dot(ray,sun)),116.)*light;
  float sliver=pow(reflected.g,4.);
  float band=smoothstep(1.048,1.076,h);
  if(top){
    alpha=.391+.23*edge+.145*sliver;
    teal=mix(teal,vec3(.014,.246,.273),.6);
  }else{
    float bubbles=smoothstep(.91,1.,speck(uv*vec2(244.,189.)-vec2(.0,swimTime*1.61)).g);
    alpha=rear?.745:.291+.33*edge+.08*sliver+.132*band+.084*(1.-smoothstep(.28,.8,h));
    teal+=.44*bubbles;
    if(rear)teal*=.704;
    else {
      float streak=pow(.5+.5*cos(19.*uv.x+.17*sin(5.*h)),38.);
      teal+=vec3(.177,.213,.24)*streak;
      alpha+=.091*streak;
    }
  }
  vec3 c=mix(teal*(1.-.57*night),reflected,(top?.21:.092)+.24*edge+.129*sliver);
  return c+vec3(.974,.88,.691)*gleam;
}
// A spray is a small branch with two staggered ranks of shoots. A single
// silhouette calculation serves the camera, sun shadow and contact passes.
// Its coordinates are anchored to the actual limb, independent of the eye.
float groveCut(vec4 twig, float tag){
  if(tag<16.5||tag>18.5)return 1.;
  float v=twig.y;
  float x=twig.x+(.5-fract(twig.w))*.63*v*(1.-v);
  float u=abs(x);
  if(u<.017*(1.08-v))return 1.;
  float seed=fract(twig.w*.6572+step(0.,x)*.341);
  float row=(v-u*(.095+.106*seed)-.076*u*u)*(5.65+1.3*seed)+.18*seed;
  float k=floor(row);
  if(k<0.)return 0.;
  float jitter=fract(7.83*seed+k*.61803);
  float h=k/(5.65+1.3*seed);
  float span=(.79+.21*jitter)*(1.-2.28*(h-.338)*(h-.338));
  if(u>span)return 0.;
  float y=fract(row)-.43-.122*jitter;
  if(abs(y)<.028)return 1.;
  // Tapered leaves on either side of each lateral. The short stem above
  // joins the inner tips even on a nearly edge-on stem.
  float unit=(3.94+1.26*seed)*u+.37*jitter+step(0.,y)*.48;
  float tilt=fract(jitter*4.24+floor(unit)*.382);
  float f=abs(y)*(.86+tilt*.3);
  float along=fract(unit-f*(.53+.49*tilt))-.5;
  float tip=2.*f-.91;
  float width=(.357+.151*tilt)*(1.-.33*u);
  return step(along*along,width*width*max(0.,1.-tip*tip));
}

      float lit(float diffuse){
        vec2 uv=shadeCoord.xy;
        if(sun.z<=0.||pixel<.000001||min(uv.x,uv.y)<.002||max(uv.x,uv.y)>.998)return 1.;
        float z=shadeCoord.z-(.00024+.00049*(1.-diffuse));
        float light=0.;
        if(detailed>.5){
          // A continuous tent filter removes the stair steps on the long
          // shadows that the low winter sun casts through the south wall.
          vec2 f=fract(uv/pixel-.5),base=uv-f*pixel;
          for(int i=-1;i<=2;i++)for(int j=-1;j<=2;j++){
            vec2 offset=vec2(float(i),float(j));
            vec2 weight=2.-abs(offset-f);
            vec2 rg=texture2D(lightMap,base+offset*pixel).rg;
            light+=step(z,rg.x+rg.y/255.)*weight.x*weight.y;
          }
          return light*.0625;
        }
        for(int i=-1;i<=1;i++){
          for(int j=-1;j<=1;j++){
            vec2 rg=texture2D(lightMap,uv+vec2(float(i),float(j))*pixel).rg;
            light+=step(z,rg.x+rg.y/255.);
          }
        }
        return light/9.;
      }
      void main(){
        if(color.a>16.5&&color.a<18.5&&groveCut(local,color.a)<.5)discard;
        if(depthPass>.5){
          float d=gl_FragCoord.z*255.;
          if(depthPass>1.5){
            if(cover<.5)discard;
            d=clamp(.5+dot(world-eye,viewDir)/128.,0.,1.)*255.;
          }
          gl_FragColor=vec4(floor(d)/255.,fract(d),0.,1.);
          return;
        }
        if(cover<.999 && cover<=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))))discard;
        if(edge>.5){gl_FragColor=vec4(.09,.18,.14,.63);return;}
        if(abs(color.a-29.)<.5){gl_FragColor=vec4(orchardSky(normalize(world-eye)),1.);return;}
        vec3 N=norm,V=interior>.5?normalize(eye-world):viewDir;
        vec3 face=dot(N,V)<0.?-N:N;
        // Normals in this double-sided mesh have mixed winding. Illuminate
        // only the visible side and turn off the beam below the horizon.
        float alpha=1.,lambert=max(dot(face,sun),0.);
        float beam=smoothstep(0.,.13,sun.z);
        float light=lit(lambert)*beam;
        vec3 surface=pow(max(color.rgb,vec3(0.)),vec3(.74)),c;
        vec3 daylight=mix(vec3(1.08,.989,.812),vec3(1.35,.801,.42),amber);
        vec3 sky=mix(vec3(.455,.491,.516),vec3(.145,.214,.297),night);
        float day=1.-night;
        vec2 radial=world.xy-vec2(houseX,0.);
        float r=length(radial),z=world.z;
        bool home=houseX<50.&&r<6.2;
        // The garden camera has perspective too. Keep the outside of the dome
        // planted and sunlit when looking from the picnic bench.
        bool inLodge=interior>.5 && length(eye.xy-vec2(houseX,0.))<5.4;
        bool inGarden=interior>.5 && houseX==15. && !inLodge;
        vec2 pos=home?radial:world.xy;
        float dusk=smoothstep(.0,.72,night)+.17*amber;
        float sunPower=light*.72*lambert;
        float upward=clamp(.55+.45*face.z,0.,1.);
        float edge=pow(1.-clamp(abs(dot(face,V)),0.,1.),3.);
        vec3 ray=reflect(-V,face);
        float flash=pow(max(0.,dot(ray,sun)),34.)*light*step(.0001,lambert);
        vec2 entrance=pos+vec2(0.,home?5.1:6.2);
        // A chalky, repeatedly erased slate. The world-space normal and shadow
// sampler are shared with every other piece of the FIREFLY partition.
if(color.a>37.5&&color.a<38.5){
  vec2 uv=local.xy;
  vec2 p=uv*vec2(2.2,1.);
  vec2 grit=speck(p*897.).rg;
  vec2 w=vec2(p.x,p.y+.043*sin(p.x*3.4)+.014*sin(7.51*p.x+p.y*5.));
  float eraser=.36*speck(w*vec2(2.6,16.)).r+.24*speck(w*vec2(4.1,69.)).g+
               .14*speck(w*vec2(9.,239.)).b+.26*rough(p*.735);
  float haze=rough(p*.421);
  vec2 border=min(uv,1.-uv)*vec2(2.2,1.);
  float lip=1.-smoothstep(.0,.042,min(border.x,border.y));
  vec3 slate=vec3(.083,.167,.153)+vec3(.121,.117,.105)*(eraser-.42)
           +vec3(.085,.084,.081)*(haze-.45)+vec3(.082)*(grit.r-.5);
  slate*=1.-.58*lip;
  slate+=vec3(.024,.023,.019)*smoothstep(.77,.99,uv.y);
  float shine=pow(max(0.,dot(face,normalize(V+sun))),8.);
  float sunlit=light*lambert;
  slate*=vec3(.74,.796,.799)+day*.22+vec3(.55,.35,.16)*night;
  slate+=vec3(.141,.119,.082)*sunlit*(.63+.56*shine);
  vec4 marks=texture2D(boardMap,uv);
  float drawing=1.-step(8.02,lesson)*smoothstep(.399,.438,uv.y)*
     (1.-smoothstep(.827,.853,abs(p.x-1.1)));
  float dust=1.-drawing*(.22*pow(grit.r,3.)+.086*grit.g+.079*speck(p*311.).g);
  vec3 tint=mix(vec3(.952,.886,.768),vec3(.964,.972,.968),day)+sunlit*vec3(.121,.103,.061);
  vec3 board=mix(slate,marks.rgb*tint,marks.a*dust);
  gl_FragColor=vec4(board,1.);
  return;
}

        if(color.a>1.5&&color.a<10.5){
          // Meadow, open walk and the cooler edge of the woods.
          vec2 p=world.xy+z*vec2(.41,.29);
          if (color.a<2.12){
            if (color.r>color.g*1.09) {
              float gravel=rough(p*1.95);
              surface=vec3(.694,.596,.46)*(.53+.82*gravel+.32*(speck(p*78.).g-.5));
            } else {
              surface=garden(surface,p)*(.709+.786*color.g);
            }
          } else {
            vec3 needles=speck(p*16.);
            float variation=.61+.36*speck(p*3.7).g+.31*needles.r+.15*needles.g;
            surface*=vec3(.91,.97,.82)*variation;
          }
          c=surface*(sky*.93+daylight*.896*sunPower);
          c+=dusk*vec3(.55,.271,.088)*pool(entrance,3.);
          c+=night*vec3(.016,.025,.048);
          float fog=smoothstep(12.,39.,length(world.xy-vec2(houseX==15.?6.:0.,0.)));
          c=mix(c,mix(vec3(.79,.823,.738),vec3(.085,.16,.26),night),fog*.81);
        } else if(color.a<.95) {
          // Both the translucent walls and surface of each tank are blue-green.
          if(color.r<.04 && abs(world.x+4.38)<.83 && world.y> -1.36 && world.y<2.22){
            if(detailed>.5)c=clearTank(V,face,alpha,light);else c=tankWater(V,face,alpha,light);
          } else {
            vec3 reflected=detailed>.5?windowLight(ray):scenery(ray);
            vec3 lamp=mix(vec3(.955,.491,.129),vec3(1.,.749,.341),upward);
            c=mix(reflected,lamp,night*(.63-.36*interior));
            c+=daylight*flash*day;
            alpha=detailed>.5?(.049+.269*edge+.116*flash+.058*night):(.175+.33*edge+.32*flash+.17*night)*(1.-.62*interior);
          }
        } else {
          vec2 q=abs(N.z)>.74?pos:vec2(dot(pos,vec2(-N.y,N.x)),z);
          float gloss=.03;
          bool wall=home && z>.35 && z<2.9 && r>4.86 &&
            (paint(vec3(.8436,.6445,.5018))||(z<.92&&paint(vec3(.9822,.8548,.6703))));
          bool sod=home && z>2.93 && r<5.86 && color.g>color.r*1.22 &&
                   color.g>color.b*1.39 && color.b<.195 && color.g>.28;
          bool oak=paint(vec3(.777,.4284,.1717));
          bool walnut=paint(vec3(.2863,.1026,.0426));
          bool cedar=paint(vec3(.5018,.1985,.0692));
          bool kitchen=paint(vec3(.0225,.3425,.3466));
          bool plaster=paint(vec3(.9822,.8548,.6703))||paint(vec3(.7661,.7935,.7071));
          bool pendant=paint(vec3(1.,.8548,.5351)) && z>2.18;
          bool reading=paint(vec3(1.,.6651,.1341)) && home && (r<4.1 && pos.y>3. && z>.96 || pos.y< -5. && z>1.65);
          bool water=paint(vec3(.2301,.46,.0367)) && squared(world.xy+vec2(4.66,2.81))<.26;

if(color.a>15.5&&color.a<19.5){
  float rangeToTree=length(world-eye);
  float haze=.445*smoothstep(8.,34.,rangeToTree);
  if(color.a<16.5){
    vec2 bark=local.xy;
    float furrow=rough(bark*vec2(3.18,.44));
    float grainBark=speck(bark*vec2(112.,16.)+furrow*2.).r;
    float moss=smoothstep(.52,.74,rough(world.xy*.74+world.z*.23));
    surface*=.57+.56*furrow+.54*grainBark;
    surface=mix(surface,vec3(.265,.306,.098),.38*moss);
    surface*=local.z;
    gloss=.018;
  }else if(color.a<18.5){
    vec3 fleck=speck(local.xy*vec2(12.,21.)+local.w);
    float sunThrough=max(0.,-dot(V,sun));
    float crown=.92+.123*face.z+.19*fleck.r;
    float glow=(.17+.48*sunThrough)*light;
    surface*=crown*(.16+.9*local.z)*(.779+.55*fleck.b);
    // Diffuse transmission lifts the shadow side of leaves at midday.
    surface+=vec3(.089,.114,.018)*day*(.64+.53*fleck.g);
    surface+=vec3(.196,.152,.027)*glow;
    if(color.a>17.5){
      float blossom=smoothstep(.473,.654,fleck.g+.21*fleck.r)*smoothstep(.13,.53,local.y);
      surface=mix(surface,vec3(.966,.925,.739),blossom*.961);
    }
    sunPower+=glow;
    gloss=.034;
  }else if(local.w<-.5){
    surface*=.35+.95*local.z;
    surface+=vec3(.151,.048,.009)*day;
    gloss=.254;
  }else{
    surface*=local.z;
    sunPower+=.106*light;
    gloss=.009;
  }
  // More of the cool, diffuse sky reaches the eye through the far canopy.
  // The scene lighting still applies its day, dusk and night response.
  surface=mix(surface,vec3(.698,.784,.726),haze);
  sunPower*=1.-.68*haze;
}else

          if(abs(color.a-33.)<.5){
            vec2 bank=world.xy+world.z*vec2(.38,-.71);
            float body=rough(bank*4.7);
            vec3 salt=speck(bank*263.);
            float vein=line(dot(world.xy-local.xy,vec2(13.,5.))+local.w+body*.33,.033);
            surface*=local.z*(.68+.49*body+.18*salt.b+.12*(salt.g-.5));
            surface+=vec3(.126,.112,.091)*(vein+.47*smoothstep(.79,.96,salt.r));
            surface+=day*vec3(.034,.04,.038)*edge;
            if(world.z<.6)surface*=vec3(.87,1.04,1.08);
            gloss=.193;
          } else if(color.a>10.5 && color.a<15.5){
            float across=abs(local.x),along=local.y;
            if(color.a<11.5){
              // A tapering midrib gives rise to arched veins, forked into fine
              // tributaries near the edge. Pigment continues up from the stalk.
              vec2 uv=local.xy*vec2(1.31,2.68)+world.xy*2.4+world.z*1.7;
              float cell=rough(uv)-.5;
              vec3 grain=speck(uv*51.);
              float phase=along*6.6-across*(1.35-.46*along)+.30*across*across+.14*cell+.106*local.x;
              float taper=(1.-smoothstep(.47,1.,across))*smoothstep(.03,.16,along)*(1.-smoothstep(.74,.99,along));
              float side=line(phase,.095)*taper;
              float fork=line(phase*2.09+across*2.46,.081)*smoothstep(.12,.62,across)*taper;
              float rib=1.-smoothstep(.009+.029*(1.-along),.028+.083*(1.-along),across);
              float fold=sin(phase*6.283+.32)*taper;
              vec3 sap=local.w>.5 && local.w<1.5?vec3(.905,.135,.138):
                local.w>1.5 && local.w<2.5?vec3(1.,.72,.173):
                local.w>3.5?vec3(.618,.354,.144):vec3(.728,.829,.395);
              float backlight=max(-dot(face,sun),0.)*day;
              float rim=smoothstep(.78,1.,across);
              surface*=1.+.33*cell+.136*(grain.g-.5)+.087*fold+.083*rim;
              surface=mix(surface,sap,clamp((.81*rib+.39*side+.147*fork)*(1.-.49*along),0.,1.));
              surface*=local.z*(1.+(.36+.34*rim)*backlight);
              gloss=.043+.034*grain.r+.023*rim;
            } else if(color.a<12.5){
              // Fine parallel fibres and a sun-bleached tip on sedge blades.
              float strand=speck(vec2(local.x*9.,along*6.)+world.xy*19.).b;
              surface*=local.z*(.9+.18*strand+.14*(1.-smoothstep(.0,.19,across)));
              surface=mix(surface,vec3(.623,.462,.171),.36*smoothstep(.76,1.,along));
              gloss=.055;
            } else if(color.a<13.5){
              surface*=local.z*(.89+.22*speck((world.xy+world.z)*191.).g);
              gloss=.04;
            } else if(color.a<14.5){
              // Damp compost, brighter fragments of husk and a soft footprint
              // under each of the thirty rosettes. World units are metres.
              vec2 inBed=vec2(abs(world.x)-2.25,world.y+2.7);
              vec2 root=fract(inBed/vec2(.397,.515)+.5)-.5;
              float shade=.56+.44*smoothstep(.04,.58,length(root));
              float earth=rough(world.xy*4.);
              vec3 gravel=speck(world.xy*213.);
              surface*=.24+1.08*earth+.53*gravel.b;
              surface=mix(surface,vec3(.49,.337,.203),.72*smoothstep(.704,.935,gravel.r)*earth);
              surface*=shade*local.z;
              gloss=.012;
            } else if(local.w<.5){
              float fibre=speck(vec2(local.x*21.,along*2.6)).g;
              surface*=local.z*(.94+.12*fibre)*mix(vec3(1.,.754,.41),vec3(1.),smoothstep(.07,.71,along));
              gloss=.047;
            } else {
              float blush=rough((world.xy+world.z)*6.);
              surface*=local.z*(.92+.17*blush);
              surface=mix(surface,vec3(.642,.443,.076),.41*smoothstep(.71,1.,along));
              gloss=.28;
            }
          } else

// FIREFLY's walking camera. Distances are in metres, including the unwrapped
// cross section (local.x) and length along a piece of timber (local.y).
if (color.a>19.5 && color.a<27.5){
  if(color.a<20.5){
    vec2 plank=local.xy+vec2(local.z*.341,local.z*1.87);
    surface=fineTimber(surface,plank)*(.954+.089*fract(local.z*3.43));
    gloss=.161;
  }else if(color.a<21.5){
    // Fine tool marks follow each spun ferrule, instead of the camera.
    vec3 tooling=speck(local.xy*vec2(13.,232.)+local.z);
    surface*=.904+.115*tooling.r+.078*tooling.b;
    surface+=vec3(.035,.032,.022)*edge;
    gloss=.47;
  }else if(color.a<22.5){
    // Warm, light linen with a slender taped seam. Reuse the pendant's
    // evening emission and the daylight shader's actual light direction.
    vec3 weave=speck(local.xy*302.);
    float seam=line(local.x*2.792,.017)*step(.75,1.-abs(N.z));
    surface=vec3(1.,.872,.656)*(.78+.17*weave.b+.19*weave.g-.23*seam);
    pendant=true;
    gloss=.045;
  }else if(color.a<23.5){
    // Staggered holes on the vertical grille only. Blend into uniform dark
    // mesh at a distance so the hole pattern cannot shimmer across the room.
    vec2 p=world.xz*vec2(98.,112.);
    float row=floor(p.y);
    vec2 cell=fract(p+vec2(.5*mod(row,2.),.0))-.5;
    float hole=1.-smoothstep(.234,.377,length(cell));
    float closeDetail=1.-smoothstep(1.55,3.2,distance(eye,world));
    float cut=step(.9,abs(N.y))*mix(.351,hole,closeDetail);
    float lip=step(.9,abs(N.y))*smoothstep(.3,.43,length(cell))*max(.0,cell.y);
    surface=mix(vec3(.168,.187,.162)+.31*lip,vec3(.008,.014,.012),cut);
    gloss=.296*(1.-cut);
  }else if(color.a<24.5){
    surface=vec3(.126,1.35,.26);
    gloss=.31;
  }else if(color.a<25.5){
    // End cuts, cross grain and dark timber pegs.
    vec2 section=local.xy+vec2(.037,.084)*sin(local.z*6.84);
    float rings=length(section)*157.+.31*rough(section*5.);
    surface*=.941-.182*line(rings,.263)+.129*speck(section*121.).r;
    gloss=.076;
  }else if(color.a<26.5){
    // Brushed amber enamel and burnished copper, including the curved elbows.
    vec3 tool=speck((world.xy+world.z*.51)*52.);
    vec3 reflected=reflect(-V,face);
    float strip=exp(-38.*pow(abs(reflected.z-.52),2.))+.61*exp(-65.*pow(abs(reflected.z+.27),2.));
    float sheen=.17*tool.g+.11*tool.b+.54*strip+.29*edge;
    surface=surface*(.635+sheen)+vec3(.95,.736,.47)*(.22*strip+.105*edge);
    gloss=.584;
  }else{
    vec2 panel=vec2(world.x+world.y,world.z);
    float rib=line(panel.x*26.,.115);
    surface*=.825+.16*rough(panel*1.61)+.17*speck(panel*126.).b-.19*rib;
    gloss=.185;
  }
}else

if(color.a>29.5&&color.a<32.5){
  if(color.a<30.5){
    // The shell of each scale is drawn in the resting fish's coordinates
    // so that markings stay attached while the spine and tail turn.
    float u=local.x,w=local.z,seedFish=local.w;
    float gold=step(color.g*1.16,color.r);
    vec3 silver=mix(vec3(.37,.528,.427),vec3(.773,.853,.756),seedFish);
    vec3 flanks=mix(silver,mix(surface,vec3(.963,.548,.128),.38),gold);
    float belly=1.-smoothstep(-.112,-.019,w);
    float back=smoothstep(.01,.159,w);
    flanks=mix(flanks,vec3(.963,.885,.663),belly*.86);
    flanks=mix(flanks,flanks*vec3(.31,.39,.294),back*.94);
    float lateral=w-.012+.169*(u-.042)*(u-.042);
    vec2 sc=vec2(26.*(u+.31*w),31.*lateral);
    sc.x+=.5*mod(floor(sc.y),2.);
    vec2 cell=fract(sc)-.5;
    float crescent=cell.x-.96*cell.y*cell.y;
    float glimmer=smoothstep(.035,.223,crescent)*(1.-smoothstep(.23,.385,crescent));
    float sheen=1.-smoothstep(.055,.177,abs(crescent+.115));
    float scales=(1.-smoothstep(.105,.17,u))*smoothstep(-.32,-.172,u);
    float bars=.5+.5*cos(69.*u-12.*w+seedFish*4.);
    flanks*=1.-scales*(.113*sheen+.216*bars*smoothstep(-.021,.061,w));
    vec3 pearl=mix(vec3(.516,.894,.943),vec3(1.,.823,.442),gold);
    flanks+=pearl*scales*(.154*glimmer+.165*(1.-smoothstep(.003,.018,abs(lateral))));
    // Gill cover and lower lip.
    float gill=u-.126-4.16*(w+.002)*(w+.002);
    float cheek=1.-smoothstep(.064,.097,abs(w));
    flanks*=1.-.49*(1.-smoothstep(.001,.012,abs(gill)))*cheek;
    flanks+=.16*pearl*(1.-smoothstep(.001,.018,abs(gill-.016)))*cheek;
    flanks*=1.-.61*smoothstep(.282,.326,u)*(1.-smoothstep(.002,.009,abs(w+.024-.24*(u-.33))));
    surface=flanks+pearl*.207*edge;
    gloss=.43;
  }else if(color.a<31.5){
    float rays=local.x*(local.z<.5?14.:10.);
    float spine=1.-smoothstep(.022,.25,abs(fract(rays+.5)-.5));
    float fringe=smoothstep(.76,1.,local.y);
    surface=mix(surface,vec3(.946,.751,.411),.213+.237*local.y);
    surface*=.787+.313*spine+.116*fringe;
    surface+=vec3(.084,.13,.149)*edge;
    gloss=.225;
  }else{
    float radius=length(local.xy);
    float iris=smoothstep(.33,.5,radius)*(1.-smoothstep(.73,.918,radius));
    surface=mix(vec3(.012,.027,.025),vec3(.857,.556,.151),iris);
    surface+=vec3(.982,1.,.96)*(1.-smoothstep(.073,.251,length(local.xy-vec2(.147,.247))));
    gloss=.156;
  }
  sunPower+=.076*light;
}else


if(color.a>33.5 && color.a<37.5){
  if(color.a<34.5){
    float clay=.92+.086*speck(q*165.).g+.067*speck(vec2(q.x*3.,z*205.)).b;
    surface*=clay;
  }else if(color.a<35.5){
    vec2 wood=local.xy;
    float join=line(wood.x*5.56,.016)*(1.-local.w);
    surface=fineTimber(vec3(.699,.453,.257),wood+floor(wood.x*5.56)*.482*(1.-local.w))*(1.-.16*join);
    gloss=.216;
  }else if(color.a<36.5){
    float spots=smoothstep(.77,.94,speck(q*145.).r);
    surface=surface*(.851+.113*rough(q*2.)-.185*spots);
    surface+=windowLight(ray)*(.041+.188*edge);
    gloss=.376;
  }else{
    surface=cloth(surface,local.xy);
    if(abs(local.w)>.5)surface*=1.-.33*line(local.x*8.,.058)-.16*line(local.x*8.+.073,.033);
    surface*=1.-.38*line(local.z*.54,.032);
    gloss=.024;
  }
}else if(abs(color.a-28.)<.5){
  surface*=.87+.18*speck(q*149.).b;
  surface+=windowLight(ray)*(.082+.133*edge)*day;
  gloss=.47;
}else if(detailed>.5&&(oak||walnut||cedar)){
  vec3 base=oak?vec3(.836,.531,.286):cedar?vec3(.7,.337,.138):vec3(.422,.198,.080);
  base*=.91+.173*fract(local.z*.63174);
  if(local.w<-.5){
    float cut=length(local.xy+vec2(.31,.06)*sin(local.z));
    surface=base*(.86+.16*rough(local.xy*4.)-.119*line(cut*135.,.22));
  }else surface=fineTimber(base,local.xy);
  gloss=.186;
}else if(detailed>.5&&abs(N.z)>.96&&z>.106&&z<.146){
  // Honed lime slab, slab joints and muted reflections in the aisle.
  vec3 fleck=speck(q*162.);
  vec2 t=q+vec2(.8,.32);
  float grain=.55*rough(q*.41)+.45*rough(q*2.1);
  float joints=max(line(t.x*.625,.0023),line(t.y*.625,.0023));
  vec3 stone=mix(vec3(.551,.496,.431),vec3(.859,.818,.751),grain);
  surface=stone*(.983+.104*(fleck.r-.5)+.141*(fleck.g-.5)-.245*joints);
  gloss=.134;
}else if(detailed>.5&&plaster){
  float lime=.59*rough(q*.37)+.41*rough(q*2.7);
  surface=vec3(.976,.905,.791)*(.82+.279*lime+.096*(speck(q*115.).r-.5));
}else if(detailed>.5&&water){
  vec2 n=normalize(pos+vec2(4.66,2.81));
  vec2 film=vec2(atan(n.y,n.x),z);
  float lineLight=windowLight(reflect(-V,vec3(n,0.))).g;
  float specks=speck(film*vec2(147.,96.)).r;
  float green=.212+.457*smoothstep(.39,1.56,z)+.25*(rough(film*.57)-.5);
  surface=mix(vec3(.036,.147,.08),vec3(.557,.822,.164),green);
  surface+=vec3(.192,.238,.15)*(lineLight+.31*edge)+.171*smoothstep(.82,.97,specks);
  gloss=.48;
}else

          if(wall){
            vec2 uv=vec2(atan(radial.x,radial.y)*5.17,z);
            surface=facade>.5?cordwood(uv):rammedEarth(uv);
            surface*=1.1-.21*smoothstep(2.31,2.88,z)-.17*(1.-smoothstep(.36,.58,z));
            if (inLodge){
              // Soft lime wash on the inner face subdues the outer layers.
              float lime=.966+.163*(rough(uv)-.5)+.089*(speck(uv*1.47).b-.5);
              surface=mix(surface,vec3(.848,.712,.548)*lime,facade>.5?.22:.21);
            }
          } else if(sod) {
            vec2 field=radial+vec2(z*.38,-z*.22);
            surface=inLodge?vec3(.36,.364,.217)*(.91+.21*rough(field)):
               garden(vec3(.32,.465,.124),field)*(.75+.26*smoothstep(2.93,3.6,z));
          } else if(paint(vec3(.614,.3591,.1849))){
            surface=timber(vec3(.75,.532,.365),q,true);
            gloss=.24;
          } else if(paint(vec3(.6755,.5594,.3761))){
            vec2 walk=world.xy;
            if((walk.x<.9&&walk.y> -7.56)||(walk.x>14.1&&walk.y> -6.57))walk=walk.yx;
            surface=timber(vec3(.698,.567,.429),walk,true);
            gloss=.12;
          } else if(paint(vec3(.7498,.579,.3846)) || paint(vec3(.8492,.6755,.4195)) ||
                    paint(vec3(.5018,.6496,.5643))){
            surface=mix(surface,vec3(.766,.71,.607),.69);
            surface*=.86+.19*rough(q)+.09*speck(q*98.).g;
            surface*=1.-.115*max(line(q.x*.628,.004),line(q.y*.628,.004));
            gloss=.23;
          } else if (oak||walnut||cedar){
            vec3 wood=oak?vec3(.837,.571,.322):walnut?vec3(.464,.239,.117):vec3(.691,.396,.194);
            bool horizontal=abs(N.z)>.74 || (z>2.48 && z<2.70 && !home) ||
              (!home && z<.64 && z>.14 && abs(pos.y+2.7)<1.45) ||
              (!home && z<.65 && max(abs(pos.x),abs(pos.y))>5.);
            vec2 board=horizontal?q.yx:q;
            surface=timber(wood,board,false);
            if (cedar && abs(N.z)<.08 && z<2.29 && abs(pos.y-.70)<.11 && home)
              surface*=1.-.17*line(board.x*6.,.027);
            gloss=.115;
          } else if (plaster){
            bool top=abs(face.z)>.84;
            surface=mix(surface,vec3(.98,.86,.691),.46);
            surface*=.81+.13*rough(q*.19)+.14*rough(q)+.09*speck(q*74.).g;
            if(top && home && z>2.68) surface*=1.-.11*line(q.x*5.8,.022);
          } else if(water){
            vec2 axis=world.xy+vec2(4.66,2.81);
            vec3 n=vec3(normalize(axis),0.);
            float glow=.6+.38*smoothstep(.33,1.34,z)+.31*(rough(q*.63)-.45);
            surface=vec3(.451,.66,.064)*glow;
            surface+=vec3(.875,.95,.422)*pow(1.-abs(dot(n,V)),4.)*.34;
            gloss=.41;
          } else if (home && (paint(vec3(.609,.1402,.0645)) || paint(vec3(.799,.2374,.1282)) ||
                    paint(vec3(.8156,.66,.2863)) || paint(vec3(.3976,.1883,.1053)) ||
                    (kitchen&&pos.x<0.&&z<1.27) || (z<.85&&color.r>.93&&pos.x<0.))){
            surface=cloth(mix(surface,vec3(.704,.562,.41),.15),q);
            if (kitchen && pos.y>1.7) surface*=1.+.11*line(19.*q.x,.33);
            gloss=0.;
          } else if(kitchen){
            surface=vec3(.089,.338,.307)*(.926+.124*rough(q));
            if(interior>.5 && z<2.1 && abs(face.y)>.94)surface*=1.-.1*line(6.1*q.x,.02);
            gloss=.26;
          } else if(color.g>1.19*color.r&&color.b<.7*color.g){
            surface*=vec3(.91,.933,.887)*(.67+.51*rough(q*2.)+.33*edge);
            surface+=vec3(.115,.103,.015)*light;
          } else if(paint(vec3(.0209,.0945,.1717))){
            vec2 cell=vec2(dot(pos,vec2(-N.y,N.x)),z)*vec2(19.,17.);
            surface+=vec3(.127,.185,.249)*max(line(cell.x,.145),line(cell.y,.146));
            surface+=scenery(ray)*.15;
            gloss=.38;
          } else if (z>3.62 && color.b>color.r&&color.b<.22) {
            vec2 uv=vec2(atan(pos.x,pos.y),z);
            float rib=line(uv.x*48.383,.129);
            surface=vec3(.119,.264,.228)*(.926+.27*rough(q)+rib*.233);
            gloss=.14;
          } else if(paint(vec3(.1311,.0645,.0426))){
            surface*=.37+1.21*rough(q*2.)+.29*speck(q*73.).r;
          } else if(paint(vec3(1.,.4509,0.))) {
            surface=vec3(.931,.51,.118);
            gloss=.38;
          } else if(paint(vec3(.0,.4329,.9062))) {
            surface=vec3(.026,.427,.728);
            gloss=.28;
          } else if(paint(vec3(.2447,.3803,.402))){
            surface*=.59+.34*line(q.x*40.,.19)+.22*rough(q);
            gloss=.19;
          } else {
            surface*=.894+.207*rough(q);
          }

          // Skylight, low sun and indirect light fall across actual surfaces.
          // Warm pools mark the pendants after sunset. Keep the separated
          // work rooms readable even when their ceilings block direct sun.
          float occlusion=contact(face);
          float indirect=.865+.186*upward;
          if (interior>.5&&!inGarden){
            float window=home?smoothstep(1.3,4.9,r):smoothstep(2.8,6.3,max(abs(pos.x),abs(pos.y)));
            indirect+=.303*window+.206;
            indirect-=.127*(1.-smoothstep(.1,.58,z))+.039*smoothstep(2.26,2.75,z);
          }
          if(home && (interior>.5||z<3.52)){
            vec2 canopy=world.xy-z*sun.xy/max(.3,sun.z);
            vec2 skyLeaf=speck(canopy*.82).rg;
            float shade=.29*skyLeaf.r+.45*speck(canopy*4.8+.37*skyLeaf).b+.26*speck(canopy*10.).g;
            sunPower*=.31+.746*smoothstep(.216,.61,shade);
          }
          vec3 ambient=sky*indirect;
          float pool1=home?pool(pos-vec2(-1.88,-1.78),3.5)+pool(pos-vec2(2.23,-1.64),2.36):
             pool(pos-vec2(3.5,0.),4.4)+pool(pos-vec2(-2.15,.25),3.45)+pool(pos+vec2(0.,3.6),4.62);
          float pool2=home?pool(pos-vec2(0.,3.69),2.2):pool(pos-vec2(-1.81,4.31),5.6)+pool(pos-vec2(2.04,4.12),3.1);
          float porch=pool(vec2(abs(pos.x)-1.18,entrance.y),1.41);
          float lantern=home?0.:pool(pos,12.)*smoothstep(4.1,5.85,z);
          float lightRoom=(pool1+.81*pool2+.55*porch)*(1.-smoothstep(2.43,3.56,z));
          float source=(.124+.99*dusk)*lightRoom+1.22*dusk*lantern+.243*dusk*interior;
          ambient+=vec3(1.,.581,.254)*source;
          ambient+=vec3(.096,.054,.012)*interior*day;
          if(interior>.5&&!inGarden){
            // A broad band of softer reflected light at glazing height.
            // Window locations follow the 12-segment spacing of the dome.
            float bay=1.;
            if(home) bay=.5+.5*cos(6.*atan(pos.x,pos.y+.00001)-3.14159265);
            float rim=home?smoothstep(2.1,5.1,r):smoothstep(2.45,6.32,max(abs(pos.x),abs(pos.y)));
            float bounce=.048+.171*bay*rim+.059*pool2;
            bounce*=1.-.73*smoothstep(.26,1.86,abs(z-1.34));
            ambient+=vec3(1.,.845,.604)*bounce*day;
          }
          if (wall)ambient+=vec3(.132,.107,.068)*(1.-.94*interior)*(1.-.54*night);

if(detailed>.5){

  bool outside=color.a>15.5&&color.a<19.5;
  if(outside){
    ambient=sky*(.953+.36*upward)+day*vec3(.104,.094,.017);
  }else{
    float underRoof=smoothstep(2.9,4.55,z);
    float behind=smoothstep(2.5,2.89,pos.y)*(1.-smoothstep(3.3,3.7,abs(pos.x)));
    // Diffuse interreflection from sun-warmed wood and plaster.
    vec3 indirectHue=mix(vec3(1.008,1.023,1.077),vec3(.932,.998,1.08),behind);
    ambient*=mix(vec3(1.),indirectHue,day);
    ambient+=vec3(.039,.049,.063)*day*(1.-underRoof);
    ambient+=vec3(.078,.065,.048)*day*max(0.,-face.z);
    ambient*=1.-.105*underRoof;
    ambient*=1.-.271*night;
    if(cedar||oak||walnut||color.a>19.5&&color.a<20.5){
      surface*=vec3(.918,.985,1.032);
      ambient*=1.-.086*night;
    }
    if(color.a>10.5&&color.a<13.5){
      ambient+=vec3(.118,.153,.082)*day;
      surface=mix(surface,vec3(dot(surface,vec3(.21,.69,.1))),.082);
    }
    if(behind>.1)ambient*=.849+.086*upward;
    if(plaster)ambient*=.99-.096*smoothstep(2.,2.79,z);
    occlusion=clamp(1.28*occlusion-.28,.36,1.);
    if(z<.146&&abs(face.z)>.9){
      vec2 d=max(abs(vec2(abs(pos.x)-2.25,pos.y+2.7))-vec2(.794,1.61),0.);
      vec2 bench=max(abs(pos-vec2(-2.15,.25))-vec2(.55,.934),0.);
      float gap=min(length(d),length(bench));
      gap=min(gap,abs(abs(pos.y-2.75)-.07)+max(abs(pos.x)-3.34,0.));
      occlusion*=.641+.359*smoothstep(.0,.354,gap);
      vec3 reflected=windowLight(normalize(ray+.017*(speck(pos*27.)-.5)));
      ambient+=reflected*day*(.061+.189*edge);
    }
  }
}

          c=surface*(ambient*occlusion+daylight*sunPower*mix(occlusion,1.,.62));
          c+=gloss*(.22+edge)*scenery(ray)*day*occlusion*.42;
          c+=gloss*daylight*flash*day;
          if (water)c+=vec3(.094,.16,.042)*(.42+.58*day);
          if (pendant||reading) c=mix(c,vec3(1.,.827,.452),.58+.34*dusk);
          if (z<1.12 && z>.255 && abs(world.x+4.38)<.80 &&
              min(squared(world.xy+vec2(4.38,.52)),squared(world.xy+vec2(4.38,-1.39)))<.631){
            float stripe=line(rough(world.xy*1.21+z)*3.98,.117);
            c+=surface*vec3(.19,.342,.315)*(.47+.53*stripe);
          }

if(detailed>.5){
  if(color.a>21.5&&color.a<22.5){
    c=surface*(vec3(.93,.908,.861)+vec3(.721,.404,.167)*dusk+.153*upward);
  }
  if(color.a>23.5&&color.a<24.5)c+=vec3(.11,.784,.221);
  if(color.a>29.5)c*=vec3(1.17,1.16,1.11);
  if(color.a>15.5&&color.a<19.5){
    c=mix(c,vec3(.968,.943,.759)*day+vec3(.072,.114,.177)*night,.241*smoothstep(7.,24.,distance(world,eye)));
  }
  if(z<.146&&face.z>.9)c+=.12*flash;
}

        }

if(detailed>.5){
  // Smooth shoulder above diffuse white, with gentle contrast in the shadows.
  c=max(vec3(.0),c);
  vec3 above=max(vec3(.0),c-.737);
  c=min(c,vec3(.737))+.285*above/(.269+above);
  c=c*(.926+.107*smoothstep(vec3(.0),vec3(.64),c));
  float luminance=dot(c,vec3(.241,.672,.087));
  c=mix(c,vec3(luminance),.079+.117*night);
  vec2 p=gl_FragCoord.xy/screen-.5;
  c*=1.042-.302*dot(p,p);
}

        c=mix(c,c*.77+vec3(.21,.19,.145),ink);

        gl_FragColor=vec4(c,alpha);
      }
    `);
    gl.linkProgram(pg);
    if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pg));
    // Pack directional depth into RG for WebGL 1 hardware without depth textures.
    const shadowSize=Math.min(canvas.id==='stage'||canvas.id==='freeView'?(innerWidth<800?1024:1536):768,
      gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
    const map=gl.createTexture(),target=gl.createFramebuffer(),depth=gl.createRenderbuffer();
    gl.bindTexture(gl.TEXTURE_2D,map);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,shadowSize,shadowSize,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
    gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,shadowSize,shadowSize);
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,map,0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
    const shadows=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    const attrs=['pos','normal','tint'].map(n=>gl.getAttribLocation(pg,n));
    const uniforms={},un=n=>uniforms[n]??=gl.getUniformLocation(pg,n);
    const buffers=['vertices','glass','edges'].map(()=>gl.createBuffer());
    const detailCoord=gl.getAttribLocation(pg,'detailCoord'),surfaceBuffer=gl.createBuffer();
    const boardSurface=slateTexture(gl,un);
    let activeDetails=false;
    let previous,previousSun;
    // Procedural pore texture. A fixed seed keeps PNG, print and screen
    // finishes identical without shipping texture sheets or fetching assets.
    const fibres=gl.createTexture(),tile=new Uint8Array(256*256*4);
    let seed=427136;
    for(let i=0;i<tile.length;i++){
      seed=Math.imul(seed,1664525)+1013904223|0;
      tile[i]=seed>>>24;
    }
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,fibres);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,tile);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
    // Only close cameras need the extra depth pass. Limit the largest side
    // for mobile GPUs. A failed attachment leaves the main renderer intact.
    let relief=null;
    function depthGrid(w,h){
      const maxEdge=innerWidth<800?560:896,scale=Math.min(1,maxEdge/Math.max(w,h));
      const width=Math.max(1,Math.round(scale*w)),height=Math.max(1,Math.round(scale*h));
      if(relief?.w===width && relief.h===height)return relief;
      if(!relief)relief={tex:gl.createTexture(),fbo:gl.createFramebuffer(),buffer:gl.createRenderbuffer()};
      relief.w=width;relief.h=height;
      gl.bindTexture(gl.TEXTURE_2D,relief.tex);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
      for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
      gl.bindRenderbuffer(gl.RENDERBUFFER,relief.buffer);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,width,height);
      gl.bindFramebuffer(gl.FRAMEBUFFER,relief.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,relief.tex,0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,relief.buffer);
      relief.ready=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.bindTexture(gl.TEXTURE_2D,null);
      return relief;
    }
    function bind(i){
      const edge=i===2;
      gl.bindBuffer(gl.ARRAY_BUFFER,buffers[i]);
      attrs.forEach((idx,j)=>{
        if(edge&&j){gl.disableVertexAttribArray(idx);return}
        gl.enableVertexAttribArray(idx);
        gl.vertexAttribPointer(idx,j===2?4:3,gl.FLOAT,false,edge?12:40,j*12);
      });
      if(!i&&activeDetails){
        gl.bindBuffer(gl.ARRAY_BUFFER,surfaceBuffer);
        gl.enableVertexAttribArray(detailCoord);
        gl.vertexAttribPointer(detailCoord,4,gl.FLOAT,false,16,0);
      }else{
        gl.disableVertexAttribArray(detailCoord);gl.vertexAttrib4f(detailCoord,0,0,0,0);
      }
    }
    return (mesh,camera,ink,dusk)=>{
      const {width:w,height:h}=canvas,{r,u,v,k,x,y}=camera;
      const hour=camera.hour??(dusk?20:15),time=skyAt(hour);
      const solarKey=[hour,solarStudy.season,solarStudy.latitude].join('/');
      canvas.dataset.shadow=shadows?'map':'diffuse';
      gl.useProgram(pg);
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
      gl.uniform3fv(un('rightDir'),r);gl.uniform3fv(un('upDir'),u);gl.uniform3fv(un('viewDir'),v);
      gl.uniform4f(un('frame'),2*k/w,2*k/h,2*x/w-1,1-2*y/h);
      gl.uniform1f(un('interior'),camera.eye?1:0);
      gl.uniform1f(un('facade'),homeFinish==='cordwood'?1:0);
      gl.uniform1f(un('houseX'),camera.homeX??mesh.homeX??100);
      gl.uniform3fv(un('eye'),camera.eye||[0,0,0]);
      gl.uniform2f(un('lens'),camera.f*h/w||1,camera.f||1);
      gl.uniform1f(un('ink'),+ink);gl.uniform1f(un('night'),time.night);gl.uniform1f(un('amber'),time.amber);
      gl.uniform3fv(un('sun'),time.sun);
      gl.uniform3fv(un('across'),time.across);
      gl.uniform3fv(un('rising'),time.rising);
      gl.uniform1f(un('spread'),camera.small?14:24);
      gl.uniform1f(un('pixel'),shadows?1/shadowSize:0);
      gl.uniform1i(un('lightMap'),0);gl.uniform1f(un('edge'),0);
      if(mesh!==previous)['vertices','glass','edges'].forEach((key,i)=>{
        gl.bindBuffer(gl.ARRAY_BUFFER,buffers[i]);gl.bufferData(gl.ARRAY_BUFFER,mesh[key],gl.STATIC_DRAW);
      });
      activeDetails=!!mesh.locals;
      boardSurface(activeDetails,camera.lesson||0);
      gl.uniform1f(un('detailed'),+activeDetails);
      if(mesh!==previous){
        canvas.dataset.quality=activeDetails?'rich':'standard';
        if(activeDetails){
          gl.bindBuffer(gl.ARRAY_BUFFER,surfaceBuffer);
          gl.bufferData(gl.ARRAY_BUFFER,mesh.locals,gl.STATIC_DRAW);
        }
      }
      const swim=camera.swim||0;
      gl.uniform1f(un('swimTime'),swim);
      if(mesh.shoal?.length&&swim!==mesh.swimTime&&(swim||mesh.swimTime)){
        const [first,positions]=poseSchool(mesh,swim);
        gl.bindBuffer(gl.ARRAY_BUFFER,buffers[0]);
        gl.bufferSubData(gl.ARRAY_BUFFER,4*first,positions);
        mesh.swimTime=swim;
      }
      gl.depthMask(true);
      gl.uniform1i(un('roughnessMap'),2);gl.uniform1i(un('contactMap'),1);
      gl.uniform2f(un('screen'),w,h);
      gl.activeTexture(gl.TEXTURE1);
      const grid=(camera.eye||camera.small&&k>26)&&!ink?depthGrid(w,h):null;
      gl.bindTexture(gl.TEXTURE_2D,fibres);
      if(grid?.ready){
        gl.bindFramebuffer(gl.FRAMEBUFFER,grid.fbo);
        gl.viewport(0,0,grid.w,grid.h);gl.clearColor(1,1,1,1);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.disable(gl.BLEND);gl.disable(gl.DITHER);
        gl.uniform1f(un('depthPass'),2);bind(0);gl.drawArrays(gl.TRIANGLES,0,mesh.vertices.length/10);
        gl.enable(gl.DITHER);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        gl.bindTexture(gl.TEXTURE_2D,grid.tex);gl.uniform2f(un('depthGrid'),grid.w,grid.h);
      }else gl.uniform2f(un('depthGrid'),0,0);
      gl.activeTexture(gl.TEXTURE0);
      if(shadows&&time.altitude>1e-6&&(previous!==mesh||previousSun!==solarKey)){
        gl.bindTexture(gl.TEXTURE_2D,null);
        gl.bindFramebuffer(gl.FRAMEBUFFER,target);
        gl.viewport(0,0,shadowSize,shadowSize);gl.clearColor(1,1,1,1);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.disable(gl.BLEND);gl.disable(gl.DITHER);
        gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.1,1.2);
        gl.uniform1f(un('depthPass'),1);bind(0);gl.drawArrays(gl.TRIANGLES,0,mesh.vertices.length/10);
        gl.disable(gl.POLYGON_OFFSET_FILL);gl.enable(gl.DITHER);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);previousSun=solarKey;
      }else if(time.altitude<=1e-6)previousSun=null;
      gl.bindTexture(gl.TEXTURE_2D,map);gl.uniform1f(un('depthPass'),0);
      gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      ['vertices','glass','edges'].forEach((key,i)=>{
        const edge=i===2;if(edge&&!ink)return;
        bind(i);gl.uniform1f(un('edge'),+edge);gl.depthMask(i===0);
        gl.drawArrays(edge?gl.LINES:gl.TRIANGLES,0,mesh[key].length/(edge?3:10));
      });
      previous=mesh;
    };
  }
  // Canvas fallback uses the same sky direction. It does not cast shadows.
  function diffuseAt(camera){
    const {sun}=sunAt(camera.hour??solarStudy.hour);
    const strength=clamp(sun[2]/.13,0,1);
    return n=>Math.max(0,dot(n,sun)*(dot(n,camera.v)*(camera.eye?-1:1)<0?-1:1))*strength;
  }
  function perspective(ctx,mesh,camera,ink,dusk){
    const diffuse=diffuseAt(camera);
  // Clip at the same near plane as WebGL. A compact depth buffer keeps the room visible on Canvas-only devices.
  const {r,u,v,eye,f}=camera,w=ctx.canvas.width,h=ctx.canvas.height;
  const img=ctx.createImageData(w,h),pixels=img.data,z=new Float32Array(w*h);
  const dot=(p,a)=>p[0]*a[0]+p[1]*a[1]+p[2]*a[2];
  const transform=p=>{const d=[p[0]-eye[0],p[1]-eye[1],p[2]-eye[2]];return [dot(d,r),dot(d,u),dot(d,v)]};
  const project=p=>[w/2+h*.5*f*p[0]/p[2],h/2-h*.5*f*p[1]/p[2],1/p[2]];
  function triangle(A,B,C,color,alpha){
    const ax=A[0],ay=A[1],bx=B[0],by=B[1],cx=C[0],cy=C[1];
    const loX=Math.max(0,Math.floor(Math.min(ax,bx,cx))),hiX=Math.min(w-1,Math.ceil(Math.max(ax,bx,cx)));
    const loY=Math.max(0,Math.floor(Math.min(ay,by,cy))),hiY=Math.min(h-1,Math.ceil(Math.max(ay,by,cy)));
    const area=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
    if(Math.abs(area)<.0001||loX>hiX||loY>hiY)return;
    for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
      const l=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/area;
      const m=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/area,n=1-l-m;
      if(l<0||m<0||n<0)continue;
      const depth=A[2]*l+B[2]*m+C[2]*n,i=y*w+x,o=i*4;
      if(depth<=z[i])continue;
      if(alpha===1)z[i]=depth;
      const under=pixels[o+3]/255*(1-alpha),opacity=under+alpha;
      for(let c=0;c<3;c++)pixels[o+c]=(color[c]*alpha+pixels[o+c]*under)/opacity;
      pixels[o+3]=opacity*255;
    }
  }
  for(const source of [mesh.vertices,mesh.glass]){
    for(let i=0;i<source.length;i+=30){
      let input=[0,10,20].map(j=>transform(source.subarray(i+j,i+j+3))),points=[];
      for(let j=0;j<3;j++){
        const a=input[j],b=input[(j+1)%3];
        if(a[2]>=.04)points.push(project(a));
        if((a[2]>=.04)!==(b[2]>=.04)){
          const q=(.04-a[2])/(b[2]-a[2]);points.push(project([a[0]+q*(b[0]-a[0]),a[1]+q*(b[1]-a[1]),.04]));
        }
      }
      if(points.length<3)continue;
      const light=(.62+.38*diffuse(source.subarray(i+3,i+6))+.075*Math.max(0,source[i+5]))*(1-.28*dusk);
      const rgb=[0,1,2].map(c=>(Math.pow(source[i+6+c],.74)*light*(ink?.82:1)+(ink?.14:0))*255);
      for(let j=2;j<points.length;j++)triangle(points[0],points[j-1],points[j],rgb,source[i+9]<.95?.19:1);
    }
  }
  ctx.putImageData(img,0,0);
}
  function software(canvas){
    const ctx=canvas.getContext('2d');
    return (mesh,camera,ink,dusk)=>{
      if(camera.eye)return perspective(ctx,mesh,camera,ink,dusk);
      const {r,u,v,k,x,y}=camera,diffuse=diffuseAt(camera);
      ctx.clearRect(0,0,canvas.width,canvas.height);
      const faces=mesh.polys.map(f=>[f,f[3]?-1000:f[0].reduce((s,p)=>s+dot(p,v),0)/f[0].length]).sort((a,b)=>a[1]-b[1]);
      for(const [[points,n,c]] of faces){
        const l=(.65+.4*diffuse(n))*(1-.33*dusk);
        const renderPaint=c[0]===.8436&&camera.homeX<50?(homeFinish==='cordwood'?[.70,.43,.23]:[.58,.218,.112]):c;
        const rgb=renderPaint.slice(0,3).map(z=>Math.round(255*(Math.pow(z,.74)*l*(ink?.82:1)+(ink?.14:0))));
        ctx.beginPath();points.forEach(p=>ctx.lineTo(x+k*dot(p,r),y-k*dot(p,u)));ctx.closePath();
        ctx.fillStyle=`rgba(${rgb},${c[3]})`;ctx.fill();ctx.strokeStyle=ink?'#193528aa':ctx.fillStyle;ctx.lineWidth=ink?1.1:.45;ctx.stroke();
      }
    };
  }
  return {readModel,surfaces,project,gpu,software};
}

// studio-3d2
function lodgeStudio(){
  const engine=sceneEngine(),viewport=$('studio'),canvas=$('stage'),pointers=new Map();
  const {DESIGNS,TOUR_ORDER,TOUR_LABELS,CAMERA,FIRE_TOURS,OTHER_TOURS}=DESIGN;
  const labels={roof:'Roof and ceilings',walls:'Outer walls',shell:'Internal partitions',equipment:'Fixtures and equipment',north:'North wall panels',growing:'Furnishings and beds',ground:'Landscape'};
  const state={id:'firefly',stop:0,yaw:-58,pitch:28,zoom:1,dusk:false,ink:false,orbit:false};
  let model,mesh,draw,frame=0,request=0,prev=0,pinch=0,soft=false;
  let eyes=LAB.eyes.firefly;
  // The renderings are separate illustrations, never shadow or camera measurements.
  const interiors=['waterAisle','fishLight','benchLight','supperLight','filterLight','dryLight']
    .map(key=>DATA.gallery.items.find(item=>item.asset===key));
  let artMode=false;
  const board=schoolBoard(viewport,canvas,queue,stop);
  const eyeName=i=>state.id==='firefly'&&i===3?'Window table':eyes[i][4];

for(const btn of document.querySelectorAll('#homeFinishes [data-finish]'))btn.onclick=()=>{setHomeFinish(btn.dataset.finish);queue()};
function interiorControls(id) {
    $('homeFinishes').hidden=!['home','homestead'].includes(id);
    setHomeFinish(homeFinish);
    eyes=LAB.eyes[id]||[];
    $('rooms').hidden=!eyes.length;
    $('rooms').classList.toggle('fireflyRooms',id==='firefly');
    $('rooms').innerHTML=eyes.map((e,i)=>`<button data-viewpoint="${i}">${id==='firefly'?'<img alt="">':''}${eyeName(i)}</button>`).join('');
    all('[data-viewpoint]').forEach((b,i)=>{
      if(id==='firefly')b.firstElementChild.src=thumbURL(interiors[i].asset);
      b.onclick=()=>selectEye(i,artMode);
    });
    $('eyeSlider').max=eyes.length||1;
    $('modelPlan').dataset.lab=id==='home'?'home':'plan';
    $('modelPlan').hidden=!eyes.length;
    const pair=DATA.pairs[id];
    $('pair').hidden=!pair;
    $('imageMatch').hidden=!eyes.length;
    if(eyes.length){
      const button=document.createElement('button');button.className='text';button.id='seeMatch';button.textContent='Compare images ↓';
      button.onclick=()=>{stop();$('pair').scrollIntoView({block:'start'});$('wipe').focus({preventScroll:true})};
      $('rooms').append(button);
      ['matchArt','matchModel'].forEach((id,n)=>{
        const asset=pair.assets[n];
        $(id).src=IMAGES[asset];$(id).alt=DATA.gallery.items.find(it=>it.asset===asset).alt;
      });
      $('wipe').value=50;
      $('wipe').oninput=()=>{const value=$('wipe').value;$('imageMatch').style.setProperty('--divide',value+'%');$('wipe').setAttribute('aria-valuetext',value+' percent impression')};
      $('wipe').oninput();
      const frame=$('imageMatch').querySelector('.wipeFrame');
      function reveal(event){
        const box=frame.getBoundingClientRect();
        $('wipe').value=clamp(Math.round(100*(event.clientX-box.left)/box.width),0,100);$('wipe').oninput();
      }
      frame.onpointerdown=e=>{frame.setPointerCapture(e.pointerId);reveal(e)};
      frame.onpointermove=e=>{if(frame.hasPointerCapture(e.pointerId))reveal(e)};
      $('backToStudy').onclick=()=>{document.querySelector('[data-page=lodges]').scrollIntoView({block:'start'});canvas.focus({preventScroll:true})};
    }
    if(pair){
      put('pairTitle',pair.title);put('pairDesc',pair.body);
      const clickable=eyes.length?pair.assets.slice(2):pair.assets;
      $('pair').querySelector('.paired').innerHTML=clickable.map(asset=>{
        const i=DATA.gallery.items.findIndex(g=>g.asset===asset);
        const item=DATA.gallery.items[i];
        return `<button data-image="${i}"><img loading="lazy" alt="${item.alt}" src="${thumbURL(asset)}"><span>${item.label} · ${item.title} ↗</span></button>`;
      }).join('');
    }
    // The outdoor meal uses a single garden camera. Floor plans and the
    // registered exterior comparison still belong only to the two buildings.
    const garden=id==='homestead';
    if(garden)eyes=[[8.92,-9.15,96,6,'Garden table','From here both front doors are in sight. Take a seat under the apple tree or follow the path to the earthen lodge.']];
    $('eyeSlider').hidden=$('toPlan').hidden=garden;
    put('walkBtn',garden?'Garden table ↗':'Walk inside ↗');
  }
  let approach=null;
  let walk=-1,seated=false,walkYaw=0,walkPitch=0,magnification=1;
  let swimming=false,swimTime=0,lastSwim=0,swimTimer=0;
  function school(play){
    swimming=play;lastSwim=performance.now();
    clearTimeout(swimTimer);
    $('watchFish').setAttribute('aria-pressed',String(play));
    put('watchFish',play?'Ⅱ  Pause fish':'▷  Watch fish');
    if(play)queue();
  }
  $('watchFish').onclick=()=>school(!swimming);
  $('tools').insertAdjacentHTML('beforeend',lightControl('sunModel'));
  $('walkTools').insertAdjacentHTML('beforeend',lightControl('sunInside'));
  const light=daylight(['sunModel','sunInside'],(hour,sky)=>{
    state.dusk=sky.night;state.hour=hour;
    lightBackdrop(viewport,hour);queue();
  });
  function showInteriorArt(visible){
    const firefly=state.id==='firefly'&&walk>=0;
    artMode=firefly&&visible;
    if(artMode)board.clear();
    viewport.classList.toggle('rendering',artMode);
    $('renderSheet').hidden=!artMode;
    $('walkPrev').hidden=$('walkNext').hidden=!artMode;
    $('walkMode').hidden=!firefly;
    $('sit').hidden=artMode;
    $('eyeSlider').hidden=artMode||state.id==='homestead';
    $('sunInside').parentElement.hidden=artMode;
    canvas.tabIndex=artMode?-1:0;
    canvas.setAttribute('aria-hidden',String(artMode));
    if(!firefly)return;
    $('watchFish').hidden=artMode||soft||state.ink||walk!==1;
    put('eyesLabel',(walk+1)+' of '+eyes.length);
    put('walkMode',artMode?'Live 3D':'Rendering');
    $('walkMode').setAttribute('aria-label',artMode?'Explore this spot in live 3D':'View the interior rendering');
    if(artMode){
      stop();
      const shot=interiors[walk];
      const image=$('walkImage');
      image.src=IMAGES[shot.asset];image.alt=shot.alt;
      pictureWait(image,$('renderSheet'));
      put('walkCaption',shot.body);
      put('dimensions','FIREFLY · Interior concept');
      put('viewDesc',shot.body);
    }else{
      put('dimensions',seated?'Seated view · 1.15 m eye level':'Standing view · 1.50 m eye level');
      put('viewDesc',eyes[walk][5]);
      queue();
    }
  }
  $('walkMode').onclick=()=>{finishApproach();showInteriorArt(!artMode)};
  $('walkPrev').onclick=()=>selectEye((walk+eyes.length-1)%eyes.length,true);
  $('walkNext').onclick=()=>selectEye((walk+1)%eyes.length,true);
  $('renderFull').onclick=()=>pictureVisit.show(interiors[walk].asset);
  viewport.addEventListener('keydown',e=>{
    if(!artMode)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();$(e.key==='ArrowLeft'?'walkPrev':'walkNext').click();
    }
    if(e.key==='Escape'){e.stopPropagation();showInteriorArt(false);canvas.focus({preventScroll:true})}
  });
  function selectEye(i,art=false){
    board.clear(i<0);stop();walk=i;state.eye=i;swimTime=0;
    $('watchFish').hidden=soft||state.ink||state.id!=='firefly'||i!==1;
    pressed('[data-viewpoint]','viewpoint',String(i));
    if(i>=0){
      const pos=eyes[i];walkYaw=state.id==='home'&&i===2&&canvas.clientWidth<720?47:pos[2];walkPitch=pos[3];magnification=1;
      state.layers={roof:true,walls:true,north:true,shell:true,growing:true,equipment:true,ground:true};
      put('modelTitle',eyeName(i));put('dimensions',seated?'Seated view · 1.15 m eye level':'Standing view · 1.50 m eye level');
      put('viewTitle','Look around · Drag or use arrows');put('hint','Illustrative viewpoint · '+DESIGNS[state.id].name);
      put('viewName',eyeName(i));put('viewDesc',pos[5]);put('eyesLabel',state.id==='homestead'?'Garden':DESIGNS[state.id].name+' · '+(i+1)+' of '+eyes.length);
      $('eyeSlider').value=i+1;$('eyeSlider').setAttribute('aria-valuetext',pos[4]);$('sit').setAttribute('aria-pressed',seated);put('sit',seated?'Stand up':'Sit down');
    }
    $('walkTools').hidden=i<0;$('hud').hidden=i>=0;$('walkBtn').hidden=i>=0||!eyes.length;
    $('studio').classList.toggle('walking',i>=0);
    showInteriorArt(art);
    if(i>=0)rebuild();
  }
  async function walkIn(index=0,id=state.id,art=false){
    if(!model||state.id!==id)await open(id,0);
    if(!model||state.id!==id||!eyes.length)return;
    selectEye(clamp(index,0,eyes.length-1),art);
  }
  // The approach follows the curved meadow path and then the open centre aisle.
  // Select any interior stop to land immediately at the requested viewpoint.
  function finishApproach(){
    if(!approach)return;
    approach=null;$('skipApproach').hidden=true;queue();
  }
  function arriveInside(){
    const carryFocus=document.activeElement===$('skipApproach')||document.activeElement===document.body;
    finishApproach();
    showInteriorArt(soft);
    if(carryFocus)$('walkMode').focus({preventScroll:true});
  }
  $('skipApproach').onclick=arriveInside;
  $('walkBtn').onclick=async()=>{
    await walkIn();
    if(walk!==0||state.id!=='firefly')return;
    viewport.scrollIntoView({block:'nearest'});
    if(motionQuery.matches||soft){arriveInside();return}
    approach={start:performance.now()};
    $('skipApproach').hidden=false;queue();
  };
  $('sunInside').parentElement.addEventListener('pointerdown',finishApproach);
  $('sunInside').parentElement.addEventListener('keydown',finishApproach);
  $('eyeSlider').oninput=e=>selectEye(+e.target.value-1);
  $('sit').onclick=()=>{finishApproach();seated=!seated;
    put('dimensions',seated?'Seated view · 1.15 m eye level':'Standing view · 1.50 m eye level');
    $('sit').setAttribute('aria-pressed',seated);put('sit',seated?'Stand up':'Sit down');queue()};
  $('outside').onclick=()=>go(0);
  $('toPlan').onclick=()=>{stop();showPlan(walk,state.id)};
  function queue(){if(!frame&&model&&!viewport.parentElement.hidden)frame=requestAnimationFrame(render)}
  function render(now){
    frame=0;if(!mesh||viewport.parentElement.hidden)return;
    if(state.orbit&&!document.hidden){freeAngle();state.yaw+=Math.min(60,now-prev)*.011;queue()}
    prev=now;
    const {clientWidth:w,clientHeight:h}=canvas;if(!w||!h)return;
    const density=mesh.locals?Math.min(Math.sqrt(5200000/(w*h)),Math.max(devicePixelRatio||1,w>=800?1.42:1)):devicePixelRatio||1;
    const ratio=Math.min(soft?Math.min(1,1024/w):w<800?1.55:2,density),W=Math.round(w*ratio),H=Math.round(h*ratio);
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
    const phone=w<720,controls=$('hud');
    const dx=phone?0:Math.min(104,Math.max(42,(1340-w)*.17+42));
    const dy=phone?-(controls.offsetHeight-106)/2:-8;
    // On narrow screens fit the object between both tool strips.
    const top=phone&&walk<0?116:0,bottom=phone&&walk<0?controls.offsetHeight+14:0;
    const height=Math.max(150,h-top-bottom);
    const camera=phone&&walk<0?engine.project(mesh.cloud,state.yaw,state.pitch,state.zoom*1.09,W,height*ratio):
      engine.project(mesh.cloud,state.yaw,state.pitch,state.zoom,W,H,dx*ratio,dy*ratio);
    if(phone&&walk<0)camera.y+=top*ratio;
    camera.homeX=state.id==='home'?0:state.id==='homestead'?15:100;camera.hour=state.hour;camera.small=['firefly','home'].includes(state.id);
    if(walk>=0){
      let [X,Y]=eyes[walk],look=walkYaw,tilt=walkPitch,floor=.13;
      if(approach){
        const t=clamp((now-approach.start)/5600,0,1),u=t*t*(3-2*t);
        Y=-13+u*(13+eyes[0][1]);
        const d=Math.max(0,-Y-6.35);
        X=.4*d*(Math.sin(.3*d)-.1);
        floor=.03+.10*clamp(1-d/3,0,1);
        look=90+Math.atan2(X,Math.max(2,-Y-3.6))*180/Math.PI;
        tilt=-4+11*(1-u);
        if(t===1){arriveInside();return}else queue();
      }
      const a=look*Math.PI/180,b=tilt*Math.PI/180,c=Math.cos(a),s=Math.sin(a),u=Math.cos(b),v=Math.sin(b);
      camera.eye=[X,Y,floor+(seated?1.15:1.50)];
      // Retain the wide portrait lens for both cabinets in their new room.
      const cabinet=state.id==='firefly'&&walk===5;
      camera.f=(state.id==='homestead'?1.03:walk>=4?.98:1.32)*magnification*Math.min(1,W/H*(cabinet?.52:state.id==='firefly'&&walk===1?.79:state.id==='home'&&walk===4?.79:state.id==='home'&&walk===2?1.01:walk===4?.9:1.25));
      camera.r=[s,-c,0];camera.u=[-c*v,-s*v,u];camera.v=[c*u,s*u,v];
      if(!$('watchFish').hidden){
        if(swimming&&!document.hidden){
          swimTime+=Math.min(.12,Math.max(0,(now-lastSwim)*.001));lastSwim=now;
          clearTimeout(swimTimer);swimTimer=setTimeout(queue,48);
        }
        camera.swim=swimTime;
      }
      if(state.id==='firefly'&&!artMode&&(mesh.locals||soft))board.frame(camera,now,walk,magnification,!!approach,soft);
      draw(mesh,camera,state.ink,state.dusk);modelPainted();
      $('needle').setAttribute('transform','rotate('+(look-90)+' 20 20)');
      return;
    }
    draw(mesh,camera,state.ink,state.dusk);modelPainted();
    compass($('needle'),camera);
    put('fit',Math.round(state.zoom*100)+'%');$('fit').setAttribute('aria-label','Reset fit, currently '+Math.round(state.zoom*100)+' percent');
  }
  function stop(){if(viewport.parentElement.hidden)board.clear(true);school(false);finishApproach();light.stop();state.orbit=false;$('orbit').setAttribute('aria-pressed','false')}
  function freeAngle(){
    if(walk>=0)return;
    if($('camera').value)$('camera').value='';
    if($('viewTitle').textContent!=='Free view')put('viewTitle','Free view');
  }
  function orient(yaw,pitch){stop();if(walk>=0){walkYaw+=yaw-state.yaw;walkPitch=clamp(walkPitch+pitch-state.pitch,-72,72);queue();return}state.yaw=yaw;state.pitch=clamp(pitch,6,90);queue()}
  function zoom(f){stop();if(walk>=0){magnification=clamp(magnification*f,.6,2.3);queue();return}state.zoom=clamp(f*state.zoom,.55,3.5);queue()}
  function rebuild(){
    if(!model)return;
    const forest=!soft&&state.layers.ground&&['firefly','homestead','home'].includes(state.id);
    if(forest&&walk>=0&&state.id==='firefly'&&!state.ink&&Object.values(state.layers).every(Boolean)){
      mesh=dressedFirefly(model);queue();return;
    }
    mesh=engine.surfaces(model,{...state.layers,woodland:forest,swim:!$('watchFish').hidden});
    if(forest)mesh=woodland(mesh,state.id==='homestead');
    queue();
  }
  function info(){
    const {id,stop:i}=state,d=DESIGNS[id],k=TOUR_ORDER[i],concept=DATA.concepts[id==='homestead'?'firefly':id];
    const [title,desc]=id==='firefly'?[FIRE_TOURS[k].title,FIRE_TOURS[k].caption]:OTHER_TOURS[id][k];
    put('viewName',title);put('viewDesc',desc);put('modelTitle',d.name);put('dimensions',d.dimension);
    const headings=id==='home'?['Front door','Rooms','Privacy','Cutaway','Living roof']:['Arrival','Interior','Service','Cutaway','Whole'];
    put('viewLabel',`${i+1}/5 · ${headings[i]}`);
    put('viewTitle',CAMERA[$('camera').value]?.label||headings[i]);$('scrub').value=i+1;$('scrub').setAttribute('aria-valuetext',`${i+1} of 5, ${headings[i]}`);
    $('modelNotes').innerHTML=`<h4>${concept.footprint}</h4><p>${concept.body}</p><p>${d.fact}</p><p>${concept.systemsNote}</p><p>${d.study}</p><p>Select the time to change the latitude and season. The light follows solar time. Only the live model responds to this setting. The study does not predict solar gain or lux. Woodland is a setting study. Site access, structural design, service clearances and performance require further design and physical testing.</p><button class="text" data-route="systems">Explore living systems →</button>`;
    put('hint','Drag to rotate · Select then scroll to zoom');
    $('siteView').hidden=!['firefly','homestead','home'].includes(id);
    $('cut').setAttribute('aria-pressed',i===3);$('inside').setAttribute('aria-pressed',id!=='homestead'&&i===1);
    $('siteView').setAttribute('aria-pressed',id==='homestead'&&i!==3);
    pressed('[data-model]','model',id==='homestead'?'firefly':id);
    pressed('[data-mode]','mode',state.ink?'ink':'depth');
  }
  function go(i){
    selectEye(-1);
    stop();state.stop=clamp(+i,0,4);i=state.stop;
    const k=TOUR_ORDER[i],shot=FIRE_TOURS[k];
    const [y,p]=(LAB.cameras[state.id]||[[-58,28],[-45,52],[63,48],[135,48],[45,34]])[i];
    Object.assign(state,{yaw:y,pitch:p,zoom:i===1?1.07:1,layers:{roof:shot.roof,walls:shot.walls,north:!shot.northCut,shell:shot.serviceShell,equipment:true,growing:true,ground:true}});
    if(LAB.cameras[state.id])Object.assign(state.layers,{shell:true,north:true});
    $('camera').value='';info();rebuild();
  }
  // Retire the indicator only after a frame of the requested model is drawn.
  let awaitingDraw=false;
  function modelPainted(){
    if(!awaitingDraw)return;
    awaitingDraw=false;
    pendingViews.get(viewport)?.();
  }
  async function open(id='firefly',view=0){
    const token=++request;stop();
    if(!Object.hasOwn(DESIGNS,id))id='firefly';
    awaitingDraw=false;
    pendingViews.get(viewport)?.();
    if(!model||id!==state.id){
      const done=loadingMark(viewport,'Opening the model…',0);
      put('modelTitle','Opening model…');
      try{
        if(!draw){
          try{draw=engine.gpu(canvas)}catch(error){console.warn('Using software rendering.',error)}
          if(!draw){
            const fallback=document.createElement('canvas');
            draw=engine.software(fallback);soft=true;
            if(canvas.getContext('2d'))draw=engine.software(canvas);
            else{
              // If a shader fails after context creation, render behind the input surface.
              fallback.id='softwareStage';canvas.before(fallback);
              const raster=draw;
              draw=(...args)=>{
                if(fallback.width!==canvas.width)fallback.width=canvas.width;
                if(fallback.height!==canvas.height)fallback.height=canvas.height;
                raster(...args);
              };
            }
          }
        }
        const ready=await engine.readModel(id);if(token!==request)return;
        model=ready;state.id=id;interiorControls(id);
        awaitingDraw=true;
      }catch(error){
        if(token!==request)return;
        done();
        put('modelTitle','3D is unavailable in this browser');put('dimensions','Use Gallery for the model views.');console.error(error);return;
      }
    }
    const preset=Object.hasOwn(CAMERA,view)?CAMERA[view]:null;
    go(preset?0:view);
    if(preset)chooseCamera(view);
  }
  $('models').onclick=e=>{if(e.target.dataset.model)open(e.target.dataset.model)};
  $('inside').onclick=()=>open(state.id==='homestead'?'firefly':state.id,1);
  $('siteView').onclick=()=>open('homestead',0);
  $('cut').onclick=()=>go(3);$('scrub').oninput=e=>go(+e.target.value-1);
  function chooseCamera(key){
    const cam=CAMERA[key];
    if(!cam)return;
    $('camera').value=key;
    orient(cam.yaw,cam.pitch);
    put('viewTitle',cam.label);
  }
  $('camera').onchange=e=>chooseCamera(e.target.value);
  $('fold').onclick=()=>{const folded=$('tools').hidden=!$('tools').hidden;$('fold').setAttribute('aria-expanded',!folded);$('fold').setAttribute('aria-label',folded?'Expand model controls':'Collapse model controls');put('fold',folded?'+':'−');queue()};
  $('plus').onclick=()=>zoom(1.15);$('minus').onclick=()=>zoom(1/1.15);$('fit').onclick=()=>zoom(1/state.zoom);
  $('orbit').onclick=()=>{state.orbit=!motionQuery.matches&&!state.orbit;$('orbit').setAttribute('aria-pressed',state.orbit);queue()};
  $('orbit').disabled=motionQuery.matches;
  all('[data-mode]').forEach(b=>b.onclick=()=>{state.ink=b.dataset.mode==='ink';info();queue()});
  function save(blob,name){
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),15000);
  }
  $('layersBtn').onclick=()=>{
    stop();if(!model)return;
    modal('Layers and export',`<div class="layers">${Object.entries(labels).map(([key,title])=>`<label><input data-layer="${key}" type="checkbox" ${state.layers[key]?'checked':''}> ${title}</label>`).join('')}</div>
    <p>The two wall finishes are display studies. Save a PNG to keep the visible finish. The geometry exports use base materials. The full GLB and OBJ contain the authored model. The woodland, lighting and close-up details in Walk inside appear only in the viewer.</p>
    <div class="line"><button id="exportPNG" class="gold">Save view · PNG</button><button id="downloadGLB">Full model · GLB</button><button id="downloadModel">Geometry · OBJ</button></div>`);
    all('[data-layer]').forEach(el=>el.onchange=()=>{state.layers[el.dataset.layer]=el.checked;rebuild()});
    $('exportPNG').onclick=()=>{
      const pic=document.createElement('canvas');pic.width=canvas.width;pic.height=canvas.height;
      const ctx=pic.getContext('2d');const sky=skyAt(state.hour),back=ctx.createLinearGradient(0,0,0,canvas.height);
      back.addColorStop(0,sky.zenith);back.addColorStop(.56,sky.horizon);back.addColorStop(.77,sky.ground);
      ctx.fillStyle=back;ctx.fillRect(0,0,pic.width,pic.height);ctx.drawImage($('softwareStage')||canvas,0,0);
      pic.toBlob(b=>{if(b)save(b,`${state.id}-${state.stop+1}.png`)});
    };
    $('downloadGLB').onclick=()=>{
      const a=document.createElement('a');
      a.download=MODEL_FILES[state.id];
      a.href='assets/models/'+a.download;
      a.click();
    };
    $('downloadModel').onclick=()=>{
      let offset=1;const lines=['# SOLAR PUNK HOMESTEAD REAL*LIFE · metres · Z up · unbuilt study'];
      model.meshes.forEach((m,i)=>{lines.push(`o ${m.category}_${i}`);for(const p of m.points)lines.push('v '+p.join(' '));for(const f of m.faces)lines.push('f '+f.map(j=>j+offset).join(' '));offset+=m.points.length});
      save(new Blob([lines.join('\n')],{type:'text/plain'}),state.id+'.obj');
    };
  };
  const distance=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
  canvas.onpointerdown=e=>{if(board.active)return;stop();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2)pinch=distance()};
  canvas.onpointermove=e=>{
    const p=pointers.get(e.pointerId);if(!p)return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===1){freeAngle();orient(state.yaw-(e.clientX-p.x)*.36,state.pitch+(e.clientY-p.y)*.28)}
    else if(pointers.size===2){const d=distance();if(pinch>0&&d)zoom(d/pinch);pinch=d}
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
  canvas.addEventListener('wheel',e=>{if(board.active)return;if(canvas!==document.activeElement&&!e.ctrlKey)return;e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-160,160)*.0017))},{passive:false});
  canvas.ondblclick=()=>{if(!board.active)go(0)};
  canvas.onkeydown=e=>{
    if(e.key==='Escape'){canvas.blur();return}
    const keys={ArrowLeft:()=>orient(state.yaw-10,state.pitch),ArrowRight:()=>orient(state.yaw+10,state.pitch),ArrowUp:()=>orient(state.yaw,state.pitch+6),ArrowDown:()=>orient(state.yaw,state.pitch-6),Home:()=>go(0),'+':()=>zoom(1.12),'=':()=>zoom(1.12),'-':()=>zoom(1/1.12)};
    if(Object.hasOwn(keys,e.key)){e.preventDefault();if(e.key.startsWith('Arrow'))freeAngle();keys[e.key]()}
  };
  new ResizeObserver(queue).observe(viewport);
  async function blackboard(){
    await walkIn(0,'firefly');
    if(state.ink){state.ink=false;rebuild()}
    if(state.id==='firefly'&&walk===0&&!viewport.parentElement.hidden)board.begin();
  }
  return {open,stop,queue,go,state,walkIn,blackboard,setHour:light.change,live:()=>{if(artMode)showInteriorArt(false)}};
}

// studio-map1
function artwork(){
  // Axonometric forms use the same octagonal rings as the FIREFLY study.
  const path=(d,fill='none',stroke='none',w=1)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
  const poly=(a,f,c,w)=>path(`M${a.join('L')}Z`,f,c,w);
  const group=(s,x=0,y=0,k=1,cl='')=>`<g class="${cl}" transform="translate(${x} ${y}) scale(${k})">${s}</g>`;
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const use=(id,x,y,k=1)=>`<use href="#${id}" transform="translate(${x} ${y}) scale(${k})"/>`;
  const pine='#24483d',post='#66452c',oak='#c68c51',iron='#41605a',cream='#fff6d6';
  const ellipse=(x,y,rx,ry,fill,stroke='none',w=1,cl='')=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" class="${cl}"/>`;
  const box=(x,y,w,d,h,c,t,b)=>group(path(`M0 0l${w} ${w*.38}v${-h}l${-w} ${-w*.38}Z`,c)+path(`M${w} ${w*.38}l${d} ${-.43*d}v${-h}l${-d} ${.43*d}Z`,b)+path(`M0 ${-h}l${w} ${w*.38} ${d} ${-.43*d} ${-w} ${-.38*w}Z`,t),x,y);
  const cyl=(x,y,r,h,c,top)=>group(path(`M${-r} 0v${-h}h${2*r}v${h}q${-r} ${.8*r} ${-2*r} 0`,c)+ellipse(0,-h,r,r*.38,top,cream,1.8)+path(`M${r*.57} ${-h+.38*r}v${h-2}`,'none','#ffffff65',2),x,y);
  const tree=(x,y,k=1)=>group(ellipse(4,3,28,8,'#2e513324')+`<g class="sway">${path('M0 4V-49','none',post,5)}${repeat(3,i=>group(path('M-27 0 0-42 26 0 9-3 0 4-16-3Z',['#285441','#47755b','#70936a'][i])+path('M0-41 25 0 5-3Z','#174e3c77'),0,-10-i*18,1-i*.16))}</g>`,x,y,k);
  const bed=(x,y,k=1)=>group(box(-32,0,45,25,12,'#a96d3a','#72462b','#77502d')+path("M-32-12l45 17 25-11-45-17Z",'none','#dda763',3)+`<g class="sprigs">${repeat(8,i=>use('crop',-22+(i%4)*10+11*(i>>2),-13+(i%4)*4-5*(i>>2),1))}</g>`,x,y,k);
  const defs=`<defs>
  <radialGradient id="shine"><stop stop-color="#fffccb"/><stop offset=".46" stop-color="#ffcf63" stop-opacity=".76"/><stop offset="1" stop-color="#ee9e21" stop-opacity="0"/></radialGradient>
  <linearGradient id="pane" x2=".3" y2="1"><stop stop-color="#c4f2ed" stop-opacity=".88"/><stop offset=".55" stop-color="#fffadc" stop-opacity=".14"/><stop offset="1" stop-color="#78a9a7" stop-opacity=".33"/></linearGradient>
  <linearGradient id="steel"><stop stop-color="#506962"/><stop offset=".6" stop-color="#98aaa0"/><stop offset="1" stop-color="#3a524d"/></linearGradient>
  <g id="crop"><path d="M0 1Q-8 0-7-7Q-1-7 0 1Q0-6 8-7Q7 0 0 1" fill="#376644"/><path d="M0 1Q-5-8 0-12Q5-7 0 1" fill="#a5c946"/><path d="M0 1Q-6 1-5-3L0 0 5-3Q5 1 0 1" fill="#d9df75"/></g>
  </defs>`;
  // Project the cutaway as one timber shell. The occupied deck and the
  // lifted roof each have eight corners, connected by the outer wall posts.
  const oakLine=(pts,w=4)=>{
    const d='M'+pts.join('L');
    return path(d,'none','#673c23',w+2.8)+path(d,'none','#bc7b3c',w+1)+path(d,'none','#f0c389',w*.46);
  };
  const strip=(a,b,c,d,k=.4)=>poly([a,b,[b[0]+(c[0]-b[0])*k,b[1]+(c[1]-b[1])*k],[a[0]+(d[0]-a[0])*k,a[1]+(d[1]-a[1])*k]],'#ffffff51');
  const between=(a,b,t)=>[a[0]*(1-t)+b[0]*t,a[1]*(1-t)+b[1]*t];
  const oct=(x,y,rx,ry)=>[[x-rx,y-ry*.41],[x-rx*.41,y-ry],[x+rx*.41,y-ry],[x+rx,y-ry*.41],[x+rx,y+ry*.41],[x+rx*.41,y+ry],[x-rx*.41,y+ry],[x-rx,y+ry*.41]];
  const ring=a=>[...a,a[0]];
  const face=(a,b,i,j=(i+1)%8)=>[a[i],a[j],b[j],b[i]];
  const column=(x1,y1,x2,y2,w=5)=>oakLine([[x1,y1],[x2,y2]],w);
  // Two service rooms share the rear wall. The fish loop has a single
  // planted tray. The meal and garden stations are on the lawn.
  const slab=[[22,171],[108,116],[419,116],[505,171],[505,454],[416,552],[111,552],[22,454]];
  const lighting=`<defs>
    <linearGradient id="mapDeck" x2=".24" y2="1"><stop stop-color="#bea177"/><stop offset=".41" stop-color="#f4e4be"/><stop offset=".83" stop-color="#f9edcf"/><stop offset="1" stop-color="#ebd2a2"/></linearGradient>
    <linearGradient id="mapGlazing" x2=".7" y2="1"><stop stop-color="#455f57"/><stop offset=".34" stop-color="#79a99e"/><stop offset=".76" stop-color="#a2c9bd"/><stop offset="1" stop-color="#f6efc5"/></linearGradient>
    <linearGradient id="mapWater" x2="0" y2="1"><stop stop-color="#50cfdf"/><stop offset=".57" stop-color="#1198b1"/><stop offset="1" stop-color="#094461"/></linearGradient>
    <linearGradient id="mapAlgae" x2="0" y2="1"><stop stop-color="#adcd50"/><stop offset=".4" stop-color="#669d32"/><stop offset="1" stop-color="#2f642d"/></linearGradient>
    <linearGradient id="mapAmber" x2=".83" y2=".25"><stop stop-color="#946337"/><stop offset=".34" stop-color="#f1c779"/><stop offset=".68" stop-color="#c28c45"/><stop offset="1" stop-color="#81512c"/></linearGradient>
    <linearGradient id="mapDay" x2=".17" y2="1"><stop stop-color="#2f7779"/><stop offset="1" stop-color="#bcdac9"/></linearGradient>
    <linearGradient id="mapPV" x2="0" y2="1"><stop stop-color="#537e92"/><stop offset="1" stop-color="#143a55"/></linearGradient>
    <clipPath id="mapDeckCrop">${poly(slab,'white')}</clipPath>
  </defs>`;
  function deck(){
    const planks=repeat(17,i=>path('M20 '+(151+i*23)+'h500','none','#91643517',1.2));
    const rim=slab.map(([x,y])=>[x,y+9]);
    const glazing=slab.map(([x,y])=>[x,y-18]);
    const glass=[4,5,6].map(i=>{
      const parts=i===5?7:3;
      const [a,b,c,d]=face(slab,glazing,i);
      return repeat(parts,j=>{
        if(i===5&&j===3)return '';
        const q=[between(a,b,j/parts),between(a,b,(j+1)/parts),between(d,c,(j+1)/parts),between(d,c,j/parts)];
        return poly(q,'#6caaa970')+strip(...q,.27)+oakLine([q[0],q[3],q[2],q[1]],1.8);
      });
    }).join('');
    return poly(rim,'#9e754a',post,2)+
      `<path data-region="firefly" d="M${slab.join('L')}Z" fill="url(#mapDeck)"/>`+
      `<g clip-path="url(#mapDeckCrop)">${planks}</g>`+oakLine(ring(slab),4)+glass+
      [22,505].map(x=>column(x,109,x,454,6)).join('')+
      poly([[242,552],[285,552],[298,568],[229,568]],'#d9ae72',post,1.4)+
      repeat(3,i=>column(242-i*4,555+5*i,285+i*4,555+5*i,1.3));
  }
  function roof(){
    const eaves=oct(264,95,247,49),neck=oct(264,58,67,14),glass=oct(264,34,67,14),cap=oct(264,33,72,15);
    const peak=[264,7];
    const panes=(base,top,ids,colors)=>ids.map((i,j)=>{
      const [a,b,c,d]=face(base,top,i);
      return poly([a,b,c,d],colors[j%colors.length],pine,1)+
        poly([between(a,b,.23),between(a,b,.31),between(d,c,.39),between(d,c,.31)],'#fcfff632')+
        [1/3,2/3].map(t=>oakLine([between(a,b,t),between(d,c,t)],1.3)).join('')+
        oakLine([a,d,c,b],2.6);
    }).join('');
    const roofPlane=panes(eaves,neck,[0,1,2,3,4,5,6,7],['#97b8ae','#628883','#98b9b0','#88a89b','url(#mapGlazing)','url(#mapGlazing)','url(#mapGlazing)','#c2d3bc'])+
      oakLine(ring(eaves),4);
    const lantern=panes(neck,glass,[3,4,5,6,7],['#516e5e','#96c5b3','#f4e6bb','#a7c9b5','#65887d'])+
      oakLine(ring(neck),3)+oakLine(ring(glass),2)+
      repeat(8,i=>poly([cap[i],cap[(i+1)%8],peak],['#5d807c','#6b968e','#416760','#455d58','#56736b','#6a968e','#91b5a5','#6e9c91'][i],pine,1))+
      repeat(8,i=>oakLine([cap[i],peak],1.3))+oakLine(ring(cap),2.4);
    return {roofPlane,lantern};
  }
  const {roofPlane,lantern}=roof();
  const boundary=`<g class="firefly-boundary">${deck()}${roofPlane}
    <g class="wetEnclosure">
      <rect data-region="filter" x="38" y="159" width="264" height="177" rx="10" fill="#fff8e4" stroke="#956639" stroke-width="3.5"/>
      <path d="M55 159h36" stroke="#fff5d3" stroke-width="6"/>
      <path d="M56 159v-16l32 15" stroke="#785331" stroke-width="2.2" fill="none"/>
    </g>
    <g class="dryEnclosure">
      <rect data-region="dry" x="313" y="159" width="184" height="177" rx="10" fill="#e6ebdd" stroke="#69806d" stroke-width="3"/>
      <path d="M315 223V169Q315 161 323 161H487Q495 161 495 169V223Z" fill="#c2d9d0"/>
      <path d="M314 223H496" stroke="#8da295" stroke-width="2.5"/>
    </g>
  </g>`;
  const pv=[[40,115],[143,133],[190,73],[157,65]];
  const solar=group(poly(pv,'url(#mapPV)',post,4)+repeat(6,i=>path('M'+between(pv[0],pv[1],i/6)+'L'+between(pv[3],pv[2],i/6),'none','#c3e4ed',1.35))+
    repeat(5,i=>path('M'+between(pv[0],pv[3],i/5)+'L'+between(pv[1],pv[2],i/5),'none','#b9d9da',1.35))+oakLine(ring(pv),2.7),-105,-105);

  const compute=box(-69,1,85,48,50,oak,'#49756b',post)+repeat(3,i=>box(-61+24*i,3+9*i,20,4,43,'#254c4c','#67877c',pine)+repeat(5,j=>path(`M${-59+24*i} ${-33+9*i+j*7}l15 5`,'none','#8da998',2)+ellipse(-57+24*i,-32+9*i+j*7,1.4,1.4,'#ffcf56')))+path('M-76-49 12-15 71-40-18-74Z','#55776b',pine,2)+repeat(6,i=>path(`M${-70+i*15}-`+(47-i*5.8)+'l54-23','none','#96ada1',1.6));
  const thermal=box(-78,4,89,64,7,'#8f7760','#c8b68e','#a29980')+cyl(27,-13,8,60,'url(#steel)',pine)+cyl(-6,7,35,51,'#85503a','#434f4b')+cyl(-6,1,36,8,'url(#steel)','#344f4a')+cyl(-6,-1,34,42,'#a14f2c','#425753')+path('M-25 2v-19q18-14 38 0V2Z','#49392b',post,3)+path('M-16-2q-3-6 3-11l4 6 8-12 5 17Z','#f1b840')+cyl(46,15,17,24,'url(#steel)','#c2cbb9');
  const wood=tree(-37,5,.88)+tree(13,3,1)+tree(56,12,.79)+repeat(8,i=>box(-58+i%4*15,15+6*(i%4)-15*(i>>2),14,34,13,oak,'#e8bd86',post)+ellipse(-51+i%4*15,12+6*(i%4)-15*(i>>2),5,5,'#f0ce97',post,1.3));
  const fan=ellipse(0,0,20,20,iron,cream,1)+`<g class="fan">${repeat(5,i=>`<path transform="rotate(${i*72})" d="M0 1Q-18-16-3-17Q3-16 0 1" fill="#9bbab3"/>`)}</g>`+ellipse(0,0,4,4,cream);
  const cooler=box(-63,-3,101,26,43,'#7b9590','#bdc7b9',iron)+group(fan,-39,-18,.88)+group(fan,9,0,.88)+`<g class="coolAir">${repeat(3,i=>path(`M${i*17-25}-48q16-7 4-17t6-15`,'none','#5199a6',3))}</g>`;
  // Enlarge just the two outdoor rows, keeping the fish tray and light separate.
  const beds=repeat(6,i=>bed(-10+(i%3)*50-77*Math.floor(i/3),-32+(i%3)*19+31*Math.floor(i/3),1.1));
  const garden=group(ellipse(0,-7,146,77,'url(#shine)','none',0,'growLight'),0,0,.63)+group(beds,-24,-12,.84,'gardenBeds');
  const soil=box(-66,4,73,63,27,'#997245','#604a2f','#805635')+path('M-55-25 Q-5-80 62-24L7-3Z','#64422a')+repeat(3,i=>path(`M-67 ${-19+i*9}l73 28 66-28`,'none','#d3a76a',3))+repeat(5,i=>use('crop',-29+i*15,-27-i%2*11,.92));
  const table=repeat(2,i=>box(-75+34*i,-12+29*i,92,13,18,'#98623c','#deb17a','#72482a'))+box(-67,1,93,44,34,post,'#edcc8a','#9e7344')+repeat(4,i=>ellipse(-35+i*22,-38+i*8,11,5,cream,'#a68054',1.5)+ellipse(-35+i*22,-39+i*8,7,3,'#82a34a'))+use('crop',-4,-40,1.8);
  const person=(x,y,k,shirt,hair)=>group(ellipse(0,2,11,4,'#3a432930')+path('M-4 0l2-19h5L6 0','none','#294b41',4.8)+path('M-6-16Q-11-34 0-35Q10-34 7-16Z',shirt)+path('M-5-30l-6 11M5-29l6 9','none',shirt,4)+ellipse(0,-39,6.5,7,'#b98258')+path('M-6-36Q-10-49 2-47Q9-46 7-40L-4-41Z',hair),x,y,k);
  const food=person(16,-12,1.26,'#637a6e','#d7d2b5')+table+person(-61,22,1.3,'#b6643b','#e0d8b5')+person(63,23,1,'#d6a143','#4b3524');
  // A separate round home, with the planted dome and inset teal doors from the residential study.
  const home=ellipse(2,11,117,23,'#355b361e')+
    path('M-88-51L-88-5 Q0 37 88-5L88-51Z','#f3c995','#744e31',2)+
    path('M-88-51V-5Q-63 8-28 11V-40Z','#d59766')+
    path('M-88-9Q0 29 88-9V-2Q0 39-88-2Z','#825d41')+
    repeat(2,i=>group(path('M-18-31H18V-3H-18Z','#ffca68',post,3)+
      path('M-16-30H16V-5H-16Z','#fff3ad','none',0).replace('<path','<path class="hearthLight"')+
      path('M0-31V-3M-17-17H17M-21-3H21','none',post,2.4),i?53:-53,-2,.94))+
    path('M-20-31H20V16H-20Z','#176864',post,3)+path('M0-31V17M-19-8H19','none','#804d31',2)+
    repeat(2,i=>group(path('M-6-26H6V-13H-6Z','#ffe285',post,1.2)+ellipse(i?-6:6,1,1.8,1.8,cream),i?10:-10))+
    path('M-20 16H20L28 24H-27Z','#e0ae68',post,1.7)+
    path('M-97-48Q-92-99 0-103Q90-102 97-48 Q0-18-97-48Z','#8eb856','#325334',2.4)+
    path('M-96-48Q-91-96 0-102Q-47-92-56-39Z','#548646')+
    path('M-55-39Q-39-88 0-102Q-7-91 0-34Z','#669644')+
    path('M0-103Q31-99 63-39M0-103Q-47-95-64-40M0-103Q-3-78 0-34','none','#97cb66',2.5)+
    repeat(2,i=>group(path('M-15-4L2-11 16 4 0 11Z','#579291',post,1.8)+path('M-8-7L8 7M-7 3L10-3','none','#e6edc5',1.5),i?44:-42,-75,.93))+
    repeat(28,i=>ellipse((i*49%145)-71,-47-(i*73%17),1.7,1.5,i%3?'#c7d951':'#fff2b0'))+
    path('M-96-48Q0-19 96-48','none',post,5)+
    repeat(2,i=>group(cyl(0,6,8,11,'#b66b44','#755338')+use('crop',0,-6,1.5),i?34:-34,8))+
    group(tree(0,0,1),108,-4,.72)+group(tree(0,0,1),124,5,.5);
  const glint=(x,y,r,k)=>ellipse(x,y,r*.84,r*.22,'none','#e1fcf6',1.6,'wave').replace('class="wave"','class="wave" style="animation-delay:-'+k+'s"');
  const pearls=(x,y,n=5,range=14)=>repeat(n,j=>`<circle class="airPearl" cx="${x+(j*7%range)}" cy="${y-(j*13%15)}" r="${1.35+.56*(j%3)}" fill="#e7f9eb55" stroke="#f2fff6" stroke-width=".95" style="animation-delay:-${(j*19%27)*.1}s;animation-duration:${1.85+.2*(j%4)}s"/>`);
  const koi=(x,y,k,reverse=false,tail='#f09d29')=>group(`<g transform="scale(${reverse?-1:1} 1)"><g class="swimmer" style="animation-delay:-${reverse?1.5:.32}s">
    <path class="fin" d="M-7 0L-18-6Q-15 0-18 6Z" fill="${tail}" stroke="#803b1a" stroke-width=".9"/>
    <path d="M-12 0Q-4-8 5-5L13 0Q3 10-12 0Z" fill="${tail}" stroke="#763815" stroke-width=".8"/>
    <path d="M-6-1Q0-6 4-4L2-1Z" fill="#fff3c3"/><circle cx="7" cy="-1.5" r="1.6" fill="#352316"/>
    </g></g>`,x,y,k);
  const tank=(x,y,r,green=false)=>group(
    ellipse(1,3,r+2,12,'#29484525')+
    path('M'+(-r)+'-49V0Q0 23 '+r+' 0V-49Z',green?'url(#mapAlgae)':'url(#mapWater)',pine,2)+
    path('M'+(-r+8)+'-40V1M'+(r-7)+'-40V1','none','#ffffff4a',4)+
    (green?repeat(18,i=>group(path('M0 1Q-9-3-5-8Q-1-7 0 1Q-1-8 6-10Q8-2 0 1',i%3?'#205f24':'#a3c635'),-24+i*17%51,-27+(i*13%30),.55+(i%4)*.14)):koi(0,-25,1.06)+koi(-2,-7,.86,true,'#ffde8a'))+
    pearls(-r+6,-1,5,14)+pearls(8,-5,3,16)+
    ellipse(0,-49,r,11,green?'#a5ca52':'#49bccf',pine,3)+ellipse(0,-49,r-1.6,9.5,'none','#e6f4d5',2)+glint(0,-49,r,green?.25:1.1)+
    path('M'+(-r)+'-6Q0 15 '+r+'-6','none','#34625c',2),x,y);
  const miniTank=(x,y,r=15)=>group(cyl(0,0,r,33,'url(#steel)','#3eabb6')+glint(0,-33,r,.5),x,y);
  const tankLabel=(x,y,words)=>`<text class="tankName" x="${x}" y="${y}">${words}</text>`;
  const fish=group(tank(85,531,38)+tank(150,550,38)+tank(231,538,34,true)+
    miniTank(289,513,17)+miniTank(332,515,19)+miniTank(280,556,16)+
    bed(324,551,1.11)+path('M305 482l8-2M333 491v26M311 560h-28','none','#3d8e9c',4)+
    tankLabel(106,456,'Fish tanks')+tankLabel(235,456,'Algae tank'),-215,-546);
  const filterTank=(x,y)=>group(
    ellipse(0,1,33,12,'#674a3029')+
    path('M-31-63V0Q0 17 31 0V-63Z','url(#mapAmber)','#5c5243',2)+
    repeat(3,i=>path('M-30 '+(-54+22*i)+'q30 15 60 0','none',i===1?'#7e7063':'#8a8d76',3.5))+
    path('M-19-48V-5','none','#fff5cf6e',4)+
    ellipse(0,-63,31,10,'#bd8236','#604737',3)+ellipse(0,-63,29,8,'none','#ffebc3',2)+glint(0,-63,26,.8)+
    pearls(7,-5,5),x,y);
  const reeds=repeat(21,i=>group(
    path('M0 5Q-1-32-15-43M0 5Q0-27 12-43M0 3V-56','none',['#47763b','#7f9b2f','#4c8053'][i%3],3)+
    path('M0-55v9','none','#854926',5),-52+i%7*16,-15+i%7*2-7*(i>>2),.59+.15*(i%4)));
  const water=group(filterTank(92,313)+filterTank(294,313)+
    path('M121 277l25 15M243 292l22-15','none','#915218',5)+
    path('M125 283H256V317Q190 337 125 317Z','#859884','#4c624d',2.2)+
    path('M126 293Q194 310 255 293M126 312Q194 328 255 312','none','#c6cfb3',3)+
    ellipse(190,283,65,15,'#996329','#efcf87',3)+
    group(reeds,192,291,1)+pearls(146,305,5)+pearls(212,305,5),-194,-309);
  // The front steps open onto a garden path, clear of both water circuits.
  const footpath='M264 562C264 630 384 626 534 620Q696 608 884 619';
  const walk=path(footpath,'none','#d8c69d80',29)+path(footpath,'none','#f4e9ce',21)+
    ellipse(532,618,145,37,'#c6dbab7d')+ellipse(532,619,111,26,'#c5d89894')+
    [[45,569,1.23],[102,620,1.17],[46,622,.73],[223,628,.65],[155,636,.65],[1004,572,.68],[1036,593,.47],[1021,394,.55],[1048,383,.66]].map(q=>tree(...q)).join('')+
    repeat(34,i=>{
      const x=28+i*113%257,y=639+Math.sin(x*.031)*11+Math.cos(i*2.15)*21;
      return use('crop',x,y,.49+i%5*.14)+(i%3?'':ellipse(x+2,y-10,3,3,i%2?'#f3ba51':'#fffaf0'));
    });
  // The firefly turns with the heat destination, using the same seasonal motion.
  const valve=ellipse(0,0,27,27,cream,post,2)+ellipse(0,0,24.5,24.5,'#133f36','#eab452',1.5)+
    `<g class="valve fireflyMark" aria-hidden="true">
      <path d="M-1-10Q-3-16-9-18M1-10Q3-16 9-18" fill="none" stroke="#ffe3a2" stroke-width="2.1"/>
      <path d="M-4-5C-26-23-26-1-17 1Q-11 2-4-2M4-5C26-23 26-1 17 1Q11 2 4-2" fill="#fff5cd"/>
      <path d="M-5 0Q-22 3-16 11Q-10 16-5 3M5 0Q22 3 16 11Q10 16 5 3" fill="#9bddca"/>
      <ellipse cx="0" cy="-9.5" rx="3.7" ry="3.7" fill="#fff3c1"/>
      <path d="M-4.5 3Q-6-4 0-4Q6-4 4.5 3Z" fill="#f5a047"/>
      <ellipse cx="0" cy="12" rx="10" ry="10" fill="#ffcb33" opacity=".19"/>
      <path d="M-5.5 5H5.5Q8 15 0 20Q-8 15-5.5 5Z" fill="#ffdb45" stroke="#ffb72d" stroke-width="1.3"/>
      <ellipse cx="0" cy="11" rx="3.5" ry="4.6" fill="#fff9b2"/>
    </g>`;
  const ground=path('M35 388Q40 244 102 174T317 91Q476 43 655 113T962 103Q1070 178 1037 365T1045 591Q887 683 698 615T427 659Q193 666 56 588Z','#dee8d356')+repeat(4,i=>group(path('M-40 240C154 157 220 299 350 228S436 70 655 117 972 146 1150 77M-75 451Q222 578 333 463T629 440T1113 364M221 720Q498 583 773 664T1066 440','none','#c1cfb677',1.25),0,10*i))+[[1012,204,.71],[1042,226,.51],[818,118,.52]].map(q=>tree(...q)).join('')+walk;
  return {defs:defs+lighting,boundary,ground,solar,compute:group(compute,0,0,.92),thermal,wood,cooler,water,garden,soil:group(soil,0,0,.82),food,fish,home,valve,lodge:group(lantern,-264,-105)};
}

// studio-map2
function livingSystems(){
  const root=$('systems'),land=$('land'),art=artwork();
  const palette={
    power:['#a99126','#fff38b','Solar','3 15 8 22','1.55s'],
    heat:['#ca4129','#ffe09a','Heat','32 16','2.4s'],
    cooling:['#17786e','#91ead6','Coolant','15 17','2.1s'],
    clean:['#0088ad','#8df6ff','Fish water','13 6 5 24','1.8s'],
    used:['#af690d','#fff0b8','Nonfood water','14 18','2.7s'],
    soil:['#845038','#dfad73','Soil','6 10','3.6s'],
    food:['#4d7a36','#c9ea79','Food','18 30','3s'],
    care:['#688077','#fcfae3','Care','4 12','3.8s'],
    visit:['#16655b','#b6eee1','People','3 11','4s']
  };
  // Each badge owns a fixed, unobstructed caption lane.
  const nodes={
    lodge:[264,105,105,139,'FIREFLY','','Two blue fish tanks and a green algae tank sit under the timber lantern. A wall encloses the Living Water Filter. The computing cabinets have their own dry room beside the filter.','Water from the fish tanks passes through a small planting tray and returns to the tanks. The Living Water Filter has its own nonfood circuit.','Care and growing are staffed. Participation is always optional.','homestead',2],
    solar:[105,105,31,151,'Roof solar','South panels','The roof array could help power useful services at the homestead. A supply from outside the site may still be needed.','Daylight becomes electricity for equipment.','Size generation and backup for real loads.','heat',0],
    compute:[405,229,282,165,'Dry compute room','Isolated coolant','A dry service room at the rear of FIREFLY keeps computing equipment separate from growing water. The cabinets in the model are schematic.','Power enters. Cooling fluid carries heat to a dedicated exchanger and returns.','The service needs a purpose and dependable cooling.','heat',1],
    thermal:[773,155,31,180,'Biochar court','Heat interface · char','A future staffed unit could recover heat and retain char from suitable woody residues. It stays outside both buildings.','Selected wood enters. Heat, cooled char, ash and exhaust have different destinations.','Check demand, staffing, equipment and fire separation.','biochar',1],
    wood:[967,152,31,159,'Woodland','Covered storage','Habitat and soil needs guide what may leave the woods. A covered store holds selected dry material.','Suitable woody residues move to a separate service court.','A woodland plan and a named operator set the limits.','biochar',0],
    valve:[592,196,31,162,'Heat diverter','Isolated interfaces','The symbol represents a choice of heat destination. The computer loop, the building loop and the thermal court retain separate interfaces.','Compatible warmth can cross an exchanger without mixing liquids.','Check temperatures and demand and maintain independent cooling.','heat',4],
    cooler:[914,252,293,213,'Outdoor heat sink','Independent cooling','When FIREFLY cannot accept heat, a separate cooling route must still be available.','Surplus warmth leaves for outdoor air.','Check that the sink can operate without demand from a growing bed.','heat',3],
    water:[165,234,285,203,'Living Water Filter','','The Living Water Filter sits behind a partition inside FIREFLY. A steward uses the outside door on the north. Settling and buffering precede aerated roots, polishing, sampling and holding.','Managed solids leave separately. The dotted outlet marks an undecided future use.','No connection to food, fish or irrigation. Release depends on testing and site approval.','water',1],
    garden:[699,399,456,167,'Food garden','','Outdoor beds can bring food, seasonal rhythms and opportunities to learn close to home.','Suitable soil inputs support a harvest. Plant residues can go to compost.','The garden has its own water needs. The Living Water Filter and computer cooling lines stop short of the garden.','homestead',1],
    food:[537,614,666,186,'Shared table','','Outside FIREFLY, the shared table sits beside the garden path. A child passes the herbs. A neighbor packs a bowl of soup to take home.','Food from the growing beds and garden reaches the table. A second path leads to the earthen lodge.','Company is a choice. A neighbor can join the meal or enjoy lunch at home.','homestead',1],
    home:[879,601,666,192,'Earthen lodge','','Across the garden path, the little house has its own kitchen, living room, bedroom and bath. The person who lives here decides when to open the door.','Neighbors walk to the table or carry a meal home. A basket of produce can come straight from the garden.','Only people and food follow these paths. The home has its own domestic services to plan.','homestead',5],
    fish:[264,446,490,178,'Fish and food','','Inside FIREFLY, fish swim in two blue tanks beside a separate green algae tank. The fish loop passes through filters and a crop bed before returning to the fish.','Clean-loop water returns to the tank. Harvest and managed solids leave separately.','Species-specific care, oxygen, chemistry and daily checks matter.','fish',3],
    soil:[949,399,456,172,'Compost & soil','Condition + test','Suitable plant residues can enter compost. A separate trial could test conditioned char alongside a control plot.','Cooled, assessed char and plant material move toward a monitored soil trial.','Check the feedstock and monitor both plots. Solids from the Living Water Filter stay separate.','biochar',4]
  };
  const routes=[
    ['solar','compute','power','M133 131Q152 147 204 147H342Q365 147 370 182'],
    ['solar','lodge','power','M157 114Q170 131 198 131H218Q226 131 227 126'],
    ['compute','valve','cooling','M458 199Q517 160 568 188'],
    ['valve','compute','cooling','M570 209Q521 249 460 226'],
    ['wood','thermal','soil','M911 144Q870 179 841 146'],
    ['thermal','valve','heat','M724 146Q644 138 611 181'],
    ['valve','lodge','heat','M569 180Q547 130 491 108','cold'],
    ['lodge','valve','heat','M473 87Q566 95 588 169','cold'],
    ['valve','cooler','heat','M612 177C688 107 817 173 862 220','growing'],
    ['cooler','valve','cooling','M852 246C783 213 706 253 613 211','growing'],
    ['thermal','soil','soil','M766 169Q682 222 689 301Q696 339 765 339H899Q949 339 954 365'],
    ['soil','garden','soil','M899 379Q843 331 780 380'],
    ['garden','soil','soil','M776 411Q843 447 903 407'],
    ['garden','food','food','M625 402C556 424 579 517 555 557'],
    ['garden','home','food','M771 412C823 437 773 510 826 534'],
    ['food','home','food','M600 606C647 570 738 568 788 589'],
    ['home','food','visit','M799 612C733 661 650 653 605 626'],
    ['water','water','used','M61 179Q55 200 77 201'],
    ['water','water','used','M78 238C116 269 210 269 246 238'],
    ['water','water','used','M248 237Q281 241 281 274'],
    ['fish','fish','clean','M203 392Q209 378 249 378H305Q337 378 340 389'],
    ['fish','fish','clean','M323 449C298 474 164 472 142 436'],
    ['fish','food','food','M393 443C450 450 451 555 495 590'],
    ['food','fish','care','M473 614C338 642 319 595 185 545Q60 510 120 434']
  ];
  const inputNames={forest:'wood',wood:'wood',kiln:'thermal','wood-hx':'thermal',char:'thermal',compost:'soil',power:'solar',growing:'lodge',hx:'valve',care:'food',table:'food',roots:'water',settle:'water',polish:'water',hold:'water',outlet:'water','water-source':'water','water-air':'water','water-sludge':'water',feed:'fish',air:'fish',makeup:'fish',solids:'fish','fish-solids':'fish',biofilter:'fish','fish-bed':'fish',sump:'fish'};
  const stories={homestead:'Homestead',heat:'Heat',biochar:'Biochar',fish:'Fish',water:'Living Water Filter'};
  $('stories').innerHTML=Object.entries(stories).map(([id,label])=>`<button data-story="${id}">${label}</button>`).join('');
  $('key').innerHTML=Object.values(palette).map(([tone,,name])=>`<span><i style="--tone:${tone}"></i>${name}</span>`).join('');
  $('nodePicker').innerHTML='<option value="">Inspect a station</option>'+Object.entries(nodes).map(([id,n])=>`<option value="${id}">${n[4]}</option>`).join('');
  const compactPicker=matchMedia('(max-width:389px)');
  function sizePrompt(){$('nodePicker').options[0].text=compactPicker.matches?'Inspect':'Inspect a station'}
  sizePrompt();
  compactPicker.addEventListener('change',sizePrompt);
  const markers=Object.entries(palette).map(([k,[color]])=>`<marker id="end${k}" markerUnits="userSpaceOnUse" markerWidth="13" markerHeight="13" refX="9" refY="6" orient="auto"><path d="M0 0 12 6 0 12 3 6Z" fill="${color}"/></marker>`).join('');
  const tracks=routes.map(([from,to,kind,d],i)=>{
    const [color,beam,,dash,speed]=palette[kind];
    const basket=from==='food'&&to==='home'?`<g class="mealBasket" style="offset-path:path('${d}')"><path class="handle" d="M-7-4Q0-21 7-4"/><circle cx="-6" cy="-4" r="5" fill="#77a336"/><circle cx="5" cy="-4" r="5" fill="#c85926"/><path d="M-12-4H12L8 8H-8Z"/></g>`:'';
    return `<g id="route${i}" class="channel" data-from="${from}" data-to="${to}" data-flow="${kind}" style="--dash:${dash};--speed:${speed};--beam:${beam}"><path d="${d}" stroke="#fcfbee" stroke-width="10"/><path d="${d}" stroke="${color}" stroke-width="6" marker-end="url(#end${kind})"/><path d="${d}" class="runner"/>${basket}</g>`;
  }).join('');
  const shadows=['food','garden','thermal','home','soil','wood','cooler','compute'].map(k=>nodes[k]).map(([x,y,,w])=>`<ellipse fill="#38543f" opacity=".105" cx="${x+4}" cy="${y+13}" rx="${Math.min(110,w*.39)}" ry="18"/>`).join('');
  const stations=Object.entries(nodes).map(([id,[x,y,l,w,name,small]])=>{
    const scale=({fish:.93,water:.745,compute:.92,food:.83,home:.94})[id]||1;
    const sy=l+(id==='fish'?32:36);
    // Keep the heat station in the picker and inspection panel. Only the mark is drawn here.
    const label=id==='valve'?`<circle cx="${x}" cy="${y}" r="32" fill="transparent"/>`:`
      <rect class="badge" x="${x-w/2}" y="${l-17}" width="${w}" height="34" rx="10"/><text class="primary" x="${x}" y="${l+(id==='lodge'?8:6)}">${name}</text>
      <text x="${x}" y="${sy}" class="sub">${small}</text>`;
    return `<g id="node-${id}" class="station" data-node="${id}" tabindex="0" role="button" aria-pressed="false" aria-label="Inspect ${name}">
    ${id==='valve'?'':`<title>${small?name+' · '+small:name}</title>`}
    <g class="stationArt" transform="translate(${x} ${y}) scale(${scale})">${art[id]}</g>
    ${label}</g>`;
  }).join('');
  land.innerHTML=art.defs+(`<defs>${markers}</defs><g stroke-linejoin="round" stroke-linecap="round">${art.ground}${art.boundary}${shadows}${tracks}<path d="M281 274v40h-10" fill="none" stroke="#af690d" stroke-width="3" stroke-dasharray="4 7"/><rect x="273.5" y="266.5" width="15" height="15" fill="#af690d" stroke="#fff" stroke-width="3"/>${stations}</g>`).replaceAll("&","&amp;");
  land.setAttribute('aria-label','FIREFLY houses the fish and algae tanks, the enclosed Living Water Filter and a separate dry compute room. Outside, food goes to the shared table in the garden or to the earthen lodge. Select a station to trace its connections.');
  const detail=document.createElement('button');
  detail.id='livingDetailMap';detail.type='button';
  detail.setAttribute('aria-haspopup','dialog');detail.title='See the fish tanks, algae tank and Living Water Filter';
  detail.textContent='Inside FIREFLY ↗';
  $('nodePicker').after(detail);
  detail.onclick=()=>{
    const source=pin||story;
    const target=['fish','water'].includes(source)?source:'lodge';
    if(typeof window.openLivingDetail==='function')window.openLivingDetail(target);
    else if(!pin)inspect(target);
  };

  let story='homestead',season='cold',phase=0,t=0,pin='',hover='',active=false,frame=0,last=0;
  let animation=!motionQuery.matches,resumeStory=false;
  const rail=$('timeline'),length=11500;
  const current=()=>{const s=PHASES[story].steps[phase];return {...s,...s[season]}};
  // Local [x, y, radius X, radius Y] on the illustrated tanks and beds.
  const stages={
    fish:[
      ['Feed, air & water',[-130,-64,43,15],[-65,-45,43,15]],
      ['Solids removal',[74,-66,20,11]],
      ['Biofilter',[117,-64,22,12]],
      ['Plant bed + return sump',[109,-10,45,20],[65,-22,20,12]],
      ['Fish & plant harvest',[-130,-64,43,15],[-65,-45,43,15],[109,-10,45,20]],
      ['Return sump · checks',[65,-22,20,12]]
    ],
    water:[
      ['Selected water intake',[-141,-86,15,20]],
      ['Settle + equalize',[-102,-59,35,15]],
      ['Aerated roots',[-4,-41,62,38]],
      ['Polish + sample',[100,-59,35,15]],
      ['Hold for review',[100,-16,36,28]],
      ['Verify before release',[142,45,15,15]]
    ]

  };
  const cursors={};
  for(const k of Object.keys(stages)){
    const station=$('node-'+k);
    const cursor=document.createElementNS('http://www.w3.org/2000/svg','g');
    cursor.setAttribute('class','processCursor');cursor.setAttribute('aria-hidden','true');
    cursor.setAttribute('transform',station.querySelector('.stationArt').getAttribute('transform'));
    station.append(cursor);cursors[k]={cursor,label:station.querySelector('.sub'),index:-1};
  }
  function traceStage(id){
    for(const [key,item] of Object.entries(cursors)){
      const index=story===key&&(!id||id===key)?phase:-1;
      if(item.index===index)continue;
      item.index=index;
      const [name,...parts]=stages[key][index]||[nodes[key][5]];
      item.label.textContent=name;
      const [tone,spark]=palette[key==='fish'?'clean':'used'];
      item.cursor.innerHTML=parts.map(([cx,cy,rx,ry])=>{
        const ring='cx="'+cx+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'"';
        return `<ellipse ${ring} stroke="#fffdee" stroke-width="8"/><ellipse ${ring} stroke="${tone}" stroke-width="4.7"/><ellipse ${ring} stroke="${spark}" stroke-width="3.2" pathLength="100" class="glint"/>`;
      }).join('');
    }
  }
  function highlight(){
    const id=hover||pin;
    traceStage(id);
    const selected=new Set(id?[id]:current().nodes.map(n=>inputNames[n]||n));
    // A steward may visit both rooms. No food or garden station lights up
    // as a receiving process during the nonfood treatment sequence.
    if(!id&&story==='water')selected.delete('food');
    const thermal=['compute','thermal','valve','cooler','lodge'];
    if(!id && (story==='heat'&&phase>=2||story==='homestead'&&phase===2||story==='biochar'&&phase===2)){selected.add('valve');if(season==='growing'){selected.add('cooler');selected.add('garden')}else selected.add('lodge')}
    let trace=new Set(selected);
    routes.forEach(([a,b,kind,d,when],i)=>{
      const homeLink=a==='home'||b==='home';
      const off=when&&when!==season||homeLink&&!id&&story!=='homestead';
      const linked=selected.has(a)||selected.has(b);
      const chain=id&&thermal.includes(id)&&[a,b].includes('valve')&&(a===id||b===id||id==='valve'||['lodge','cooler'].includes(id)&&((id==='lodge')===(season==='cold'))||['compute','thermal'].includes(id)&&when);
      const show=id?linked||chain:story==='homestead'&&phase===0||selected.has(a)&&selected.has(b)||linked&&a===b||kind==='heat'&&(story==='heat'||story==='biochar'||story==='homestead'&&phase===2)||kind==='cooling'&&(story==='heat'||story==='homestead'&&phase===2);
      if(!off&&show&&id){trace.add(a);trace.add(b)}
      if(homeLink)$('route'+i).style.visibility=show&&!off?'visible':'hidden';
      const line=$('route'+i);line.classList.toggle('dim',!show);line.classList.toggle('sleep',!!off);
    });
    Object.keys(nodes).forEach(k=>{
      const elem=$('node-'+k);
      elem.classList.toggle('dim',id?!trace.has(k):story!=='homestead'&&!selected.has(k)&&!(thermal.includes(k)&&['heat','biochar'].includes(story))&&!(season==='growing'&&k==='garden'&&['heat','biochar'].includes(story)));
      elem.classList.toggle('on',selected.has(k));elem.setAttribute('aria-pressed',String(k===pin));
    });
  }
  function motion(){
    const moving=visible()&&!document.hidden&&animation;
    root.classList.toggle('still',!moving);
    const flows=moving?(active?'Pause story and flow animation':'Pause flow animation'):
      (resumeStory?'Resume story and flow animation':'Play flow animation');
    put('motion',moving?'Ⅱ':'▶');
    $('motion').title=flows;
    $('motion').setAttribute('aria-label',flows);
    const action=active?'Pause':t>=6000?'Replay':resumeStory?'Resume':'Play';
    put('play',(active?'Ⅱ':t>=6000?'↻':'▶')+'  '+action+' story');
    $('play').setAttribute('aria-label',action+' story');
  }
  const siteLocations={solar:'solar',compute:'compute',thermal:'biochar',water:'water',fish:'fish',lodge:'lodge',garden:'garden',home:'home'};
  $('locate3d').onclick=()=>{
    const app=RealLifePresentation,location=siteLocations[pin];
    if(!location)return;
    if(app.state.stop!==-1)app.visit(-1);
    if(location==='home'){
      app.route('lodges',false);app.lodges.walkIn(2,'home');
    }else if(['fish','water','compute','lodge'].includes(location)){
      app.route('lodges',false);app.lodges.walkIn(({fish:1,water:4,compute:5,lodge:0})[location],'firefly');
    }else app.locate(location);
  };
  function paint(){
    $('locate3d').hidden=!siteLocations[pin];
    $('seeTable').hidden=pin!=='food';
    root.dataset.season=season;root.dataset.story=story;
    pressed('button[data-season]','season',season);pressed('button[data-story]','story',story);
    $('console').classList.toggle('pinned',!!pin);
    $('return').hidden=!pin;$('stationJump').hidden=!pin;$('nodePicker').value=pin;
    const s=current(), n=nodes[pin];
    put('storyTag',n?'Station · '+stories[n[9]]:stories[story]+'  /  Phase '+(phase+1)+' of 6');
    put('phaseTitle',n?n[4]:s.title);put('narrative',n?n[6]:s.body);
    let movement=n?n[7]:s.moves;
    if(n&&['valve','lodge','thermal','compute'].includes(pin))movement=season==='cold'?'Separate exchangers could deliver useful warmth to FIREFLY.':'Excess heat from active equipment goes to the outdoor sink. Wood processing may stay idle.';
    put('moves',movement);put('basis',n?n[8]:s.stays);
    $('prevPhase').disabled=phase===0;$('nextPhase').disabled=phase===5;
    rail.value=Math.round(t);rail.setAttribute('aria-valuetext',`Phase ${phase+1} of 6, ${s.short}`);
    pressed('[data-phase]','phase',String(phase));
    highlight();motion();fitCopy();
  }
  function fitCopy(){
    const box=$('console'),copy=$('script');
    box.classList.remove('compact','dense');
    if(innerWidth>980&&copy.scrollHeight>copy.clientHeight+2)box.classList.add('compact');
    if(innerWidth>980&&copy.scrollHeight>copy.clientHeight+2)box.classList.add('dense');
  }
  function visible(){return !root.hidden}
  function pause(freeze=true){
    cancelAnimationFrame(frame);
    // A pause from either control remembers whether the story was advancing.
    // Inspecting a station or choosing a new story ends that association.
    resumeStory=freeze&&t<6000&&(active||resumeStory);
    active=false;
    if(freeze)animation=false;
    motion();
  }
  function resetMotion(){
    root.removeAttribute('data-motion-ok');
    animation=false;
    pause(false);
  }
  function resume(){
    animation=!motionQuery.matches||root.hasAttribute('data-motion-ok');
    paint();
  }
  function tick(now){
    if(!active)return;
    t=Math.min(6000,t+clamp(now-last,0,100)*1000/length);last=now;
    const idx=Math.min(5,Math.floor(t/1000));rail.value=Math.round(t);
    if(phase!==idx){phase=idx;paint();centerStation()}
    if(t===6000){pause();return}
    frame=requestAnimationFrame(tick);
  }
  function play(){
    if(active||!visible()||document.hidden)return;
    if(motionQuery.matches&&!root.hasAttribute('data-motion-ok'))return;
    if(t>=6000)jump(0);
    resumeStory=false;
    active=animation=true;
    last=performance.now();motion();frame=requestAnimationFrame(tick);
  }
  function jump(i){pin=hover='';phase=Math.max(0,Math.min(5,i));t=phase*1000;paint();centerStation()}
  function choose(k,idx=0,auto=false){
    pause(false);story=k;
    $('phaseButtons').innerHTML=PHASES[k].steps.map((s,i)=>`<button title="${s.short}" aria-label="Phase ${i+1}, ${s.short}" data-phase="${i}">${i+1}</button>`).join('');
    jump(idx);if(auto&&!motionQuery.matches)play();
  }
  function inspect(id){
    pause(false);pin=id===pin?'':id;hover='';paint();centerStation();
  }
  function setSeason(k){
    if(k===season)return;
    season=k;hover='';pin='';pause(false);
    if(['heat','biochar','homestead'].includes(story))jump(2);else jump(phase);
    $('node-cooler').querySelector('.sub').textContent=season==='cold'?'Standby':'Excess heat to air';
  }
  $('stories').onclick=e=>{const b=e.target.closest('[data-story]');if(b&&b!==root)choose(b.dataset.story)};
  root.querySelector('.seasons').onclick=e=>{const b=e.target.closest('button');if(b)setSeason(b.dataset.season)};
  $('phaseButtons').onclick=e=>{if(e.target.dataset.phase!==undefined)jump(+e.target.dataset.phase)};
  $('nextPhase').onclick=()=>jump(phase+1);$('prevPhase').onclick=()=>jump(phase-1);
  function startFromTap(withStory){
    if(motionQuery.matches)root.setAttribute('data-motion-ok','');
    if(withStory)play();
    else resume();
  }
  $('play').onclick=()=>active?pause():startFromTap(true);
  $('motion').onclick=()=>root.classList.contains('still')?startFromTap(resumeStory):pause();
  $('stationJump').onclick=()=>{const n=nodes[pin];if(n)choose(n[9],n[10],false)};
  $('return').onclick=()=>{const last=pin;inspect('');if(last)$('node-'+last).focus({preventScroll:true})};
  rail.oninput=()=>{pause(false);pin=hover='';t=+rail.value;phase=Math.min(5,Math.floor(t/1000));paint();centerStation()};
  $('nodePicker').onchange=e=>inspect(e.target.value);
  function centerStation(){
    if(!$('atlas').classList.contains('enlarged')||!visible())return;
    const id=pin||(story==='homestead'&&phase===5?'home':story==='homestead'&&phase===1?'food':'')||({water:'water',fish:'fish',heat:'valve',biochar:'thermal',homestead:'lodge'})[story];
    const box=$('scrollMap'),r=box.getBoundingClientRect(),station=(id==='lodge'?$('node-lodge').querySelector('.stationArt'):$('node-'+id)).getBoundingClientRect();
    box.scrollLeft+=station.left+station.width/2-r.left-r.width/2;
    box.scrollTop+=station.top+station.height/2-r.top-r.height/2;
  }
  $('zoomMap').onclick=()=>{
    const bigger=$('atlas').classList.toggle('enlarged');$('zoomMap').setAttribute('aria-pressed',bigger);
    put('zoomMap',bigger?'⊖':'⊕');$('zoomMap').setAttribute('aria-label',bigger?'Fit diagram':'Enlarge diagram');
    centerStation();
  };
  land.querySelectorAll('[data-node]').forEach(n=>{
    const k=n.dataset.node;n.onclick=()=>inspect(k);
    n.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();inspect(k)}};
    n.onpointerenter=e=>{if(e.pointerType!=='touch'){hover=k;highlight()}};
    n.onpointerleave=n.onblur=()=>{hover='';highlight()};
    n.onfocus=()=>{if(n.matches(':focus-visible')){hover=k;highlight()}};
  });
  land.onclick=e=>{if(pin&&!e.target.closest('[data-node]'))inspect('')};
  $('sources').onclick=()=>{
    pause(false);modal('Evidence and limits',$('citations').innerHTML+'<details><summary>Full study source register · 25 references</summary><ol id="register"></ol></details>');
    for(const [code,description,url] of LAB.sources){
      const li=document.createElement('li'),urls=url.split('|').map(u=>u.trim()).filter(Boolean);
      if(urls.length>1)li.textContent=code+' · '+description+' ';
      for(const [i,href] of urls.entries()){
        const link=document.createElement('a');
        link.href=href;link.textContent=urls.length===1?code+' · '+description:'Publication '+href.split('/').pop();
        link.target='_blank';link.rel='noopener noreferrer';
        if(i)li.append(' · ');
        li.append(link);
      }
      $('register').append(li);
    }
    $('balances').innerHTML=Object.values(PHASES).map(s=>`<details><summary>${s.name} · inputs and outputs</summary><p><b>Comes in</b> · ${s.inputs.join(' · ')}</p><p><b>Leaves</b> · ${s.outputs.join(' · ')}</p></details>`).join('')+DATA.livingSystems.topics.map(s=>`<details><summary>${s.title}</summary><p>${s.body}</p></details>`).join('');
  };
  window.addEventListener('resize',fitCopy);
  choose('homestead');
  return {choose,inspect,pause,play,jump,setSeason,paint,resetMotion,resume,closePin:()=>{if(pin){inspect('');return true}return false},state:()=>({story,phase,season,t,pin,active})};
}

const LAB=JSON.parse($('studies').textContent);
const observations=[];
function openStudy(id){
  RealLifePresentation.lodges.stop();
  RealLifePresentation.systems.pause(false);
  if(id==='plan'||id==='home')showPlan(0,id==='home'?'home':'firefly');
  if(id==='heat')showHeat();
  if(id==='log')showLog();
  if(id==='compare')compareBuildings();
}
document.addEventListener('click',e=>{
  const control=e.target.closest('[data-lab]');
  if(control)openStudy(control.dataset.lab);
});

function showPlan(initial=0,id='firefly'){
  const home=id==='home',bands=LAB.eyes[id],scale=home?70:60;
  const rooms=home?[[-.87,-5.28,.87,.58],[-4.2,-2.92,-.96,.5],[1,-2.92,4.2,.5],[-3.6,.78,1.1,3.82],[1.2,.78,4.04,3.28]]:
    [[-.8,-6.26,.8,2.6],[-5.55,-3.62,-1.09,1.97],[-3.02,-.47,-1.31,.7],[1.18,-1.5,4.9,1.94],[-3.5,2.75,.25,5.32],[.65,2.75,3.4,5.35]];
  const overlays=bands.map((b,i)=>{
    const [x,y,X,Y]=rooms[i];
    return `<rect data-zone="${i}" tabindex="0" role="button" aria-label="${b[4]}" x="${450+scale*x}" y="${500-scale*Y}" width="${scale*(X-x)}" height="${scale*(Y-y)}" rx="6"/>`;
  }).join('');
  const svg=LAB.plans[id].replace('<svg ','<svg class="draft" ').replace('</svg>',overlays+'</svg>');
  const homeStudy=home?DATA.gallery.items.find(it=>it.asset==='homeRoof'):null;
  const illustration=home?`
    <div class="seg roomModes" role="group" aria-label="Lodge views">
      <button data-layout="plan" aria-pressed="true">Floor plan</button>
      <button data-layout="roof" aria-pressed="false">Roof lifted</button>
    </div>
    <div id="lodgeRoof" hidden>
      <div class="roofPicture"><img src="${IMAGES.homeRoof}" width="1586" height="992" alt="${homeStudy.alt}">
      ${[[50,79],[38,56],[62,53],[44,27],[61,28]].map(([x,y],i)=>
        `<button data-spot="${i}" aria-label="${i+1}. ${bands[i][4]}" style="left:${x}%;top:${y}%">${i+1}</button>`).join('')}</div>
      <p class="fine">Layered earth study · Select a number to visit that room.</p>
    </div>`:'';
  modal(DESIGN.DESIGNS[id].name+' · Floor plan',`<div class="labGrid"><div>${illustration}<div id="planSheet">${svg}</div></div><div>
    <div class="eyebrow">Choose an interior view</div>
    <div class="line pick">${bands.map((b,i)=>`<button data-room="${i}">${i+1} · ${b[4]}</button>`).join('')}</div>
    <div aria-live="polite"><h3 id="zoneTitle"></h3><p id="zoneBody"></p><p id="question"></p></div>
    <button class="gold" id="goInside">See this viewpoint →</button>
    <p class="fine">${DATA.concepts[id].footprint}. Highlighted viewing zones are approximate. Access, working clearances and structure require physical trials and design review.</p></div></div>`,true);
  if(home)all('[data-layout]').forEach(button=>button.onclick=()=>{
    const view=button.dataset.layout;
    $('lodgeRoof').hidden=view!=='roof';$('planSheet').hidden=view!=='plan';
    pressed('[data-layout]','layout',view);
  });
  const set=i=>{
    pressed('[data-spot]','spot',String(i));
    pressed('[data-zone]','zone',String(i));pressed('[data-room]','room',String(i));
    const [,,,,title,body]=bands[i];put('zoneTitle',title);put('zoneBody',home&&i===0?'The oak floor leads from the garden entrance to the bedroom door, between the sitting area and kitchen.':body);put('question',LAB.questions[id][i]);
    $('goInside').onclick=async()=>{
      $('dialog').close();const app=RealLifePresentation;
      if(app.state.stop!==-1)app.visit(-1);app.route('lodges',false);await app.lodges.walkIn(i,id);
    };
  };
  all('[data-zone],[data-room],[data-spot]').forEach(el=>{
    el.onclick=()=>set(+(el.dataset.zone??el.dataset.room??el.dataset.spot));
    if(el.dataset.zone)el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();el.onclick()}};
  });
  if(!home){
    // Bring the illustrated plan captions above the highlights. The existing
    // focusable zones and room list provide the keyboard equivalents.
    const plan=document.querySelector('#dialog svg.draft');
    const labels={'Staff entry':4,'Living Water Filter':4,'Dry room':5,'Shared table':3,'Fish tanks':1,
      'Seedlings':2,'Algae tank':1,'Planting bed':2,'Main entry':0};
    // Place clickable captions above the viewing zones and their shared SVG background.
    plan.querySelectorAll('g[transform] > rect[rx="9"]').forEach(rect=>{
      const group=rect.parentNode, title=group.querySelector('text')?.textContent.trim();
      if(!Object.hasOwn(labels,title))return;
      plan.append(group);group.dataset.planView=labels[title];group.style.cursor='pointer';
      group.onclick=()=>set(labels[title]);
    });
  }
  if(home && homeFinish==='cordwood'){
    // Select the cordwood wall and legend in the shared plan without duplicating the artwork.
    document.querySelector('#planSheet image').setAttribute('href', IMAGES.homePlan+'#cordwood');
  }
  set(initial);
}

function showHeat(){
  const f=LAB.inputs.greenhouse_heat_loss;
  const sliders=[
    ['ambient','Outdoor temperature',-30,8,1,-15,'°C'],
    ['load','Sustained computing load',0,24,.5,3,'kW'],
    ['capture','Assumed capture',0,100,1,80,'%'],
    ['overlap','Hours of simultaneous demand',0,24,1,24,'h']
  ];
  modal('Where could the heat go?',`<p><strong>Solar Longhouse · 600 ft² rectangular growing area only.</strong> This is a cold-weather thought experiment. FIREFLY needs its own envelope study.</p>
  <div class="labGrid">
    <div class="sliders"><div class="eyebrow">Adjust the assumptions</div>
    ${sliders.map(([id,name,min,max,step,v])=>`<label for="${id}">${name}<output id="${id}Val" for="${id}"></output></label><input type="range" id="${id}" value="${v}" step="${step}" min="${min}" max="${max}">`).join('')}
    <div class="line pick"><button data-case="0">Reset</button><button data-case="1">Colder night</button><button data-case="2">High load</button><button data-case="3">No overlap</button></div></div>
    <section class="result"><div class="eyebrow">Illustrative balance · indoors at 8°C</div><h2 id="kW"></h2><p>Estimated heat demand at the selected outdoor temperature, while heating.</p>
    <div class="meterTitle">Demand during the selected hours</div><div class="meter"><i id="hit"></i></div><p id="match"></p>
    <div class="meterTitle">Potentially recoverable heat over 24 hours</div><div class="meter amber"><i id="recover"></i></div><p id="reject"></p>
    <strong id="draw" aria-live="polite"></strong></section>
  </div><details><summary>Calculation, limits and exclusions</summary>
  <p>From the project’s heat balance, the assumed coefficient is 135 × 3.3 + 25 × 0.35 + 0.33 × 0.7 × 200 = 500.45 W/K. The load combines that coefficient times the indoor to outdoor difference with a 1.2 kW allowance. The matching hours control is a separate scenario assumption.</p>
  <p>Potentially useful heat is capped at the smaller of capture and simultaneous load, multiplied by the hours they coincide. The remainder of potential capture needs another destination. Equipment cooling must operate independently. Actual temperature and exchanger performance may limit recovery further.</p>
  <p>Excluded from this balance</p><ul>${f.exclusions.map(x=>`<li>${x}</li>`).join('')}</ul>
  <p>The 24 kW case tests sensitivity. It is not an installed workload. This does not establish equipment sizing, autonomy, energy savings or actual performance.</p></details>
  <div class="line"><button class="text" data-lab="compare">Compare buildings →</button><button class="text" data-lab="log">Plan a physical trial →</button></div>`,true);
  function calculate(){
    const [out,p,c,h]=sliders.map(([id,,,,,u])=>{const n=+$(id).value;put(id+'Val',n+' '+u);return n});
    const {demand,matched,possible,need,excess}=heatBalance(out,p,c,h);
    const fmt=v=>v.toFixed(1)+' kWh';
    put('kW',demand.toFixed(2)+' kW');
    $('hit').style.width=(need?100*matched/need:0)+'%';
    $('recover').style.width=(possible?100*matched/possible:0)+'%';
    put('match',h?fmt(matched)+' potentially matched · '+fmt(need-matched)+' still needed.':'No demand overlaps the computing load.');
    put('reject',fmt(possible)+' available · '+fmt(excess)+' without a matched use.');
    put('draw',fmt(p*24)+' of electricity per day for computing alone.');
  }
  all('[data-case]').forEach(btn=>btn.onclick=()=>{
    const settings=[[-15,3,80,24],[-25,3,80,24],[-15,24,80,24],[-15,3,80,0]][btn.dataset.case];
    sliders.forEach(([id],i)=>$(id).value=settings[i]);calculate();
  });
  sliders.forEach(([id])=>$(id).oninput=calculate);calculate();
}

function showLog(){
  const steps=LAB.stages;
  const labels={measurement:'Measurement',value:'Value',unit:'Unit',instrument:'Instrument',uncertainty:'Uncertainty',condition:'Conditions',operator:'Observer',note:'Notes'};
  modal('Field log · from first test to replication',`
  <div class="line pick">${steps.map(([name],i)=>`<button data-trial="${i}">${name.trim().replace(':',' ·')}</button>`).join('')}</div>
  <div class="labGrid record">
  <div><h3 id="trialName"></h3><p id="trialScope"></p><b>Evidence before expanding</b><p id="trialEvidence"></p>
  <details open><summary>Three questions for the next visit</summary>
  <p>1. Do the inputs, losses and useful outputs balance?</p>
  <p>2. Who can reach, maintain and replace each part? How long did it take?</p>
  <p>3. Which claims can the observations support? What remains unknown?</p></details>
  <p class="fine">Project stages P0–P5 describe a proposed test sequence. No trials are marked complete. Water House’s 0.30 m³/day greywater case is a controlled test load, without a capacity or reuse claim.</p></div>
  <div><form id="recordForm"><div class="recordFields">${Object.entries(labels).map(([key,label])=>`<label>${label}<input name="${key}" type="text" maxlength="${key==='note'?600:120}" ${['measurement','value'].includes(key)?'required':''}></label>`).join('')}</div>
  <div class="line"><button class="gold">Add observation</button><button id="csv" type="button">Export CSV</button></div></form>
  <p class="fine">Only enter actual observations. Entries stay in this tab until it reloads or closes. Export to keep a copy. Avoid personal or health details.</p>
  <div id="rowCount" role="status"></div><div id="records"></div></div>
  </div>`,true);
  let current=0;
  const set=i=>{
    current=i;pressed('[data-trial]','trial',String(i));
    const [title,work,gate]=steps[i];put('trialName',title.trim().replace(':',' ·'));put('trialScope',work);put('trialEvidence',gate);
  };
  const sync=()=>{
    put('rowCount',`${observations.length} observations · ${observations.filter(r=>r.stage===steps[current][0].trim()).length} in this stage`);
    $('records').replaceChildren();
    for(const row of observations.slice().reverse()){
      const p=document.createElement('p');p.textContent=[row.stage.split(':')[0],row.measurement,row.value+' '+row.unit,row.note].filter(Boolean).join(' · ');$('records').append(p);
    }
  };
  all('[data-trial]').forEach(b=>b.onclick=()=>{set(+b.dataset.trial);sync()});
  $('recordForm').onsubmit=e=>{
    e.preventDefault();
    const form=e.target,values=Object.fromEntries(new FormData(form));
    if(!values.measurement.trim()||!values.value.trim()){put('rowCount','Enter a measurement and value.');return}
    observations.push({timestamp:new Date().toISOString(),stage:steps[current][0].trim(),...values});form.reset();sync();
  };
  $('csv').onclick=()=>{
    const escape=v=>{
      let s=String(v??'');
      if(/^\s*[=+@-]/.test(s)&&!/^[-+]?\d+(?:\.\d+)?$/.test(s.trim()))s="'"+s;
      return '"'+s.replaceAll('"','""')+'"';
    };
    const csv=[LAB.fields.join(','),...observations.map(row=>LAB.fields.map(k=>escape(row[k])).join(','))].join('\r\n')+'\r\n';
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    a.download='Homestead_Field_Log.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  };
  set(0);sync();
}

function compareBuildings(){
  const names=Object.keys(DATA.concepts), cache=compareBuildings.cache??={};
  const engine=cache.engine??=sceneEngine();
  const models=cache.models??={};
  const controls=(id,idx)=>`<div><select id="${id}" aria-label="Choose ${idx?'second':'first'} building">${names.map((key,i)=>`<option value="${key}" ${i===idx?'selected':''}>${DATA.concepts[key].name}</option>`).join('')}</select><div id="${id}View" class="comparison"></div><h4 id="${id}Size"></h4><p id="${id}Note"></p><button class="text" id="${id}Open">Open in 3D →</button></div>`;
  modal('Compare at the same scale',`<div class="line pick"><button id="pairCut" aria-pressed="false">Open both roofs</button><button id="pairPlan" aria-pressed="false">Plan view</button><label for="azimuth">Rotate together</label><input id="azimuth" type="range" min="-180" max="180" value="-58" step="2"></div>
    <div class="labGrid compare">${controls('first',0)}${controls('second',1)}</div>
    <p id="compareNote" class="fine">Preparing the two source models…</p>
    <details><summary>How the studies relate</summary><p>The earthen home is a separate residence beside FIREFLY, the preferred common building. The original Longhouse is the practical baseline. Courtyard Commons explores a campus of three pavilions. Water House extends the Longhouse with a separate nonfood wing. Outdoor space is additional.</p>
    <p>The comparison uses a shared orthographic scale. Transparent panels, removable layers and camera settings are visual aids. The views do not establish a surveyed layout, occupancy, cost or engineering feasibility.</p></details>`,true);
  let cut=false,plan=false,ticket=0,drawers=[],meshes=[],raf=0;
  const sides=['first','second'];
  for(const id of sides){
    if(!cache[id]){
      const c=document.createElement('canvas');c.width=900;c.height=588;
      let renderer;
      try{renderer=engine.gpu(c)||engine.software(c)}catch{renderer=null}
      cache[id]={c,renderer};
    }
    const {c,renderer}=cache[id];drawers.push(renderer);$(id+'View').append(c);
    $(id+'Open').onclick=()=>{const key=$(id).value;$('dialog').close();if(RealLifePresentation.state.stop!==-1)RealLifePresentation.visit(-1);RealLifePresentation.route('lodges',false);RealLifePresentation.lodges.open(key,cut?3:0)};
  }
  function draw(){
    raf=0;if(!$('azimuth')||meshes.length<2)return;
    const a=+$('azimuth').value;
    const cams=meshes.map(m=>engine.project(m.cloud,a,plan?90:31,1,900,588));
    const common=Math.min(cams[0].k,cams[1].k);
    cams.forEach((c,j)=>{
      const ratio=common/c.k;c.k=common;c.x=450+(c.x-450)*ratio;c.y=294+(c.y-294)*ratio;
      c.hour=solarStudy.hour;drawers[j](meshes[j],c,false,skyAt(c.hour).night);
    });
  }
  async function refresh(){
    const myTurn=++ticket;
    const pair=$('firstView').closest('.compare');
    const done=loadingMark(pair,'Comparing models…');
    try{
      const keys=sides.map(id=>$(id).value);
      const modelsHere=await Promise.all(keys.map(key=>models[key]??=engine.readModel(key)));
      if(myTurn!==ticket||!pair.isConnected)return;
      meshes=modelsHere.map(m=>engine.surfaces(m,{roof:!cut,walls:true,growing:true,equipment:true,shell:true,north:true,ground:false}));
      sides.forEach((id,i)=>{
        const c=DATA.concepts[keys[i]];put(id+'Size',c.footprint);put(id+'Note',DESIGN.DESIGNS[keys[i]].fact);cache[id].c.setAttribute('aria-label',c.name+' model');
      });
      draw();
      const size={home:LAB.area.home,firefly:LAB.area.firefly,hearth:840,courtyard:1000,water:1140};
      const delta=Math.abs(size[keys[0]]-size[keys[1]]);
      put('compareNote',keys[0]===keys[1]?'Choose a different second lodge to compare.':`About ${Math.round(delta).toLocaleString()} ft² difference in enclosed gross floor area. Compare the usable space and service access as the roofs open.`);
    }catch{
      if(myTurn===ticket&&pair.isConnected)put('compareNote','Comparison rendering is unavailable. The Gallery contains matching cutaway views.');
    }finally{done()}
  }
  $('first').onchange=$('second').onchange=refresh;
  $('pairCut').onclick=()=>{cut=!cut;$('pairCut').setAttribute('aria-pressed',cut);put('pairCut',cut?'Close both roofs':'Open both roofs');refresh()};
  $('pairPlan').onclick=()=>{plan=!plan;$('pairPlan').setAttribute('aria-pressed',plan);put('pairPlan',plan?'Angled view':'Plan view');draw()};
  $('azimuth').oninput=()=>{if(!raf)raf=requestAnimationFrame(draw)};refresh();
}

function heatBalance(out,p,c,h){
  const demand=.50045*(8-out)+1.2,possible=p*c/100*24,matched=Math.min(demand,p*c/100)*h;
  return {demand,matched,possible,need:demand*h,excess:possible-matched};
}
const RealLifePresentation = start();
openingReady();

// The room is a design impression. The roof-open illustration follows the current plan.
// Image-relative positions keep the callouts, aeration and pipe highlights on their vessels.
(()=>{
  const places={
    lodge:{name:'All of FIREFLY',eye:0,head:'One timber lantern',
      room:'Look past the seedlings to the fish tanks, the roots of the Living Water Filter and a green algae column. This study brings all three into view. Lift the roof to see their positions.',
      cutaway:'Two fish tanks, a green algae tank and the Living Water Filter all sit inside FIREFLY. The aisle between the growing beds leads out to the shared table in the garden.'},
    fish:{name:'Fish and food',eye:1,head:'Two fish tanks',
      room:'Look left past the trays of seedlings. Both tanks belong to the food circuit. The fish water passes through its own filters on the way to the planting bed and back.',
      cutaway:'Follow the blue pipes along the west wall. The fish tanks share a loop with a planting bed. No pipe connects them to the green algae tank or to the Living Water Filter.'},
    algae:{name:'Algae tank',eye:1,head:'A green column of water',
      room:'Light passes through a closed column beside the writing desk in this room study. The plan groups it with the tanks along the west wall. Switch to the roof view to find it.',
      cutaway:'The smaller green vessel sits just south of the two fish tanks. It holds a separate algae culture. A steward can check it without opening the fish circuit.'},
    water:{name:'Living Water Filter',eye:4,head:'Reeds, roots and water',
      room:'Look through the glass below the reeds. The room study brings the planted bed forward so you can see its roots. In the plan, a partition encloses this nonfood filter.',
      cutaway:'Behind the north partition, a settling tank and a holding tank sit beside the planted bed. Water stays on this side for sampling. A steward enters from the north without crossing the food beds.'}
  };
  // Each stop uses the same image and description as its Gallery entry.
  const details={
    lodge:['waterAisle','Beside the seedlings'],
    fish:['fishLight','The two blue fish tanks'],
    algae:['algaeLight','The separate green algae tank'],
    water:['filterLight','The Living Water Filter']
  };
  const views={
    room:{asset:'conceptHall',title:'Room study',note:'The filter is brought forward to show the roots.',size:[1672,941],
      // anchor and label center in percent of image
      pins:{fish:[15,59,14.8,32],water:[51,71,49.6,21],algae:[76.2,56,84,31]},
      air:[[305,652,104,18],[371,560,78,10],[1272,644,162,26],[894,688,32,77]],
      rings:[[927,672,62,9],[258,543,49,4],[347,487,32,3],[1273,477,25,3]]},
    cutaway:{asset:'waterRoof',title:'Roof lifted',note:'The water systems are indoors. The shared table is outside in the garden.',size:[1585,992],
      pins:{fish:[34.7,42,15,35],water:[49.3,26,65,14],algae:[31.8,57.3,15,65]},
      air:[[690,243,30,22],[675,285,24,16],[504,589,33,12]],
      rings:[[558,373,43,31],[546,477,38,30],[506,567,24,16],[688,221,21,15],[677,274,18,13],[784,266,16,11]]}
  };
  const hues={fish:'#8eeaf6',water:'#ffce77',algae:'#c6ec75'};
  function motionDrawing(view){
    const v=views[view], [w,h]=v.size;
    const pipe=view==='cutaway'?'<path class="waterTrace" d="M568 369 L536 520 L614 535 L587 659"/><path class="waterTrace" d="M594 653 L634 396 L619 393"/>':'';
    const air=v.air.map(([x,y,r,spread],j)=>Array.from({length:9},(_,i)=>{
      const a=(i*5%9-4)*spread/5;
      return `<circle class="oxygen" cx="${x+a}" cy="${y}" r="${1.7+i%3}" style="--travel:${-r}px;--drift:${a*.32+2}px;animation-delay:-${(i*.43+j*.25).toFixed(2)}s;animation-duration:${(2.3+(i%4)*.54).toFixed(2)}s"/>`;
    }).join('')).join('');
    const rings=v.rings.map(([x,y,rx,ry],j)=>[0,1].map(i=>`<ellipse class="waterRing" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" style="animation-delay:-${(j*.77+i*1.9).toFixed(2)}s"/>`).join('')).join('');
    return `<svg class="ffFlow" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">${pipe}${air}${rings}</svg>`;
  }
  function art(key){
    const v=views[key],img=DATA.gallery.items.find(p=>p.asset===v.asset);
    const pin=Object.entries(v.pins).map(([id,[x,y,left,top]])=>{
      const name=id==='fish'?'Fish tanks':places[id].name;
      return `<div class="callout" data-for="${id}" style="--hue:${hues[id]};--x:${x}%;--y:${y}%;--labelX:${left}%;--labelY:${top}%">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="M${left} ${top} L${x} ${y}"/></svg>
        <i></i><button type="button" aria-label="Locate ${name}" data-pin-inside="${id}">${name}</button>
      </div>`;
    }).join('');
    return `<img src="${IMAGES[v.asset]}" alt="${img.alt}" width="${v.size[0]}" height="${v.size[1]}">${motionDrawing(key)}${pin}`;
  }
  window.openLivingDetail=function(id='lodge',view='cutaway'){
    if(!Object.hasOwn(places,id))id='lodge';
    if(view!=='detail'&&!Object.hasOwn(views,view))view='cutaway';
    const app=RealLifePresentation,d=$('dialog'),map=app.state.route==='systems',saved=app.systems.state();
    let moving=map&&!$('systems').classList.contains('still');
    if(map)app.systems.pause();
    app.lodges.stop();
    let playing=!motionQuery.matches&&(!map||moving),current=id,angle=view;
    modal('Inside FIREFLY',`<div id="livingDetail">
      <div class="ffHeader"><div class="ffSwitch" role="group" aria-label="Interior viewpoint">
        <button data-inside-view="room">Room study</button><button data-inside-view="cutaway">Roof lifted</button><button data-inside-view="detail">Close-up</button>
      </div><button id="livingPlay"></button></div>
      <div class="ffSpread">
       <figure><div id="ffScene"></div><figcaption id="ffNote"></figcaption></figure>
       <aside>
        <div class="ffStops" role="group" aria-label="Look inside FIREFLY">${Object.entries(places).map(([k,p])=>`<button data-inside="${k}" style="--hue:${hues[k]||'#ffe5b5'}"><i></i>${p.name}</button>`).join('')}</div>
        <div class="ffWords" aria-live="polite"><h3 id="ffHeading"></h3><p id="ffStory"></p></div>
        <button type="button" class="gold" id="inside3d">See it in 3D →</button>
       </aside>
      </div></div>`);
    const host=$('livingDetail'),scene=$('ffScene');
    function select(key){
      current=key;
      const p=places[key];
      pressed('#livingDetail [data-inside]','inside',key);
      pressed('#livingDetail [data-pin-inside]','pinInside',key);
      host.dataset.focus=key;
      scene.querySelectorAll('.callout').forEach(a=>a.classList.toggle('hot',a.dataset.for===key));
      if(angle==='detail'){
        const [asset,heading]=details[key];
        const shot=DATA.gallery.items.find(it=>it.asset===asset);
        if(scene.firstElementChild?.dataset.asset!==asset){
          const img=new Image(asset==='waterAisle'?1585:1586,992);
          img.alt=shot.alt;img.dataset.asset=asset;img.src=IMAGES[asset];
          scene.replaceChildren(img);
        }
        put('ffNote',shot.label+' · '+shot.title);
        put('ffHeading',heading);
        put('ffStory',shot.body);
      }else{
        put('ffHeading',p.head);put('ffStory',p[angle]);
      }
      $('inside3d').setAttribute('aria-label','See '+p.name+' in 3D');
    }
    function show(next){
      angle=next;host.dataset.view=angle;
      $('livingPlay').hidden=angle==='detail';
      if(angle!=='detail'){
        scene.innerHTML=art(angle);
        put('ffNote',views[angle].note);
      }
      pressed('#livingDetail [data-inside-view]','insideView',angle);
      select(current);
    }
    function motion(){
      host.classList.toggle('quiet',!playing);
      $('livingPlay').setAttribute('aria-label',playing?'Pause water animation':'Play water animation');
      $('livingPlay').setAttribute('aria-pressed',String(playing));
      put('livingPlay',playing?'Ⅱ  Pause water':'▶  Play water');
    }
    function stop(){
      moving=false;
      playing=false;
      host.removeAttribute('data-motion-ok');
      motion();
    }
    function visibility(){if(document.hidden)stop()}
    let leaving=false;
    host.onclick=e=>{
      const btn=e.target.closest('button');if(!btn)return;
      const data=btn.dataset;
      if(data.insideView)show(data.insideView);
      else if(data.inside||data.pinInside)select(data.inside||data.pinInside);
      else if(btn.id==='livingPlay'){
        playing=!playing;
        if(playing&&motionQuery.matches)host.setAttribute('data-motion-ok','');
        motion();
      }
      else if(btn.id==='inside3d'){
        leaving=true;d.close();
        if(app.state.stop!==-1)app.visit(-1);
        app.route('lodges',false);
        app.lodges.walkIn(places[current].eye,'firefly');
      }
    };
    motionQuery.addEventListener('change',stop);
    document.addEventListener('visibilitychange',visibility);
    d.addEventListener('close',()=>{
      motionQuery.removeEventListener('change',stop);
      document.removeEventListener('visibilitychange',visibility);
      host.remove();
      if(!leaving&&map&&app.state.route==='systems'&&moving&&!document.hidden){
        if(saved.active)app.systems.play();else app.systems.resume();
      }
    },{once:true});
    show(angle);motion();$('close').focus({preventScroll:true});
  };
  document.addEventListener('click',e=>{
    const b=e.target.closest('button[data-living-detail]');
    if(b)window.openLivingDetail(b.dataset.target||'lodge',b.dataset.livingDetail);
  });
})();

// Each picture represents a place. Only the two registered comparison sliders
// promise the same camera. Opening and dismissing a picture preserves a free orbit.
function createVisit(app){
  const route=[
    ['gardenWalk','Garden path','homestead',-1,0],
    ['eveningLantern','FIREFLY at dusk','firefly',-1,0],
    ['waterRoof','Inside the octagon','firefly',-1,3],
    ['waterAisle','South threshold','firefly',0],
    ['fishLight','Fish and algae','firefly',1],
    ['algaeLight','Algae tank','firefly',1],
    ['benchLight','Seedling bench','firefly',2],
    ['filterLight','Living Water Filter','firefly',4],
    ['dryLight','Dry room','firefly',5],
    ['supperLight','Window table','firefly',3],
    ['gardenLunch','Garden table','homestead',0],
    ['earthGarden','Layered earth','home',-1,0],
    ['woodGarden','Cordwood cottage','home',-1,0],
    ['openHome','Inside the lodge','home',-1,3],
    ['homeLiving','Entry','home',0],
    ['readLight','Living room','home',1],
    ['kitchenLight','Kitchen','home',2],
    ['homeBed','Bedroom','home',3],
    ['bathLight','Bathroom','home',4]
  ];
  const stops=new Map(route.map(([asset,name,id,eye,view],index)=>[asset,
    {...DATA.gallery.items.find(item=>item.asset===asset),index,name,id,eye,view}]));
  const aliases={lunchExterior:'gardenLunch',contextArrival:'gardenWalk','01-site':'gardenWalk',contextCutaway:'gardenWalk',
    livingCutaway:'waterRoof',fireflyPlan:'waterRoof',fireflyCutaway:'waterRoof','02-firefly':'eveningLantern',
    fireflyExterior:'eveningLantern',fireflyImpression:'eveningLantern',conceptLantern:'eveningLantern',
    tableLight:'waterAisle',conceptHall:'waterAisle','05-hall':'waterAisle',fireflyInterior:'waterAisle',fishInterior:'fishLight',
    benchInterior:'benchLight',wetInterior:'filterLight',dryInterior:'dryLight',tableInterior:'supperLight',
    homePlan:'openHome',homeRoof:'openHome',homeCutaway:'openHome',homeExterior:'earthGarden',
    homeImpression:'earthGarden','03-home':'earthGarden','06-room':'homeLiving',livingInterior:'readLight',
    kitchenInterior:'kitchenLight',bedInterior:'homeBed',bathInterior:'bathLight'};
  const homeGarden=()=>homeFinish==='cordwood'?'woodGarden':'earthGarden';
  // Fish and algae share one 3D viewpoint. Remember which picture
  // brought the visitor to it until the model or viewpoint changes.
  let entryPicture;
  function match(){
    const {id,eye,stop,layers}=app.lodges.state;
    if(eye>=0&&entryPicture?.id===id&&entryPicture.eye===eye)return entryPicture.asset;
    if(eye>=0)return route.find(row=>row[2]===id&&row[3]===eye)?.[0];
    if(id==='homestead')return 'gardenWalk';
    if(id==='home')return layers?.roof===false?'openHome':homeGarden();
    if(id==='firefly')return layers?.roof===false?'waterRoof':'eveningLantern';
  }
  const area=document.querySelector('.mapImage');
  function siteMatch(){
    const focused=!document.querySelector('[data-angle][aria-pressed=true]');
    if(!focused&&!area.classList.contains('flat'))return 'gardenWalk';
    return ({lodge:'waterAisle',fish:'fishLight',water:'filterLight',home:homeGarden(),
      garden:'gardenLunch',solar:'eveningLantern',biochar:'gardenWalk'})[app.state.place];
  }
  function thumbnail(el,key){
    el.hidden=!key;
    if(!key||el.dataset.picture===key)return;
    el.dataset.picture=key;
    el.querySelector('img').src=thumbURL(key);
    el.setAttribute('aria-label','Concept view · '+stops.get(key).name);
  }
  function update(){
    const {id,eye}=app.lodges.state;
    if(entryPicture&&(entryPicture.id!==id||entryPicture.eye!==eye))entryPicture=undefined;
    thumbnail($('roomConcept'),match());
    thumbnail($('siteConcept'),siteMatch());
  }
  const box=$('visitDialog'),rail=$('visitRail'),pic=$('visitPhoto');
  let current,origin;
  for(const s of stops.values()){
    const choice=document.createElement('button'),img=new Image();
    img.alt='';img.loading='lazy';img.decoding='async';img.src=thumbURL(s.asset);choice.append(img);
    choice.dataset.picture=s.asset;choice.title=s.name;
    choice.setAttribute('aria-label',s.name);choice.onclick=()=>show(s.asset);
    rail.append(choice);
  }
  function sameSpot(s){
    const m=app.lodges.state;
    return app.state.route==='lodges'&&m.id===s.id&&
      (s.eye>=0?m.eye===s.eye:m.eye<0&&match()===s.asset);
  }
  function center(){
    if(!box.open)return;
    const b=rail.children[current.index];
    rail.scrollLeft=b.offsetLeft+b.offsetWidth/2-rail.clientWidth/2;
  }
  const pan=$('visitPan'),zoom=$('visitZoom');
  function enlarge(on,evt){
    if(on&&(!pic.complete||!pic.naturalWidth))return;
    const w=pan.clientWidth,h=pan.clientHeight;
    const size=Math.min(w/pic.naturalWidth,h/pic.naturalHeight);
    const bounds=pan.getBoundingClientRect();
    const x=evt?.clientX-bounds.left,y=evt?.clientY-bounds.top;
    const u=evt?clamp(.5+(x-w/2)/(pic.naturalWidth*size),0,1):.5;
    const v=evt?clamp(.5+(y-h/2)/(pic.naturalHeight*size),0,1):.5;
    pan.classList.toggle('inspect',on);
    put('visitZoom',on?'−':'+');
    zoom.setAttribute('aria-label',on?'Fit image':'Enlarge image');
    zoom.setAttribute('aria-pressed',String(on));
    if(on){
      pan.style.setProperty('--native',Math.max(pic.naturalWidth,h*pic.naturalWidth/pic.naturalHeight*1.2)+'px');
      pan.scrollLeft=u*pan.scrollWidth-w/2;pan.scrollTop=v*pan.scrollHeight-h/2;
    }else{pan.scrollLeft=0;pan.scrollTop=0}
  }
  pic.onclick=e=>enlarge(!pan.classList.contains('inspect'),e);
  zoom.onclick=()=>enlarge(!pan.classList.contains('inspect'));
  function show(key){
    enlarge(false);
    current=stops.get(key);
    const s=current;
    pic.src=IMAGES[key];pic.alt=s.alt;
    pictureWait(pic,pan);
    put('visitNameArt',s.name);
    put('visitCounter','Concept view  ·  '+String(s.index+1).padStart(2,'0')+' / '+stops.size);
    put('visitStory',s.body);
    put('visitEnter',sameSpot(s)?'Back to 3D':'See in 3D →');
    for(const b of rail.children)b.setAttribute('aria-pressed',String(b.dataset.picture===key));
    if(!box.open){
      origin=document.activeElement;
      app.lodges.stop();
      if(app.state.route==='homestead')app.stopSite();
      box.showModal();$('visitClose').focus({preventScroll:true});
    }
    center();
  }
  function change(dir){
    show(route[(current.index+dir+route.length)%route.length][0]);
    if(rail.contains(document.activeElement))rail.children[current.index].focus({preventScroll:true});
  }
  async function enter(s,fromVisit=false){
    if(fromVisit)box.close();
    if($('dialog').open)$('dialog').close();
    if(!sameSpot(s)){
      const dusk=s.asset==='eveningLantern';
      if(app.state.stop!==-1)app.visit(-1);
      if(s.asset==='earthGarden'||s.asset==='woodGarden'){
        document.querySelector('[data-preview='+(s.asset==='woodGarden'?'cordwood':'earth')+']').click();
      }
      if(app.state.route!=='lodges')app.route('lodges',false);
      if(s.eye>=0)await app.lodges.walkIn(s.eye,s.id);
      else await app.lodges.open(s.id,s.view);
      if(dusk)app.lodges.setHour(Math.min(21,Math.round((sunAt(12).sunset+.65)*20)/20));
    }
    app.lodges.live();
    entryPicture=s.eye>=0?s:undefined;
    update();
    $('studio').scrollIntoView({block:'nearest'});
    $('stage').focus({preventScroll:true});
  }
  function attach(shot){
    const s=stops.get(aliases[shot.asset]||shot.asset);
    if(!s)return;
    const b=document.createElement('button');b.className='visitJump';b.textContent='See in 3D →';
    b.setAttribute('aria-label','See in 3D · '+s.name);
    b.onclick=()=>enter(s);$('zoomArt').after(b);
  }
  $('visitEnter').onclick=()=>enter(current,true);
  $('visitClose').onclick=()=>box.close();
  $('visitPrev').onclick=()=>change(-1);$('visitNext').onclick=()=>change(1);
  $('roomConcept').onclick=()=>show(match());
  $('siteConcept').onclick=()=>show(siteMatch());
  box.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();change(e.key==='ArrowLeft'?-1:1)}
  });
  box.addEventListener('close',()=>{
    if(document.activeElement===document.body&&origin?.isConnected)origin.focus({preventScroll:true});
  });
  box.onclick=e=>{if(e.target===box)box.close()};
  window.addEventListener('resize',center);
  new MutationObserver(update).observe(document.documentElement,{attributes:true,attributeFilter:['data-house-finish']});
  const watch=new MutationObserver(update);
  for(const t of [$('modelTitle'),$('viewName'),$('placeName')])watch.observe(t,{childList:true});
  all('[data-angle]').forEach(b=>watch.observe(b,{attributes:true,attributeFilter:['aria-pressed']}));
  watch.observe(area,{attributes:true,attributeFilter:['class']});
  document.addEventListener('change',e=>{if(e.target.hasAttribute('data-layer'))update()});
  update();
  return {attach,show};
}
const pictureVisit=createVisit(RealLifePresentation);

$('openWalk').onclick=()=>pictureVisit.show('gardenWalk');

// Swim only in the interactive FIREFLY fish camera. Each school keeps its
// height order and circles its own tank, with a travelling bend towards the tail.
// Rest vertices and the full model exports always remain in their authored pose.
function poseSchool(mesh,seconds){
  const {shoal,vertices}=mesh,first=shoal[0].start,end=shoal.at(-1).end;
  const base=mesh.restFish??=vertices.slice(first,end);
  const {sin,cos,atan2,hypot,PI}=Math;
  const ease=Math.min(1,seconds/2),gain=ease*ease*(3-2*ease);
  for(const [i,fish] of shoal.entries()){
    const {start,end,x,y,heading,scale,tankY}=fish;
    const bearing=atan2(y-tankY,x+4.38),radius=hypot(y-tankY,x+4.38);
    const sign=i<6?1:-1;
    const phase=seconds*.9+i*1.6;
    const angle=bearing+sign*(.327*seconds+.059*(sin(phase)-sin(i*1.6)))*gain;
    const turn=bearing+sign*PI*.5-heading;
    const facing=heading+gain*atan2(sin(turn),cos(turn))+angle-bearing+.046*gain*sin(phase*2);
    const cx=-4.38+radius*cos(angle),cy=tankY+radius*sin(angle);
    const wobble=.019*gain*sin(phase),ca=cos(heading),sa=sin(heading),c=cos(facing),s=sin(facing);
    const twist=facing-heading,ct=cos(twist),st=sin(twist);
    for(let k=start;k<end;k+=10){
      const j=k-first,a=base[j]-x,b=base[j+1]-y,u=a*ca+b*sa;
      const bend=Math.max(0,.12-u/scale);
      const v=b*ca-a*sa+gain*.22*scale*bend*bend*sin(11*seconds+i+6*u/scale);
      vertices[k]=cx+c*u-s*v;
      vertices[k+1]=cy+s*u+c*v;
      vertices[k+2]=base[j+2]+wobble;
      vertices[k+3]=ct*base[j+3]-st*base[j+4];
      vertices[k+4]=st*base[j+3]+ct*base[j+4];
    }
  }
  return [first,vertices.subarray(first,end)];
}
