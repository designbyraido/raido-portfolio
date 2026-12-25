// The small R-SIGNAL at the top of the page: one shader, three looks, four sliders, and KICK to drag onto them.
// Nothing here is sent anywhere: a visitor's picture stays in the browser.
(() => {
const $ = id => document.getElementById(id);
const canvas = $('demoCanvas'), wrap = $('demo'), say = $('demoSay');
if (!canvas) return;

// two rows of 16 characters, 8 x 8 bits each, from dark to bright (unscii-8, public domain)
const CHARS = ['00000000000000000000007e00000000001818000018180c00003c0606063c0000006666663c18006060606060663c00000063361c366300006333180c6663007e6030180c067e000000337f6b6b63006666666666663c0063331b0f1b3363001c361c6e3b336e003e66663e66663e0063777f6b6363630063676f7b73636300', '000000000000000000000000000000ff4411441144114411000000000000ffff0000000000ffffff55aa55aa55aa55aa00000000ffffffff0f0f0f0ff0f0f0f0f0f0f0f00f0f0f0f0f0f0f0f0f0f0f0f000000ffffffffffbbeebbeebbeebbee0f0f0f0ffffffffff0f0f0f0ffffffff00ffffffffffffffffffffffffffffff'];
const BEAT = 60 / 140, LOOP = 32 * BEAT, PAD = 0.25; // the loop of Empire Plaza: 8 bars at 140 BPM; its first kick is 0.02 s in
const STYLES = { glyphs: ['TEXT', 'BLOCKS'], dither: ['GRID', 'DOTS'], shapes: ['CIRCLES', 'SQUARES'] };
const MODES = ['glyphs', 'dither', 'shapes'];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const S = { mode: 0, style: [0, 1, 0], amber: 0, val: { size: .24, contrast: .45, glow: .25, hue: 0 }, route: {} };

/* ---------------------------------------------------------------- the picture */
const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true });
const FRAG = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D src; uniform sampler2D chars; uniform vec2 res, fit; uniform float size, contrast, glow, hue, unit; uniform int mode, style, amber;
out vec4 o;
float lum(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
vec3 pic(vec2 p, float lod) { // p in pixels from the middle, y down
	vec2 uv = p / res * fit + .5; vec3 c = textureLod(src, uv, lod).rgb;
	return clamp((c - .42) * mix(.6, 3.4, contrast) + .42, 0., 1.);
}
vec3 turn(vec3 c, float a) { // around the color wheel, the brightness stays
	const mat3 Y = mat3(.299, .596, .211, .587, -.274, -.523, .114, -.322, .312), R = mat3(1., 1., 1., .956, -.272, -1.106, .621, -.647, 1.703);
	vec3 q = Y * c; float s = sin(a), k = cos(a); q.yz = mat2(k, s, -s, k) * q.yz; return clamp(R * q, 0., 1.);
}
float bayer(ivec2 p) { int v = 0; for (int i = 0; i < 3; i++) { int x = (p.x >> i) & 1, y = (p.y >> i) & 1; v |= ((x ^ y) << (5 - 2 * i)) | (y << (4 - 2 * i)); } return (float(v) + .5) / 64.; }
void main() {
	vec2 p = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) - res * .5; const vec3 A = vec3(1., .69, 0.);
	float cell = floor(mix(7., 46., size) * unit), texel = float(textureSize(src, 0).x) * fit.x / res.x; vec3 c;
	if (mode == 0) {
		vec2 k = floor(p / cell), f = p / cell - k; vec3 q = pic((k + .5) * cell, log2(max(1., cell * texel))); float l = lum(q);
		ivec2 b = ivec2(f * 8.); float on = texelFetch(chars, ivec2(int(min(l, .999) * 16.) * 8 + b.x, style * 8 + b.y), 0).r;
		c = on * (amber == 1 ? A * (.35 + .65 * l) : q * 1.25 + .06);
	} else if (mode == 1) {
		if (style == 0) {
			float d = max(1., floor(cell / 6.)); vec2 k = floor(p / d); vec3 q = pic((k + .5) * d, log2(max(1., d * texel))); float t = bayer(ivec2(k) + 4096);
			c = amber == 1 ? A * step(t, lum(q)) : step(vec3(t), q);
		} else {
			float d = cell * .6; vec3 q = pic(p, log2(max(1., d * texel * .5))), v; // three screens, one per color, as in print
			for (int i = 0; i < 3; i++) { float a = amber == 1 ? .785 : .26 + float(i) * .524; vec2 r = mat2(cos(a), sin(a), -sin(a), cos(a)) * p / d * 6.2832;
				float t = .5 - .25 * (cos(r.x) + cos(r.y)), l = amber == 1 ? lum(q) : q[i]; l += .06 * sin(l * 6.2832); v[i] = smoothstep(-.05, .05, l * 1.04 - .02 - t); }
			c = amber == 1 ? A * v.x : v;
		}
	} else {
		vec2 k = floor(p / cell), f = (p / cell - k - .5) * 2.; vec3 q = pic((k + .5) * cell, log2(max(1., cell * texel))); float l = lum(q), e = 2. / cell, r = sqrt(l) * 1.12, d;
		if (style == 0) d = length(f); else { float a = l * 1.5708; f = mat2(cos(a), sin(a), -sin(a), cos(a)) * f; d = max(abs(f.x), abs(f.y)); r *= .92; }
		c = smoothstep(r + e, r - e, d) * step(.004, l) * (amber == 1 ? A : q * 1.15 + .04);
	}
	vec3 g = pic(p, 4.5); g *= g; c += (amber == 1 ? A * lum(g) : g) * glow * 1.3; // light around what is bright
	o = vec4(hue > .0005 ? turn(min(c, 1.), hue * 6.2832) : c, 1.);
}`;
let prog, U = {}, tex, frameOk = false, srcEl = null, srcW = 1, srcH = 1;
function setupGl() {
	const sh = (t, s) => { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(q)); return q; };
	prog = gl.createProgram();
	gl.attachShader(prog, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }'));
	gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
	if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
	gl.useProgram(prog);
	for (const n of ['src', 'chars', 'res', 'fit', 'size', 'contrast', 'glow', 'hue', 'unit', 'mode', 'style', 'amber']) U[n] = gl.getUniformLocation(prog, n);
	const a = new Uint8Array(128 * 16);
	CHARS.forEach((hex, r) => { for (let g = 0; g < 16; g++) for (let y = 0; y < 8; y++) { const v = parseInt(hex.substr((g * 8 + y) * 2, 2), 16); for (let x = 0; x < 8; x++) a[(r * 8 + y) * 128 + g * 8 + x] = v >> x & 1 ? 255 : 0; } });
	gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
	gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 16, 0, gl.RED, gl.UNSIGNED_BYTE, a); par(gl.NEAREST, gl.NEAREST);
	gl.activeTexture(gl.TEXTURE0); tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); par(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
	gl.uniform1i(U.src, 0); gl.uniform1i(U.chars, 1);
}
function par(min, mag) {
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}
function upload() {
	if (!srcEl || (srcEl.tagName === 'VIDEO' && srcEl.readyState < 2)) return;
	gl.bindTexture(gl.TEXTURE_2D, tex);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcEl); gl.generateMipmap(gl.TEXTURE_2D); frameOk = true;
}
function draw(kick) {
	const unit = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * unit), h = Math.round(canvas.clientHeight * unit);
	if (!w || !frameOk) return;
	if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
	gl.viewport(0, 0, w, h);
	const a = srcW / srcH, b = w / h; // fills the frame, as in the app
	gl.uniform2f(U.res, w, h); gl.uniform2f(U.fit, a > b ? b / a : 1, a > b ? 1 : a / b); gl.uniform1f(U.unit, unit);
	for (const k in S.val) gl.uniform1f(U[k], now(k, kick));
	gl.uniform1i(U.mode, S.mode); gl.uniform1i(U.style, S.style[S.mode]); gl.uniform1i(U.amber, S.amber);
	gl.drawArrays(gl.TRIANGLES, 0, 3);
}
const now = (k, kick) => Math.min(1, Math.max(0, S.val[k] + (S.route[k] ?? 0) * kick));

/* ---------------------------------------------------------------- the sound */
let ac = null, buf = null, node = null, t0 = 0, playing = false;
function kickNow() {
	if (!playing || !node) return 0;
	const t = (ac.currentTime - (ac.outputLatency || 0) - t0) % LOOP; // what is heard now
	return t < .02 ? 0 : Math.exp(-((t - .02) % BEAT) / .13);
}
async function play(on) {
	if (on) {
		try {
			ac = ac || new (window.AudioContext || window.webkitAudioContext)();
			await ac.resume();
			if (!buf) { const r = await fetch('demo/loop.mp3'); if (!r.ok) throw 0; buf = await ac.decodeAudioData(await r.arrayBuffer()); }
			node = ac.createBufferSource(); node.buffer = buf; node.loop = true; node.loopStart = PAD; node.loopEnd = PAD + LOOP; node.connect(ac.destination);
			t0 = ac.currentTime + .03; node.start(t0, PAD); playing = true;
		} catch { say.textContent = 'The sound could not start in this browser.'; return; }
		if (srcEl && srcEl.play) srcEl.play().catch(() => {});
		if (!Object.keys(S.route).length) say.textContent = 'Now drag KICK onto a slider, or press a K.';
	} else { if (node) { node.stop(); node = null; } playing = false; if (still && srcEl && srcEl.pause) srcEl.pause(); }
	$('demoPlay').textContent = on ? 'Stop' : 'Play'; $('demoPlay').setAttribute('aria-pressed', on); wake();
}

/* ---------------------------------------------------------------- what is shown */
let ownUrl = '', turnNo = 0;
function show(el, w, h) { srcEl = el; srcW = w; srcH = h; upload(); wake(); }
function clip(name) { video('demo/' + name + '.mp4', () => {}); }
function video(url, bad) {
	const n = ++turnNo, v = document.createElement('video'); v.muted = v.loop = v.playsInline = true; v.preload = 'auto'; v.src = url;
	v.addEventListener('loadeddata', () => { if (n !== turnNo) return; if (srcEl && srcEl.pause) srcEl.pause(); show(v, v.videoWidth, v.videoHeight); if (!still || playing) v.play().catch(() => {}); });
	v.addEventListener('seeked', () => { if (n === turnNo) { upload(); wake(); } });
	v.addEventListener('error', () => { if (n === turnNo) bad(); });
}
async function own(file) {
	if (!file) return;
	const bad = () => { say.textContent = 'This browser can\'t open ' + file.name + '. Try a JPG, PNG or MP4.'; };
	const n = ++turnNo, old = ownUrl; ownUrl = URL.createObjectURL(file); if (old) URL.revokeObjectURL(old);
	const done = () => { document.querySelectorAll('[data-clip]').forEach(b => b.setAttribute('aria-pressed', false)); say.textContent = file.name + ' stays on your computer.'; };
	if (file.type.startsWith('video/')) { video(ownUrl, bad); done(); return; }
	try {
		const im = new Image(); im.src = ownUrl; await im.decode(); if (n !== turnNo) return;
		const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); // a huge photo, made smaller
		c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
		if (srcEl && srcEl.pause) srcEl.pause(); show(c, c.width, c.height); done();
	} catch { bad(); }
}

/* ---------------------------------------------------------------- the frames */
let seen = true, asked = 0;
function wake() { if (!asked && gl) asked = requestAnimationFrame(tick); }
function tick() {
	asked = 0; if (!seen) return;
	if (srcEl && srcEl.tagName === 'VIDEO' && !srcEl.paused) upload();
	const k = kickNow(); draw(k);
	$('kickBar').style.transform = `scaleY(${k.toFixed(3)})`;
	for (const id in S.val) { const e = rows[id]; e.style.setProperty('--now', now(id, k)); }
	if (playing || (srcEl && srcEl.tagName === 'VIDEO' && !srcEl.paused)) wake();
}

/* ---------------------------------------------------------------- the controls */
const rows = {};
document.querySelectorAll('[data-slider]').forEach(e => {
	const id = e.dataset.slider, r = e.querySelector('input'), h = e.querySelector('.hd'), kb = e.querySelector('.kb'); rows[id] = e;
	const paint = () => {
		const on = id in S.route, v = S.val[id], to = Math.min(1, Math.max(0, v + (S.route[id] ?? 0)));
		e.classList.toggle('on', on); e.style.setProperty('--v', v); e.style.setProperty('--to', to); e.style.setProperty('--now', v);
		kb.setAttribute('aria-pressed', on); h.tabIndex = on ? 0 : -1; h.setAttribute('aria-valuenow', Math.round((S.route[id] ?? 0) * 100));
		e.querySelector('output').textContent = Math.round(v * 100) + '%';
	};
	const route = on => { if (on) { S.route[id] = S.val[id] > .6 ? -.45 : .45; say.textContent = playing ? 'The kick moves it. The small handle sets how far, and which way.' : 'Connected. Press PLAY to hear and see it.'; } else delete S.route[id]; paint(); wake(); };
	const reach = to => { S.route[id] = Math.min(1, Math.max(0, to)) - S.val[id]; paint(); wake(); };
	r.addEventListener('input', () => { S.val[id] = r.value / 100; paint(); wake(); });
	kb.addEventListener('click', () => route(!(id in S.route)));
	h.addEventListener('pointerdown', ev => { ev.preventDefault(); h.setPointerCapture(ev.pointerId); });
	h.addEventListener('pointermove', ev => { if (h.hasPointerCapture(ev.pointerId)) { const b = r.getBoundingClientRect(); reach((ev.clientX - b.left) / b.width); } });
	h.addEventListener('keydown', ev => { const d = { ArrowRight: .05, ArrowUp: .05, ArrowLeft: -.05, ArrowDown: -.05 }[ev.key]; if (d) { ev.preventDefault(); reach(S.val[id] + S.route[id] + d); } if (ev.key === 'Delete') { route(false); kb.focus(); } });
	e.routeOn = () => route(true); r.value = S.val[id] * 100; paint();
});
{ // KICK, dragged onto a slider
	const chip = $('demoKick'); let ghost = null, over = null;
	const end = ok => { if (!ghost) return; ghost.remove(); ghost = null; if (over) { over.classList.remove('over'); if (ok) over.routeOn(); } else if (ok) say.textContent = 'Drop KICK on one of the sliders.'; over = null; };
	chip.addEventListener('pointerdown', ev => { ev.preventDefault(); chip.setPointerCapture(ev.pointerId); ghost = chip.cloneNode(true); ghost.removeAttribute('id'); ghost.classList.add('ghost'); document.body.append(ghost); move(ev); });
	const move = ev => { if (!ghost) return; ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px'; const o = document.elementsFromPoint(ev.clientX, ev.clientY).map(q => q.closest('[data-slider]')).find(Boolean) || null; if (o !== over) { over?.classList.remove('over'); o?.classList.add('over'); over = o; } };
	chip.addEventListener('pointermove', move); chip.addEventListener('pointerup', () => end(true)); chip.addEventListener('pointercancel', () => end(false));
	chip.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); const f = Object.keys(rows).find(k => !(k in S.route)); if (f) rows[f].routeOn(); } });
}
function press(sel, b) { document.querySelectorAll(sel).forEach(q => q.setAttribute('aria-pressed', q === b)); }
function styles() { document.querySelectorAll('[data-style]').forEach((b, i) => { b.textContent = STYLES[MODES[S.mode]][i]; b.setAttribute('aria-pressed', i === S.style[S.mode]); }); }
document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { S.mode = +b.dataset.mode; press('[data-mode]', b); styles(); wake(); }));
document.querySelectorAll('[data-style]').forEach(b => b.addEventListener('click', () => { S.style[S.mode] = +b.dataset.style; styles(); wake(); }));
document.querySelectorAll('[data-amber]').forEach(b => b.addEventListener('click', () => { S.amber = +b.dataset.amber; press('[data-amber]', b); wake(); }));
document.querySelectorAll('[data-clip]').forEach(b => b.addEventListener('click', () => { press('[data-clip]', b); clip(b.dataset.clip); }));
$('demoPlay').addEventListener('click', () => play(!playing));
$('demoFile').addEventListener('change', ev => { own(ev.target.files[0]); ev.target.value = ''; });
for (const t of ['dragover', 'drop']) wrap.addEventListener(t, ev => { ev.preventDefault(); if (t === 'drop') own(ev.dataTransfer.files[0]); });
styles();
wrap.addEventListener('leave', () => { if (playing) play(false); }); // another part of the page took the stage

try { if (!gl) throw Error('no WebGL2'); setupGl(); } catch (e) { console.warn('demo:', e.message); wrap.dispatchEvent(new Event('off')); return; }
canvas.addEventListener('webglcontextlost', ev => { ev.preventDefault(); wrap.dispatchEvent(new Event('off')); play(false); });
new IntersectionObserver(es => { seen = es[0].isIntersecting; if (srcEl && srcEl.play) { if (!seen) srcEl.pause(); else if (!still || playing) srcEl.play().catch(() => {}); } if (seen) wake(); else if (playing) play(false); }).observe(canvas);
new ResizeObserver(wake).observe(canvas);
clip('launch');
window.demoTest = { S, draw, kickNow, show, upload, gl, canvas, get buf() { return buf; }, get playing() { return playing; } };
})();
