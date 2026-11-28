'use strict';
(() => {
const $=id=>document.getElementById(id),props=window.IVY_PROPERTIES,defaults=Object.fromEntries(Object.entries(props).filter(([k,p])=>!['label','button','textbox'].includes(p.type)).map(([k,p])=>[k,p.value]));
const config={...defaults};
let dirty=true,resizePending=true,resizeTimer=0,saveTimer=0,saveDeadline=0,currentMouse=[0,0],targetMouse=[0,0],lastFrame=0,sim=0,raf=0,lastCount=0,count=0,noticeTimer=0;
function normalize(k,v){const p=props[k];if(!p||p.type==='label')return undefined;if(p.type==='slider'){if(v===null||v===''||typeof v==='boolean')return undefined;const n=Number(v);return Number.isFinite(n)?Math.min(p.max,Math.max(p.min,n)):undefined}if(p.type==='dropdown'){if(v===null||v===''||typeof v==='boolean')return undefined;const n=Number(v);return Number.isInteger(n)&&n>=0&&n<p.items.length?n:undefined}if(p.type==='folderDropdown')return typeof v==='string'&&v.length<500&&!/^(?:[a-z]+:|[/\\])/i.test(v)&&!v.split(/[/\\]/).includes('..')?v:undefined;if(p.type==='color')return typeof v==='string'&&/^#[a-f\d]{6}$/i.test(v)?v:undefined;if(p.type==='checkbox'){if(v===true||v===1||v==='1'||(typeof v==='string'&&v.toLowerCase()==='true'))return true;if(v===false||v===0||v==='0'||(typeof v==='string'&&v.toLowerCase()==='false'))return false;return undefined;}return undefined}

const bank=new window.IVYProfiles({storage:()=>window.localStorage,key:'ivy-weather-v42-lively',defaults,normalize});
Object.assign(config,bank.current);
function notice(message){console.info('IVY:',message);const el=$('notice');el.textContent=message;el.hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{el.hidden=true;},3500);}
function persist(){clearTimeout(saveTimer);clearTimeout(saveDeadline);saveTimer=saveDeadline=0;bank.current={...config};return bank.flush();}
function scheduleSave(){clearTimeout(saveTimer);saveTimer=setTimeout(persist,350);if(!saveDeadline)saveDeadline=setTimeout(persist,2000);}
window.addEventListener('pagehide',()=>{if(saveTimer||saveDeadline)persist();});
function scheduleResize(){clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{resizePending=true;dirty=true;},180);}
function set(k,v){v=normalize(k,v);if(v===undefined||config[k]===v)return;config[k]=v;dirty=true;if(k==='quality')scheduleResize();}
function restore(o){for(const [k,v] of Object.entries({...defaults,...bank.clean(o)}))set(k,v);scheduleSave();}
let nativeName='Mein Profil',pendingDelete='';
window.livelyPropertyListener=(name,val)=>{try{
 if(name==='profileName'){nativeName=bank.name(val);pendingDelete='';return;}
 if(name==='profileSave'){if(!nativeName){notice('Bitte Profilnamen eingeben.');return;}bank.current={...config};const ok=bank.save(nativeName,config);notice(ok?'Profil gespeichert: '+nativeName:'Profil nur bis zum nächsten Start verfügbar.');return;}
 if(name==='profileLoad'){const p=bank.get(nativeName);if(!p){notice('Profil nicht gefunden: '+nativeName);return;}restore(p);persist();notice('Profil geladen: '+nativeName);return;}
 if(name==='profileDelete'){if(!bank.has(nativeName)){notice('Profil nicht gefunden: '+nativeName);return;}if(pendingDelete!==nativeName){pendingDelete=nativeName;notice('Zum Löschen erneut klicken: '+nativeName);return;}pendingDelete='';bank.current={...config};notice(bank.remove(nativeName)?'Profil gelöscht: '+nativeName:'Profil nur im laufenden Speicher gelöscht.');return;}
 if(name==='lively_default_settings_reload'){bank.resetMirror();restore(defaults);notice('Standardwerte geladen. Profile bleiben erhalten.');return;}
 const v=normalize(name,val);if(v===undefined)return;
 if(bank.native(name,v))set(name,v);scheduleSave();
 }catch(e){console.warn('IVY Einstellung:',name,e);notice('Einstellung konnte nicht übernommen werden.');}};
window.addEventListener('resize',scheduleResize);window.addEventListener('pointermove',e=>{targetMouse=[e.clientX/Math.max(1,innerWidth)-.5,.5-e.clientY/Math.max(1,innerHeight)];});window.addEventListener('pointerleave',()=>targetMouse=[0,0]);document.addEventListener('visibilitychange',()=>{lastFrame=0;});
function weather(c){const m=c.weatherMode,p=c.weatherPower/100;const modes=[[1,1,0,0,0,0],[1,1,0,0,0,0],[.38,.55,0,.12,0,0],[1.3,1.3,0,.13,0,0],[1.4,1.5,0,.18,1,0],[0,0,1,.08,0,0],[0,0,1.5,.4,0,0],[0,0,0,.9,0,0],[0,0,0,0,0,0],[.3,1,0,.13,0,1]];const q=modes[m]||modes[0];return {rain:c.rain?q[0]*(m===0?1:p):0,speed:q[1],snow:c.snowEnabled?Math.min(1,c.snowPower/100+q[2]*p):0,fog:Math.min(1,c.fogPower/100+q[3]*p),storm:q[4],hail:c.snowEnabled?q[5]*p:0,day:c.dayMode===3?Math.max(0,Math.sin((new Date().getHours()+new Date().getMinutes()/60-6)/12*Math.PI)):c.dayMode===2?1:c.dayMode===1?.4:0};}
function imageSource(){if(config.sceneMode!==3)return window.IVY_CITY;let v=(config.customImage||'city.jpg').replace(/\\/g,'/');return v==='city.jpg'?window.IVY_CITY:(v.startsWith('images/')?v:'images/'+v);}
function loadSource(img,callback){const src=imageSource();if(img._ivySource===src)return;img._ivySource=src;img.onload=callback;img.onerror=()=>{img.onerror=null;if(src!==window.IVY_CITY){img.src=window.IVY_CITY;notice('Bild konnte nicht geladen werden – Standardbild aktiv.');}else{console.warn('IVY: Standardbild konnte nicht geladen werden.');}};img.src=src;}
function flashValue(c,t,w){if(!c.lightning||!w.storm||!c.lightningRate)return 0;const span=35-29*c.lightningRate/100;const x=(t+3)%span;return (Math.exp(-Math.pow((x-2)/.13,2))+.35*Math.exp(-Math.pow((x-2.37)/.08,2)))*c.lightningPower/100;}
const water=new window.IVYWaterRenderer();
const cv=$('view');let gl=null;try{gl=cv.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'high-performance',preserveDrawingBuffer:false});}catch(e){console.warn(e);}
const maxViewport=gl?gl.getParameter(gl.MAX_VIEWPORT_DIMS):[8192,8192];
function renderSize(){const ratio=Math.min(devicePixelRatio||1,2)*config.quality/100;const w=Math.max(2,innerWidth*ratio),h=Math.max(2,innerHeight*ratio);const f=Math.min(1,8192/w,8192/h,maxViewport[0]/w,maxViewport[1]/h,Math.sqrt(16777216/(w*h)));return [Math.max(2,Math.floor(w*f)),Math.max(2,Math.floor(h*f))];}

