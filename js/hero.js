// Brings the train picture to life: drifting smoke and steam and a glowing headlamp. The train itself never moves.
// If WebGL is missing the plain picture stays.
const img = document.querySelector('.pic img');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const FRAG = `
precision highp float;
uniform sampler2D pic; uniform vec2 size, focus; uniform float t;
const vec2 P = vec2(1672., 941.);
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return noise(p)*.55 + noise(p*2.1+7.)*.3 + noise(p*4.3+3.)*.15; }
float seg(vec2 p, vec2 a, vec2 b){ vec2 d = b-a; return length(p - a - d*clamp(dot(p-a,d)/dot(d,d), 0., 1.)); }
float cloud(vec3 c){ float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)); return smoothstep(.38, .6, lo) * (1. - smoothstep(.12, .3, hi - lo)); }
void main(){
  vec2 s = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  float k = max(size.x/P.x, size.y/P.y);
  vec2 p = (s - (size - P*k)*focus) / k;                       // position in picture pixels
  // chimney smoke
  float d = min(seg(p, vec2(1255., 75.), vec2(1090., 110.)), seg(p, vec2(1090., 110.), vec2(480., 310.)));
  float smoke = (1. - smoothstep(70., 165., d)) * smoothstep(162., 122., p.y - max(0., 1190. - p.x)*1.2);
  // steam at the wheels
  float steam = (1. - smoothstep(.45, 1., length((p - vec2(800., 692.)) / vec2(270., 50.))));
  float m = max(smoke, steam);
  vec3 c;
  if (m > .001) {
    vec2 dir = mix(vec2(-60., 17.), vec2(-46., -5.), step(smoke, steam));
    vec2 curl = vec2(fbm(p*.011 + vec2(t*.16, 0.)), fbm(p*.011 + vec2(9., t*.13))) - .5;
    vec2 flow = (dir + curl*95.) * m;
    float a = fract(t*.11), b = fract(t*.11 + .5);             // two overlapping loops hide the reset
    vec3 ca = texture2D(pic, (p - flow*(a-.5))/P).rgb, cb = texture2D(pic, (p - flow*(b-.5))/P).rgb;
    c = mix(ca, cb, abs(a-.5)*2.);
    if (steam > smoke) {                                       // only pixels that are steam may move, never the wheels
      vec3 o = texture2D(pic, p/P).rgb;
      c = mix(o, c, cloud(o) * cloud(c));
    }
    c *= 1. + (fbm(p*.02 - dir*t*.006) - .5) * .34 * m;
  } else c = texture2D(pic, p/P).rgb;

  // headlamp
  float r = length(p - vec2(1374., 284.)), beat = .85 + .15*sin(t*2.1) + .07*sin(t*7.3);
  c += vec3(1., .72, .3) * beat * (.42*exp(-r*r/2600.) + .20*exp(-r/120.));
  c += vec3(1., .8, .45) * beat * .16 * exp(-abs(p.y - 284.)/5.) * exp(-abs(p.x - 1374.)/150.);
  // low sun breathing through the trees
  c += vec3(1., .6, .2) * (.05 + .05*sin(t*.5)) * exp(-length(p - vec2(1610., 395.))/170.);
  gl_FragColor = vec4(c, 1.);
}`;

function start() {
  const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true');
  const gl = cv.getContext('webgl', {alpha: false, antialias: false});
  if (!gl) return;
  const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }'));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('Hero animation off:', gl.getProgramInfoLog(prog)); return; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'a');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'a'), 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const u = n => gl.getUniformLocation(prog, n), U = {size: u('size'), focus: u('focus'), t: u('t')};

  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(img.clientWidth * dpr), h = Math.round(img.clientHeight * dpr);
    if (!w || !h) return;
    cv.width = w; cv.height = h; gl.viewport(0, 0, w, h);
    const [x, y] = getComputedStyle(img).objectPosition.split(' ').map(v => parseFloat(v) / 100);
    gl.uniform2f(U.size, w, h); gl.uniform2f(U.focus, x, y);
  };
  new ResizeObserver(resize).observe(img); resize();

  let on = true;
  new IntersectionObserver(e => { on = e[0].isIntersecting; if (on) requestAnimationFrame(draw); }).observe(img);
  cv.addEventListener('webglcontextlost', () => { on = false; cv.remove(); });
  let queued = 0;
  function draw(ms) {
    if (!on || queued === ms) return; queued = ms;
    gl.uniform1f(U.t, ms / 1000 % 3600);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (cv.parentNode !== img.parentNode) img.after(cv);
    requestAnimationFrame(draw);
  }
}
if (img && !calm) img.decode().then(start).catch(() => {});
