// The page is one screen: the stage on the left shows whatever the column on the right is about. content.js has the texts.
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const nr = id => EXERCISES.findIndex(e => e.id === id) + 1;
const rich = s => esc(s).replace(/\[([^\]]+)\]/g, '<b class="ui">$1</b>').replace(/\{([^}]+)\}/g, '<kbd>$1</kbd>').replace(/~(\w+)~/g, (m, id) => `<a href="#ex-${id}">exercise ${nr(id)}</a>`);

/* ---- the stage */
const vid = $('vid'), stage = $('demo'), full = `<button class="t" type="button" data-full>Full</button>`;
let demoOff = false;
function put(label, cap, acts = '') { const step = view === 'ex'; $('lab').hidden = step; $('lab').textContent = '[ ' + label + ' ]'; $('cap').innerHTML = (step ? `<b>${esc(label)}</b>` : '') + cap; // a step's label goes in the bar: the corner is the app's FILE menu
	 $('acts').innerHTML = acts + (document.fullscreenEnabled ? full : ''); }
function only(el) { if (el !== $('demoCanvas')) stage.dispatchEvent(new Event('leave')); for (const q of $('view').children) q.hidden = q !== el; if (el !== vid) { vid.pause(); vid.removeAttribute('src'); } }
function play(src, label, cap, acts) {
	only(vid);
	if (!vid.src.endsWith('/' + src + '.mp4')) { vid.poster = src + '.jpg'; vid.src = src + '.mp4'; }
	vid.controls = calm; vid.setAttribute('aria-label', label); if (!calm) vid.play().catch(() => {});
	put(label, cap, acts);
}
function demo() {
	if (demoOff) return play('looks/kick-apart', 'KICK APART', 'The demo needs WebGL 2, which this browser doesn\'t have. This is one of the looks instead.');
	only($('demoCanvas')); put('LIVE DEMO', matchMedia('(pointer: coarse)').matches ? 'Open a picture of yours below. It stays on your device.' : 'Drop a picture or a video in here. It stays on your computer.');
}
stage.addEventListener('off', () => { demoOff = true; document.body.classList.add('nodemo'); if (view === 'demo') demo(); });
const toggleFull = () => document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen?.().catch(() => {});
stage.addEventListener('click', e => { if (e.target.closest('[data-full]')) toggleFull(); const s = e.target.closest('[data-go]'); if (s) go(step + +s.dataset.go); });
vid.addEventListener('dblclick', toggleFull);

/* ---- lists that play in the stage: pointing at a row is enough, as with the looks in the app */
function point(b, fn) { // the mouse has to move there: resting where a list appears picks nothing
	let w = 0; b.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !w && (e.movementX || e.movementY)) w = setTimeout(fn, 140); }); b.addEventListener('pointerleave', () => { clearTimeout(w); w = 0; });
}
function picker(box, show) {
	const B = [...box.querySelectorAll('button')]; let at = -1;
	const pick = i => { if (i === at && !vid.hidden) return; at = i; B.forEach((b, k) => b.setAttribute('aria-pressed', k === i)); show(i); };
	B.forEach((b, i) => {
		b.addEventListener('click', () => pick(i)); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) pick(i); });
		point(b, () => pick(i));
	});
	return () => { const k = Math.max(0, at); at = -1; pick(k); };
}
$('looks').innerHTML = LOOKS.map(([name, file, , hears]) => `<button type="button" aria-pressed="false"><img src="looks/${file}.jpg" alt="" loading="lazy" width="640" height="500"><span>${esc(name)}${hears ? ' \u266a' : ''}</span></button>`).join('');
const looks = picker($('looks'), i => { const [name, file, what, hears] = LOOKS[i]; play('looks/' + file, name, `${esc(what)}${hears ? ', moved by the sound' : ''}.`, `<a class="t" href="projects/look-${file}.json" download>Project</a>`); });

