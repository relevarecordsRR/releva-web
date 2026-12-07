import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const isMobile = window.matchMedia('(max-width:640px)').matches;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const LOGO_SRC = 'assets/images/releva-logo-3d.webp';

const canvas = document.getElementById('gl-canvas');
const screenFrame = document.getElementById('screenFrame');
const stage = document.getElementById('stage');
const monitor = document.querySelector('.monitor');
const scrollHint = document.getElementById('scrollHint');
const skipIntro = document.getElementById('skipIntro');
const pachucaKeychain = document.getElementById('pachucaKeychain');

let W = screenFrame.clientWidth, H = screenFrame.clientHeight;

const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, alpha:false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
renderer.setSize(W, H);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.45;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x030304, 0.04);

const camera = new THREE.PerspectiveCamera(45, W/H, 0.1, 100);
camera.position.set(0, 0.4, 9);

/* ---------- luces ---------- */
const hemi = new THREE.HemisphereLight(0x9fbdd6, 0x1a1a22, 0.85);
scene.add(hemi);
const keyLight = new THREE.DirectionalLight(0xeaf6ff, 2.1);
keyLight.position.set(3, 5, 4);
scene.add(keyLight);
const fillLight = new THREE.DirectionalLight(0xaad4ff, 0.7);
fillLight.position.set(-4, -2, 3);
scene.add(fillLight);
const rimCyan = new THREE.PointLight(0x67c9dc, 9, 16);
rimCyan.position.set(-3, 1, 2.4);
scene.add(rimCyan);
const rimMagenta = new THREE.PointLight(0x7243d9, 8, 16);
rimMagenta.position.set(3, -1.4, -1.8);
scene.add(rimMagenta);

/* ---------- destellos tipo flare ---------- */
function makeGlowTexture(hex){
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0, hex + 'ff');
  grad.addColorStop(0.4, hex + '88');
  grad.addColorStop(1, hex + '00');
  g.fillStyle = grad;
  g.fillRect(0,0,128,128);
  return new THREE.CanvasTexture(c);
}
const flareCyanTex = makeGlowTexture('#67c9dc');
const flareMagentaTex = makeGlowTexture('#7243d9');
const flareYellowTex = makeGlowTexture('#f1d85a');

function makeFlareSprite(tex, x, y, z, scale){
  const mat = new THREE.SpriteMaterial({ map:tex, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false, opacity:0 });
  const spr = new THREE.Sprite(mat);
  spr.position.set(x,y,z);
  spr.scale.set(scale,scale,1);
  scene.add(spr);
  return spr;
}
const flares = [
  makeFlareSprite(flareCyanTex, -1.6, 0.6, 1.2, 1.8),
  makeFlareSprite(flareMagentaTex, 1.8, -0.4, 0.6, 2.0),
  makeFlareSprite(flareYellowTex, 0.4, 1.0, -0.4, 1.3),
];

/* ---------- grupo del logo (capas extruidas reales) ---------- */
const group = new THREE.Group();
scene.add(group);
let frontMat = null;

const loader = new THREE.TextureLoader();
loader.load(LOGO_SRC, (tex) => {
  tex.colorSpace = THREE.SRGBColorSpace;
  const aspect = 1600/639;
  const planeW = 3.6, planeH = planeW/aspect;
  const geo = new THREE.PlaneGeometry(planeW, planeH);

  const depthCount = isMobile ? 6 : 13;
  const depthStep = 0.028;
  for(let i = depthCount; i >= 0; i--){
    const t = i/depthCount;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      transparent:true,
      alphaTest:0.35,
      metalness:0.4,
      roughness:0.3,
      side:THREE.DoubleSide,
      color: new THREE.Color().setScalar(1 - t*0.32),
      emissive: new THREE.Color(0x1a2b3a),
      emissiveIntensity:0
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.z = -i * depthStep;
    group.add(mesh);
    if(i === 0) frontMat = mat;
  }
  document.getElementById('loading').classList.add('hide');
}, undefined, () => {
  document.getElementById('loading').textContent = 'no se pudo cargar la textura';
});

/* ---------- cascarón de hielo (wireframe) ---------- */
let ice;
if(!reduceMotion){
  const iceGeo = new THREE.IcosahedronGeometry(2.5, 1);
  const iceMat = new THREE.MeshBasicMaterial({ color:0x8fb3d9, wireframe:true, transparent:true, opacity:0.13 });
  ice = new THREE.Mesh(iceGeo, iceMat);
  scene.add(ice);
}

