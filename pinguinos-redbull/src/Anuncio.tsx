import React from 'react';
import {
  AbsoluteFill, Img, Sequence, staticFile, useCurrentFrame, interpolate, spring, Easing, random,
} from 'remotion';
import {loadFont} from '@remotion/fonts';
import {Audio, getInputProps} from 'remotion';

loadFont({family: 'AntonLocal', url: staticFile('Anton.ttf')});
const ANTON = 'AntonLocal';
const INTER = 'Inter, sans-serif';

const FPS = 30;
// Escenas [inicio, fin)
const SC = {
  intro: [0, 72],
  calor: [72, 180],
  amigo: [180, 228],
  camina: [228, 288],
  pisa: [288, 336],
  lata: [336, 426],
  trago: [426, 498],
  fria: [498, 600],
  remate: [600, 680],
  cierre: [680, 790],
} as const;
export const TOTAL = 790;

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const ease = Easing.bezier(0.2, 0.8, 0.2, 1);

// ---------- Panel (las fotos son de 1376x768) ----------
const PW = 1376, PH = 768;
const S = 1080 / PH;
const OX = (1920 - PW * S) / 2;

type Cam = {zoom?: number; fx?: number; fy?: number; shake?: number; rot?: number};
const Panel: React.FC<{bg: string; cam?: Cam; children?: React.ReactNode; bgFilter?: string}> = ({bg, cam = {}, children, bgFilter}) => {
  const frame = useCurrentFrame();
  const {zoom = 1, fx = PW / 2, fy = PH / 2, shake = 0, rot = 0} = cam;
  const sx = shake * (random(`sx${frame}`) - 0.5) * 2;
  const sy = shake * (random(`sy${frame}`) - 0.5) * 2;
  // centra el punto focal (fx,fy) y hace zoom
  const lim = (v: number, m: number) => Math.max(-m, Math.min(m, v));
  const tx = lim((PW / 2 - fx) * zoom, (zoom - 1) * PW / 2 + 25);
  const ty = lim((PH / 2 - fy) * zoom, (zoom - 1) * PH / 2 + 15);
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: '#cfe0ea'}}>
      <div style={{position: 'absolute', left: OX, top: 0, width: PW, height: PH, transformOrigin: '0 0', transform: `scale(${S})`}}>
        <div style={{position: 'absolute', inset: 0, transformOrigin: '50% 50%', transform: `translate(${tx + sx}px, ${ty + sy}px) scale(${zoom}) rotate(${rot}deg)`}}>
          <Img src={staticFile(bg)} style={{position: 'absolute', left: -30, top: -20, width: PW + 60, height: PH + 40, filter: bgFilter}} />
          {children}
        </div>
      </div>
    </AbsoluteFill>
  );
};

type Box = [number, number, number, number];
const Peng: React.FC<{src: string; box: Box; dx?: number; dy?: number; rot?: number; sx?: number; sy?: number; shadow?: boolean; children?: React.ReactNode; filter?: string}> = ({
  src, box, dx = 0, dy = 0, rot = 0, sx = 1, sy = 1, shadow = true, children, filter,
}) => {
  const [x0, y0, x1, y1] = box;
  const w = x1 - x0, h = y1 - y0;
  return (
    <>
      {shadow && (
        <div style={{position: 'absolute', left: x0 + dx - w * 0.05, top: y1 - 16 + Math.max(0, dy) * 0, width: w * 1.1, height: 30,
          background: 'radial-gradient(ellipse at center, rgba(60,80,110,0.45), rgba(60,80,110,0) 70%)', transform: `scaleX(${1 - Math.min(0.4, -Math.min(0, dy) / 200)})`}} />
      )}
      <div style={{position: 'absolute', left: x0 + dx, top: y0 + dy, width: w, height: h, transformOrigin: '50% 100%', transform: `rotate(${rot}deg) scale(${sx}, ${sy})`}}>
        <Img src={staticFile(src)} style={{width: '100%', height: '100%', filter}} />
        {children}
      </div>
    </>
  );
};

const BOX = {
  frontL: [372, 83, 665, 719] as Box,
  frontR: [717, 100, 1011, 730] as Box,
  sideL: [325, 87, 695, 724] as Box,
  sideR: [664, 113, 1008, 733] as Box,
  backL: [381, 104, 664, 712] as Box,
  backR: [698, 102, 980, 728] as Box,
  topL: [310, 249, 658, 650] as Box,
  topR: [714, 186, 1048, 585] as Box,
};


