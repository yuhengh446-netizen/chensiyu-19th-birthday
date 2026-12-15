import * as THREE from './vendor/three.module.js';
import { OrbitControls } from './vendor/jsm/controls/OrbitControls.js';
import { EffectComposer } from './vendor/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/jsm/postprocessing/UnrealBloomPass.js';
import gsap from './vendor/gsap-index.js';
import { CONFIG, computeCosmicStats } from './config.js';
import { CosmicAudioEngine } from './audio.js';
import { generateBoardingPass } from './ticket.js';

/* =====================================================================
 *  一、初始化音频、星历数据与 DOM 引用
 * ===================================================================== */
const audio = new CosmicAudioEngine();
const stats = computeCosmicStats(CONFIG.birthDate);

const dom = {
  container: document.getElementById('canvas-container'),
  labelsLayer: document.getElementById('star-labels'),
  flashOverlay: document.getElementById('flash-overlay'),
  audioToggle: document.getElementById('audio-toggle'),
  iconSoundOn: document.getElementById('icon-sound-on'),
  iconSoundOff: document.getElementById('icon-sound-off'),
  // Act 1
  act1: document.getElementById('act1-ephemeris'),
  statOrbits: document.getElementById('stat-orbits'),
  statDays: document.getElementById('stat-days'),
  statDistance: document.getElementById('stat-distance'),
  ephemerisStatus: document.getElementById('ephemeris-status'),
  warpBtn: document.getElementById('warp-btn'),
  // Act 2
  act2Hud: document.getElementById('act2-hud'),
  progressText: document.getElementById('progress-text'),
  progressDots: document.querySelectorAll('#progress-dots .progress-dot'),
  skipBtn: document.getElementById('skip-btn'),
  exploreHint: document.getElementById('explore-hint'),
  blessingModal: document.getElementById('blessing-modal'),
  blessingIcon: document.getElementById('blessing-icon'),
  blessingTitle: document.getElementById('blessing-title'),
  blessingTag: document.getElementById('blessing-tag'),
  blessingText: document.getElementById('blessing-text'),
  closeBlessingBtn: document.getElementById('close-blessing-btn'),
  // Act 3
  morphCaption: document.getElementById('morph-caption'),
  // Act 4
  blowPanel: document.getElementById('act4-blow-panel'),
  micStatus: document.getElementById('mic-status'),
  blowMeterWrap: document.getElementById('blow-meter-wrap'),
  blowMeterFill: document.getElementById('blow-meter-fill'),
  holdBlowWrap: document.getElementById('hold-blow-wrap'),
  holdBlowBtn: document.getElementById('hold-blow-btn'),
  blowRingProgress: document.getElementById('blow-ring-progress'),
  switchHoldBtn: document.getElementById('switch-hold-btn'),
  wishModal: document.getElementById('act4-wish-modal'),
  wishInput: document.getElementById('wish-input'),
  skipWishBtn: document.getElementById('skip-wish-btn'),
  launchWishBtn: document.getElementById('launch-wish-btn'),
  // Act 5
  finalCard: document.getElementById('act5-final-card'),
  finalEyebrow: document.getElementById('final-eyebrow'),
  finalTitle: document.getElementById('final-title'),
  finalLetter: document.getElementById('final-letter'),
  openTicketBtn: document.getElementById('open-ticket-btn'),
  replayBtn: document.getElementById('replay-btn'),
  ticketModal: document.getElementById('ticket-modal'),
  closeTicketBtn: document.getElementById('close-ticket-btn'),
  ticketPreview: document.getElementById('ticket-preview'),
  rerollTicketBtn: document.getElementById('reroll-ticket-btn'),
  downloadTicketBtn: document.getElementById('download-ticket-btn')
};

// 填充第五幕静态文案
dom.finalEyebrow.textContent = `${stats.dateLabel} · ORBIT NO.${stats.orbits}`;
dom.finalTitle.textContent = `生日快乐，${CONFIG.friendName}`;
dom.finalLetter.textContent = CONFIG.finalLetter;

/* =====================================================================
 *  二、Three.js 场景、相机、渲染器与 UnrealBloomPass 后处理
 * ===================================================================== */
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x040714);

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 240);
const getGalaxyDist = () => (window.innerWidth < window.innerHeight ? 19.5 : 15.0);
const getCakeDist = () => (window.innerWidth < window.innerHeight ? 16.5 : 13.0);
camera.position.set(0, 3.6, getGalaxyDist() + 8);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance'
});
const pixelRatio = Math.min(window.devicePixelRatio, 2);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
dom.container.appendChild(renderer.domElement);

// 后处理管线：低强度高阈值精致泛光（确保清晰不糊且移动端 60fps 流畅）
const composer = new EffectComposer(renderer);
composer.setPixelRatio(pixelRatio);
composer.setSize(window.innerWidth, window.innerHeight);
const renderPass = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.48, // strength：细腻星光泛光
  0.36, // radius：收紧光晕半径
  0.45  // threshold：仅高亮星核与烛火泛光，防止主体过曝
);
composer.addPass(renderPass);
composer.addPass(bloomPass);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enablePan = false;
controls.minDistance = 6.5;
controls.maxDistance = 32;
controls.rotateSpeed = 0.65;
controls.enabled = false;

const worldGroup = new THREE.Group();
scene.add(worldGroup);

/* =====================================================================
 *  三、辅助纹理与离屏 Canvas 文字点云采样
 * ===================================================================== */
function createGlowSpriteTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,244,218,0.68)');
  g.addColorStop(0.45, 'rgba(180,210,255,0.16)');
  g.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}
const glowSpriteTex = createGlowSpriteTexture();

function sampleMorphTextPoints(text, targetCount) {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 384;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = text.length <= 2 ? 250 : text.length <= 4 ? 190 : 135;
  ctx.font = `700 ${fontSize}px "Helvetica Neue", "PingFang SC", Arial, sans-serif`;
  ctx.fillText(text, c.width / 2, c.height / 2);

  const img = ctx.getImageData(0, 0, c.width, c.height).data;
  const raw = [];
  const step = 3;
  for (let y = 0; y < c.height; y += step) {
    for (let x = 0; x < c.width; x += step) {
      if (img[(y * c.width + x) * 4 + 3] > 120) {
        raw.push({
          x: (x / c.width - 0.5) * 11.2,
          y: (0.5 - y / c.height) * 5.6
        });
      }
    }
  }

  for (let i = raw.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [raw[i], raw[j]] = [raw[j], raw[i]];
  }

  const pts = new Float32Array(targetCount * 3);
  for (let i = 0; i < targetCount; i++) {
    const i3 = i * 3;
    if (i < targetCount * 0.86 && raw.length > 0) {
      const p = raw[i % raw.length];
      pts[i3] = p.x + (Math.random() - 0.5) * 0.06;
      pts[i3 + 1] = p.y + 0.6 + (Math.random() - 0.5) * 0.06;
      pts[i3 + 2] = (Math.random() - 0.5) * 0.85; // 赋予 3D 厚度
    } else {
      // 环绕立体字的星尘光环
      const r = 4.6 + Math.random() * 4.5;
      const a = Math.random() * Math.PI * 2;
      pts[i3] = Math.cos(a) * r;
      pts[i3 + 1] = (Math.random() - 0.5) * 6.5;
      pts[i3 + 2] = Math.sin(a) * r;
    }
  }
  return pts;
}

/* =====================================================================
 *  四、第一幕：曲速星轨（Warp Speed LineSegments）与远景星空
 * ===================================================================== */
const WARP_COUNT = 2200;
const warpPositions = new Float32Array(WARP_COUNT * 6);
const warpBase = new Float32Array(WARP_COUNT * 3);
for (let i = 0; i < WARP_COUNT; i++) {
  const angle = Math.random() * Math.PI * 2;
  const r = 1.6 + Math.pow(Math.random(), 0.7) * 26;
  const x = Math.cos(angle) * r;
  const y = Math.sin(angle) * r;
  const z = -140 + Math.random() * 160;
  warpBase[i * 3] = x;
  warpBase[i * 3 + 1] = y;
  warpBase[i * 3 + 2] = z;

  const i6 = i * 6;
  warpPositions[i6] = x;
  warpPositions[i6 + 1] = y;
  warpPositions[i6 + 2] = z;
  warpPositions[i6 + 3] = x;
  warpPositions[i6 + 4] = y;
  warpPositions[i6 + 5] = z + 0.35;
}
const warpGeo = new THREE.BufferGeometry();
warpGeo.setAttribute('position', new THREE.BufferAttribute(warpPositions, 3));
const warpMat = new THREE.LineBasicMaterial({
  color: 0xdcecff,
  transparent: true,
  opacity: 0.72,
  blending: THREE.AdditiveBlending
});
const warpLines = new THREE.LineSegments(warpGeo, warpMat);
scene.add(warpLines);