const groups = [...new Set(EFFECTS.map(e => e[0]))];
$('effects').innerHTML = groups.map(g => `<p class="grp">${esc(g)}</p><div class="two">${EFFECTS.filter(e => e[0] === g).map(e => `<button class="li" type="button" aria-pressed="false">${esc(e[1])}</button>`).join('')}</div>`).join('');
const effects = picker($('effects'), i => { const [, name, file, what, ex] = EFFECTS[i]; play('fx/' + file, name, esc(what), ex ? `<a class="t" href="#ex-${ex}">Exercise ${nr(ex)}</a>` : ''); });
$('inout').innerHTML = INOUT.map(([h, l]) => `<div class="p"><h2>${esc(h)}</h2><ul class="gt">${l.map(k => `<li>${esc(k)}</li>`).join('')}</ul></div>`).join('');
$('inout').style.cssText = 'display:flex;flex-direction:column;gap:10px';

/* ---- ticks, kept in this browser; without storage they last until the page closes */
let done = {};
try { done = JSON.parse(localStorage.getItem('rsignal-exercises')) || {}; } catch {}
function ticks() {
	$('exList').innerHTML = EXERCISES.map((e, i) => `<li><a class="li${done[e.id] ? ' done' : ''}" href="#ex-${e.id}"><span class="no">${i + 1}</span>${esc(e.name)}<span class="mi">${done[e.id] ? 'done' : e.min + ' min'}</span></a></li>`).join('');
	const n = EXERCISES.filter(e => done[e.id]).length; $('prog').textContent = n === EXERCISES.length ? `All ${n} done.` : `${n} of ${EXERCISES.length} done`;
	$('exList').querySelectorAll('a').forEach((a, i) => point(a, () => result(i)));
}
function result(i) { const e = EXERCISES[i]; play('results/' + e.done, e.name, esc(e.learn[0].toUpperCase() + e.learn.slice(1)) + '.', `<a class="t" href="#ex-${e.id}">Open</a>`); }