function startCanvasFallback(reason){
 const surface=document.createElement('canvas');surface.id='canvasFallback';document.body.insertBefore(surface,$('error'));const ctx=surface.getContext('2d',{alpha:false});if(!ctx)return false;
 const bg=document.createElement('canvas'),bc=bg.getContext('2d',{alpha:false});const image=new Image();let ready=false,frame=0,last=0,clock=0,prevCount=0,frames=0,bgKey='';let seed=49172;
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296}
 const drops=Array.from({length:1600},(_,i)=>({x:rand(),y:rand(),r:rand(),s:rand(),phase:rand(),moving:i<300,g:rand(),wob:rand(),len:rand(),bias:rand()}));const streaks=Array.from({length:130},()=>({x:rand(),y:rand(),s:rand(),b:rand()}));
 const sprite=document.createElement('canvas');sprite.width=sprite.height=64;const sc=sprite.getContext('2d');const grad=sc.createRadialGradient(24,22,1,32,32,29);grad.addColorStop(0,'rgba(215,237,255,.18)');grad.addColorStop(.60,'rgba(100,160,210,.05)');grad.addColorStop(.83,'rgba(4,12,23,.32)');grad.addColorStop(1,'rgba(4,12,23,0)');sc.fillStyle=grad;sc.fillRect(0,0,64,64);sc.strokeStyle='rgba(190,226,255,.46)';sc.lineWidth=2;sc.beginPath();sc.arc(32,32,24,3.8,5.1);sc.stroke();
 function rebuild(){if(resizePending||!ready||!bgKey){const [w,h]=renderSize();if(surface.width!==w||surface.height!==h){surface.width=w;surface.height=h;bg.width=w;bg.height=h;}resizePending=false;}const key=JSON.stringify([surface.width,surface.height,image._ivySource,image.complete,image.naturalWidth,...['sceneMode','zoom','blur','brightness','contrast','saturation','skyColor','glow','cityTint','cityColor'].map(k=>config[k])]);if(bgKey===key){dirty=false;return;}if(config.sceneMode!==1&&config.sceneMode!==2&&!image.complete&&bgKey){dirty=false;return;}bgKey=key;const w=bg.width,h=bg.height;const z=Math.max(w/Math.max(1,image.width),h/Math.max(1,image.height))*config.zoom/100;const mode=config.sceneMode;bc.fillStyle='#02050a';bc.fillRect(0,0,w,h);bc.filter=`blur(${config.blur*.15*h/720}px) brightness(${config.brightness/100}) contrast(${config.contrast/100}) saturate(${config.saturation/100})`;if(mode===1){const g=bc.createLinearGradient(0,0,0,h);g.addColorStop(0,'#02040a');g.addColorStop(.7,config.skyColor);g.addColorStop(1,'#02040a');bc.fillStyle=g;bc.fillRect(0,0,w,h)}else if(mode!==2&&image.complete&&image.naturalWidth)bc.drawImage(image,(w-image.width*z)/2,(h-image.height*z)/2,image.width*z,image.height*z);bc.filter='none';if(config.glow){bc.globalCompositeOperation='screen';bc.globalAlpha=config.glow/260;bc.filter=`blur(${h*.025}px)`;bc.drawImage(bg,0,0);bc.filter='none';bc.globalAlpha=1;bc.globalCompositeOperation='source-over'}if(config.cityTint){bc.globalAlpha=config.cityTint/230;bc.globalCompositeOperation='soft-light';bc.fillStyle=config.cityColor;bc.fillRect(0,0,w,h);bc.globalAlpha=1;bc.globalCompositeOperation='source-over'}dirty=false}
 function render2(now){try{renderCanvas(now);}catch(e){cancelAnimationFrame(raf);console.error(e);$('error').textContent='Canvas-Fehler – statischer Hintergrund aktiv.';$('error').style.display='block';surface.style.display='none';$('fallback').style.backgroundImage=`url(${window.IVY_CITY})`;$('fallback').style.display='block';}}
 function renderCanvas(now){raf=requestAnimationFrame(render2);if(!ready||config.pauseHidden&&document.hidden){last=0;return}const dt=last?now-last:1000/config.fps;if(dt+.5<1000/config.fps)return;last=now;clock+=Math.min(dt,100)/1000;if(dirty){loadSource(image,()=>{bgKey='';dirty=true;});rebuild()}const w=surface.width,h=surface.height,c=config;const n=k=>c[k]/100,wx=weather(c);ctx.fillStyle='#02050a';ctx.fillRect(0,0,w,h);currentMouse[0]+=(targetMouse[0]-currentMouse[0])*.045;currentMouse[1]+=(targetMouse[1]-currentMouse[1])*.045;const xshift=Math.sin(clock*.013)*c.oledShift+currentMouse[0]*w*n('parallax')*.025,yshift=Math.cos(clock*.017)*c.oledShift-currentMouse[1]*h*n('parallax')*.025;ctx.drawImage(bg,xshift-4,yshift-4,w+8,h+8);if(c.flicker){ctx.fillStyle=`rgba(36,109,180,${(.5+.5*Math.sin(clock*.5))*n('flicker')*.09})`;ctx.fillRect(0,0,w,h)}
 if(c.aurora&&c.auroraPower){ctx.globalCompositeOperation='screen';const t=clock*n('auroraSpeed');const width=(.03+n('auroraWidth')*.16)*h*(.5+n('auroraAltitude'));const layers=2+Math.round(n('auroraLayers')*4);const detail=(n('auroraDetail')+n('auroraTurbulence'))*.5;const drift=n('auroraDrift');const bloom=n('auroraBloom');for(let i=0;i<layers;i++){const mixCol=layers>1?i/(layers-1):0;const colorIndex=Math.min(2,Math.floor(i/Math.max(1,layers-1)*3*n('auroraColorSpread')));const coreColor=[c.auroraA,c.auroraB,c.auroraC][colorIndex];const alphaScale=(.11+.06*bloom+.05*detail)*(1-i/Math.max(4,layers+1));for(let k=0;k<3;k++){ctx.beginPath();for(let x=0;x<=w+10;x+=Math.max(3,w/140)){const u=x/w;const dx=u+t*(.018+.06*drift)*(1+i*.18);const ridge=h*(n('auroraHeight')+.08*i-(.035+.03*detail)*Math.sin(dx*(4+n('auroraWaves')*8+i*.45)+t*.55+i*1.5)-(.02+.035*detail)*Math.sin(dx*(11+n('auroraWaves')*15)+i*2.7-t*.38)-(.012+.03*detail)*Math.sin(dx*(29+detail*24)+i*1.1+t*.19));const flutter=(.008+.02*detail)*Math.sin(dx*(70+detail*110)+i*4.1+t*.25);const y=ridge+flutter*h+(c.auroraForm===2?Math.abs(u-.5)*h*.38:c.auroraForm===1?Math.pow(u-.5,2)*h*.24:0)*n('auroraPerspective');if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)}ctx.lineWidth=k===0?width*(.65-.08*i):k===1?Math.max(2,width*.18*(1+.25*detail)):Math.max(1,width*.045*(1+.9*detail));ctx.strokeStyle=coreColor;ctx.globalAlpha=n('auroraPower')*(c.auroraForm===3?(k===0?1.5:.35):1)*(1+n('auroraPulse')*.2*Math.sin(t*.3+i))*alphaScale*(k===0?1:k===1?.62+.25*n('auroraRays'):.18+.28*detail)*(.72+n('auroraGlass')*.65)*n('brightness')*(1-(mixCol*.22));ctx.filter=`blur(${k===0?width*(.42+.32*bloom):k===1?width*(.10+.12*detail):width*(.02+.035*detail)}px)`;ctx.stroke()}}ctx.filter='none';ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
 if(wx.day){ctx.fillStyle=`rgba(157,188,216,${wx.day*.13})`;ctx.fillRect(0,0,w,h)}
 if(wx.fog||c.cloudPower){for(let i=0;i<4;i++){const x=w*(.5+.45*Math.sin(clock*n('fogSpeed')*.09+i*1.7)),y=h*(.25+i*.18),r=w*.65;const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(147,171,193,${wx.fog*.16+n('cloudPower')*.035})`);g.addColorStop(1,'rgba(147,171,193,0)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h)}}
 if(wx.snow||wx.hail){const t=clock*n('snowSpeed');ctx.fillStyle='#e2f1ff';for(let i=0;i<360;i++){const d=drops[i];if(d.phase>Math.max(wx.snow,wx.hail))continue;const y=((d.y+t*(wx.hail?.22:.025+d.s*.065))%1)*h,x=((d.x+Math.sin(t*.6+d.phase*30)*.015+(c.wind-50)/50*y/h*.13+1)%1)*w,r=(.5+d.r*2.7)*h/720*n('snowSize');ctx.globalAlpha=.25+d.s*.62;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1}
 const fl=flashValue(c,clock,wx);if(fl){ctx.fillStyle=`rgba(190,216,255,${fl*.45})`;ctx.fillRect(0,0,w,h)}
 water.update(Math.min(dt,100)/1000,c,wx.rain,innerWidth/Math.max(1,innerHeight));
 const pw=water.physics.w,ph=720,sx=w/pw,sy=h/ph;
 if(c.trail>0){ctx.globalAlpha=n('filmShine')*.27+n('filmRefraction')*.10;ctx.drawImage(water.film,0,0,w,h);ctx.globalAlpha=1;}
 for(const d of water.physics.drops){const x=d.x*sx,y=d.y*sy,r=d.r*sy,ry=r*(1+Math.min(.95,d.vy/160)*n('dropStretch'));if(r>.8&&c.refraction){ctx.save();ctx.beginPath();ctx.ellipse(x,y,Math.max(.4,r*.9),Math.max(.4,ry*.9),0,0,Math.PI*2);ctx.clip();ctx.globalAlpha=n('refraction')*.85;const dx=r*(1+3*n('lensDepth'))*n('refraction');const bx=Math.max(0,Math.min(w-2*r,x-r-dx)),by=Math.max(0,Math.min(h-2*ry,y-ry+dx));ctx.drawImage(bg,bx,by,2*r,2*ry,x-r,y-ry,2*r,2*ry);ctx.restore();}ctx.globalAlpha=.35+n('dropShine')*.65;ctx.drawImage(sprite,x-r,y-ry,r*2,ry*2);ctx.globalAlpha=1;}
 if(wx.rain>0&&c.streak){ctx.strokeStyle=`rgba(123,188,234,${n('streak')*.18})`;ctx.lineWidth=Math.max(.5,h/950);ctx.beginPath();for(const d of streaks){const y=((d.y+clock*n('rainSpeed')*(.45+d.s))%1)*h,x=d.x*w;ctx.moveTo(x,y);ctx.lineTo(x+(c.wind-50)/50*h*.008,y+h*(.011+d.s*.027));}ctx.stroke();}
 if(c.frost){const fg=ctx.createRadialGradient(w/2,h/2,h*.2,w/2,h/2,Math.hypot(w,h)*.55);fg.addColorStop(0,'rgba(180,220,245,0)');fg.addColorStop(1,`rgba(180,220,245,${n('frost')*.48})`);ctx.fillStyle=fg;ctx.fillRect(0,0,w,h)}if(c.vignette){const g=ctx.createRadialGradient(w/2,h/2,h*.2,w/2,h/2,Math.hypot(w,h)*.55);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(0,0,0,${n('vignette')*.85})`);ctx.fillStyle=g;ctx.fillRect(0,0,w,h)}}
 resizePending=true;loadSource(image,()=>{bgKey='';dirty=true;if(!ready){ready=true;raf=requestAnimationFrame(render2);}});return true;
}