/* =====================================================================
 *  五、核心 25,000 颗 GPU 着色器粒子系统（星系 -> 立体字 -> 三层蛋糕）
 * ===================================================================== */
const PARTICLE_COUNT = 25000;
const posGalaxy = new Float32Array(PARTICLE_COUNT * 3);
const colGalaxy = new Float32Array(PARTICLE_COUNT * 3);
const posText = sampleMorphTextPoints(CONFIG.morphText, PARTICLE_COUNT);
const colText = new Float32Array(PARTICLE_COUNT * 3);
const posCake = new Float32Array(PARTICLE_COUNT * 3);
const colCake = new Float32Array(PARTICLE_COUNT * 3);
const pSize = new Float32Array(PARTICLE_COUNT);
const pPhase = new Float32Array(PARTICLE_COUNT);
const pSeed = new Float32Array(PARTICLE_COUNT * 3);

const cGold = new THREE.Color('#f6d38d');
const cPurple = new THREE.Color('#9f6eff');
const cBlue = new THREE.Color('#5ec8ff');
const cWhite = new THREE.Color('#fff9ee');
const cRose = new THREE.Color('#ff98c3');
const tmpCol = new THREE.Color();

// 1. 生成星系 & 立体字颜色
for (let i = 0; i < PARTICLE_COUNT; i++) {
  const i3 = i * 3;
  const isHalo = i > PARTICLE_COUNT * 0.82;

  if (!isHalo) {
    const branches = 4;
    const radiusMax = 8.8;
    const r = Math.pow(Math.random(), 1.42) * radiusMax;
    const branchAngle = ((i % branches) / branches) * Math.PI * 2;
    const spin = r * 0.64;
    const spread = 0.35 + r * 0.14;

    posGalaxy[i3] = Math.cos(branchAngle + spin) * r + (Math.random() - 0.5) * spread;
    posGalaxy[i3 + 1] = (Math.random() - 0.5) * (0.72 * Math.exp(-r * 0.22) + 0.16);
    posGalaxy[i3 + 2] = Math.sin(branchAngle + spin) * r + (Math.random() - 0.5) * spread;

    const t = r / radiusMax;
    if (t < 0.2) tmpCol.copy(cWhite).lerp(cGold, t / 0.2);
    else if (t < 0.58) tmpCol.copy(cGold).lerp(cPurple, (t - 0.2) / 0.38);
    else tmpCol.copy(cPurple).lerp(cBlue, (t - 0.58) / 0.42);
  } else {
    const r = 3.2 + Math.random() * 9.5;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    posGalaxy[i3] = r * Math.sin(ph) * Math.cos(th);
    posGalaxy[i3 + 1] = r * Math.cos(ph) * 0.65;
    posGalaxy[i3 + 2] = r * Math.sin(ph) * Math.sin(th);
    tmpCol.copy(Math.random() > 0.5 ? cBlue : cPurple).lerp(cWhite, Math.random() * 0.3);
  }

  colGalaxy[i3] = tmpCol.r;
  colGalaxy[i3 + 1] = tmpCol.g;
  colGalaxy[i3 + 2] = tmpCol.b;

  // 立体字配色：香槟金渐变星光白
  tmpCol.copy(cGold).lerp(i > PARTICLE_COUNT * 0.86 ? cBlue : cWhite, Math.random() * 0.55);
  colText[i3] = tmpCol.r;
  colText[i3 + 1] = tmpCol.g;
  colText[i3 + 2] = tmpCol.b;

  pSize[i] = 0.24 + Math.random() * 0.38;
  pPhase[i] = Math.random() * Math.PI * 2;
  pSeed[i3] = (Math.random() - 0.5) * 2;
  pSeed[i3 + 1] = (Math.random() - 0.5) * 2;
  pSeed[i3 + 2] = (Math.random() - 0.5) * 2;
}

// 2. 生成精细三层立体发光蛋糕 + 5 根独立蜡烛坐标
const CANDLES = [
  { x: 0, z: 0, h: 1.45 },
  { x: 0.78, z: 0, h: 1.12 },
  { x: -0.78, z: 0, h: 1.12 },
  { x: 0, z: 0.78, h: 1.12 },
  { x: 0, z: -0.78, h: 1.12 }
];
const CAKE_TOP_Y = 1.65;

(function buildCakeGeometry() {
  let cursor = 0;
  const pushPt = (x, y, z, col) => {
    if (cursor >= PARTICLE_COUNT) return;
    const i3 = cursor * 3;
    posCake[i3] = x;
    posCake[i3 + 1] = y;
    posCake[i3 + 2] = z;
    colCake[i3] = col.r;
    colCake[i3 + 1] = col.g;
    colCake[i3 + 2] = col.b;
    cursor++;
  };

  const addTier = (count, radius, yBot, height, colA, colB, dripFreq) => {
    for (let i = 0; i < count; i++) {
      const p = Math.random();
      const angle = Math.random() * Math.PI * 2;
      if (p < 0.56) {
        // 圆柱主体外壁
        const r = radius + (Math.random() - 0.5) * 0.06;
        const h = Math.random() * height;
        tmpCol.copy(colA).lerp(colB, h / height);
        pushPt(Math.cos(angle) * r, yBot + h, Math.sin(angle) * r, tmpCol);
      } else if (p < 0.78) {
        // 顶部奶油圆面
        const r = Math.sqrt(Math.random()) * radius;
        tmpCol.copy(cWhite).lerp(cGold, 0.28);
        pushPt(Math.cos(angle) * r, yBot + height + (Math.random() - 0.5) * 0.04, Math.sin(angle) * r, tmpCol);
      } else if (p < 0.91) {
        // 正弦波浪奶油滴落花边
        const drip = -Math.abs(Math.sin(angle * dripFreq)) * 0.34;
        const r = radius + 0.045;
        tmpCol.copy(cWhite).lerp(cGold, 0.2);
        pushPt(Math.cos(angle) * r, yBot + height + drip, Math.sin(angle) * r, tmpCol);
      } else {
        // 底座金色珍珠滚边
        const pearlAngle = Math.round(angle * (dripFreq * 2)) / (dripFreq * 2);
        const r = radius + 0.08 + (Math.random() - 0.5) * 0.05;
        tmpCol.copy(cGold).lerp(cWhite, 0.25);
        pushPt(Math.cos(pearlAngle) * r, yBot + 0.06 + (Math.random() - 0.5) * 0.06, Math.sin(pearlAngle) * r, tmpCol);
      }
    }
  };

  addTier(8200, 3.55, -2.35, 1.50, cPurple, cBlue, 12);
  addTier(6400, 2.52, -0.85, 1.32, cRose, cGold, 10);
  addTier(4600, 1.58,  0.47, 1.18, cGold, cWhite, 8);

  // 5 根独立立体条纹蜡烛（2,200 粒子）
  const perCandle = 440;
  CANDLES.forEach((c) => {
    for (let i = 0; i < perCandle; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.085 + Math.random() * 0.025;
      const h = Math.random() * c.h;
      const stripe = Math.sin(h * 15 + a * 2) > 0;
      tmpCol.copy(stripe ? cWhite : cGold);
      pushPt(c.x + Math.cos(a) * r, CAKE_TOP_Y + h, c.z + Math.sin(a) * r, tmpCol);
    }
  });

  // 剩余粒子环绕蛋糕形成柔美星尘光环
  while (cursor < PARTICLE_COUNT) {
    const r = 4.6 + Math.random() * 6.2;
    const a = Math.random() * Math.PI * 2;
    const y = -2.8 + Math.random() * 8.4;
    tmpCol.copy(Math.random() > 0.45 ? cGold : cBlue).lerp(cWhite, Math.random() * 0.35);
    pushPt(Math.cos(a) * r, y, Math.sin(a) * r, tmpCol);
  }
})();