/* ---- one exercise: one step open at a time, its recording loops in the stage until you go on */
let ex = null, step = -1, at = {};
const save = () => { try { localStorage.setItem('rsignal-exercises', JSON.stringify(done)); } catch {} };
function openEx(id) {
	const i = nr(id) - 1, next = EXERCISES[i + 1]; ex = EXERCISES[i]; step = -1;
	const first = `<p>${esc(ex.when)}</p><p>In R-SIGNAL, open the <b class="ui">LEARN</b> tab and click <b class="ui">${esc(ex.lesson)}</b>. It brings its own clips, and what to click next pulses. The steps here are the same ones.</p>`
		+ (ex.start ? `<p class="hint">Without the lesson: <a href="projects/${ex.start}.json" download>the start project</a>, opened with FILE &gt; OPEN... It finds its clips by itself.</p>` : '');
	const more = `<h2>Now change it</h2><p class="hint">No recording for these. Try first, then open the hint.</p>${ex.more.map(([t, h]) => `<details><summary>${esc(t)}</summary><p>${rich(h)}</p></details>`).join('')}`;
	const S = ex.S = [['Before you start', first, 'What you\'ll make', 'results/' + ex.done], ...ex.steps.map(([h, t], k) => [h, `<p>${rich(t)}</p>`, `Step ${k + 1} / ${ex.steps.length}`, `rec/${ex.id}_${k + 1}`]),
		['Compare, then change it', `<p>${rich(ex.see)}</p><a class="t" href="projects/${ex.done}.json" download>Finished project</a>${more}`, 'You should see', 'results/' + ex.done]];
	$('ex').innerHTML = `<div class="p"><div class="row top"><a class="t ret" href="#exercises">[ Return ]</a><span class="hint">${i + 1} / ${EXERCISES.length}, about ${ex.min} minutes</span></div><p class="big">${esc(ex.name)}</p>
<ol class="steps">${S.map(([h, t], k) => `<li><button type="button" aria-expanded="false"><span>${k && k < S.length - 1 ? k : k ? '=' : '&gt;'}</span>${esc(h)}</button><div hidden>${t}<div class="row">${k ? '<button class="t back" type="button" data-to="-1">Back</button>' : ''}${k < S.length - 1 ? `<button class="t on" type="button" data-to="1">${k ? 'Next step' : 'First step'}</button>` : '<button class="t on" type="button" data-fin>Done</button>'}</div></div></li>`).join('')}</ol></div>${next ? `<a class="cut" id="nextEx" href="#ex-${next.id}" hidden><span>[ NEXT: ${esc(next.name)} ]</span></a>` : ''}`;
	$('ex').querySelectorAll('.steps > li').forEach((l, k) => {
		l.firstChild.addEventListener('click', () => go(k));
		l.lastChild.addEventListener('click', e => { const b = e.target.closest('[data-to]'); if (b) go(k + +b.dataset.to, true); });
	});
	$('ex').querySelector('[data-fin]').addEventListener('click', () => { if (done[id]) delete done[id]; else done[id] = 1; save(); ticks(); fin(); });
	fin(); go(at[id] ?? 0);
}
function fin() { const ok = !!done[ex.id], b = $('ex').querySelector('[data-fin]'); b.textContent = ok ? 'Done. Undo?' : 'I\'m done'; if ($('nextEx')) $('nextEx').hidden = !ok; }
function go(k, focus) {
	k = Math.max(0, Math.min(ex.S.length - 1, k)); if (k === step) return; step = at[ex.id] = k;
	const L = $('ex').querySelectorAll('.steps > li');
	L.forEach((l, i) => { const on = i === k; l.classList.toggle('now', on); l.classList.toggle('past', i < k); l.firstChild.setAttribute('aria-expanded', on); l.lastChild.hidden = !on; });
	const [h, , label, src] = ex.S[k]; play(src, label, esc(k && k < ex.S.length - 1 ? h : ex.name), `<button class="t" type="button" data-go="-1" aria-label="The step before"${k ? '' : ' disabled'}>&lt;</button><button class="t" type="button" data-go="1" aria-label="The next step"${k < ex.S.length - 1 ? '' : ' disabled'}>&gt;</button>`);
	if (focus) L[k].firstChild.focus({ preventScroll: true });
	L[k].style.scrollMarginTop = (inFrame.matches ? 12 : stage.offsetHeight + 12) + 'px'; // under the stage, which stays on top
	if (k) L[k].scrollIntoView({ block: inFrame.matches ? 'nearest' : 'start', behavior: calm ? 'auto' : 'smooth' });
}
const inFrame = matchMedia('(min-width: 880px) and (min-height: 560px)');
const more = () => { const c = $('col'); $('more').classList.toggle('on', inFrame.matches && c.scrollTop < 8 && c.scrollHeight > c.clientHeight + 24); };
$('col').addEventListener('scroll', more, { passive: true }); addEventListener('resize', more);
stage.addEventListener('wheel', e => { if (inFrame.matches) $('col').scrollTop += e.deltaY; }, { passive: true }); // the wheel scrolls the panels wherever the mouse is
addEventListener('keydown', e => { if (view !== 'ex' || e.ctrlKey || e.altKey || e.metaKey || e.target.closest('input, textarea')) return; const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); go(step + d); } });