let rendererFailed=false;
function fail(e){if(rendererFailed)return;rendererFailed=true;cancelAnimationFrame(raf);cv.style.display='none';console.warn('IVY WebGL:',e);try{if(startCanvasFallback(e))return;}catch(err){console.warn(err);}$('fallback').style.backgroundImage=`url(${window.IVY_CITY})`;$('fallback').style.display='block';$('error').textContent='Grafik nicht verfügbar – statischer Hintergrund.';$('error').style.display='block';}
if(!gl){fail('Bitte Hardwarebeschleunigung aktivieren.');return}
const vertex=`attribute vec2 a; varying vec2 uv; void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
const fragment=`precision highp float; varying vec2 uv;
uniform sampler2D tex,waterTex,filmTex; uniform vec2 filmPixel; uniform vec4 waterOpt,aur4,aur5; uniform vec3 ac3; uniform vec2 res, mouse; uniform float time;
uniform vec4 city1,city2,city3,rain1,rain2,rain3,rain4,aur1,aur2,aur3; uniform vec3 tint,ac1,ac2; uniform vec4 weather1,weather2,weather3,glass2; uniform vec3 sky; uniform float flash, imageRatio;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 h3(vec2 p){return vec3(hash(p),hash(p+37.13),hash(p+79.21));}
float sm(float a,float b,float x){return smoothstep(a,b,x);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float cloud(vec2 p){return noise(p)*.57+noise(p*2.07+13.)*.28+noise(p*4.11-7.)*.15;}
float flakes(vec2 p,float scale,float t,float seed,float intensity,float size,float hail){if(intensity<=0.0)return 0.0;vec2 g=p*scale;g.y+=t*mix(.7,3.8,hail);g.x+=sin(g.y*.14+t*.28+seed)*.35;vec2 id=floor(g),f=fract(g);vec3 n=h3(id+seed);vec2 d=f-(.2+.6*n.xy);float r=mix(.025,.12,n.z)*size;return (1.-sm(r*.32,r,length(d)))*step(n.z,intensity)*(.35+n.x*.65);}
vec3 atmosphere(vec2 p,float t){vec2 q=p*vec2(res.x/res.y,1.);float n=cloud(q*vec2(2.4,5.)+vec2(t*.03*weather2.x,0.));float fog=weather1.y*(.25+.75*n)*(.4+.6*(1.-p.y));float clouds=weather2.y*sm(.39,.8,n)*sm(.18,.95,p.y);return vec3(.24,.34,.43)*(fog*.75+clouds*.42);}

vec3 aurora(vec2 p,float t){
 if(aur1.x<.5||aur1.y<=0.)return vec3(0.);
 float detail=aur3.x,drift=aur3.y,bloom=aur3.z,turb=aur4.y,shape=aur5.x;
 float tm=t*aur1.z;vec3 color=vec3(0.);float layers=1.+aur2.w*5.;
 for(int i=0;i<6;i++){
 float k=float(i),layerWeight=clamp(layers-k,0.,1.);if(layerWeight<.001)continue;
 float depth=k/5.,x=p.x;float perspective=aur5.y;
 float xw=(x-.5)*(1.+depth*perspective*.85)+.5+tm*.018*drift*(1.+depth)+k*.13;
 float broad=noise(vec2(xw*2.7+17.*k,tm*.055+k*3.));
 float fine=cloud(vec2(xw*(6.+detail*10.)+k*9.,tm*.085+k));
 float fold=noise(vec2(xw*(25.+detail*48.)+fine*4.,tm*.13+k*11.));
 float ray=noise(vec2(xw*(95.+detail*180.)+fine*9.,tm*.08+k*5.));
 float ridge=1.-aur1.w-depth*.28+(broad-.5)*(.08+.27*aur2.x)+(fine-.5)*(.025+.14*turb);
 if(shape>.5&&shape<1.5)ridge=1.-aur1.w-depth*.20+.19*pow(x-.5,2.)+(broad-.5)*.09;
 if(shape>1.5&&shape<2.5)ridge=1.-aur1.w-depth*.19-abs(x-.5)*(.20+.32*perspective)+(fine-.5)*.10;
 float dy=p.y-ridge;float height=mix(.035,.36,aur4.x)*mix(1.,.55,depth*perspective)*( .65+.70*fold);
 float width=mix(.008,.066,aur2.y)*( .75+.5*broad);
 float edge=exp(-abs(dy)/width);float upper=exp(-max(0.,dy)/height)*sm(-width*.8,width*.8,dy);
 float glow=exp(-abs(dy)/(width*3.+height*.42));
 float stripes=mix(1.,.24+.76*pow(max(0.,fold*.65+ray*.35),1.6),glass2.w);
 float patchLight=sm(.12,.65,broad)*(.65+.35*fine);float pulse=1.+aur4.w*.38*(noise(vec2(xw*3.+k,tm*.14))-.5)*2.;
 float mixY=clamp(dy/max(.01,height)*aur4.z+depth*.45,0.,1.);vec3 c=mix(ac1,ac2,clamp(mixY*1.35,0.,1.));c=mix(c,ac3,sm(.34,.95,mixY)*aur4.z);
 float curtain=(edge*.56+upper*.48)*stripes+glow*.19*bloom;if(shape>2.5)curtain=glow*(.35+.24*bloom)*mix(1.,stripes,.3);
 float taper=sm(-.08,.14,x)*(1.-sm(.86,1.08,x));color+=c*curtain*patchLight*pulse*taper*layerWeight*(1.-depth*.48);
 }return color*aur1.y*1.3;
}
vec3 scene(vec2 p,float b){
 // Cover crop of the 2:1 source, preserving proportions on all displays.
 vec2 ratio=vec2(min(1.,res.x/res.y/imageRatio),min(1.,imageRatio*res.y/res.x));vec2 u=(p-.5)*ratio/city2.w+.5;
 u+=mouse*city3.y*.025+vec2(sin(time*.013),cos(time*.017))*city3.z/res;
 vec3 c=texture2D(tex,clamp(u,0.,1.),b).rgb;
 if(weather3.z>.5&&weather3.z<2.5){c=weather3.z<1.5?sky*(.18+.75*exp(-pow((p.y-.27)*2.6,2.))):vec3(0.);c+=atmosphere(p,time)*.2;return c; }
 vec3 halo=texture2D(tex,clamp(u,0.,1.),b+2.6).rgb;c+=halo*city2.x*.63;
 c=mix(c,c*vec3(.88,1.02,1.18)+vec3(.035,.05,.07),weather3.y);float gray=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(gray),c,city1.z);c=mix(c,c*(.35+tint*1.35),city3.x);c*=1.+city3.w*.06*sin(time*.45+p.x*14.+p.y*3.)*sin(time*.25+p.x*5.);
 return c;
}
void main(){vec2 p=uv;vec2 q=vec2(p.x*res.x/res.y,p.y);float s=rain1.z;float density=clamp(rain1.y*weather1.x,0.,1.);float tm=time*rain1.w;vec2 rp=q;rp.x+=(p.y-.5)*rain3.x*.32;
 vec4 drop=texture2D(waterTex,p);float mask=drop.a;float tail=texture2D(filmTex,p).a*rain2.x;
 float enable=rain1.x;vec2 normal=(drop.rg*2.-1.)*mask;
 float left=texture2D(filmTex,p-vec2(filmPixel.x,0.)).a,right=texture2D(filmTex,p+vec2(filmPixel.x,0.)).a;
 float down=texture2D(filmTex,p-vec2(0.,filmPixel.y)).a,up=texture2D(filmTex,p+vec2(0.,filmPixel.y)).a;
 vec2 filmNormal=vec2(left-right,down-up)*rain2.x;
 vec2 distort=normal*rain2.y*(.010+.033*glass2.z)*s*vec2(res.y/res.x,1.);
 distort+=filmNormal*waterOpt.x*.022*vec2(res.y/res.x,1.);
 float blur=mix(.0,5.3,city1.w);vec3 base=scene(p,blur);vec3 lens=scene(p-distort,max(0.,blur-3.8));
 base+=atmosphere(p,time);lens+=atmosphere(p-distort,time);
 float snow=0.0;float hail=0.0;
 if(weather1.z>0.0){snow=flakes(q,19.,time*weather2.z,14.,weather1.z,weather2.w,0.)*.65+flakes(q,38.,time*weather2.z*.75,57.,weather1.z,weather2.w,0.)*.45+flakes(q,8.,time*weather2.z*1.3,32.,weather1.z*.65,weather2.w,0.)*.68;}
 if(weather1.w>0.0){hail=flakes(q,25.,time*weather2.z,81.,weather1.w,weather2.w,1.);}base+=vec3(.77,.87,1.)*(snow+hail*.8);lens+=vec3(.77,.87,1.)*(snow+hail*.8)*.7;
 base+=vec3(.32,.43,.65)*flash;lens+=vec3(.32,.43,.65)*flash;
 vec3 aur=aurora(p,time);vec3 aurLens=aur;if(mask+tail>.015)aurLens=aurora(p-distort,time);base+=aur*(.60+aur2.z*.85);lens+=aurLens*(.60+aur2.z*.85);
 vec3 color=mix(base,lens,clamp(mask*.96+tail*.48,0.,1.));
 float rim=mask*(1.-sm(.48,.97,length(normal/max(mask,.001))));float edge=mask-rim;float spec=pow(max(0.,dot(normal/max(mask,.001),normalize(vec2(-.65,.8)))),4.);float shade=dot(normal,vec2(.19,-.19));
 color*=1.-edge*.38+shade*.7;vec3 shine=mix(vec3(.29,.50,.70),lens*1.3+vec3(.06),.72);color+=shine*spec*mask*rain2.w*1.15;float glint=pow(max(0.,dot(normal/max(mask,.001),normalize(vec2(.48,-.88)))),12.);color+=lens*glint*edge*rain2.w*.55;color+=lens*tail*.06; color+=mix(vec3(.09,.15,.23),lens*.8, .65)*max(0.,dot(filmNormal,vec2(-.8,.4)))*waterOpt.y*.55; color*=1.-min(.17,length(filmNormal)*.16);
 // Thin moving distant rain streaks; randomized by column.
 vec2 sg=vec2(rp.x*150.,(p.y+tm*.24)*21.);vec2 si=floor(sg);vec2 sf=fract(sg);vec3 sn=h3(si+21.);float streak=step(sn.x,.27)*(1.-sm(.015,.055,abs(sf.x-sn.y)))*sm(.05,.2,sf.y)*(1.-sm(.2,.82,sf.y));color+=vec3(.10,.19,.27)*streak*rain3.y*enable;
 float border=sm(.34,.72,length((p-.5)*vec2(1.,.9)));float ice=cloud(q*110.);color=mix(color,vec3(.30,.43,.54)*(.6+ice*.7),weather3.x*border*sm(.25,.78,ice));color*=city1.x; color=pow(max(color,vec3(0.)),vec3(1./max(.25,city1.y)));float v=length((p-.5)*vec2(1.,.86));color*=1.-city2.y*sm(.18,.64,v)*.83; color=color/(1.+max(color-1.,vec3(0.)));gl_FragColor=vec4(color,1.);
}`;
function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
let program;try{program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program)}catch(e){fail(e.message);return}
const loc={};for(const k of ['tex','res','mouse','time','city1','city2','city3','rain1','rain2','rain3','rain4','aur1','aur2','aur3','tint','ac1','ac2','weather1','weather2','weather3','glass2','sky','flash','imageRatio','waterTex','filmTex','filmPixel','waterOpt','aur4','aur5','ac3'])loc[k]=gl.getUniformLocation(program,k);
const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const attr=gl.getAttribLocation(program,'a');gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);
const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.uniform1i(loc.tex,0);
const waterTextures=[1,2].map(unit=>{const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,0]));return tex;});gl.uniform1i(loc.waterTex,1);gl.uniform1i(loc.filmTex,2);gl.activeTexture(gl.TEXTURE0);
const waterSizes=[[],[]];
function uploadWater(){gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);[water.normal,water.film].forEach((surface,i)=>{gl.activeTexture(gl.TEXTURE0+i+1);gl.bindTexture(gl.TEXTURE_2D,waterTextures[i]);if(waterSizes[i][0]===surface.width&&waterSizes[i][1]===surface.height){gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,surface);}else{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,surface);waterSizes[i]=[surface.width,surface.height];}});gl.uniform2f(loc.filmPixel,1/water.film.width,1/water.film.height);gl.activeTexture(gl.TEXTURE0);}
function resize(){if(!resizePending)return;resizePending=false;const [w,h]=renderSize();if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;gl.viewport(0,0,w,h)}gl.uniform2f(loc.res,w,h)}
function rgb(s){return [1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255)}
function update(){resize();const c=config,n=k=>c[k]/100,b=k=>c[k]?1:0,wx=weather(c);loadSource(image,upload);gl.uniform4f(loc.weather1,wx.rain,wx.fog,wx.snow,wx.hail);gl.uniform4f(loc.weather2,n('fogSpeed'),n('cloudPower'),n('snowSpeed'),n('snowSize'));gl.uniform4f(loc.weather3,n('frost'),wx.day,c.sceneMode,0);gl.uniform4f(loc.glass2,n('condensation'),n('flow'),n('lensDepth'),n('auroraRays'));gl.uniform3fv(loc.sky,rgb(c.skyColor));gl.uniform4f(loc.city1,n('brightness'),n('contrast'),n('saturation'),n('blur'));gl.uniform4f(loc.city2,n('glow'),n('vignette'),0,n('zoom'));gl.uniform4f(loc.city3,n('cityTint'),n('parallax'),c.oledShift,n('flicker'));gl.uniform4f(loc.rain1,wx.rain>0?1:0,n('density'),n('dropSize'),n('rainSpeed')*wx.speed);gl.uniform4f(loc.rain2,n('trail'),n('refraction'),n('glass'),n('dropShine'));gl.uniform4f(loc.rain3,(c.wind-50)/50,n('streak'),0,0);gl.uniform4f(loc.rain4,n('dropVariance'),n('dropClusters'),n('trailChaos'),0);gl.uniform4f(loc.aur1,b('aurora'),n('auroraPower'),n('auroraSpeed'),n('auroraHeight'));gl.uniform4f(loc.aur2,n('auroraWaves'),n('auroraWidth'),n('auroraGlass'),n('auroraLayers'));gl.uniform4f(loc.aur3,n('auroraDetail'),n('auroraDrift'),n('auroraBloom'),0);gl.uniform4f(loc.waterOpt,n('filmRefraction'),n('filmShine'),0,0);gl.uniform4f(loc.aur4,n('auroraAltitude'),n('auroraTurbulence'),n('auroraColorSpread'),n('auroraPulse'));gl.uniform4f(loc.aur5,c.auroraForm,n('auroraPerspective'),0,0);gl.uniform3fv(loc.ac3,rgb(c.auroraC));gl.uniform3fv(loc.tint,rgb(c.cityColor));gl.uniform3fv(loc.ac1,rgb(c.auroraA));gl.uniform3fv(loc.ac2,rgb(c.auroraB));dirty=false}

function render(now){if(rendererFailed)return;try{renderGL(now);}catch(e){fail(e.message);}}
function renderGL(now){raf=requestAnimationFrame(render);if(config.pauseHidden&&document.hidden){lastFrame=0;return;}let elapsed=lastFrame?now-lastFrame:1000/config.fps;if(elapsed+0.5<1000/config.fps)return;lastFrame=now;sim+=Math.min(elapsed,.1*1000)/1000;if(dirty)update();currentMouse[0]+=(targetMouse[0]-currentMouse[0])*.045;currentMouse[1]+=(targetMouse[1]-currentMouse[1])*.045;gl.uniform2fv(loc.mouse,currentMouse);gl.uniform1f(loc.time,sim);const wx=weather(config);if(water.update(Math.min(elapsed,100)/1000,config,wx.rain,innerWidth/Math.max(1,innerHeight)))uploadWater();gl.uniform1f(loc.flash,flashValue(config,sim,wx));if(config.dayMode===3)gl.uniform4f(loc.weather3,config.frost/100,wx.day,config.sceneMode,0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);}
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(raf);fail('Grafikkontext verloren. Bitte neu laden.')});cv.addEventListener('webglcontextrestored',()=>{console.info('IVY: GPU-Kontext wieder verfügbar; WebGL beim nächsten Start.');});
const image=new Image();let started=false;
function upload(){if(rendererFailed)return;try{const ratio=image.naturalWidth/image.naturalHeight;const max=gl.getParameter(gl.MAX_TEXTURE_SIZE);const pow=v=>Math.min(max,2048,2**Math.ceil(Math.log2(v)));const tmp=document.createElement('canvas');tmp.width=pow(image.naturalWidth);tmp.height=pow(image.naturalHeight);tmp.getContext('2d').drawImage(image,0,0,tmp.width,tmp.height);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,tmp);gl.generateMipmap(gl.TEXTURE_2D);gl.uniform1f(loc.imageRatio,ratio);const err=gl.getError();if(err!==gl.NO_ERROR)throw Error('Texturfehler '+err);dirty=true;if(!started){started=true;raf=requestAnimationFrame(render)}}catch(e){fail(e.message)}}
loadSource(image,upload);
})();