// GPU ShaderMaterial（全在顶点着色器完成 Curl-like 螺旋散射变形与音频律动）
const mainGeo = new THREE.BufferGeometry();
mainGeo.setAttribute('position', new THREE.BufferAttribute(posGalaxy, 3));
mainGeo.setAttribute('aPosGalaxy', new THREE.BufferAttribute(posGalaxy, 3));
mainGeo.setAttribute('aPosText', new THREE.BufferAttribute(posText, 3));
mainGeo.setAttribute('aPosCake', new THREE.BufferAttribute(posCake, 3));
mainGeo.setAttribute('aColGalaxy', new THREE.BufferAttribute(colGalaxy, 3));
mainGeo.setAttribute('aColText', new THREE.BufferAttribute(colText, 3));
mainGeo.setAttribute('aColCake', new THREE.BufferAttribute(colCake, 3));
mainGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
mainGeo.setAttribute('aPhase', new THREE.BufferAttribute(pPhase, 1));
mainGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 3));

const mainMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uPixelRatio: { value: pixelRatio },
    uMorph1: { value: 0 },
    uMorph2: { value: 0 },
    uTurbulence: { value: 0 },
    uAudioBeat: { value: 0 },
    uOpacity: { value: 0 }
  },
  vertexShader: `
    attribute vec3 aPosGalaxy;
    attribute vec3 aPosText;
    attribute vec3 aPosCake;
    attribute vec3 aColGalaxy;
    attribute vec3 aColText;
    attribute vec3 aColCake;
    attribute float aSize;
    attribute float aPhase;
    attribute vec3 aSeed;

    uniform float uTime;
    uniform float uPixelRatio;
    uniform float uMorph1;
    uniform float uMorph2;
    uniform float uTurbulence;
    uniform float uAudioBeat;

    varying vec3 vColor;
    varying float vAlpha;

    void main() {
      // 三态平滑插值：Galaxy -> Text -> Cake
      vec3 pos1 = mix(aPosGalaxy, aPosText, uMorph1);
      vec3 pos = mix(pos1, aPosCake, uMorph2);

      vec3 col1 = mix(aColGalaxy, aColText, uMorph1);
      vColor = mix(col1, aColCake, uMorph2);

      // 变形瞬间的 Curl-like 螺旋散射位移
      if (uTurbulence > 0.001) {
        float angle = uTurbulence * 2.8 + aPhase;
        vec3 swirl = vec3(
          sin(pos.y * 0.85 + angle) + aSeed.x * 1.8,
          cos(pos.z * 0.85 + angle) + aSeed.y * 1.4,
          sin(pos.x * 0.85 - angle) + aSeed.z * 1.8
        );
        pos += swirl * uTurbulence * 2.4;
      }

      // 音频律动呼吸（随八音盒旋律轻柔起伏）
      float beatScale = 1.0 + uAudioBeat * 0.045 * sin(uTime * 3.0 + aPhase);
      pos *= beatScale;

      float twinkle = 0.72 + 0.28 * sin(uTime * 2.6 + aPhase);
      vAlpha = twinkle * (0.62 + uAudioBeat * 0.25);

      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      gl_Position = projectionMatrix * mvPosition;

      float size = aSize * uPixelRatio * (150.0 / max(-mvPosition.z, 1.0));
      gl_PointSize = clamp(size * (1.0 + uAudioBeat * 0.22), 1.6, 14.5);
    }
  `,
  fragmentShader: `
    uniform float uOpacity;
    varying vec3 vColor;
    varying float vAlpha;

    void main() {
      vec2 uv = gl_PointCoord - vec2(0.5);
      float dist = length(uv);
      if (dist > 0.5) discard;

      // 锐利星核 + 柔和外晕（避免模糊发白）
      float core = smoothstep(0.5, 0.08, dist);
      float glow = pow(core, 2.2);
      float alpha = glow * vAlpha * uOpacity;
      if (alpha < 0.01) discard;

      gl_FragColor = vec4(vColor * (0.95 + core * 0.25), alpha);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending
});

const galaxyPoints = new THREE.Points(mainGeo, mainMat);
worldGroup.add(galaxyPoints);

/* =====================================================================
 *  六、独立动态蜡烛火焰粒子束（支持吹气倾斜、火星迸溅与熄灭升腾消散）
 * ===================================================================== */
const FLAME_COUNT = 650;
const flameBasePos = new Float32Array(FLAME_COUNT * 3);
const flameHeightRatio = new Float32Array(FLAME_COUNT);
const flamePhase = new Float32Array(FLAME_COUNT);
const flameColor = new Float32Array(FLAME_COUNT * 3);

const cFlameInner = new THREE.Color('#fff6c8');
const cFlameOuter = new THREE.Color('#ff7b29');

for (let i = 0; i < FLAME_COUNT; i++) {
  const candle = CANDLES[i % CANDLES.length];
  const u = Math.random(); // 0=焰底, 1=焰尖
  const rMax = Math.sin(u * Math.PI) * (1 - u * 0.42) * 0.16;
  const a = Math.random() * Math.PI * 2;
  const r = Math.sqrt(Math.random()) * rMax;

  const i3 = i * 3;
  flameBasePos[i3] = candle.x + Math.cos(a) * r;
  flameBasePos[i3 + 1] = CAKE_TOP_Y + candle.h + 0.05 + u * 0.66;
  flameBasePos[i3 + 2] = candle.z + Math.sin(a) * r;

  flameHeightRatio[i] = u;
  flamePhase[i] = Math.random() * Math.PI * 2;

  tmpCol.copy(cFlameInner).lerp(cFlameOuter, Math.pow(u, 0.75));
  flameColor[i3] = tmpCol.r;
  flameColor[i3 + 1] = tmpCol.g;
  flameColor[i3 + 2] = tmpCol.b;
}

const flameGeo = new THREE.BufferGeometry();
flameGeo.setAttribute('position', new THREE.BufferAttribute(flameBasePos, 3));
flameGeo.setAttribute('aHeight', new THREE.BufferAttribute(flameHeightRatio, 1));
flameGeo.setAttribute('aPhase', new THREE.BufferAttribute(flamePhase, 1));
flameGeo.setAttribute('aColor', new THREE.BufferAttribute(flameColor, 3));

const flameMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uPixelRatio: { value: pixelRatio },
    uVisible: { value: 0 },
    uBlow: { value: 0 },
    uExtinguish: { value: 0 }
  },
  vertexShader: `
    attribute float aHeight;
    attribute float aPhase;
    attribute vec3 aColor;

    uniform float uTime;
    uniform float uPixelRatio;
    uniform float uBlow;
    uniform float uExtinguish;

    varying vec3 vColor;
    varying float vAlpha;

    void main() {
      vec3 pos = position;

      // 常规微风摇曳
      float sway = (0.06 + uBlow * 0.42) * aHeight;
      pos.x += sin(uTime * (6.5 + uBlow * 10.0) + aPhase) * sway + uBlow * 0.55 * aHeight;
      pos.z += cos(uTime * 5.2 + aPhase) * sway * 0.7;
      pos.y += sin(uTime * 9.0 + aPhase) * 0.05 * aHeight;

      // 吹气时火星随机向上迸溅
      if (uBlow > 0.25 && fract(aPhase * 3.17) > 0.72) {
        pos.x += uBlow * 1.15 * sin(uTime * 14.0 + aPhase);
        pos.y += uBlow * 0.9 * fract(uTime * 2.2 + aPhase);
      }

      // 吹灭瞬间：化作金色星尘旋转向上升腾消散
      if (uExtinguish > 0.001) {
        float lift = uExtinguish * (3.4 + fract(aPhase) * 2.6);
        float spiral = uExtinguish * 4.5 + aPhase;
        float spread = uExtinguish * (0.9 + aHeight * 1.3);
        pos.x += cos(spiral) * spread;
        pos.y += lift;
        pos.z += sin(spiral) * spread;
      }

      vColor = mix(aColor, vec3(1.0, 0.88, 0.56), uExtinguish);
      vAlpha = (1.0 - aHeight * 0.25) * max(0.0, 1.0 - uExtinguish * 1.15);

      vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
      gl_Position = projectionMatrix * mvPos;
      float size = (0.48 - aHeight * 0.16) * uPixelRatio * (165.0 / max(-mvPos.z, 1.0));
      gl_PointSize = clamp(size, 2.0, 16.0);
    }
  `,
  fragmentShader: `
    uniform float uVisible;
    varying vec3 vColor;
    varying float vAlpha;

    void main() {
      vec2 uv = gl_PointCoord - vec2(0.5);
      float d = length(uv);
      if (d > 0.5) discard;
      float alpha = pow(smoothstep(0.5, 0.05, d), 1.8) * vAlpha * uVisible;
      if (alpha < 0.01) discard;
      gl_FragColor = vec4(vColor * 1.25, alpha);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending
});