// ---------- Rig con articulaciones (partes recortadas de la foto) ----------
type Part = {src: string; pivot: [number, number]; rot?: number; dx?: number; dy?: number; sy?: number; children?: React.ReactNode};
const RigPart: React.FC<Part> = ({src, pivot, rot = 0, dx = 0, dy = 0, sy = 1, children}) => (
  <div style={{position: 'absolute', inset: 0, transformOrigin: `${pivot[0]}px ${pivot[1]}px`, transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg) scaleY(${sy})`}}>
    <Img src={staticFile(src)} style={{position: 'absolute', left: 0, top: 0, width: '100%', height: '100%'}} />
    {children}
  </div>
);
type FrontPose = {flipRsy?: number; over?: React.ReactNode; head?: number; headDy?: number; flipL?: number; flipR?: number; body?: number; breathe?: number; dx?: number; dy?: number; sx?: number; sy?: number; canR?: React.ReactNode};
const FRONT = {
  p_front_L: {box: [372, 83, 665, 719] as Box, neck: [146, 92] as [number, number], shL: [58, 116] as [number, number], shR: [235, 116] as [number, number]},
  p_front_R: {box: [717, 100, 1011, 730] as Box, neck: [147, 89] as [number, number], shL: [58, 116] as [number, number], shR: [236, 116] as [number, number]},
};
const RigFront: React.FC<{who: 'p_front_L' | 'p_front_R'; pose: FrontPose; filter?: string; shadow?: boolean}> = ({who, pose, filter, shadow = true}) => {
  const R = FRONT[who];
  const [x0, y0, x1, y1] = R.box;
  const w = x1 - x0, h = y1 - y0;
  const {head = 0, headDy = 0, flipL = 0, flipR = 0, body = 0, breathe = 0, dx = 0, dy = 0, sx = 1, sy = 1, canR, flipRsy = 1, over} = pose;
  return (
    <>
      {shadow && <div style={{position: 'absolute', left: x0 + dx - w * 0.05, top: y1 - 16, width: w * 1.1, height: 30, background: 'radial-gradient(ellipse at center, rgba(60,80,110,0.45), rgba(60,80,110,0) 70%)'}} />}
      <div style={{position: 'absolute', left: x0 + dx, top: y0 + dy, width: w, height: h, transformOrigin: '50% 100%', transform: `rotate(${body}deg) scale(${sx * (1 - breathe * 0.4)}, ${sy * (1 + breathe)})`, filter}}>
        <RigPart src={`rig/${who}_body.png`} pivot={[w / 2, h]} />
        <RigPart src={`rig/${who}_flipL.png`} pivot={R.shL} rot={flipL} />
        <RigPart src={`rig/${who}_head.png`} pivot={R.neck} rot={head} dy={headDy} />
        {over}
        <RigPart src={`rig/${who}_flipR.png`} pivot={R.shR} rot={flipR} sy={flipRsy}>{canR}</RigPart>
      </div>
    </>
  );
};
type SidePose = {head?: number; flip?: number; foot?: [number, number]; body?: number; dx?: number; dy?: number};
const RigSide: React.FC<{box: Box; pose: SidePose}> = ({box, pose}) => {
  const [x0, y0, x1, y1] = box;
  const w = x1 - x0, h = y1 - y0;
  const {head = 0, flip = 0, foot = [0, 0], body = 0, dx = 0, dy = 0} = pose;
  return (
    <>
      <div style={{position: 'absolute', left: x0 + dx - w * 0.05, top: y1 - 16, width: w * 1.1, height: 30, background: 'radial-gradient(ellipse at center, rgba(60,80,110,0.45), rgba(60,80,110,0) 70%)', transform: `scaleX(${1 - Math.min(0.3, -dy / 60)})`}} />
      <div style={{position: 'absolute', left: x0 + dx, top: y0, width: w, height: h}}>
        <RigPart src="rig/p_side_L_foot.png" pivot={[230, 610]} dx={foot[0]} dy={foot[1]} rot={foot[1] * 0.8} />
        <div style={{position: 'absolute', inset: 0, transformOrigin: '170px 630px', transform: `translateY(${dy}px) rotate(${body}deg)`}}>
          <RigPart src="rig/p_side_L_body.png" pivot={[w / 2, h]} />
          <RigPart src="rig/p_side_L_head.png" pivot={[230, 125]} rot={head} />
          <RigPart src="rig/p_side_L_flip.png" pivot={[205, 210]} rot={flip} />
        </div>
      </div>
    </>
  );
};

// Habla: pequeños golpes de cabeza en cada sílaba
const talk = (f: number, from: number, to: number, speed = 2.3) => (f >= from && f < to ? Math.abs(Math.sin((f - from) / speed)) : 0);


// ---------- Planos con fotos nuevas (v3) ----------
type Layer = {src: string; box: Box; rot?: number; dx?: number; dy?: number; sx?: number; sy?: number; origin?: string};
const PhotoShot: React.FC<{img: string; cam?: Cam; layers: Layer[]; parallax?: number; bgFilter?: string; children?: React.ReactNode}> = ({img, cam = {}, layers, parallax = 0.25, bgFilter, children}) => {
  const frame = useCurrentFrame();
  const W = 1920, H = 1072;
  const {zoom = 1, fx = W / 2, fy = H / 2, shake = 0, rot = 0} = cam;
  const sx = shake * (random(`psx${frame}`) - 0.5) * 2;
  const sy = shake * (random(`psy${frame}`) - 0.5) * 2;
  const lim = (v: number, m: number) => Math.max(-m, Math.min(m, v));
  const tx = lim((W / 2 - fx) * zoom, (zoom - 1) * W / 2 + 10);
  const ty = lim((H / 2 - fy) * zoom, (zoom - 1) * H / 2 + 6);
  const pz = 1 + (zoom - 1) * parallax;
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: '#dfe8ee'}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '0 0', transform: `scale(${1080 / H})`}}>
        <div style={{position: 'absolute', inset: 0, transformOrigin: '50% 50%', transform: `translate(${tx + sx}px, ${ty + sy}px) scale(${zoom}) rotate(${rot}deg)`}}>
          <Img src={staticFile(img)} style={{position: 'absolute', left: -12, top: -8, width: W + 24, height: H + 16, filter: bgFilter ?? 'blur(1.5px)'}} />
          <div style={{position: 'absolute', inset: 0, transformOrigin: `${fx}px ${fy}px`, transform: `scale(${pz})`}}>
            {layers.map((l, i) => {
              const [x0, y0, x1, y1] = l.box;
              return (
                <div key={i} style={{position: 'absolute', left: x0 + (l.dx ?? 0), top: y0 + (l.dy ?? 0), width: x1 - x0, height: y1 - y0, transformOrigin: l.origin ?? '50% 100%',
                  transform: `rotate(${l.rot ?? 0}deg) scale(${l.sx ?? 1}, ${l.sy ?? 1})`}}>
                  <Img src={staticFile(l.src)} style={{width: '100%', height: '100%'}} />
                </div>
              );
            })}
            {children}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
const V3 = {
  duo: [[341, 114, 1055, 1016], [1102, 159, 1602, 1011]] as Box[],
  storm: [[106, 160, 897, 1053], [971, 173, 1710, 1072]] as Box[],
  step: [[346, 44, 1358, 956]] as Box[],
  top: [[416, 0, 919, 909], [1012, 0, 1517, 553]] as Box[],
};

// ---------- Efectos ----------
const beat = (frame: number, period = 15) => {
  const t = frame % period;
  return Math.exp(-t / 4);
};

const Snow: React.FC<{n?: number; speed?: number; seed?: string; color?: string; big?: number}> = ({n = 70, speed = 1, seed = 's', color = 'white', big = 1}) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {new Array(n).fill(0).map((_, i) => {
        const r = (k: string) => random(`${seed}${k}${i}`);
        const size = (2 + r('s') * 7) * big;
        const vy = (0.8 + r('v') * 2.2) * speed;
        const x = (r('x') * 2000 + Math.sin((frame + r('p') * 100) / (20 + r('w') * 20)) * 30) % 2000 - 40;
        const y = ((r('y') * 1200 + frame * vy * (size / 4)) % 1200) - 60;
        return <div key={i} style={{position: 'absolute', left: x, top: y, width: size, height: size, borderRadius: '50%', background: color, opacity: 0.35 + r('o') * 0.55, filter: size > 7 ? 'blur(2px)' : 'blur(0.5px)'}} />;
      })}
    </AbsoluteFill>
  );
};

const Grain: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{pointerEvents: 'none', mixBlendMode: 'overlay', opacity: 0.22}}>
      <svg width="1920" height="1080">
        <filter id={`grain${frame}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={frame % 50} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="1920" height="1080" filter={`url(#grain${frame})`} />
      </svg>
    </AbsoluteFill>
  );
};

const Vignette: React.FC<{strength?: number; tint?: string}> = ({strength = 0.55, tint = '0,10,30'}) => (
  <AbsoluteFill style={{pointerEvents: 'none', background: `radial-gradient(ellipse at center, rgba(${tint},0) 50%, rgba(${tint},${strength}) 100%)`}} />
);