/* ---- the sections */
let view = '';
const SHOW = {
	demo, looks, effects, exercises: () => result(Math.max(0, EXERCISES.findIndex(e => !done[e.id]))),
	download: () => { only($('map')); put('The screen', 'The numbers are explained under THE SCREEN.'); },
	report: () => play('looks/bad-tv', 'No signal?', 'BAD TV, one of the looks. This one is meant to be broken.'),
};
function route() {
	const h = location.hash.slice(1), id = h.startsWith('ex-') ? h.slice(3) : '', v = nr(id) ? 'ex' : SHOW[h] ? h : 'demo', was = view;
	view = v; document.body.dataset.view = v;
	document.querySelectorAll('.b').forEach(a => { if (a.hash === '#' + (v === 'ex' ? 'exercises' : v)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
	$('col').scrollTop = 0; if (was && !inFrame.matches) scrollTo(0, Math.min(scrollY, stage.offsetParent ? document.querySelector('main').getBoundingClientRect().top + scrollY : 0));
	if (v === 'ex') openEx(id); else SHOW[v]();
	document.title = (v === 'ex' ? ex.name + ' | ' : '') + 'R-SIGNAL ' + DOWNLOAD.version; more();
}
ticks(); addEventListener('hashchange', route);
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a && a.hash === location.hash) route(); });

/* ---- the ticker, as on the rest of the site */
{
	const T = 'VIDEO  \u2022  PICTURES  \u2022  TEXT  \u2022  SHAPES  \u2022  DEPTH  \u2022  DITHER  \u2022  GLITCH  \u2022  LIVE SOUND  \u2022  MIDI  \u2022  ', C = '!<>-_\\/[]{}==+*^?#________', t = $('ticker'), set = s => { t.textContent = s.repeat(8); }; set(T);
	const scramble = () => { const order = [...T].map((_, i) => i).sort(() => Math.random() - .5); let n = 0; const id = setInterval(() => { n += .5; const ok = new Set(order.slice(0, n)); set([...T].map((c, i) => ok.has(i) ? c : C[Math.random() * C.length | 0]).join('')); if (n >= T.length) clearInterval(id); }, 15); };
	if (!calm) { setTimeout(scramble, 600); setInterval(scramble, 15000); }
}

/* ---- download and report */
$('getIt').href = DOWNLOAD.file; $('getSay').textContent = `DOWNLOAD, ${DOWNLOAD.size}`;
$('known').innerHTML = KNOWN.map(k => `<li>${esc(k)}</li>`).join('');
$('news').innerHTML = NEW.map(([v, l]) => `<div class="p"><h2>New in ${esc(v)}</h2><ul class="gt">${l.map(k => `<li>${esc(k)}</li>`).join('')}</ul></div>`).join('');
function message() {
	const q = id => $(id).value.trim();
	return `R-SIGNAL ${DOWNLOAD.version}\n\nWhat happened:\n${q('f_what') || '-'}\n\nWhat I expected:\n${q('f_want') || '-'}\n\nGraphics card: ${q('f_gpu') || '-'}\n`;
}
async function copy(t, say, ok) {
	try { await navigator.clipboard.writeText(t); say.textContent = ok; }
	catch { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); const k = document.execCommand('copy'); a.remove(); say.textContent = k ? ok : 'Your browser didn\'t allow copying.'; }
}
const zip = ' Add the zip from Documents\\R-SIGNAL\\Reports if you have one.';
$('form').addEventListener('submit', e => e.preventDefault());
$('doCopy').addEventListener('click', () => copy(message(), $('formSay'), 'Copied. Paste it in the Discord.' + zip));
$('doMail').addEventListener('click', async () => {
	const m = message(), u = 'mailto:designbyraido@gmail.com?subject=' + encodeURIComponent('R-SIGNAL: a problem') + '&body=';
	if (encodeURIComponent(m).length > 1700) { await copy(m, $('formSay'), 'Your text is long, so it\'s copied: paste it into the email.' + zip); location.href = u + encodeURIComponent('(paste here)'); return; }
	$('formSay').textContent = 'Your mail program opens.' + zip; location.href = u + encodeURIComponent(m.replace(/\n/g, '\r\n'));
});
$('sendLink').addEventListener('click', async () => {
	const url = location.origin + location.pathname;
	if (navigator.share) { try { await navigator.share({ title: 'R-SIGNAL', url }); } catch {} } else copy(url, $('sendSay'), 'Copied: ' + url);
});
route();