const flamePoints = new THREE.Points(flameGeo, flameMat);
worldGroup.add(flamePoints);

/* =====================================================================
 *  七、第二幕：6 颗祝福星辰与动态星座能量连线
 * ===================================================================== */
const starGroup = new THREE.Group();
worldGroup.add(starGroup);

const starNodes = [];
const hitMeshes = [];
const constellationLines = [];

const STAR_ORBITS = [
  { r: 5.5, a: 0.25, y: 1.55 },
  { r: 6.0, a: 1.32, y: -1.25 },
  { r: 5.3, a: 2.38, y: 1.75 },
  { r: 6.2, a: 3.45, y: -0.95 },
  { r: 5.4, a: 4.52, y: 1.15 },
  { r: 5.9, a: 5.55, y: -1.45 }
];

CONFIG.stars.forEach((cfg, idx) => {
  const o = STAR_ORBITS[idx];
  const holder = new THREE.Group();
  holder.position.set(Math.cos(o.a) * o.r, o.y, Math.sin(o.a) * o.r);
  holder.scale.setScalar(0.001);

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 24, 24),
    new THREE.MeshBasicMaterial({ color: cfg.color })
  );
  holder.add(core);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowSpriteTex,
      color: cfg.color,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  halo.scale.set(1.85, 1.85, 1);
  holder.add(halo);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.014, 12, 48),
    new THREE.MeshBasicMaterial({
      color: cfg.color,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending
    })
  );
  ring.rotation.set(Math.PI * 0.42, idx * 0.45, 0);
  holder.add(ring);

  // 大尺寸隐形碰撞球，确保手机单手轻松点中
  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 16, 16),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hitMesh.userData = { starIndex: idx };
  holder.add(hitMesh);
  hitMeshes.push(hitMesh);

  starGroup.add(holder);

  // 2D 投影 HTML 悬浮标签
  const labelEl = document.createElement('div');
  labelEl.className = 'star-label';
  labelEl.innerHTML = `<span class="dot"></span><span>${cfg.title}</span>`;
  labelEl.addEventListener('click', (e) => {
    e.stopPropagation();
    if (state.act === 2 && !state.isCameraBusy && state.activeStar === -1) {
      focusStar(idx);
    }
  });
  dom.labelsLayer.appendChild(labelEl);

  starNodes.push({
    cfg,
    holder,
    core,
    halo,
    ring,
    labelEl,
    lit: false,
    baseY: o.y,
    phase: idx * 1.15
  });
});

/**
 * 在两颗星辰之间绘制流光能量连线
 */
function connectStars(idxA, idxB) {
  const posA = starNodes[idxA].holder.position.clone();
  const posB = starNodes[idxB].holder.position.clone();
  const geo = new THREE.BufferGeometry().setFromPoints([posA, posA.clone()]);
  const mat = new THREE.LineBasicMaterial({
    color: 0xf6d896,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending
  });
  const line = new THREE.Line(geo, mat);
  starGroup.add(line);

  const progress = { t: 0 };
  const record = { line, idxA, idxB, progress };
  constellationLines.push(record);

  gsap.to(progress, {
    t: 1,
    duration: 0.9,
    ease: 'power2.out'
  });
}

function updateConstellationLines() {
  constellationLines.forEach((rec) => {
    const pA = starNodes[rec.idxA].holder.position;
    const pB = starNodes[rec.idxB].holder.position;
    const curB = pA.clone().lerp(pB, rec.progress.t);
    const arr = rec.line.geometry.attributes.position.array;
    arr[0] = pA.x; arr[1] = pA.y; arr[2] = pA.z;
    arr[3] = curB.x; arr[4] = curB.y; arr[5] = curB.z;
    rec.line.geometry.attributes.position.needsUpdate = true;
  });
}

/* =====================================================================
 *  八、环境彩蛋：指尖金色星尘轨迹、3D 流星、星环波纹、烟花雨、心愿彗星
 * ===================================================================== */
// 1. 指尖金色星尘粒子池
const TRAIL_MAX = 260;
const trailPos = new Float32Array(TRAIL_MAX * 3);
const trailVel = new Float32Array(TRAIL_MAX * 3);
const trailLife = new Float32Array(TRAIL_MAX);
let trailCursor = 0;
const trailGeo = new THREE.BufferGeometry();
trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
const trailMat = new THREE.PointsMaterial({
  size: 0.24,
  map: glowSpriteTex,
  color: 0xf7d68c,
  transparent: true,
  opacity: 0.85,
  depthWrite: false,
  blending: THREE.AdditiveBlending
});
const trailPoints = new THREE.Points(trailGeo, trailMat);
scene.add(trailPoints);

const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const dragRay = new THREE.Raycaster();
const dragNdc = new THREE.Vector2();
const dragHit = new THREE.Vector3();

function emitFingerStardust(clientX, clientY) {
  dragNdc.x = (clientX / window.innerWidth) * 2 - 1;
  dragNdc.y = -(clientY / window.innerHeight) * 2 + 1;
  dragPlane.setFromNormalAndCoplanarPoint(
    camera.getWorldDirection(new THREE.Vector3()).negate(),
    controls.target
  );
  dragRay.setFromCamera(dragNdc, camera);
  if (!dragRay.ray.intersectPlane(dragPlane, dragHit)) return;

  for (let k = 0; k < 3; k++) {
    const idx = trailCursor;
    trailCursor = (trailCursor + 1) % TRAIL_MAX;
    const i3 = idx * 3;
    trailPos[i3] = dragHit.x + (Math.random() - 0.5) * 0.18;
    trailPos[i3 + 1] = dragHit.y + (Math.random() - 0.5) * 0.18;
    trailPos[i3 + 2] = dragHit.z + (Math.random() - 0.5) * 0.18;
    trailVel[i3] = (Math.random() - 0.5) * 0.5;
    trailVel[i3 + 1] = 0.25 + Math.random() * 0.45;
    trailVel[i3 + 2] = (Math.random() - 0.5) * 0.5;
    trailLife[idx] = 1.0;
  }
}

// 2. 3D 流星
const meteors = [];
function spawnMeteor() {
  const start = new THREE.Vector3(
    (Math.random() - 0.2) * 32,
    10 + Math.random() * 14,
    -18 - Math.random() * 22
  );
  const dir = new THREE.Vector3(-1.3 - Math.random() * 0.6, -0.75 - Math.random() * 0.35, 0.2).normalize();
  const tailLen = 3.2 + Math.random() * 2.2;
  const geo = new THREE.BufferGeometry().setFromPoints([
    start.clone(),
    start.clone().sub(dir.clone().multiplyScalar(tailLen))
  ]);
  const mat = new THREE.LineBasicMaterial({
    color: 0xe6f2ff,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending
  });
  const line = new THREE.Line(geo, mat);
  scene.add(line);
  meteors.push({ line, head: start, dir, tailLen, speed: 24 + Math.random() * 12, life: 0, maxLife: 1.4 });
}

// 3. 星环波纹与 3D 多色烟花雨
const ripples = [];
function spawnStarRipple(worldPos, colorHex) {
  const count = 90;
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const sp = 2.4 + Math.random() * 1.4;
    pos[i * 3] = worldPos.x;
    pos[i * 3 + 1] = worldPos.y;
    pos[i * 3 + 2] = worldPos.z;
    vel[i * 3] = Math.cos(a) * sp;
    vel[i * 3 + 1] = (Math.random() - 0.5) * 1.2;
    vel[i * 3 + 2] = Math.sin(a) * sp;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.32,
    map: glowSpriteTex,
    color: colorHex,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const pts = new THREE.Points(geo, mat);
  scene.add(pts);
  ripples.push({ pts, vel, life: 0, maxLife: 1.15 });
}