/* ---------- partículas ambientales ---------- */
const particleCount = isMobile ? 200 : 500;
const posArr = new Float32Array(particleCount*3);
for(let i=0;i<particleCount;i++){
  const r = 4 + Math.random()*6;
  const theta = Math.random()*Math.PI*2;
  const phi = Math.acos((Math.random()*2)-1);
  posArr[i*3] = r*Math.sin(phi)*Math.cos(theta);
  posArr[i*3+1] = r*Math.sin(phi)*Math.sin(theta)*0.6;
  posArr[i*3+2] = r*Math.cos(phi);
}
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
const pMat = new THREE.PointsMaterial({ color:0x9fd8ee, size:0.02, transparent:true, opacity:0.5, blending:THREE.AdditiveBlending, depthWrite:false });
const points = new THREE.Points(pGeo, pMat);
scene.add(points);

/* ---------- postproceso ---------- */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(W,H), 0.9, 0.7, 0.15);
composer.addPass(bloomPass);

const filmShader = {
  uniforms:{
    tDiffuse:{ value:null }, time:{ value:0 },
    amount:{ value:isMobile ? 0.0015 : 0.0026 },
    grainAmount:{ value:0.03 }, vignetteStrength:{ value:0.22 }
  },
  vertexShader:`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader:`
    uniform sampler2D tDiffuse; uniform float time, amount, grainAmount, vignetteStrength;
    varying vec2 vUv;
    float rand(vec2 co){ return fract(sin(dot(co.xy, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 dir = vUv - vec2(0.5);
      float dist = length(dir);
      vec2 offset = dir * amount * dist * 20.0;
      float r = texture2D(tDiffuse, vUv - offset).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv + offset).b;
      vec3 color = vec3(r,g,b);
      float noise = rand(vUv*(time*60.0+1.0));
      color += (noise-0.5)*grainAmount;
      float vig = smoothstep(0.95, 0.3, dist);
      color *= mix(1.0-vignetteStrength, 1.0, vig);
      gl_FragColor = vec4(color,1.0);
    }
  `
};
const filmPass = new ShaderPass(filmShader);
filmPass.renderToScreen = true;
composer.addPass(filmPass);

/* ---------- resize ---------- */
function onResize(){
  W = screenFrame.clientWidth; H = screenFrame.clientHeight;
  if(W===0||H===0) return;
  camera.aspect = W/H; camera.updateProjectionMatrix();
  renderer.setSize(W,H);
  composer.setSize(W,H);
  bloomPass.setSize(W,H);
}
window.addEventListener('resize', onResize);
new ResizeObserver(onResize).observe(screenFrame);

/* ---------- trayectoria narrada por scroll ---------- */
const KF = [
  { p:0.00, cx:0,    cy:0.3,  cz:5.6,  lx:0, ly:0, lz:0, ry:0,             bloom:0.6  },
  { p:0.35, cx:0.7,  cy:0.15, cz:4.4,  lx:0, ly:0, lz:0, ry:Math.PI*0.7,   bloom:0.85 },
  { p:0.70, cx:0.35, cy:0.05, cz:3.65, lx:0, ly:0, lz:0, ry:Math.PI*1.4,   bloom:1.05 },
  { p:1.00, cx:0,    cy:0,    cz:3.75, lx:0, ly:0, lz:0, ry:Math.PI*2,     bloom:0.9  },
];
const capBreaks = [0, 0.18, 0.36, 0.54, 0.72, 0.965];
const captions = [0,1,2,3,4,5].map(i => document.getElementById('cap'+i));
const hudFill = document.getElementById('hudFill');
const hudLabel = document.getElementById('hudLabel');
const stageWrap = document.querySelector('.stage-wrap');
const glowCyan = document.getElementById('glowCyan');
const glowMagenta = document.getElementById('glowMagenta');

function clamp(v,a,b){ return Math.max(a, Math.min(b,v)); }
function lerp(a,b,t){ return a + (b-a)*t; }
function ease(t){ return t<0.5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2; }

let keychainAngle = 0.035;
let keychainAngularVelocity = 0;
let keychainTime = 0;
let lastKeychainScrollY = window.scrollY;
window.addEventListener('scroll', ()=>{
  const nextScrollY = window.scrollY;
  const scrollDelta = nextScrollY - lastKeychainScrollY;
  lastKeychainScrollY = nextScrollY;
  if(!reduceMotion){
    keychainAngularVelocity += clamp(scrollDelta * 0.00038, -0.13, 0.13);
  }
}, { passive:true });

function sampleAt(p){
  for(let i=0;i<KF.length-1;i++){
    const a = KF[i], b = KF[i+1];
    if(p >= a.p && p <= b.p){
      const local = (p-a.p)/(b.p-a.p || 1);
      const e = ease(local);
      const out = {};
      ['cx','cy','cz','lx','ly','lz','ry','bloom'].forEach(k=>{ out[k] = lerp(a[k], b[k], e); });
      return out;
    }
  }
  return KF[KF.length-1];
}

let targetP = 0, currentP = 0;
function updateProgress(){
  const rect = stageWrap.getBoundingClientRect();
  const total = stageWrap.offsetHeight - window.innerHeight;
  const scrolled = clamp(-rect.top, 0, total);
  targetP = total > 0 ? scrolled/total : 0;
}
window.addEventListener('scroll', updateProgress, { passive:true });
window.addEventListener('resize', updateProgress);
updateProgress();

let lastIdx = -1;
let flashEnergy = 0;
const clock = new THREE.Clock();

function animate(){
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if(pachucaKeychain){
    if(reduceMotion){
      pachucaKeychain.style.transform = 'rotate(2deg)';
    }else{
      keychainTime += dt;
      const idleTarget = Math.sin(keychainTime * 1.42) * 0.06;
      const angularAcceleration = (idleTarget - keychainAngle) * 10.2 - keychainAngularVelocity * 3.6;
      keychainAngularVelocity += angularAcceleration * dt;
      keychainAngle += keychainAngularVelocity * dt;
      keychainAngle = clamp(keychainAngle, -0.28, 0.28);
      const scrollLift = Math.min(Math.abs(keychainAngularVelocity) * 7, 3);
      pachucaKeychain.style.transform = `translateY(${-scrollLift}px) rotate(${keychainAngle}rad)`;
    }
  }

  currentP += (targetP - currentP) * (reduceMotion ? 1 : 0.055);
  const k = sampleAt(currentP);
  const endProgress = clamp((currentP - 0.9) / 0.1, 0, 1);

  camera.position.set(k.cx, k.cy, k.cz);
  camera.lookAt(k.lx, k.ly, k.lz);
  group.rotation.y = k.ry;
  group.rotation.x = Math.sin(k.ry*0.3)*0.05*(1-endProgress);
  group.rotation.z = 0;

  monitor.style.transform = `scale(${1 + endProgress * 0.055}) translateY(${-endProgress * 4}px)`;
  monitor.style.filter = `drop-shadow(0 40px 70px rgba(0,0,0,0.85)) brightness(${1 + endProgress * 0.14})`;
  scrollHint.style.opacity = currentP > 0.08 ? Math.max(0, 1 - currentP * 2.4) : 1;
  skipIntro.style.opacity = currentP > 0.94 ? 0 : 1;
  skipIntro.style.pointerEvents = currentP > 0.94 ? 'none' : 'auto';

  if(ice){ ice.rotation.y += dt*0.06; ice.rotation.x += dt*0.025; }
  points.rotation.y += dt*0.03;

  let idx = 0;
  for(let i=0;i<capBreaks.length;i++){ if(currentP >= capBreaks[i]) idx = i; }
  captions.forEach((c,i)=> c.classList.toggle('show', i===idx));

  /* --- destello cada vez que se cruza una etapa --- */
  if(idx !== lastIdx){
    flashEnergy = 1;
    lastIdx = idx;
    flares.forEach((f,i)=>{
      f.position.x += (Math.random()-0.5)*0.6;
      f.position.y += (Math.random()-0.5)*0.4;
    });
  }
  flashEnergy *= 0.93;

  const bloomTarget = k.bloom + flashEnergy*0.9;
  bloomPass.strength = bloomTarget;
  rimCyan.intensity = 9 + flashEnergy*14 + Math.sin(performance.now()*0.002)*0.6;
  rimMagenta.intensity = 8 + flashEnergy*11 + Math.cos(performance.now()*0.0017)*0.5;
  if(frontMat) frontMat.emissiveIntensity = 0.45 + flashEnergy*0.9;

  flares.forEach((f,i)=>{ f.material.opacity = Math.min(0.85, flashEnergy*0.9 + 0.05); });

  glowCyan.style.opacity = (0.35 + flashEnergy*0.4).toFixed(2);
  glowMagenta.style.opacity = (0.28 + flashEnergy*0.35).toFixed(2);

  filmPass.uniforms.time.value += dt;

  hudFill.style.width = (currentP*100).toFixed(0)+'%';
  hudLabel.textContent = (currentP*100).toFixed(0).padStart(2,'0')+'%';

  composer.render();
}
animate();
