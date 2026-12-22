// CANDLE 5's 3D scene. Water line = Kalshi's target. Depth = time: past candles near you, the finish gate ahead.
// The 200 threads ahead of the live price are spread so the share that ends above water is exactly the estimated YES chance.
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

const UP = new T.Color("#35e0a1"), DOWN = new T.Color("#ff6a55"), GOLD = new T.Color("#ffb95e"), U = 1.15, END = -15 * U, N = 200, SEG = 36, TX = 3.4;
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
// inverse normal (Acklam), good to 1e-4 in the middle
function inv(p) { p = Math.min(0.9995, Math.max(0.0005, p)); const q = p < 0.5 ? p : 1 - p, t = Math.sqrt(-2 * Math.log(q)), x = t - (2.515517 + 0.802853 * t + 0.010328 * t * t) / (1 + 1.432788 * t + 0.189269 * t * t + 0.001308 * t ** 3); return p < 0.5 ? -x : x; }
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export function makeScene(canvas) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  let dpr = Math.min(devicePixelRatio || 1, 2); R.setPixelRatio(dpr); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  const S = new T.Scene(), cam = new T.PerspectiveCamera(46, 1, 0.1, 900); S.fog = new T.FogExp2("#04111c", 0.008);
  const uni = { uT: { value: 0 }, uTint: { value: GOLD.clone() }, uRing: { value: Array.from({ length: 6 }, () => new T.Vector4(0, 0, 99, 0)) }, uRingC: { value: Array.from({ length: 6 }, () => new T.Color()) } };

  const SKY = `vec3 sky(vec3 d,vec3 tint){float h=max(d.y,0.);vec3 c=mix(vec3(.010,.034,.060),vec3(.0015,.005,.014),smoothstep(0.,.40,h));
    float f=max(0.,dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(-.25,0.,-1.))));c+=tint*exp(-h*19.)*(.030+.62*pow(f,16.));c+=tint*vec3(1.,.55,.62)*exp(-h*5.5)*.085*pow(f,5.);return c;}`;
  const dome = new T.Mesh(new T.SphereGeometry(600, 48, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: uni, vertexShader: "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 d;uniform vec3 uTint;uniform float uT;${SKY} float H(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5);}
    void main(){vec3 n=normalize(d);vec3 c=sky(n,uTint);vec3 g=n*150.;vec3 id=floor(g);float s=H(id);if(s>.9965&&n.y>.05){float r=length(fract(g)-.5);c+=vec3(.8,.9,1.)*smoothstep(.32,.0,r)*(.45+.35*sin(uT*1.6+s*900.))*smoothstep(.05,.3,n.y);}gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }));
  S.add(dome);
  const water = new T.Mesh(new T.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: uni, vertexShader: "varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}",
    fragmentShader: `varying vec3 w;uniform float uT;uniform vec3 uTint;uniform vec4 uRing[6];uniform vec3 uRingC[6];${SKY}
    vec2 wave(vec2 p){vec2 g=vec2(0.);float a=1.;for(int i=0;i<6;i++){float f=float(i);vec2 k=vec2(cos(f*2.1+.6),sin(f*2.1+.6))*(.22*pow(1.72,f));g+=k*cos(dot(k,p)+uT*(.5+.33*f))*a;a*=.58;}return g;}
    void main(){vec3 v=w-cameraPosition;float D=length(v);v/=D;vec2 g=wave(w.xz)*.12/(1.+D*.045);vec3 add=vec3(0.);
      for(int i=0;i<6;i++){float r=length(w.xz-uRing[i].xy),a=uRing[i].z,R=a*5.5,e=exp(-pow((r-R)*1.15,2.))*exp(-a*.85)*uRing[i].w;g+=normalize(w.xz-uRing[i].xy+.001)*e*.5;add+=uRingC[i]*e*.55;}
      vec3 n=normalize(vec3(-g.x,1.,-g.y));float fr=.03+.97*pow(1.-max(dot(-v,n),0.),5.);vec3 r=reflect(v,n);r.y=abs(r.y);
      vec3 c=mix(vec3(.0015,.014,.024),sky(r,uTint)*1.3,clamp(fr*1.1+.06,0.,1.))+add;
      float z=-w.z/${U.toFixed(3)},q=abs(fract(z+.5)-.5)/fwidth(z),x=abs(w.x-1.);float five=step(abs(z/5.-floor(z/5.+.5)),.02);
      c+=uTint*(1.-min(q,1.))*smoothstep(8.5,5.,x)*(.035+.22*five)*smoothstep(15.6,15.,z);
      gl_FragColor=vec4(c,clamp(.42+fr*.8+D*.0045,0.,1.));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }));
  water.renderOrder = 2; S.add(water);
  { const e = new T.Scene(); e.add(dome.clone()); const pm = new T.PMREMGenerator(R); S.environment = pm.fromScene(e, 0.02).texture; S.environmentIntensity = 5; pm.dispose(); }
  const key = new T.DirectionalLight("#dcebff", 1.9); key.position.set(14, 22, 26); S.add(key, new T.HemisphereLight("#7fb0d8", "#0a2230", 0.5));

  // candles
  const box = new RoundedBoxGeometry(1, 1, 1, 3, 0.07), cyl = new T.CylinderGeometry(0.11, 0.11, 1, 10), candles = [];
  for (let i = 0; i < 14; i++) { const m = new T.MeshPhysicalMaterial({ roughness: 0.22, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.12, emissiveIntensity: 0.32 }), b = new T.Mesh(box, m), k = new T.Mesh(cyl, m), g = new T.Group(); g.add(b, k); g.visible = false; S.add(g); candles.push({ g, b, k, m, y: 0, h: 0.1, ky: 0, kh: 0.1, on: false }); }

  // possible finishes
  const zs = Array.from({ length: N }, (_, i) => inv((i + 0.5) / N)), order = zs.map((_, i) => i).sort(() => rnd() - 0.5), noise = new Float32Array(N * (SEG + 1)), wx = [];
  for (let i = 0; i < N; i++) { let a = 0; const w = [0]; for (let k = 1; k <= SEG; k++) w.push(a += inv(rnd()) / Math.sqrt(SEG)); for (let k = 0; k <= SEG; k++) noise[i * (SEG + 1) + k] = w[k] - (k / SEG) * w[SEG]; const r = Math.sqrt(rnd()), h = rnd() * 6.283; wx.push([Math.cos(h) * r, Math.sin(h) * r]); }
  const V = N * SEG * 2, pos = new Float32Array(V * 3), goal = new Float32Array(V * 3), col = new Float32Array(V * 3), uv = new Float32Array(V * 2);
  for (let i = 0, j = 0; i < N; i++) for (let k = 0; k < SEG; k++) for (const e of [0, 1]) { uv[j++] = (k + e) / SEG; uv[j++] = rnd() * 0.0001 + i / N; }
  const fg = new T.BufferGeometry(); fg.setAttribute("position", new T.BufferAttribute(pos, 3)); fg.setAttribute("color", new T.BufferAttribute(col, 3)); fg.setAttribute("a", new T.BufferAttribute(uv, 2));
  const fan = new T.LineSegments(fg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: uni, vertexShader: "attribute vec2 a;attribute vec3 color;varying vec2 q;varying vec3 c;void main(){q=a;c=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "varying vec2 q;varying vec3 c;uniform float uT;void main(){float p=fract(q.x*1.-uT*.22+fract(q.y*37.7));float s=smoothstep(.90,1.,p);gl_FragColor=vec4(c*(.8+2.4*s),(.17+.62*s)*smoothstep(0.,.35,q.x));}" })); fan.frustumCulled = false; fan.renderOrder = 4; S.add(fan);
  // where each path lands
  const dots = new T.InstancedMesh(new T.SphereGeometry(0.1, 8, 6), new T.MeshBasicMaterial({ toneMapped: false }), N), dy = new Float32Array(N), M4 = new T.Matrix4(); dots.frustumCulled = false; dots.renderOrder = 5; for (let i = 0; i < N; i++) dots.setColorAt(i, UP); S.add(dots);

  // gate
  const GR = 7.2, half = (c, a) => { const m = new T.Mesh(new T.TorusGeometry(GR, 0.17, 16, 90, Math.PI), new T.MeshStandardMaterial({ color: "#05090c", emissive: c, emissiveIntensity: 1.5, roughness: 0.4 })); m.rotation.z = a; m.position.z = END; m.material.transparent = true; m.renderOrder = 3; S.add(m); return m; }, gY = half(UP, 0), gN = half(DOWN, Math.PI);
  function label(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false })); s.renderOrder = 9; S.add(s); let last = ""; return { s, set(txt, color, size) { if (last === txt + color) return; last = txt + color; const x = c.getContext("2d"); x.clearRect(0, 0, w, h); x.font = `600 ${size}px "Saira Condensed",system-ui,sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.shadowColor = "rgba(0,10,18,.9)"; x.shadowBlur = 16; x.fillStyle = color; x.fillText(txt, w / 2, h / 2); x.fillText(txt, w / 2, h / 2); t.needsUpdate = true; } }; }
  const lY = label(512, 160), lN = label(512, 160), lP = label(512, 130); lY.s.position.set(0, GR + 1.6, END); lN.s.position.set(0, -GR - 1.5, END); lY.s.scale.set(7.4, 2.3, 1); lN.s.scale.set(7.4, 2.3, 1); lP.s.scale.set(5.6, 1.42, 1);

  // live price: orb + trail
  const orb = new T.Mesh(new T.SphereGeometry(0.36, 24, 16), new T.MeshBasicMaterial({ color: "#ffffff", toneMapped: false, transparent: true })), lamp = new T.PointLight("#ffffff", 60, 26, 1.8); orb.add(lamp); orb.renderOrder = 7; // drawn after the water, so it stays bright below the line
  S.add(orb);
  const gc = document.createElement("canvas"); gc.width = gc.height = 128; { const x = gc.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,255,255,.9)"); g.addColorStop(0.25, "rgba(255,255,255,.28)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
  const halo = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(gc), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); halo.scale.setScalar(4.2); halo.renderOrder = 7; orb.add(halo);
  const drop = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 1, 6), new T.MeshBasicMaterial({ transparent: true, opacity: 0.75, toneMapped: false })); S.add(drop);
  const trailM = new T.MeshBasicMaterial({ color: "#d8f3ff", toneMapped: false, transparent: true }); let trail = null, trailAt = 0;
  // burst for a BUY call
  const BN = 700, bp = new Float32Array(BN * 3), bv = Array.from({ length: BN }, () => { const a = rnd() * 6.283, u = rnd() * 2 - 1, s = 3 + rnd() * 9; return [Math.cos(a) * Math.sqrt(1 - u * u) * s, u * s, Math.sin(a) * Math.sqrt(1 - u * u) * s]; }), bg = new T.BufferGeometry(); bg.setAttribute("position", new T.BufferAttribute(bp, 3)); const burst = new T.Points(bg, new T.PointsMaterial({ size: 0.34, map: halo.material.map, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })); burst.visible = false; burst.frustumCulled = false; S.add(burst); let bt = 9;

  const comp = new EffectComposer(R, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 })); comp.addPass(new RenderPass(S, cam)); const bloom = new UnrealBloomPass(new T.Vector2(4, 4), 0.6, 0.6, 0.6); comp.addPass(bloom); comp.addPass(new OutputPass());

  // data
  let D = null, K = 0, scale = 0, yNow = 0, zNow = 0, fanAt = 0, mode = "wait", ringI = 0, W = 1, H = 1; const live = [];
  const Y = (p) => { const y = ((p - K) / scale) * 6.6; return Math.abs(y) < 8 ? y : Math.sign(y) * (8 + 3 * Math.tanh((Math.abs(y) - 8) / 6)); };
  function size() { W = canvas.clientWidth || 1; H = canvas.clientHeight || 1; R.setPixelRatio(dpr); R.setSize(W, H, false); comp.setPixelRatio(dpr); comp.setSize(W, H); cam.aspect = W / H; cam.fov = W < H ? 56 : 40; cam.updateProjectionMatrix(); }
  new ResizeObserver(size).observe(canvas); size();
  let yaw = 0, pitch = 0, ty = 0, tp = 0, zoom = 1, tz = 1, drag = null; const ptr = new Map();
  canvas.addEventListener("pointerdown", (e) => { ptr.set(e.pointerId, [e.clientX, e.clientY]); drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => { if (!ptr.has(e.pointerId)) return; const o = ptr.get(e.pointerId); if (ptr.size === 2) { const [a, b] = [...ptr.values()], d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); ptr.set(e.pointerId, [e.clientX, e.clientY]); const [c, d] = [...ptr.values()], d1 = Math.hypot(c[0] - d[0], c[1] - d[1]); tz = T.MathUtils.clamp((tz * d0) / d1, 0.55, 1.6); return; } ty = T.MathUtils.clamp(ty - (e.clientX - o[0]) * 0.005, -1.5, 0.75); tp = T.MathUtils.clamp(tp + (e.clientY - o[1]) * 0.004, -0.2, 0.7); ptr.set(e.pointerId, [e.clientX, e.clientY]); });
  for (const n of ["pointerup", "pointercancel"]) canvas.addEventListener(n, (e) => ptr.delete(e.pointerId));
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); tz = T.MathUtils.clamp(tz * (1 + e.deltaY * 0.001), 0.55, 1.6); }, { passive: false }); canvas.addEventListener("dblclick", () => { ty = tp = 0; tz = 1; });

  function ring(x, z, c, w) { uni.uRing.value[ringI].set(x, z, 0, w); uni.uRingC.value[ringI].copy(c); ringI = (ringI + 1) % 6; }
  function rebuildFan() {
    const p = D.p ?? 0.5, y0 = Y(D.btc), sp = Math.max(0.25, Math.min(7, (D.sigT / scale) * 6.2)), m = inv(p), C = new T.Color();
    for (let n = 0; n < N; n++) { const i = order[n], e = T.MathUtils.clamp((m + zs[i]) * sp, -9, 9), up = m + zs[i] >= 0, [cx, cy] = wx[n], z0 = zNow; dy[n] = e; C.copy(up ? UP : DOWN);
      const at = (k) => { const u = k / SEG, y = y0 + (e - y0) * u + noise[n * (SEG + 1) + k] * sp * 0.85; return [TX + (cx * 5.2 - TX) * u * u * (3 - 2 * u), y, z0 + (END - z0) * u]; };
      let a = at(0); for (let k = 0; k < SEG; k++) { const b = at(k + 1), o = (n * SEG + k) * 6; goal.set(a, o); goal.set(b, o + 3); for (const q of [0, 3]) { col[o + q] = C.r; col[o + q + 1] = C.g; col[o + q + 2] = C.b; } a = b; } dots.setColorAt(n, C); dots.userData[n] = cx * 5.2; }
    fg.attributes.color.needsUpdate = true; dots.instanceColor.needsUpdate = true;
  }
  function rebuildTrail(now) {
    const a = D.trail.concat(live.filter((q) => q[0] > (D.trail.at(-1)?.[0] ?? 0))).filter((q) => q[0] >= D.start && q[0] < now); if (a.length < 2) { if (trail) trail.visible = false; return; }
    const step = Math.max(1, Math.floor(a.length / 90)), pts = a.filter((_, i) => i % step === 0).map((q) => new T.Vector3(TX, Y(q[1]), (-(q[0] - D.start) / 60) * U)); pts.push(new T.Vector3(TX, yNow, zNow)); if (pts.length < 2) return;
    const g = new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, "centripetal"), Math.min(240, pts.length * 4), 0.085, 6); if (trail) { trail.geometry.dispose(); trail.geometry = g; trail.visible = true; } else { trail = new T.Mesh(g, trailM); trail.frustumCulled = false; trail.renderOrder = 6; S.add(trail); }
  }
  const api = {
    // {btc, strike, start, left, p, sigT, c5, trail, yes, no}
    set(d) { D = d; const lo = Math.min(...d.c5.slice(-8).map((c) => c[3])), hi = Math.max(...d.c5.slice(-8).map((c) => c[2])); D.want = Math.max(d.sigT * 1.9, Math.abs(d.btc - d.strike) * 1.25, Math.max(Math.abs(hi - d.strike), Math.abs(lo - d.strike)) * 0.46, 12); if (!scale) { scale = D.want; K = d.strike; } },
    tick(t, p) { if (!live.length || t - live.at(-1)[0] >= 1) live.push([t, p]); if (live.length > 1000) live.shift(); },
    whale(buy, usd) { ring(TX, zNow, buy ? UP : DOWN, Math.min(1.8, 0.5 + usd / 400000)); },
    mode(m) { if (m === mode) return; mode = m; if (m === "yes" || m === "no") { bt = 0; burst.material.color.copy(m === "yes" ? UP : DOWN); ring(0, END, m === "yes" ? UP : DOWN, 1.8); } },
    fps: 0,
  };
  let last = performance.now(), slow = 0, frames = 0, fpsAt = last, bloomOn = true; const tint = new T.Color(), eye = new T.Vector3(), look = new T.Vector3();
  function frame(n) {
    requestAnimationFrame(frame); if (document.hidden) { last = n; return; }
    const dt = Math.min(0.05, (n - last) / 1000), raw = n - last; last = n; uni.uT.value += still ? 0 : dt; const ease = (r) => 1 - Math.exp(-dt * r);
    frames++; if (n - fpsAt > 1000) { api.fps = Math.round((frames * 1000) / (n - fpsAt)); frames = 0; fpsAt = n; }
    slow = slow * 0.97 + (raw > 28 ? 0.03 : 0); if (slow > 0.7 && n > 5000) { slow = 0; if (dpr > 1.25) { dpr = 1.25; size(); } else if (bloomOn) bloomOn = false; else if (dpr > 0.8) { dpr = 0.8; size(); } } // stay smooth on slower phones
    for (const r of uni.uRing.value) r.z += dt;
    if (D) {
      K += (D.strike - K) * ease(3); scale += (D.want - scale) * ease(2.2); const now = Date.now() / 1000; yNow += (Y(D.btc) - yNow) * ease(9); zNow = -Math.min(15, Math.max(0, (now - D.start) / 60)) * U;
      const c = D.c5.slice(-14); candles.forEach((o, i) => { const b = c[c.length - 1 - i]; o.g.visible = !!b && i < (W < H ? 7 : 4); if (!b) return; const up = b[4] >= b[1], a = Y(b[1]), e = Y(b[4]), hi = Y(b[2]), lo = Y(b[3]), col = up ? UP : DOWN, f = i === 0 ? ease(9) : ease(6); if (!o.on) { o.on = true; o.y = (a + e) / 2; o.h = 0; o.ky = (hi + lo) / 2; o.kh = 0; }
        o.y += ((a + e) / 2 - o.y) * f; o.h += (Math.max(0.12, Math.abs(a - e)) - o.h) * f; o.ky += ((hi + lo) / 2 - o.ky) * f; o.kh += (Math.max(0.14, hi - lo) - o.kh) * f; o.g.position.set(-1.6, 0, -((b[0] + 150 - D.start) / 60) * U); o.b.position.y = o.y; o.b.scale.set(1.7, o.h, 2.5); o.k.position.y = o.ky; o.k.scale.y = o.kh; o.m.color.copy(col); o.m.emissive.copy(col); o.m.emissiveIntensity = i === 0 ? 0.62 + 0.2 * Math.sin(uni.uT.value * 3) : 0.26; });
      if (n - fanAt > 450) { fanAt = n; rebuildFan(); } const f = ease(5); for (let i = 0; i < goal.length; i++) pos[i] += (goal[i] - pos[i]) * f; fg.attributes.position.needsUpdate = true;
      for (let i = 0; i < N; i++) { M4.makeTranslation(dots.userData[i] || 0, pos[(i * SEG + SEG - 1) * 6 + 4], END); dots.setMatrixAt(i, M4); } dots.instanceMatrix.needsUpdate = true;
      if (n - trailAt > 500) { trailAt = n; rebuildTrail(now); }
      orb.position.set(TX, yNow, zNow); const side = D.btc >= D.strike ? UP : DOWN; lamp.color.copy(side); halo.material.color.copy(side); drop.position.set(TX, yNow / 2, zNow); drop.scale.y = Math.max(0.01, Math.abs(yNow)); drop.material.color.copy(side);
      const g = D.btc - D.strike; lP.set((g >= 0 ? "+$" : "−$") + Math.abs(g).toFixed(0), g >= 0 ? "#8ff5cd" : "#ffb0a4", 92); lP.s.position.set(TX, yNow + (yNow >= 0 ? 1.5 : -1.5), zNow);
      const pc = Math.round((D.p ?? 0.5) * 100); lY.set(`YES ${pc}%`, "#a9ffdf", 118); lN.set(`NO ${100 - pc}%`, "#ffc2b8", 118);
      const flash = mode === "yes" || mode === "no" ? 1 + 0.5 * Math.sin(n / 160) : 0; gY.material.emissiveIntensity = mode === "yes" ? 3 + flash : 0.35 + 1.5 * (D.p ?? 0.5); gN.material.emissiveIntensity = mode === "no" ? 3 + flash : 0.35 + 1.5 * (1 - (D.p ?? 0.5));
      tint.copy(GOLD); if (mode === "yes") tint.copy(UP); else if (mode === "no") tint.copy(DOWN); uni.uTint.value.lerp(tint, ease(1.6));
    }
    if (bt < 3) { bt += dt; burst.visible = true; const e = 1 - Math.exp(-bt * 1.6); for (let i = 0; i < BN; i++) { bp[i * 3] = bv[i][0] * e; bp[i * 3 + 1] = (mode === "no" ? -2.5 : 2.5) + bv[i][1] * e - bt * bt * 0.8; bp[i * 3 + 2] = END + bv[i][2] * e; } bg.attributes.position.needsUpdate = true; burst.material.opacity = Math.max(0, 1 - bt / 2.6); } else burst.visible = false;
    const f = ease(6); yaw += (ty - yaw) * f; pitch += (tp - pitch) * f; zoom += (tz * (mode === "yes" || mode === "no" ? 0.88 : 1) - zoom) * ease(2);
    const tall = W < H, sway = still ? 0 : Math.sin(uni.uT.value * 0.17) * 0.05, a = (tall ? 0.42 : 0.72) + yaw + sway, r = (tall ? 40 : 35) * zoom, el = 0.2 + pitch + (still ? 0 : Math.sin(uni.uT.value * 0.23) * 0.012); look.set(tall ? 1.6 : -1.5, tall ? -1.2 : 0.2, tall ? -7 : -5);
    eye.set(look.x + Math.sin(a) * Math.cos(el) * r, look.y + Math.sin(el) * r, look.z + Math.cos(a) * Math.cos(el) * r); cam.position.copy(eye); cam.lookAt(look);
    if (bloomOn) comp.render(); else R.render(S, cam);
  }
  requestAnimationFrame(frame); return api;
}