const fireworks = [];
const fwPalette = [0xf6d38d, 0xff8dc6, 0x6cd6ff, 0xb084ff, 0x82f5d0, 0xfff5d8];
function spawnFirework(origin = null, withSound = true) {
  const count = 140;
  const center = origin || new THREE.Vector3(
    (Math.random() - 0.5) * 18,
    2.4 + Math.random() * 7.5,
    -5 - Math.random() * 10
  );
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const c1 = new THREE.Color(fwPalette[Math.floor(Math.random() * fwPalette.length)]);
  const c2 = new THREE.Color(fwPalette[Math.floor(Math.random() * fwPalette.length)]);

  for (let i = 0; i < count; i++) {
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    const sp = 2.8 + Math.random() * 4.4;
    pos[i * 3] = center.x;
    pos[i * 3 + 1] = center.y;
    pos[i * 3 + 2] = center.z;
    vel[i * 3] = Math.sin(ph) * Math.cos(th) * sp;
    vel[i * 3 + 1] = Math.cos(ph) * sp;
    vel[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * sp;
    tmpCol.copy(c1).lerp(c2, Math.random());
    col[i * 3] = tmpCol.r;
    col[i * 3 + 1] = tmpCol.g;
    col[i * 3 + 2] = tmpCol.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.36,
    map: glowSpriteTex,
    vertexColors: true,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const pts = new THREE.Points(geo, mat);
  scene.add(pts);
  fireworks.push({ pts, vel, life: 0, maxLife: 1.75 + Math.random() * 0.4 });
  if (withSound) audio.playFireworkBurst();
}

// 4. 专属心愿守护星（第四幕发射后绕蛋糕公转）
const wishGuardian = new THREE.Group();
const wishCore = new THREE.Mesh(
  new THREE.SphereGeometry(0.18, 20, 20),
  new THREE.MeshBasicMaterial({ color: 0xfff3c8 })
);
const wishHalo = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: glowSpriteTex,
    color: 0xf6d38d,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  })
);
wishHalo.scale.set(1.7, 1.7, 1);
wishGuardian.add(wishCore, wishHalo);
wishGuardian.visible = false;
worldGroup.add(wishGuardian);

/* =====================================================================
 *  九、五幕式状态机与完整交互控制
 * ===================================================================== */
const state = {
  act: 1, // 1:星历校准, 2:星图探索, 3:三重变形, 4:吹蜡烛与许愿, 5:终极祝福与登机牌
  warpSpeed: 0.4,
  litOrder: [],
  activeStar: -1,
  isCameraBusy: false,
  fireworksOn: false,
  fireworkTimer: 0,
  meteorTimer: 0,
  gyroX: 0,
  gyroY: 0,
  // 吹蜡烛状态
  blowAccum: 0,
  blowDone: false,
  isHoldingBlow: false,
  usingHoldFallback: false,
  // 心愿星与登机牌
  wishText: '',
  wishOrbitActive: false,
  wishAngle: 0,
  currentLuckyIdx: Math.floor(Math.random() * CONFIG.luckyKeywords.length)
};

// 第一幕：自动滚动校准星历数据
(function runAct1Telemetry() {
  const obj = { orbits: 0, days: 0, dist: 0 };
  const tl = gsap.timeline({
    delay: 0.35,
    onComplete: () => {
      dom.ephemerisStatus.textContent = `坐标已锁定，致 ${CONFIG.friendName} 的专属星海已就绪`;
      dom.warpBtn.disabled = false;
    }
  });
  tl.to(obj, {
    orbits: stats.orbits,
    duration: 0.9,
    ease: 'power2.out',
    onUpdate: () => {
      dom.statOrbits.textContent = `第 ${Math.round(obj.orbits)} 圈`;
    }
  }).to(obj, {
    days: stats.days,
    duration: 1.0,
    ease: 'power2.out',
    onUpdate: () => {
      dom.statDays.textContent = `${Math.round(obj.days).toLocaleString()} 天`;
    }
  }, '-=0.35').to(obj, {
    dist: stats.distanceBillionKm,
    duration: 1.0,
    ease: 'power2.out',
    onUpdate: () => {
      dom.statDistance.textContent = `约 ${Math.round(obj.dist)} 亿公里`;
    }
  }, '-=0.4');
})();

function initGyroscope() {
  const onOrient = (e) => {
    if (e.gamma == null || e.beta == null) return;
    state.gyroX = THREE.MathUtils.clamp((e.beta - 45) / 45, -1, 1) * 0.14;
    state.gyroY = THREE.MathUtils.clamp(e.gamma / 45, -1, 1) * 0.16;
  };
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().then((r) => {
        if (r === 'granted') window.addEventListener('deviceorientation', onOrient, { passive: true });
      }).catch(() => {});
    } else if (typeof DeviceOrientationEvent !== 'undefined') {
      window.addEventListener('deviceorientation', onOrient, { passive: true });
    }
  } catch (_) {}
}

// 静音切换
dom.audioToggle.addEventListener('click', () => {
  audio.unlock();
  const next = !audio.muted;
  audio.setMuted(next);
  dom.iconSoundOn.style.display = next ? 'none' : 'block';
  dom.iconSoundOff.style.display = next ? 'block' : 'none';
});

// 第一幕 -> 第二幕：启动曲速跃迁（1.8 秒光轨冲刺 -> 减速定格螺旋星系）
dom.warpBtn.addEventListener('click', () => {
  audio.unlock();
  audio.startSpacePad();
  audio.playWarpSweep();
  initGyroscope();

  dom.act1.classList.add('hidden');
  dom.audioToggle.classList.add('visible');
  state.isCameraBusy = true;

  const tl = gsap.timeline({
    onComplete: () => {
      state.act = 2;
      state.isCameraBusy = false;
      controls.enabled = true;
      dom.act2Hud.classList.add('visible');
      dom.exploreHint.classList.add('visible');
    }
  });

  // 1.8s 曲速冲刺
  tl.to(state, { warpSpeed: 95, duration: 0.75, ease: 'power2.in' })
    .to(state, { warpSpeed: 0.35, duration: 1.05, ease: 'power3.out' })
    .to(warpMat, { opacity: 0.18, duration: 1.1 }, '-=0.95')
    .to(mainMat.uniforms.uOpacity, { value: 1.0, duration: 1.2, ease: 'power2.out' }, '-=1.0')
    .to(camera.position, {
      x: 0,
      y: 3.4,
      z: getGalaxyDist(),
      duration: 1.5,
      ease: 'power3.out',
      onUpdate: () => controls.update()
    }, '-=1.1');

  // 6 颗星辰依次弹现
  starNodes.forEach((n, i) => {
    gsap.to(n.holder.scale, {
      x: 1, y: 1, z: 1,
      duration: 0.85,
      delay: 1.25 + i * 0.08,
      ease: 'back.out(1.6)'
    });
  });
});

// 第二幕：点击星辰聚焦、绘制星座连线、弹出毛玻璃卡片
function focusStar(idx) {
  const node = starNodes[idx];
  if (!node) return;

  state.activeStar = idx;
  state.isCameraBusy = true;
  controls.enabled = false;
  dom.exploreHint.classList.remove('visible');

  const worldPos = new THREE.Vector3();
  node.holder.getWorldPosition(worldPos);
  spawnStarRipple(worldPos, 0xf6d38d);

  if (!node.lit) {
    node.lit = true;
    const prevIdx = state.litOrder.length > 0 ? state.litOrder[state.litOrder.length - 1] : -1;
    state.litOrder.push(idx);
    audio.playPentatonicStar(state.litOrder.length - 1);

    node.core.material.color.setHex(0xffe7a8);
    node.halo.material.color.setHex(0xf6d38d);
    node.ring.material.color.setHex(0xf6d38d);
    node.labelEl.classList.add('lit');

    if (prevIdx !== -1) {
      connectStars(prevIdx, idx);
    }

    dom.progressText.textContent = `星图进度 ${state.litOrder.length} / ${CONFIG.stars.length}`;
    if (dom.progressDots[state.litOrder.length - 1]) {
      dom.progressDots[state.litOrder.length - 1].classList.add('lit');
    }
  } else {
    audio.playPentatonicStar(idx);
  }

  const dir = worldPos.clone().normalize();
  const camTarget = worldPos.clone().add(dir.multiplyScalar(4.4)).add(new THREE.Vector3(0, 0.85, 0));
  const lookTarget = worldPos.clone().add(new THREE.Vector3(0, -0.5, 0));

  gsap.to(camera.position, { x: camTarget.x, y: camTarget.y, z: camTarget.z, duration: 1.05, ease: 'power3.out' });
  gsap.to(controls.target, {
    x: lookTarget.x, y: lookTarget.y, z: lookTarget.z,
    duration: 1.05,
    ease: 'power3.out',
    onUpdate: () => controls.update(),
    onComplete: () => {
      state.isCameraBusy = false;
      dom.blessingIcon.textContent = node.cfg.icon;
      dom.blessingTitle.textContent = node.cfg.title;
      dom.blessingTag.textContent = node.cfg.tag;
      dom.blessingText.textContent = node.cfg.blessing;
      dom.blessingModal.classList.add('visible');
    }
  });
}