// Separación RGB (aberración cromática) para glitches
const RGBSplit: React.FC<{amount: number; children: React.ReactNode; slices?: boolean}> = ({amount, children, slices}) => {
  const frame = useCurrentFrame();
  if (amount < 0.3) return <AbsoluteFill>{children}</AbsoluteFill>;
  const chans: [string, number][] = [['r', -amount], ['g', 0], ['b', amount]];
  return (
    <AbsoluteFill style={{background: 'black'}}>
      <svg width="0" height="0" style={{position: 'absolute'}}>
        <filter id="chR"><feColorMatrix type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" /></filter>
        <filter id="chG"><feColorMatrix type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" /></filter>
        <filter id="chB"><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" /></filter>
      </svg>
      {chans.map(([c, off]) => (
        <AbsoluteFill key={c} style={{mixBlendMode: 'screen', filter: `url(#ch${c.toUpperCase()})`, transform: `translate(${off}px, ${off * 0.3}px)`}}>
          {children}
        </AbsoluteFill>
      ))}
      {slices && new Array(6).fill(0).map((_, i) => {
        const y = random(`gl${frame}${i}`) * 1080;
        const h = 8 + random(`gh${frame}${i}`) * 60;
        const off = (random(`go${frame}${i}`) - 0.5) * amount * 8;
        return (
          <div key={i} style={{position: 'absolute', left: 0, top: y, width: 1920, height: h, overflow: 'hidden'}}>
            <div style={{position: 'absolute', left: off, top: -y, width: 1920, height: 1080}}>{children}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// Envoltorio de escena: transiciones de entrada / salida
type Tr = 'zoom' | 'whip' | 'glitch' | 'punch' | 'none';
const Scene: React.FC<{dur: number; tin?: Tr; tout?: Tr; children: React.ReactNode}> = ({dur, tin = 'none', tout = 'none', children}) => {
  const f = useCurrentFrame();
  let scale = 1, blur = 0, tx = 0, rgb = 0;
  if (tin === 'zoom') { scale *= interpolate(f, [0, 9], [1.7, 1], {...clamp, easing: ease}); blur += interpolate(f, [0, 7], [14, 0], clamp); }
  if (tin === 'punch') { scale *= interpolate(f, [0, 6], [1.25, 1], {...clamp, easing: ease}); }
  if (tin === 'whip') { tx += interpolate(f, [0, 7], [200, 0], {...clamp, easing: ease}); scale *= interpolate(f, [0, 7], [1.3, 1], {...clamp, easing: ease}); blur += interpolate(f, [0, 6], [22, 0], clamp); }
  if (tin === 'glitch') rgb = Math.max(rgb, interpolate(f, [0, 6], [30, 0], clamp));
  const o = dur - f;
  if (tout === 'zoom') { scale *= interpolate(o, [0, 7], [2.6, 1], {...clamp, easing: Easing.in(Easing.cubic)}); blur += interpolate(o, [0, 6], [16, 0], clamp); }
  if (tout === 'whip') { tx += interpolate(o, [0, 6], [-200, 0], {...clamp, easing: Easing.in(Easing.cubic)}); scale *= interpolate(o, [0, 6], [1.3, 1], {...clamp, easing: Easing.in(Easing.cubic)}); blur += interpolate(o, [0, 6], [22, 0], clamp); }
  if (tout === 'glitch') rgb = Math.max(rgb, interpolate(o, [0, 6], [30, 0], clamp));
  return (
    <AbsoluteFill style={{transform: `translateX(${tx}px) scale(${scale})`, filter: blur > 0.2 ? `blur(${blur}px)` : undefined}}>
      <RGBSplit amount={rgb} slices={rgb > 8}>{children}</RGBSplit>
    </AbsoluteFill>
  );
};

// Texto cinético palabra por palabra
const Kinetic: React.FC<{words: string[]; start: number; times?: number[]; gap?: number; size?: number; x?: number; y?: number; color?: string; shiver?: boolean; align?: 'center' | 'left'; maxW?: number; stroke?: string}> = ({
  words, start, gap = 6, size = 150, x = 960, y = 540, color = 'white', shiver = false, align = 'center', maxW = 1600, stroke, times,
}) => {
  const f = useCurrentFrame();
  return (
    <div style={{position: 'absolute', left: align === 'center' ? x - maxW / 2 : x, top: y, width: maxW, transform: 'translateY(-50%)', display: 'flex', flexWrap: 'wrap', justifyContent: align === 'center' ? 'center' : 'flex-start', gap: `0 ${size * 0.22}px`, lineHeight: 1.0}}>
      {words.map((w, i) => {
        const t = times ? f - times[i] : f - start - i * gap;
        if (t < 0) return null;
        const sp = spring({frame: t, fps: FPS, config: {damping: 11, stiffness: 180, mass: 0.6}});
        const sc = interpolate(sp, [0, 1], [2.4, 1]);
        const bl = interpolate(t, [0, 4], [10, 0], clamp);
        const jx = shiver ? (random(`jx${f}${i}`) - 0.5) * 7 : 0;
        const jy = shiver ? (random(`jy${f}${i}`) - 0.5) * 7 : 0;
        return (
          <span key={i} style={{fontFamily: ANTON, fontSize: size, color, textTransform: 'uppercase', display: 'inline-block', opacity: interpolate(t, [0, 3], [0, 1], clamp),
            transform: `translate(${jx}px, ${jy}px) scale(${sc})`, filter: `blur(${bl}px)`, WebkitTextStroke: stroke,
            textShadow: `-4px 0 0 rgba(255,40,80,0.55), 4px 0 0 rgba(0,220,255,0.55), 0 10px 40px rgba(0,0,0,0.45)`}}>
            {w}
          </span>
        );
      })}
    </div>
  );
};

const Tag: React.FC<{text: string; start: number; x: number; y: number; color?: string}> = ({text, start, x, y, color = '#1b4dd8'}) => {
  const f = useCurrentFrame();
  const t = f - start;
  if (t < 0) return null;
  const sp = spring({frame: t, fps: FPS, config: {damping: 14}});
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `scale(${sp}) rotate(-3deg)`, transformOrigin: '0 50%', background: color, color: 'white', fontFamily: INTER, fontWeight: 800, fontSize: 30, letterSpacing: 2, padding: '8px 18px', borderRadius: 10, boxShadow: '0 8px 24px rgba(0,0,0,0.3)'}}>
      {text}
    </div>
  );
};

// Termómetro HUD
const Thermo: React.FC<{value: number; x?: number; y?: number; hot?: number}> = ({value, x = 1560, y = 60, hot = 0}) => {
  const fill = interpolate(value, [-80, 40], [0.05, 1], clamp);
  const col = hot > 0.5 ? '#ff4a3d' : '#5ad1ff';
  return (
    <div style={{position: 'absolute', left: x, top: y, display: 'flex', alignItems: 'center', gap: 18, padding: '14px 26px 14px 18px', borderRadius: 60,
      background: 'rgba(10,20,40,0.45)', backdropFilter: 'blur(10px)', border: '2px solid rgba(255,255,255,0.35)', boxShadow: '0 10px 30px rgba(0,0,0,0.25)'}}>
      <svg width="34" height="90" viewBox="0 0 34 90">
        <rect x="10" y="4" width="14" height="62" rx="7" fill="rgba(255,255,255,0.85)" />
        <rect x="13" y={8 + 56 * (1 - fill)} width="8" height={56 * fill + 4} rx="4" fill={col} />
        <circle cx="17" cy="74" r="13" fill={col} stroke="rgba(255,255,255,0.85)" strokeWidth="3" />
      </svg>
      <div style={{fontFamily: ANTON, fontSize: 64, color: 'white', minWidth: 170, textAlign: 'right', textShadow: '0 4px 14px rgba(0,0,0,0.35)'}}>
        {value > 0 ? '+' : ''}{Math.round(value)}°C
      </div>
    </div>
  );
};

// Gotas de sudor
const Sweat: React.FC<{x: number; y: number; start: number; n?: number}> = ({x, y, start, n = 6}) => {
  const f = useCurrentFrame();
  return (
    <>
      {new Array(n).fill(0).map((_, i) => {
        const period = 26;
        const t = (f - start - i * 7);
        if (t < 0) return null;
        const tt = t % period;
        const side = i % 2 === 0 ? -1 : 1;
        const px = x + side * (24 + random(`swx${i}`) * 30) + side * tt * 1.6;
        const py = y + random(`swy${i}`) * 30 - 10 + tt * tt * 0.35 - tt * 3;
        const op = interpolate(tt, [0, 3, period - 6, period], [0, 1, 1, 0], clamp);
        return (
          <svg key={i} width="26" height="36" viewBox="0 0 26 36" style={{position: 'absolute', left: px, top: py, opacity: op, transform: `rotate(${side * -20}deg)`}}>
            <path d="M13 1 C13 1 2 16 2 23 a11 11 0 0 0 22 0 C24 16 13 1 13 1Z" fill="#9fe3ff" stroke="#e9fbff" strokeWidth="2" />
            <ellipse cx="9" cy="23" rx="3" ry="5" fill="white" opacity="0.8" />
          </svg>
        );
      })}
    </>
  );
};

// Líneas de calor que suben
const HeatLines: React.FC<{x: number; y: number; w: number}> = ({x, y, w}) => {
  const f = useCurrentFrame();
  return (
    <svg width={w} height={260} style={{position: 'absolute', left: x, top: y - 260, overflow: 'visible'}}>
      {[0, 1, 2].map((i) => {
        const t = (f + i * 12) % 36;
        const yy = 220 - t * 5;
        const op = interpolate(t, [0, 8, 28, 36], [0, 0.9, 0.9, 0], clamp);
        const xx = w * (0.25 + i * 0.25);
        return <path key={i} d={`M${xx} ${yy} q 14 -20 0 -40 q -14 -20 0 -40`} stroke="#ff7a3d" strokeWidth="7" fill="none" strokeLinecap="round" opacity={op} />;
      })}
    </svg>
  );
};

// Líneas de velocidad / anime
const SpeedLines: React.FC<{opacity: number; color?: string}> = ({opacity, color = 'white'}) => {
  const f = useCurrentFrame();
  if (opacity <= 0.01) return null;
  return (
    <AbsoluteFill style={{opacity, pointerEvents: 'none'}}>
      <svg width="1920" height="1080">
        {new Array(46).fill(0).map((_, i) => {
          const a = (i / 46) * Math.PI * 2 + random(`sl${i}${Math.floor(f / 2)}`) * 0.12;
          const r0 = 380 + random(`sr${i}${Math.floor(f / 2)}`) * 220;
          const r1 = 1300;
          const wdt = 0.012 + random(`sw${i}`) * 0.02;
          const p = (r: number, aa: number) => `${960 + Math.cos(aa) * r},${540 + Math.sin(aa) * r}`;
          return <polygon key={i} points={`${p(r0, a)} ${p(r1, a - wdt)} ${p(r1, a + wdt)}`} fill={color} opacity={0.75} />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

// Escarcha que avanza desde los bordes
const Frost: React.FC<{amount: number}> = ({amount}) => {
  const f = useCurrentFrame();
  if (amount <= 0.01) return null;
  const cracks = new Array(14).fill(0).map((_, i) => {
    const corner = i % 4;
    const cx = corner % 2 === 0 ? 0 : 1920;
    const cy = corner < 2 ? 0 : 1080;
    let x = cx, y = cy;
    const pts = [`${x},${y}`];
    const dirx = cx === 0 ? 1 : -1, diry = cy === 0 ? 1 : -1;
    for (let k = 0; k < 7; k++) {
      x += dirx * (40 + random(`cx${i}${k}`) * 90);
      y += diry * (20 + random(`cy${i}${k}`) * 80);
      pts.push(`${x},${y}`);
    }
    return pts.join(' ');
  });
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill style={{background: `radial-gradient(ellipse at center, rgba(200,235,255,0) ${interpolate(amount, [0, 1], [95, 38])}%, rgba(225,245,255,${0.95 * amount}) 100%)`}} />
      <AbsoluteFill style={{background: `rgba(120,190,255,${0.18 * amount})`, mixBlendMode: 'screen'}} />
      <svg width="1920" height="1080" style={{position: 'absolute'}}>
        {cracks.map((d, i) => (
          <polyline key={i} points={d} fill="none" stroke="white" strokeWidth={2 + (i % 3)} opacity={0.8 * amount}
            strokeDasharray="1400" strokeDashoffset={1400 * (1 - Math.min(1, amount * 1.1))} />
        ))}
        {new Array(40).fill(0).map((_, i) => {
          const edge = i % 4;
          const t = random(`fc${i}`);
          const d = random(`fd${i}`) * 220 * amount;
          const x = edge === 0 ? t * 1920 : edge === 1 ? 1920 - d : edge === 2 ? t * 1920 : d;
          const y = edge === 0 ? d : edge === 1 ? t * 1080 : edge === 2 ? 1080 - d : t * 1080;
          const s = 10 + random(`fs${i}`) * 22;
          return (
            <g key={i} transform={`translate(${x} ${y}) rotate(${random(`fr${i}`) * 60 + f * 0.3})`} opacity={0.85 * amount}>
              {[0, 60, 120].map((r) => <line key={r} x1={-s} y1={0} x2={s} y2={0} stroke="white" strokeWidth="2.5" transform={`rotate(${r})`} />)}
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

// Lata con brillo que barre
const Can: React.FC<{src?: string; w: number; sweep?: number; style?: React.CSSProperties; frost?: number}> = ({src = 'can_front.png', w, sweep = -1, style, frost = 0}) => {
  const h = w * (1362 / 481);
  return (
    <div style={{position: 'absolute', width: w, height: h, ...style}}>
      <Img src={staticFile(src)} style={{width: '100%', height: '100%'}} />
      {/* brillo */}
      <div style={{position: 'absolute', inset: 0, WebkitMaskImage: `url(${staticFile(src)})`, WebkitMaskSize: '100% 100%', mixBlendMode: 'screen',
        background: `linear-gradient(105deg, rgba(255,255,255,0) ${sweep * 100 - 18}%, rgba(255,255,255,0.85) ${sweep * 100}%, rgba(255,255,255,0) ${sweep * 100 + 18}%)`}} />
      {/* escarcha / condensación */}
      {frost > 0 && (
        <div style={{position: 'absolute', inset: 0, WebkitMaskImage: `url(${staticFile(src)})`, WebkitMaskSize: '100% 100%', opacity: frost}}>
          {new Array(60).fill(0).map((_, i) => {
            const s = 3 + random(`dr${i}`) * 9;
            return <div key={i} style={{position: 'absolute', left: `${random(`dx${i}`) * 100}%`, top: `${random(`dy${i}`) * 100}%`, width: s, height: s * 1.25, borderRadius: '50%',
              background: 'radial-gradient(circle at 35% 30%, rgba(255,255,255,0.95), rgba(220,240,255,0.35) 45%, rgba(120,150,180,0.25) 80%)'}} />;
          })}
          <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(235,248,255,0.35), rgba(235,248,255,0) 25%, rgba(235,248,255,0) 80%, rgba(235,248,255,0.4))'}} />
        </div>
      )}
    </div>
  );
};

// Vapor frío
const Mist: React.FC<{x: number; y: number; w: number; amount?: number}> = ({x, y, w, amount = 1}) => {
  const f = useCurrentFrame();
  return (
    <>
      {new Array(10).fill(0).map((_, i) => {
        const t = (f * 0.8 + i * 13) % 90;
        const px = x + (random(`mx${i}`) - 0.5) * w + Math.sin((f + i * 20) / 15) * 20;
        const py = y - t * 3.2;
        const s = 60 + t * 2.2;
        const op = interpolate(t, [0, 15, 70, 90], [0, 0.45, 0.25, 0], clamp) * amount;
        return <div key={i} style={{position: 'absolute', left: px - s / 2, top: py - s / 2, width: s, height: s, borderRadius: '50%', background: 'rgba(235,248,255,1)', filter: 'blur(26px)', opacity: op}} />;
      })}
    </>
  );
};

// Fondo oscuro helado para planos de producto
const IceStage: React.FC<{hue?: number}> = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 55%, #2a5fb8 0%, #0d2357 45%, #050b1f 100%)'}}>
      {/* aurora */}
      {[0, 1, 2].map((i) => (
        <div key={i} style={{position: 'absolute', left: -200 + i * 300 + Math.sin((f + i * 40) / 40) * 120, top: -150 + i * 40, width: 1400, height: 420, borderRadius: '50%',
          background: i === 1 ? 'rgba(90,255,200,0.22)' : 'rgba(110,170,255,0.22)', filter: 'blur(80px)', transform: `rotate(${-12 + i * 9}deg)`}} />
      ))}
      {/* rayos de luz */}
      <svg width="1920" height="1080" style={{position: 'absolute', opacity: 0.25}}>
        {new Array(9).fill(0).map((_, i) => {
          const a = -Math.PI / 2 + (i - 4) * 0.16 + Math.sin(f / 50 + i) * 0.03;
          return <polygon key={i} points={`960,-200 ${960 + Math.cos(a - 0.04) * 1600},${-200 + Math.sin(a - 0.04) * -1600} ${960 + Math.cos(a + 0.04) * 1600},${-200 + Math.sin(a + 0.04) * -1600}`} fill="white" />;
        })}
      </svg>
      {/* piso de hielo reflejante */}
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 300, background: 'linear-gradient(180deg, rgba(160,210,255,0) 0%, rgba(160,210,255,0.18) 30%, rgba(10,30,70,0.6) 100%)'}} />
    </AbsoluteFill>
  );
};

const Flash: React.FC<{at: number[]; color?: string; len?: number}> = ({at, color = 'white', len = 6}) => {
  const f = useCurrentFrame();
  let o = 0;
  for (const a of at) o = Math.max(o, interpolate(f, [a - 2, a, a + len], [0, 1, 0], clamp));
  return o > 0.01 ? <AbsoluteFill style={{background: color, opacity: o}} /> : null;
};

// ======================= ESCENAS =======================

const Intro: React.FC = () => {
  const f = useCurrentFrame();
  const zoom = interpolate(f, [0, 72], [1.0, 1.18]);
  const temp = interpolate(f, [8, 40], [0, -38], {...clamp, easing: ease});
  const lineW = interpolate(f, [4, 22], [0, 520], {...clamp, easing: ease});
  return (
    <AbsoluteFill>
      <Panel bg="bg_p_back.jpg" cam={{zoom, fx: 688, fy: 330}} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(10,30,70,0.25), rgba(10,30,70,0) 40%, rgba(255,255,255,0) 70%, rgba(10,30,70,0.3))'}} />
      <Snow n={90} speed={1.2} seed="intro" />
      <div style={{position: 'absolute', left: 120, top: 760}}>
        <div style={{fontFamily: INTER, fontWeight: 700, fontSize: 30, color: 'white', letterSpacing: 10, opacity: interpolate(f, [4, 12], [0, 1], clamp), textShadow: '0 3px 12px rgba(0,0,0,0.4)'}}>
          POLO · 14:32 HS
        </div>
        <div style={{height: 4, width: lineW, background: 'white', margin: '14px 0 10px', boxShadow: '0 0 20px rgba(255,255,255,0.8)'}} />
      </div>
      <Kinetic words={['un', 'día', 'normal', 'en', 'el', 'polo']} start={12} gap={5} size={120} x={120} y={900} align="left" maxW={1700} />
      <Thermo value={temp} />
    </AbsoluteFill>
  );
};

const Calor: React.FC = () => {
  const f = useCurrentFrame();
  // palabras: ¡QUÉ / CALOR / QUE / HACE!
  const wordAt = [36, 44, 52, 57];
  let punch = 0;
  for (const w of wordAt) punch += interpolate(f - w, [0, 2, 10], [0, 1, 0], clamp);
  const zoom = interpolate(f, [0, 25, 30, 108], [1.0, 1.06, 1.22, 1.3], {...clamp, easing: ease}) + punch * 0.05 + beat(f) * 0.01;
  const talkAmt = talk(f, 4, 26) * 0.6 + talk(f, 34, 62);
  const hot = interpolate(f, [0, 40], [0.2, 1], clamp);
  return (
    <AbsoluteFill>
      <PhotoShot img="v3/duo_bg.jpg" cam={{zoom, fx: interpolate(f, [0, 30], [960, 760], clamp), fy: interpolate(f, [0, 30], [540, 420], clamp), shake: punch * 10}}
        bgFilter={`blur(1.5px) saturate(${1 + hot * 0.3}) sepia(${hot * 0.2})`}
        layers={[
          {src: 'v3/duo_1.png', box: V3.duo[1], rot: Math.sin(f / 20) * 0.8 - interpolate(f, [60, 80], [0, 2.5], clamp), sy: 1 + Math.sin(f / 14) * 0.004},
          {src: 'v3/duo_0.png', box: V3.duo[0], rot: Math.sin(f / 4.5) * 0.9 - talkAmt * 0.8, dy: -Math.abs(Math.sin(f / 4.5)) * 5, sy: 1 + Math.abs(Math.sin(f / 5)) * 0.014 + talkAmt * 0.01, sx: 1 - Math.abs(Math.sin(f / 5)) * 0.006},
        ]}>
        <Sweat x={735} y={170} start={6} n={8} />
        <div style={{position: 'absolute', left: 560, top: 60}}><HeatLines x={0} y={0} w={300} /></div>
      </PhotoShot>
      {/* tinte de calor */}
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 15% 10%, rgba(255,150,60,0.22), rgba(255,80,40,0) 45%)', mixBlendMode: 'screen', opacity: hot}} />
      <Snow n={40} speed={0.6} seed="calor" />
      <Tag text="CARLOS" start={6} x={140} y={170} color="#e2452e" />
      <Kinetic words={['¡Qué', 'calor', 'que', 'hace!']} start={0} times={wordAt} size={170} x={1180} y={560} maxW={1300} />
      {/* palabra a palabra: offsets individuales */}
      <Thermo value={-38} />
    </AbsoluteFill>
  );
};

const Amigo: React.FC = () => {
  const f = useCurrentFrame();
  const zoom = interpolate(f, [0, 48], [1.12, 1.3]);
  const nod = talk(f, 8, 22, 2);
  return (
    <AbsoluteFill>
      <PhotoShot img="v3/storm_bg.jpg" cam={{zoom, fx: 1340, fy: 380}} parallax={0.5}
        layers={[
          {src: 'v3/storm_0.png', box: V3.storm[0], dx: interpolate(f, [0, 48], [0, -30]), rot: Math.sin(f / 3.5) * 1.2},
          {src: 'v3/storm_1.png', box: V3.storm[1], origin: '60% 100%', rot: interpolate(f, [0, 10], [0, -2], {...clamp, easing: ease}) - nod * 1.2, sy: 1 + Math.sin(f / 12) * 0.004},
        ]} />
      <Snow n={140} speed={2.4} seed="storm" big={1.2} />
      <Kinetic words={['¿calor?']} start={8} size={190} x={520} y={540} maxW={800} />
      <div style={{position: 'absolute', left: 1180, top: 900, fontFamily: INTER, fontWeight: 800, fontSize: 36, color: 'white', letterSpacing: 3, opacity: interpolate(f, [18, 24], [0, 1], clamp),
        background: 'rgba(10,30,70,0.55)', padding: '10px 20px', borderRadius: 10}}>
        SENSACIÓN TÉRMICA: −45 °C
      </div>
      <Thermo value={-38} />
    </AbsoluteFill>
  );
};


const Pisada: React.FC<{f: number}> = ({f}) => {
  // f: 0..20 ; el golpe es en f=11 (frame global 279)
  const hit = 11;
  const zoom = interpolate(f, [0, hit, hit + 3, 20], [1.1, 1.25, 1.6, 1.68], {...clamp, easing: ease});
  const press = interpolate(f, [hit - 3, hit, hit + 4], [0, 1, 0.3], clamp);
  return (
    <AbsoluteFill>
      <PhotoShot img="v3/step_bg.jpg" cam={{zoom, fx: 1450, fy: 900, shake: f >= hit ? interpolate(f, [hit, 20], [18, 2], clamp) : 0}} parallax={0.4}
        layers={[{src: 'v3/step_0.png', box: V3.step[0], dy: -interpolate(f, [0, hit - 3], [14, 0], clamp) + press * 4, sy: 1 - press * 0.02, rot: interpolate(f, [0, hit], [-1.5, 0], clamp)}]} />
      <SpeedLines opacity={interpolate(f, [hit, hit + 2, 20], [0, 0.9, 0.3], clamp)} />
      {f >= hit && (
        <div style={{position: 'absolute', left: 1080, top: 640, transform: `rotate(-8deg) scale(${spring({frame: f - hit, fps: FPS, config: {damping: 8}})})`,
          fontFamily: ANTON, fontSize: 170, color: '#ffd23a', WebkitTextStroke: '6px #1b2a6b', textShadow: '0 12px 0 #1b2a6b'}}>
          ¡CLANK!
        </div>
      )}
    </AbsoluteFill>
  );
};

const Camina: React.FC = () => {
  const f = useCurrentFrame();
  if (f >= 40) return <Pisada f={f - 40} />;
  const step = f / 7;
  const dx = interpolate(f, [0, 60], [-260, 120], clamp);
  const waddle = Math.sin(step * Math.PI) * 5;
  const bob = -Math.abs(Math.sin(step * Math.PI)) * 10;
  // al final pisa algo: congelado
  const stop = interpolate(f, [48, 52], [0, 1], clamp);
  const zoom = interpolate(f, [0, 48, 52, 60], [1.15, 1.25, 1.7, 1.8], {...clamp, easing: ease});
  return (
    <AbsoluteFill>
      <Panel bg="bg_p_side.jpg" cam={{zoom, fx: interpolate(f, [0, 60], [420, 640]), fy: interpolate(f, [0, 48, 52], [420, 420, 640], clamp), shake: stop > 0 ? (1 - interpolate(f, [52, 60], [0, 1], clamp)) * 14 : 0}}>
        <Peng src="p_side_R.png" box={[BOX.sideR[0] + 160, BOX.sideR[1], BOX.sideR[2] + 160, BOX.sideR[3]]} />
        <RigSide box={BOX.sideL} pose={{
          dx, body: waddle * (1 - stop) + stop * -6, dy: bob * (1 - stop),
          foot: [Math.max(0, Math.sin(step * Math.PI)) * 18 * (1 - stop), -Math.max(0, Math.sin(step * Math.PI)) * 14 * (1 - stop)],
          flip: Math.sin(step * Math.PI) * 9 * (1 - stop) + stop * -25,
          head: Math.sin(step * Math.PI + 1) * 3 * (1 - stop) + stop * 14,
        }} />
      </Panel>
      <SpeedLines opacity={interpolate(f, [50, 52, 60], [0, 0.9, 0.3], clamp)} />
      {f >= 51 && (
        <div style={{position: 'absolute', left: 1080, top: 640, transform: `rotate(-8deg) scale(${spring({frame: f - 51, fps: FPS, config: {damping: 8}})})`,
          fontFamily: ANTON, fontSize: 170, color: '#ffd23a', WebkitTextStroke: '6px #1b2a6b', textShadow: '0 12px 0 #1b2a6b'}}>
          ¡CLANK!
        </div>
      )}
    </AbsoluteFill>
  );
};

const Pisa: React.FC = () => {
  const f = useCurrentFrame();
  const zoom = interpolate(f, [0, 10, 48], [1.5, 1.2, 1.32], {...clamp, easing: ease});
  const look = interpolate(f, [4, 16], [0, 1], {...clamp, easing: ease});
  const peck = f > 28 ? Math.max(0, Math.sin((f - 28) / 3)) : 0;
  return (
    <AbsoluteFill>
      <PhotoShot img="v3/top_bg.jpg" cam={{zoom, fx: 1000, fy: 820}} parallax={0.3}
        layers={[
          {src: 'v3/top_1.png', box: V3.top[1], origin: '50% 10%', rot: look * 3, dy: look * 6},
          {src: 'v3/top_0.png', box: V3.top[0], origin: '50% 10%', rot: -look * 1.5 + peck * 1.2, dy: peck * 6},
        ]} />
      <Kinetic words={['¿eh?', '¿y', 'esto?']} start={0} times={[9, 26, 33]} size={150} x={960} y={190} maxW={1200} />
    </AbsoluteFill>
  );
};

const Lata: React.FC = () => {
  const f = useCurrentFrame();
  const rise = spring({frame: f, fps: FPS, config: {damping: 13, stiffness: 90}});
  const rotY = interpolate(f, [0, 90], [-26, 14]);
  const sweep = interpolate(f, [14, 50], [-0.3, 1.3], clamp);
  const sweep2 = interpolate(f, [60, 86], [-0.3, 1.3], clamp);
  const w = 300;
  const h = w * (1362 / 481);
  return (
    <AbsoluteFill>
      <IceStage />
      {/* texto gigante detrás */}
      <div style={{position: 'absolute', left: 0, right: 0, top: 260, textAlign: 'center', fontFamily: ANTON, fontSize: 380, lineHeight: 1,
        color: 'transparent', WebkitTextStroke: '3px rgba(255,255,255,0.45)', letterSpacing: 20, transform: `translateX(${interpolate(f, [0, 90], [120, -120])}px)`, opacity: interpolate(f, [4, 14], [0, 1], clamp)}}>
        BIEN FRÍA
      </div>
      <Mist x={960} y={900} w={500} />
      <div style={{position: 'absolute', left: 960 - w / 2, top: 540 - h / 2 + interpolate(rise, [0, 1], [500, 0]), perspective: 1400}}>
        <div style={{transform: `rotateY(${rotY}deg) rotateZ(${interpolate(f, [0, 90], [-5, 3])}deg)`, transformStyle: 'preserve-3d', width: w, height: h, position: 'relative',
          filter: 'drop-shadow(0 40px 60px rgba(0,0,0,0.55)) drop-shadow(0 0 40px rgba(120,190,255,0.45))'}}>
          <Can w={w} sweep={Math.max(sweep < 1.29 ? sweep : -1, sweep2)} frost={1} style={{left: 0, top: 0}} />
        </div>
      </div>
      {/* reflejo */}
      <div style={{position: 'absolute', left: 960 - w / 2, top: 540 + h / 2 + 10 + interpolate(rise, [0, 1], [500, 0]), width: w, height: h * 0.35, overflow: 'hidden', opacity: 0.25,
        transform: `scaleY(-1)`, WebkitMaskImage: 'linear-gradient(0deg, rgba(0,0,0,1), rgba(0,0,0,0) 80%)'}}>
        <Img src={staticFile('can_front.png')} style={{width: w, height: h, marginTop: -h * 0.65}} />
      </div>
      <Snow n={60} speed={0.5} seed="lata" big={1.3} />
      <Kinetic words={['-38', '°C']} start={30} gap={4} size={110} x={330} y={840} maxW={500} />
    </AbsoluteFill>
  );
};

const Trago: React.FC = () => {
  const f = useCurrentFrame();
  const lift = interpolate(f, [0, 20], [0, 1], {...clamp, easing: ease});
  const tilt = interpolate(f, [18, 32], [0, 1], {...clamp, easing: ease});
  const gulp = f > 34 ? Math.max(0, Math.sin((f - 34) / 3)) : 0;
  const zoom = interpolate(f, [0, 72], [1.6, 1.8]);
  const canW = 64;
  const canH = canW * (1362 / 481);
  // la aleta sube hacia la cámara (se acorta) con la lata hasta el pico
  const flipR = interpolate(lift, [0, 1], [-6, 160]);
  const flipRsy = interpolate(lift, [0, 0.5, 1], [1, 0.6, 0.33]);
  const bx = interpolate(lift, [0, 1], [300, 152]);
  const by = interpolate(lift, [0, 1], [420, 84]);
  const crot = interpolate(lift, [0, 1], [-15, -95]) + tilt * -45;
  const can = (
    <div style={{position: 'absolute', left: bx - canW / 2, top: by - canH * 0.04, width: canW, height: canH, transform: `rotate(${crot}deg)`, transformOrigin: '50% 4%'}}>
      <Can w={canW} frost={1} sweep={interpolate(f, [0, 30], [-0.3, 1.3], clamp)} />
    </div>
  );
  return (
    <AbsoluteFill>
      <Panel bg="bg_p_front.jpg" cam={{zoom, fx: 560, fy: 230}}>
        <RigFront who="p_front_R" pose={{head: interpolate(f, [10, 20], [0, -8], clamp), breathe: Math.sin(f / 14) * 0.006, flipL: 3, flipR: -3}} />
        <RigFront who="p_front_L" pose={{
          flipR, flipRsy, flipL: 10 + gulp * 6,
          head: tilt * -7 + gulp * 2.5, headDy: -gulp * 1,
          body: tilt * -2, breathe: gulp * 0.012,
          over: can,
        }} />
      </Panel>
      {f >= 36 && (
        <div style={{position: 'absolute', left: 1180, top: 760, fontFamily: ANTON, fontSize: 110, color: 'white', transform: `rotate(6deg) scale(${spring({frame: f - 36, fps: FPS, config: {damping: 9}})})`,
          textShadow: '-4px 0 0 rgba(255,40,80,0.55), 4px 0 0 rgba(0,220,255,0.55), 0 10px 30px rgba(0,0,0,0.4)'}}>
          *glu glu glu*
        </div>
      )}
      <Snow n={40} speed={0.6} seed="trago" />
    </AbsoluteFill>
  );
};

const Fria: React.FC = () => {
  const f = useCurrentFrame();
  const hit = 6;
  const punch = interpolate(f, [hit, hit + 3, hit + 14], [0, 1, 0], clamp);
  const zoom = interpolate(f, [0, hit, hit + 4, 102], [1.7, 1.7, 2.5, 2.65], {...clamp, easing: ease});
  const frost = interpolate(f, [hit, hit + 30], [0, 1], {...clamp, easing: ease});
  const shiver = f > hit ? 4 + frost * 6 : 0;
  const temp = interpolate(f, [hit, hit + 40], [-38, -89], {...clamp, easing: ease});
  return (
    <AbsoluteFill>
      <Panel bg="bg_p_front.jpg" cam={{zoom, fx: 518, fy: 160, shake: shiver + punch * 20}} bgFilter={`saturate(${1 - frost * 0.4}) hue-rotate(${frost * -10}deg) brightness(${1 + frost * 0.1})`}>
        <RigFront who="p_front_R" pose={{head: interpolate(f, [hit, hit + 8], [0, -10], clamp), flipL: interpolate(f, [hit, hit + 8], [0, 15], clamp), flipR: interpolate(f, [hit, hit + 8], [0, -15], clamp)}} />
        <RigFront who="p_front_L" pose={{
          sy: 1 + punch * 0.06, sx: 1 - punch * 0.03,
          flipL: f > hit ? 38 + Math.sin(f * 2.7) * 4 : 6, flipR: f > hit ? -38 - Math.sin(f * 2.9) * 4 : -6,
          head: f > hit ? interpolate(f, [hit, hit + 6], [0, 6], clamp) * (f < hit + 30 ? 1 : 0.4) + Math.sin(f * 3.1) * 2 + talk(f, 42, 82, 2.2) * 3.5 : 0,
          headDy: f > hit ? -1 - talk(f, 42, 82, 2.2) * 1.2 : 0,
          body: f > hit ? Math.sin(f * 2.3) * 1.2 : 0,
        }} filter={`saturate(${1 - frost * 0.5}) brightness(${1 + frost * 0.15}) hue-rotate(${frost * -15}deg)`} />
      </Panel>
      <SpeedLines opacity={interpolate(f, [hit, hit + 2, hit + 22], [0, 1, 0.25], clamp)} color="#e8f7ff" />
      <Snow n={110} speed={1.6} seed="fria" big={1.4} />
      <Frost amount={frost} />
      <Kinetic words={['uuuh...']} start={hit + 2} size={150} x={360} y={330} maxW={600} shiver color="#eaf8ff" />
      <Kinetic words={['¡qué', 'fría', 'que', 'está!']} start={0} times={[44, 54, 66, 73]} size={185} x={960} y={820} maxW={1800} shiver />
      <Thermo value={temp} />
    </AbsoluteFill>
  );
};

const Remate: React.FC = () => {
  const f = useCurrentFrame();
  const zoom = interpolate(f, [0, 80], [1.25, 1.05], {...clamp, easing: Easing.out(Easing.quad)});
  return (
    <AbsoluteFill>
      <Panel bg="bg_p_back.jpg" cam={{zoom, fx: 688, fy: 420}}>
        <Peng src="p_back_L.png" box={BOX.backL} filter="saturate(0.9) brightness(1.05) hue-rotate(-6deg)" />
        <Peng src="p_back_R.png" box={BOX.backR} rot={interpolate(f, [6, 14], [0, -3], clamp)} />
      </Panel>
      <Snow n={50} speed={0.5} seed="remate" />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(0,0,0,0) 60%, rgba(5,15,35,0.55))'}} />
      {/* subtítulo seco */}
      <div style={{position: 'absolute', left: 0, right: 0, top: 880, textAlign: 'center', fontFamily: INTER, fontWeight: 800, fontSize: 64, color: 'white',
        opacity: interpolate(f, [10, 16], [0, 1], clamp), transform: `translateY(${interpolate(f, [10, 18], [20, 0], {...clamp, easing: ease})}px)`, textShadow: '0 4px 18px rgba(0,0,0,0.6)'}}>
        “Estamos en el polo, Carlos.”
      </div>
    </AbsoluteFill>
  );
};

const Cierre: React.FC = () => {
  const f = useCurrentFrame();
  const sp = spring({frame: f, fps: FPS, config: {damping: 12, stiffness: 120}});
  const w = 250;
  const h = w * (1362 / 481);
  const fade = interpolate(f, [92, 110], [0, 1], clamp);
  return (
    <AbsoluteFill>
      <IceStage />
      <Mist x={620} y={900} w={400} />
      <div style={{position: 'absolute', left: 620 - w / 2, top: 540 - h / 2 + interpolate(sp, [0, 1], [400, 0]), transform: `rotate(${interpolate(sp, [0, 1], [-25, -6])}deg)`,
        filter: 'drop-shadow(0 40px 60px rgba(0,0,0,0.55)) drop-shadow(0 0 50px rgba(120,190,255,0.5))'}}>
        <Can w={w} frost={1} sweep={interpolate(f, [16, 50], [-0.3, 1.3], clamp)} />
      </div>
      <div style={{position: 'absolute', left: 900, top: 330, width: 900}}>
        <Kinetic words={['Refresca', 'hasta', 'en', 'el', 'polo.']} start={12} gap={5} size={140} x={0} y={160} align="left" maxW={900} />
        <div style={{marginTop: 340, fontFamily: INTER, fontWeight: 700, fontSize: 32, color: 'rgba(255,255,255,0.85)', letterSpacing: 4, opacity: interpolate(f, [40, 50], [0, 1], clamp)}}>
          BEBERLA BIEN FRÍA. SIEMPRE.
        </div>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 40, textAlign: 'center', fontFamily: INTER, fontWeight: 500, fontSize: 22, color: 'rgba(255,255,255,0.7)', letterSpacing: 2}}>
        Anuncio no oficial · fan made · no afiliado a la marca
      </div>
      <Snow n={50} speed={0.4} seed="cierre" />
      <AbsoluteFill style={{background: 'black', opacity: fade}} />
    </AbsoluteFill>
  );
};


// ---------- Sonido ----------
const WITH_AUDIO = Boolean((getInputProps() as {withAudio?: boolean}).withAudio);
const S_: React.FC<{at: number; src: string; vol?: number; dur?: number; loop?: boolean}> = ({at, src, vol = 1, dur, loop}) => (
  <Sequence from={at} durationInFrames={dur}>
    <Audio src={staticFile(`sfx/${src}.mp3`)} volume={vol} loop={loop} />
  </Sequence>
);
const SoundTrack: React.FC = () => {
  if (!WITH_AUDIO) return null;
  return (
    <>
      <Sequence from={0} durationInFrames={TOTAL}>
        <Audio src={staticFile('sfx/wind.mp3')} loop volume={(f) => interpolate(f, [0, 12, TOTAL - 40, TOTAL], [0, 0.4, 0.3, 0], clamp)} />
      </Sequence>
      {/* voces */}
      <S_ at={74} src="v_calor" />
      <S_ at={172} src="v_qcalor" />
      <S_ at={292} src="v_esto" />
      <S_ at={499} src="v_fria" />
      <S_ at={608} src="v_polo" />
      {/* efectos */}
      <S_ at={230} src="steps" vol={0.8} dur={49} />
      <S_ at={279} src="clank" />
      <S_ at={428} src="open" vol={0.9} />
      <S_ at={458} src="gulp" vol={0.9} />
      <S_ at={504} src="freeze" vol={0.85} />
      {[66, 175, 223, 330, 420, 593].map((t) => <S_ key={t} at={t} src="whoosh" vol={0.55} dur={20} />)}
      {[336, 504, 680].map((t) => <S_ key={`b${t}`} at={t} src="boom" vol={0.7} dur={60} />)}
    </>
  );
};

// ======================= COMPOSICIÓN =======================
const seq = (k: keyof typeof SC) => ({from: SC[k][0], durationInFrames: SC[k][1] - SC[k][0]});

export const Anuncio: React.FC = () => {
  const f = useCurrentFrame();
  const flashes = [SC.calor[0], SC.pisa[0], SC.lata[0], SC.fria[0] + 6, SC.cierre[0]];
  return (
    <AbsoluteFill style={{background: 'black'}}>
      <Sequence {...seq('intro')}><Scene dur={72} tout="zoom"><Intro /></Scene></Sequence>
      <Sequence {...seq('calor')}><Scene dur={108} tin="zoom" tout="glitch"><Calor /></Scene></Sequence>
      <Sequence {...seq('amigo')}><Scene dur={48} tin="glitch" tout="whip"><Amigo /></Scene></Sequence>
      <Sequence {...seq('camina')}><Scene dur={60} tin="whip"><Camina /></Scene></Sequence>
      <Sequence {...seq('pisa')}><Scene dur={48} tin="punch" tout="glitch"><Pisa /></Scene></Sequence>
      <Sequence {...seq('lata')}><Scene dur={90} tin="glitch" tout="whip"><Lata /></Scene></Sequence>
      <Sequence {...seq('trago')}><Scene dur={72} tin="whip"><Trago /></Scene></Sequence>
      <Sequence {...seq('fria')}><Scene dur={102} tin="punch" tout="zoom"><Fria /></Scene></Sequence>
      <Sequence {...seq('remate')}><Scene dur={80} tin="zoom" tout="glitch"><Remate /></Scene></Sequence>
      <Sequence {...seq('cierre')}><Scene dur={110} tin="glitch"><Cierre /></Scene></Sequence>
      <SoundTrack />
      <Flash at={flashes} />
      <Vignette />
      <Grain />
      <div style={{position: 'absolute', left: 18, top: 16, fontFamily: INTER, fontWeight: 700, fontSize: 18, color: 'rgba(20,20,20,0.85)', background: 'rgba(255,255,255,0.8)', padding: '4px 10px', borderRadius: 4,
        opacity: f < SC.cierre[1] - 20 ? 1 : 0}}>
        Anuncio no oficial · hecho con IA
      </div>
    </AbsoluteFill>
  );
};