dom.closeBlessingBtn.addEventListener('click', () => {
  dom.blessingModal.classList.remove('visible');
  state.activeStar = -1;
  state.isCameraBusy = true;
  const allLit = state.litOrder.length >= CONFIG.stars.length;

  gsap.to(camera.position, { x: 0, y: 3.4, z: getGalaxyDist(), duration: 1.0, ease: 'power2.inOut' });
  gsap.to(controls.target, {
    x: 0, y: 0, z: 0,
    duration: 1.0,
    ease: 'power2.inOut',
    onUpdate: () => controls.update(),
    onComplete: () => {
      state.isCameraBusy = false;
      if (allLit && state.act === 2) {
        setTimeout(() => startAct3TripleMorph(), 400);
      } else if (state.act === 2) {
        controls.enabled = true;
        dom.exploreHint.classList.add('visible');
      }
    }
  });
});

// 一键全亮快捷按钮
dom.skipBtn.addEventListener('click', () => {
  if (state.act !== 2) return;
  dom.blessingModal.classList.remove('visible');
  // 补齐剩余星辰与连线
  starNodes.forEach((n, idx) => {
    if (!n.lit) {
      n.lit = true;
      const prev = state.litOrder.length > 0 ? state.litOrder[state.litOrder.length - 1] : -1;
      state.litOrder.push(idx);
      n.core.material.color.setHex(0xffe7a8);
      n.halo.material.color.setHex(0xf6d38d);
      n.ring.material.color.setHex(0xf6d38d);
      if (prev !== -1) connectStars(prev, idx);
    }
  });
  startAct3TripleMorph();
});

/* =====================================================================
 *  第三幕：12 秒电影级三重粒子史诗变形（星图共振 -> 立体字 -> 三层蛋糕）
 * ===================================================================== */
function startAct3TripleMorph() {
  if (state.act >= 3) return;
  state.act = 3;
  state.isCameraBusy = true;
  controls.enabled = false;

  dom.act2Hud.classList.remove('visible');
  dom.exploreHint.classList.remove('visible');
  dom.blessingModal.classList.remove('visible');
  starNodes.forEach((n) => {
    n.labelEl.style.opacity = '0';
    n.labelEl.style.pointerEvents = 'none';
  });

  // 归一化星系旋转角，避免镜头或文字反转
  galaxyPoints.rotation.y = ((galaxyPoints.rotation.y + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;

  const setCaption = (txt) => {
    dom.morphCaption.textContent = txt;
    dom.morphCaption.classList.add('visible');
  };

  setCaption('✦ 星图共振 · 能量向中心汇聚 ✦');
  audio.playMorphWhoosh();

  const orbitCam = { angle: 0, radius: getCakeDist() + 1.5, y: 2.0 };
  const tl = gsap.timeline({
    onComplete: () => {
      dom.morphCaption.classList.remove('visible');
      state.isCameraBusy = false;
      controls.enabled = true;
      enterAct4BlowCandles();
    }
  });

  // 1. 星图共振并向中心坍缩 (0s ~ 1.6s)
  tl.to(starGroup.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 1.3, ease: 'power3.in' })
    .fromTo(dom.flashOverlay, { opacity: 0 }, { opacity: 0.8, duration: 0.4, yoyo: true, repeat: 1 }, 0.9)
    .to(galaxyPoints.rotation, { y: 0, duration: 1.2, ease: 'power2.inOut' }, 0.9)

  // 2. 第一重变形：星系 -> 立体祝福字 (1.4s ~ 4.2s)，并环绕半圈展示 3 秒 (4.2s ~ 7.2s)
    .call(() => setCaption(`✦ 专属星历 · ${CONFIG.morphText} ✦`), null, 1.5)
    .to(mainMat.uniforms.uTurbulence, { value: 1.0, duration: 0.9, ease: 'power2.out' }, 1.4)
    .to(mainMat.uniforms.uMorph1, { value: 1.0, duration: 2.3, ease: 'power3.inOut' }, 1.5)
    .to(mainMat.uniforms.uTurbulence, { value: 0.0, duration: 1.3, ease: 'power2.inOut' }, 2.4)
    .to(orbitCam, {
      angle: Math.PI * 0.85,
      y: 1.6,
      duration: 3.4,
      ease: 'sine.inOut',
      onUpdate: () => {
        camera.position.set(
          Math.sin(orbitCam.angle) * orbitCam.radius,
          orbitCam.y,
          Math.cos(orbitCam.angle) * orbitCam.radius
        );
        controls.target.set(0, 0.6, 0);
        controls.update();
      }
    }, 3.7)

  // 3. 第二重变形：立体字 -> 三层发光生日蛋糕 + 烛火 + 八音盒 (7.3s ~ 11.8s)
    .call(() => {
      setCaption('✦ 生日快乐 · 专属星光蛋糕已点亮 ✦');
      audio.playMorphWhoosh();
      audio.startBirthdaySong();
    }, null, 7.3)
    .to(mainMat.uniforms.uTurbulence, { value: 0.95, duration: 0.85, ease: 'power2.out' }, 7.3)
    .to(mainMat.uniforms.uMorph2, { value: 1.0, duration: 2.5, ease: 'power3.inOut' }, 7.5)
    .to(mainMat.uniforms.uTurbulence, { value: 0.0, duration: 1.3, ease: 'power2.inOut' }, 8.6)
    .to(camera.position, {
      x: 0,
      y: 2.3,
      z: getCakeDist(),
      duration: 2.8,
      ease: 'power2.inOut',
      onUpdate: () => controls.update()
    }, 7.6)
    .to(controls.target, {
      x: 0,
      y: 0.35,
      z: 0,
      duration: 2.8,
      ease: 'power2.inOut',
      onUpdate: () => controls.update()
    }, 7.6)
    .to(flameMat.uniforms.uVisible, { value: 1.0, duration: 1.1, ease: 'power2.out' }, 9.6);
}

/* =====================================================================
 *  第四幕：真·声控吹蜡烛（带长按兜底）& 放飞心愿星
 * ===================================================================== */
function switchToHoldFallback(reasonText = '长按下方圆形按钮蓄力吹灭蜡烛') {
  audio.stopMicBlowDetector();
  state.usingHoldFallback = true;
  dom.micStatus.textContent = reasonText;
  dom.blowMeterWrap.style.display = 'none';
  dom.holdBlowWrap.classList.add('active');
  dom.switchHoldBtn.style.display = 'none';
}

function enterAct4BlowCandles() {
  state.act = 4;
  state.blowAccum = 0;
  state.blowDone = false;
  state.usingHoldFallback = false;

  dom.blowMeterWrap.style.display = 'block';
  dom.blowMeterFill.style.width = '0%';
  dom.holdBlowWrap.classList.remove('active');
  dom.switchHoldBtn.style.display = 'inline-block';
  dom.micStatus.textContent = '请许个愿，对着手机麦克风吹灭蜡烛';
  dom.blowRingProgress.style.strokeDashoffset = '314.16';
  dom.blowPanel.classList.add('visible');

  // 请求麦克风实时监测，若被拒或微信拦截自动切换为长按蓄力按钮
  audio.startMicBlowDetector(
    (level) => {
      if (state.blowDone || state.usingHoldFallback) return;
      const clamped = Math.min(1, level);
      flameMat.uniforms.uBlow.value = THREE.MathUtils.lerp(flameMat.uniforms.uBlow.value, clamped, 0.3);
      dom.blowMeterFill.style.width = `${Math.round(clamped * 100)}%`;

      if (clamped > 0.32) {
        state.blowAccum += 0.022;
        if (state.blowAccum >= 0.8) {
          triggerCandleExtinguish();
        }
      } else {
        state.blowAccum = Math.max(0, state.blowAccum - 0.01);
      }
    },
    () => switchToHoldFallback('请许个愿，长按下方按钮吹灭蜡烛')
  );
}

dom.switchHoldBtn.addEventListener('click', () => {
  switchToHoldFallback('请许个愿，长按下方按钮吹灭蜡烛');
});

// 长按蓄力吹灭交互
dom.holdBlowBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (!state.blowDone) state.isHoldingBlow = true;
});
const stopHold = () => { state.isHoldingBlow = false; };
dom.holdBlowBtn.addEventListener('pointerup', stopHold);
dom.holdBlowBtn.addEventListener('pointercancel', stopHold);
dom.holdBlowBtn.addEventListener('pointerleave', stopHold);

function triggerCandleExtinguish() {
  if (state.blowDone) return;
  state.blowDone = true;
  state.isHoldingBlow = false;
  audio.stopMicBlowDetector();
  dom.blowPanel.classList.remove('visible');

  // 火焰化作金色星尘升腾消散
  gsap.to(flameMat.uniforms.uExtinguish, { value: 1.0, duration: 1.9, ease: 'power2.out' });
  gsap.to(flameMat.uniforms.uBlow, { value: 0, duration: 0.5 });

  // 全屏多色 3D 烟花雨齐放
  state.fireworksOn = true;
  for (let i = 0; i < 8; i++) {
    setTimeout(() => {
      spawnFirework(
        new THREE.Vector3((Math.random() - 0.5) * 16, 2.5 + Math.random() * 7.5, -4 - Math.random() * 8),
        i % 2 === 0
      );
    }, i * 220);
  }

  // 弹出放飞心愿星输入框
  setTimeout(() => {
    dom.wishInput.value = '';
    dom.wishModal.classList.add('visible');
  }, 1900);
}

// 放飞心愿星彗星动画
function launchWishComet(wishStr) {
  state.wishText = wishStr;
  dom.wishModal.classList.remove('visible');

  if (wishStr) {
    audio.playPentatonicStar(5);
    wishGuardian.visible = true;
    wishGuardian.position.set(0, -6.5, 9.5);

    const trailInterval = setInterval(() => {
      const p = wishGuardian.position;
      for (let k = 0; k < 4; k++) {
        const idx = trailCursor;
        trailCursor = (trailCursor + 1) % TRAIL_MAX;
        const i3 = idx * 3;
        trailPos[i3] = p.x + (Math.random() - 0.5) * 0.2;
        trailPos[i3 + 1] = p.y + (Math.random() - 0.5) * 0.2;
        trailPos[i3 + 2] = p.z + (Math.random() - 0.5) * 0.2;
        trailVel[i3] = (Math.random() - 0.5) * 0.4;
        trailVel[i3 + 1] = -0.3;
        trailVel[i3 + 2] = (Math.random() - 0.5) * 0.4;
        trailLife[idx] = 1.0;
      }
    }, 35);

    gsap.to(wishGuardian.position, {
      x: 4.3,
      y: 2.4,
      z: 0,
      duration: 1.65,
      ease: 'power2.out',
      onComplete: () => {
        clearInterval(trailInterval);
        spawnStarRipple(wishGuardian.position.clone(), 0xf6d38d);
        state.wishOrbitActive = true;
        state.wishAngle = 0;
        enterAct5FinalCard();
      }
    });
  } else {
    enterAct5FinalCard();
  }
}

dom.launchWishBtn.addEventListener('click', () => launchWishComet(dom.wishInput.value.trim()));
dom.skipWishBtn.addEventListener('click', () => launchWishComet(''));

/* =====================================================================
 *  第五幕：终极祝福与星际生日登机牌
 * ===================================================================== */
function enterAct5FinalCard() {
  state.act = 5;
  dom.finalCard.classList.add('visible');
}

function renderTicketPreview() {
  const lucky = CONFIG.luckyKeywords[state.currentLuckyIdx % CONFIG.luckyKeywords.length];
  const dataUrl = generateBoardingPass({
    friendName: CONFIG.friendName,
    stats,
    lucky,
    wishText: state.wishText,
    stars: CONFIG.stars,
    litOrder: state.litOrder
  });
  dom.ticketPreview.src = dataUrl;
  return dataUrl;
}

dom.openTicketBtn.addEventListener('click', () => {
  renderTicketPreview();
  dom.ticketModal.classList.add('visible');
});

dom.closeTicketBtn.addEventListener('click', () => {
  dom.ticketModal.classList.remove('visible');
});

dom.rerollTicketBtn.addEventListener('click', () => {
  state.currentLuckyIdx = (state.currentLuckyIdx + 1) % CONFIG.luckyKeywords.length;
  audio.playPentatonicStar(state.currentLuckyIdx % 6);
  renderTicketPreview();
});

dom.downloadTicketBtn.addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = dom.ticketPreview.src;
  a.download = `${CONFIG.friendName}-星际生日登机牌.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
});

// 重温星海
dom.replayBtn.addEventListener('click', () => {
  dom.finalCard.classList.remove('visible');
  dom.ticketModal.classList.remove('visible');
  audio.stopBirthdaySong();
  state.fireworksOn = false;
  state.wishOrbitActive = false;
  wishGuardian.visible = false;
  state.isCameraBusy = true;
  controls.enabled = false;

  // 清空星座连线并重置 6 颗星辰
  constellationLines.forEach((rec) => {
    starGroup.remove(rec.line);
    rec.line.geometry.dispose();
    rec.line.material.dispose();
  });
  constellationLines.length = 0;
  state.litOrder = [];
  dom.progressText.textContent = `星图进度 0 / ${CONFIG.stars.length}`;
  dom.progressDots.forEach((d) => d.classList.remove('lit'));

  starNodes.forEach((n) => {
    n.lit = false;
    n.core.material.color.setHex(n.cfg.color);
    n.halo.material.color.setHex(n.cfg.color);
    n.ring.material.color.setHex(n.cfg.color);
    n.labelEl.classList.remove('lit');
    n.labelEl.style.pointerEvents = 'auto';
  });

  gsap.to(flameMat.uniforms.uVisible, { value: 0, duration: 0.4 });
  gsap.set(flameMat.uniforms.uExtinguish, { value: 0 });
  gsap.to(starGroup.scale, { x: 1, y: 1, z: 1, duration: 1.2, delay: 0.5, ease: 'back.out(1.4)' });
  gsap.to(mainMat.uniforms.uMorph2, { value: 0, duration: 1.4, ease: 'power2.inOut' });
  gsap.to(mainMat.uniforms.uMorph1, {
    value: 0,
    duration: 1.4,
    ease: 'power2.inOut',
    onComplete: () => {
      state.act = 2;
      state.isCameraBusy = false;
      controls.enabled = true;
      dom.act2Hud.classList.add('visible');
      dom.exploreHint.classList.add('visible');
    }
  });
  gsap.to(camera.position, { x: 0, y: 3.4, z: getGalaxyDist(), duration: 1.5, ease: 'power2.inOut' });
  gsap.to(controls.target, {
    x: 0, y: 0, z: 0,
    duration: 1.5,
    ease: 'power2.inOut',
    onUpdate: () => controls.update()
  });
});

/* =====================================================================
 *  十、移动端指针交互（点击星辰 + 空白处滑动生成金色星尘）
 * ===================================================================== */
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let pointerStart = { x: 0, y: 0, t: 0, down: false };

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerStart = { x: e.clientX, y: e.clientY, t: performance.now(), down: true };
});

renderer.domElement.addEventListener('pointermove', (e) => {
  if (!pointerStart.down || state.act < 2) return;
  emitFingerStardust(e.clientX, e.clientY);
});

renderer.domElement.addEventListener('pointerup', (e) => {
  const wasDown = pointerStart.down;
  pointerStart.down = false;
  if (!wasDown || state.act !== 2 || state.isCameraBusy || state.activeStar !== -1) return;

  const dist = Math.hypot(e.clientX - pointerStart.x, e.clientY - pointerStart.y);
  const dt = performance.now() - pointerStart.t;
  if (dist > 24 || dt > 500) return;

  ndc.x = (e.clientX / window.innerWidth) * 2 - 1;
  ndc.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(hitMeshes, false);
  if (hits.length > 0) {
    focusStar(hits[0].object.userData.starIndex);
  }
});

/* =====================================================================
 *  十一、主渲染循环
 * ===================================================================== */
const clock = new THREE.Clock();
const projVec = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  // 更新着色器时间与音频律动
  mainMat.uniforms.uTime.value = elapsed;
  flameMat.uniforms.uTime.value = elapsed;
  const beat = audio.getAudioBeat();
  mainMat.uniforms.uAudioBeat.value = THREE.MathUtils.lerp(mainMat.uniforms.uAudioBeat.value, beat, 0.18);

  // 1. 更新曲速星轨
  const wArr = warpGeo.attributes.position.array;
  const streakLen = 0.35 + state.warpSpeed * 0.24;
  for (let i = 0; i < WARP_COUNT; i++) {
    const i3 = i * 3;
    const i6 = i * 6;
    warpBase[i3 + 2] += state.warpSpeed * dt * 2.2;
    if (warpBase[i3 + 2] > 26) warpBase[i3 + 2] = -140;
    const x = warpBase[i3];
    const y = warpBase[i3 + 1];
    const z = warpBase[i3 + 2];
    wArr[i6] = x; wArr[i6 + 1] = y; wArr[i6 + 2] = z;
    wArr[i6 + 3] = x; wArr[i6 + 4] = y; wArr[i6 + 5] = z - streakLen;
  }
  warpGeo.attributes.position.needsUpdate = true;

  // 2. 星系 / 蛋糕优雅旋转与陀螺仪视差
  if (state.act <= 2) {
    galaxyPoints.rotation.y += dt * 0.075;
    starGroup.rotation.y += dt * 0.055;
  } else if (state.act >= 4) {
    galaxyPoints.rotation.y = THREE.MathUtils.lerp(galaxyPoints.rotation.y, Math.sin(elapsed * 0.25) * 0.2, dt * 1.5);
    flamePoints.rotation.y = galaxyPoints.rotation.y;
  }

  worldGroup.rotation.x = THREE.MathUtils.lerp(worldGroup.rotation.x, state.gyroX, 0.05);
  worldGroup.rotation.z = THREE.MathUtils.lerp(worldGroup.rotation.z, -state.gyroY * 0.65, 0.05);

  // 3. 6 颗星辰呼吸与星座连线更新
  if (state.act === 2) {
    starNodes.forEach((n) => {
      const pulse = 1 + Math.sin(elapsed * 2.7 + n.phase) * 0.16;
      const base = n.lit ? 2.2 : 1.8;
      n.halo.scale.set(base * pulse, base * pulse, 1);
      n.ring.rotation.z += dt * 0.65;
      n.holder.position.y = n.baseY + Math.sin(elapsed * 1.3 + n.phase) * 0.15;
    });
    updateConstellationLines();
  }

  // 更新 2D 星辰悬浮标签
  const showLabels = state.act === 2 && state.activeStar === -1 && !state.isCameraBusy;
  starNodes.forEach((n) => {
    if (!showLabels) {
      n.labelEl.style.opacity = '0';
      n.labelEl.style.pointerEvents = 'none';
      return;
    }
    n.holder.getWorldPosition(projVec);
    projVec.project(camera);
    if (projVec.z > 1) {
      n.labelEl.style.opacity = '0';
      n.labelEl.style.pointerEvents = 'none';
      return;
    }
    n.labelEl.style.left = `${(projVec.x * 0.5 + 0.5) * window.innerWidth}px`;
    n.labelEl.style.top = `${(-projVec.y * 0.5 + 0.5) * window.innerHeight}px`;
    n.labelEl.style.opacity = '1';
    n.labelEl.style.pointerEvents = 'auto';
  });

  // 4. 长按蓄力吹蜡烛逻辑（兜底模式）
  if (state.act === 4 && state.usingHoldFallback && !state.blowDone) {
    if (state.isHoldingBlow) {
      state.blowAccum = Math.min(1, state.blowAccum + dt * 1.15);
      flameMat.uniforms.uBlow.value = THREE.MathUtils.lerp(flameMat.uniforms.uBlow.value, 0.9, 0.15);
      if (state.blowAccum >= 1) triggerCandleExtinguish();
    } else {
      state.blowAccum = Math.max(0, state.blowAccum - dt * 1.5);
      flameMat.uniforms.uBlow.value = THREE.MathUtils.lerp(flameMat.uniforms.uBlow.value, 0, 0.12);
    }
    dom.blowRingProgress.style.strokeDashoffset = `${314.16 * (1 - state.blowAccum)}`;
  }

  // 5. 心愿守护星公转
  if (state.wishOrbitActive) {
    state.wishAngle += dt * 0.55;
    wishGuardian.position.set(
      Math.cos(state.wishAngle) * 4.4,
      2.3 + Math.sin(state.wishAngle * 2) * 0.35,
      Math.sin(state.wishAngle) * 4.4
    );
  }

  // 6. 指尖金色星尘轨迹更新
  for (let i = 0; i < TRAIL_MAX; i++) {
    const i3 = i * 3;
    if (trailLife[i] > 0) {
      trailLife[i] -= dt * 1.25;
      trailPos[i3] += trailVel[i3] * dt;
      trailPos[i3 + 1] += trailVel[i3 + 1] * dt;
      trailPos[i3 + 2] += trailVel[i3 + 2] * dt;
      if (trailLife[i] <= 0) {
        trailPos[i3] = 9999; trailPos[i3 + 1] = 9999; trailPos[i3 + 2] = 9999;
      }
    }
  }
  trailGeo.attributes.position.needsUpdate = true;

  // 7. 随机 3D 流星
  state.meteorTimer += dt;
  if (state.act >= 2 && state.meteorTimer > 4.2) {
    state.meteorTimer = 0;
    spawnMeteor();
  }
  for (let i = meteors.length - 1; i >= 0; i--) {
    const m = meteors[i];
    m.life += dt;
    if (m.life >= m.maxLife) {
      scene.remove(m.line);
      m.line.geometry.dispose();
      m.line.material.dispose();
      meteors.splice(i, 1);
      continue;
    }
    m.head.addScaledVector(m.dir, m.speed * dt);
    const tail = m.head.clone().sub(m.dir.clone().multiplyScalar(m.tailLen));
    const arr = m.line.geometry.attributes.position.array;
    arr[0] = m.head.x; arr[1] = m.head.y; arr[2] = m.head.z;
    arr[3] = tail.x; arr[4] = tail.y; arr[5] = tail.z;
    m.line.geometry.attributes.position.needsUpdate = true;
    m.line.material.opacity = 1 - m.life / m.maxLife;
  }

  // 8. 星环波纹与 3D 烟花雨更新
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    r.life += dt;
    const t = r.life / r.maxLife;
    if (t >= 1) {
      scene.remove(r.pts);
      r.pts.geometry.dispose();
      r.pts.material.dispose();
      ripples.splice(i, 1);
      continue;
    }
    const arr = r.pts.geometry.attributes.position.array;
    for (let j = 0; j < arr.length; j += 3) {
      arr[j] += r.vel[j] * dt;
      arr[j + 1] += r.vel[j + 1] * dt;
      arr[j + 2] += r.vel[j + 2] * dt;
      r.vel[j] *= 0.95; r.vel[j + 1] *= 0.95; r.vel[j + 2] *= 0.95;
    }
    r.pts.geometry.attributes.position.needsUpdate = true;
    r.pts.material.opacity = 1 - t;
  }

  if (state.fireworksOn) {
    state.fireworkTimer += dt;
    if (state.fireworkTimer > 1.25) {
      state.fireworkTimer = 0;
      spawnFirework(null, false);
    }
  }
  for (let i = fireworks.length - 1; i >= 0; i--) {
    const f = fireworks[i];
    f.life += dt;
    const t = f.life / f.maxLife;
    if (t >= 1) {
      scene.remove(f.pts);
      f.pts.geometry.dispose();
      f.pts.material.dispose();
      fireworks.splice(i, 1);
      continue;
    }
    const arr = f.pts.geometry.attributes.position.array;
    for (let j = 0; j < arr.length; j += 3) {
      arr[j] += f.vel[j] * dt;
      arr[j + 1] += f.vel[j + 1] * dt;
      arr[j + 2] += f.vel[j + 2] * dt;
      f.vel[j] *= 0.975;
      f.vel[j + 1] = f.vel[j + 1] * 0.975 - 1.5 * dt;
      f.vel[j + 2] *= 0.975;
    }
    f.pts.geometry.attributes.position.needsUpdate = true;
    f.pts.material.opacity = Math.pow(1 - t, 1.3);
  }

  if (controls.enabled) controls.update();
  composer.render();
}

animate();

/* =====================================================================
 *  十二、横竖屏自适应
 * ===================================================================== */
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const pr = Math.min(window.devicePixelRatio, 2);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h);
  composer.setPixelRatio(pr);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
  mainMat.uniforms.uPixelRatio.value = pr;
  flameMat.uniforms.uPixelRatio.value = pr;
});
