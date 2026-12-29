// Sadhama social post design: one template family for every feed picture and Reel cover.
// Look: the Sadhama sauna post frame (arch, double rule), the website's knot border and brush stroke, Newsreader headlines,
// Instrument Sans text, the brand gradient, and golden-ratio placement. Read README.md before changing a number.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..'), PUB = ROOT + '/public/', uri = f => 'file://' + (f.startsWith('/') ? f : path.resolve(ROOT, f));
const K = JSON.parse(fs.readFileSync(__dirname + '/knots.json'));
const PHI = 1.618, W = 1080, H = 1350;
// Fibonacci steps: 5 8 13 21 34 55 89 144. Frame 60 px in, so that Instagram's 3:4 grid crop (34 px off each side) never touches it.
const IN = 60, THICK = 9.7, THIN = 6, GAP = 9.7, INNER = IN + THICK / 2 + GAP + THIN, PH = 92, R = 157.6;
const data = f => 'data:image/png;base64,' + fs.readFileSync(PUB + f).toString('base64');   // masks must be inline: a browser refuses file:// masks
const T = {
  linen: { bg: '#fffcf7', ink: '#2a2420', soft: '#5f544b', rule: 'url(#g)', thin: 'url(#g)', knot: '#ef6b1a', kick: '#a9541e', logo: 'colour', stroke: 'linear-gradient(100deg,#f79610,#f7310f)', num: '#f15a29' },
  night: { bg: '#231f20', ink: '#fffcf7', soft: '#e6dccd', rule: '#fbf8f2', thin: '#fbf8f2', knot: '#f7a21b', kick: '#f7a21b', logo: 'white', stroke: 'linear-gradient(100deg,#f79610,#f7310f)', num: '#f7a21b' },
  sun: { bg: '#f15a29', ink: '#ffffff', soft: '#ffffff', rule: '#fbf8f2', thin: '#fbf8f2', knot: '#fbf8f2', kick: '#ffffff', logo: 'white', stroke: '#fbf8f2', num: '#fff' },
};
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>');
const arch = (i, r, b) => `M${i},${H - i} V${i + r} A${r},${r} 0 0 1 ${i + r},${i} H${W - i - r} A${r},${r} 0 0 1 ${W - i},${i + r} V${H - i} Z`;
const lattice = (x, y, c, col) => { let d = ''; for (let i = 0; i < 4; i++) d += `M${x - 1.5 * c + i * c},${y - 1.5 * c}v${3 * c}M${x - 1.5 * c},${y - 1.5 * c + i * c}h${3 * c}`; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) d += `M${x + a * 1.5 * c},${y + b * 1.5 * c}h${a * c}v${b * c}h${-a * c}z`; return `<path d="${d}" fill="none" stroke="${col}" stroke-width="4.4"/>`; };
function frame(t, o = {}) {
  const i2 = IN + THICK / 2 + GAP + THIN / 2, s = 13, key = (x, y) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="none" stroke="${t.thin}" stroke-width="4"/>`;
  return `<svg class="fr" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="${H}"><stop offset="0" stop-color="#f79610"/><stop offset="1" stop-color="#f7310f"/></linearGradient></defs>
  <path d="${arch(IN, R)}" fill="none" stroke="${t.rule}" stroke-width="${THICK}"/><path d="${arch(i2, R - (i2 - IN))}" fill="none" stroke="${t.thin}" stroke-width="${THIN}"/>
  ${o.keys === false ? '' : key(i2 + 12, H - i2 - 12 - s) + key(W - i2 - 12 - s, H - i2 - 12 - s)}${o.corners ? lattice(178, 178, 17, t.knot) + lattice(W - 178, 178, 17, t.knot) : ''}</svg>`;
}
const band = (t, y, bg) => `<div class="kb" style="top:${y}px;color:${t.knot};--lb:${bg || t.bg}"><i></i><s>${K.left}</s><b></b><s class="c">${K.mid}</s><b></b><s>${K.right}</s><i></i></div>`;
const logo = (t, w) => `<img class="logo" style="width:${w}px" src="${uri(PUB + (t.logo === 'white' ? 'assets/sadhama-logo-white-lg.png' : 'assets/sadhama-logo-colour-lg.png'))}">`;
// the logo hangs from the top of the arch, where the sauna painting carries its amulet
const pendant = t => `<div class="pend" style="background:${t.bg}">${logo(t, 157)}</div>`;
const photo = (s, y, h, r) => { const p = typeof s.photo === 'string' ? { src: s.photo } : s.photo; const z = p.zoom || 1, [x0, y0] = (p.pos || '50% 50%').split(' ');
  return `<div class="ph" style="top:${y}px;height:${h}px;border-radius:${r}px ${r}px 0 0"><img src="${uri(p.src)}" style="object-position:${x0} ${y0};transform:scale(${z});transform-origin:${p.origin || p.pos || '50% 50%'};${p.filter ? 'filter:' + p.filter : ''}"></div>`; };
const stroke = c => `<u class="${c || ''}"></u>`;
const css = (t, h) => `@font-face{font-family:N;font-weight:200 800;src:url(${uri(PUB + 'assets/fonts/newsreader-latin-opsz-normal.woff2')})}@font-face{font-family:N;font-weight:200 800;src:url(${uri(PUB + 'assets/fonts/newsreader-latin-ext-opsz-normal.woff2')});unicode-range:U+0100-02BA,U+1E00-1EFF}@font-face{font-family:N;font-style:italic;font-weight:200 800;src:url(${uri(PUB + 'assets/fonts/newsreader-latin-opsz-italic.woff2')})}
@font-face{font-family:I;font-weight:400;src:url(${uri(PUB + 'assets/fonts/instrument-sans-latin-400-normal.woff2')})}@font-face{font-family:I;font-weight:600;src:url(${uri(PUB + 'assets/fonts/instrument-sans-latin-600-normal.woff2')})}@font-face{font-family:I;font-weight:400;src:url(${uri(PUB + 'assets/fonts/instrument-sans-latin-ext-400-normal.woff2')});unicode-range:U+0100-02BA,U+1E00-1EFF}
*{box-sizing:border-box;margin:0;padding:0}html,body{width:${W}px;height:${h}px;overflow:hidden;background:${t.bg}}
.card{position:absolute;left:0;top:${(h - H) / 2}px;width:${W}px;height:${H}px;font-family:I,sans-serif;color:${t.soft}}
.fr{position:absolute;inset:0;width:100%;height:100%}
.ph{position:absolute;left:${PH}px;right:${PH}px;overflow:hidden}.ph img{width:100%;height:100%;object-fit:cover;display:block}
.full{position:absolute;left:0;top:0;width:${W}px;height:${h}px;overflow:hidden}.full img{width:100%;height:100%;object-fit:cover;display:block}
.logo{display:block}.pend{position:absolute;top:${INNER}px;left:50%;transform:translateX(-50%);padding:21px 27px 17px;border-radius:0 0 55px 55px}
.txt{position:absolute;left:${IN + 74}px;right:${IN + 74}px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center}
.txt.l{align-items:flex-start;text-align:left;justify-content:flex-start}
.k{font:600 27px/1.3 I;letter-spacing:.11em;text-transform:uppercase;color:${t.kick}}
h1{font-family:N;font-weight:520;font-optical-sizing:auto;color:${t.ink};letter-spacing:-.012em;line-height:1.08;text-wrap:balance;width:fit-content;max-width:100%}
q{quotes:none}
u{display:block;height:auto;aspect-ratio:12.9/1;background:${t.stroke};-webkit-mask:url(${data('assets/orn/brush-line.png')}) center/100% 100% no-repeat;text-decoration:none}
.sub{font:400 34px/1.4 I;color:${t.soft};text-wrap:balance}.sub b{font-weight:600;color:${t.ink}}.body{font:400 41px/1.45 I;color:${t.soft};text-wrap:pretty}.body b{font-weight:600;color:${t.ink}}
.body p+p,.body p+ul,.body ul+p,.body ol+p{margin-top:21px}.body ul,.body ol{list-style:none}.body li{padding-left:44px;position:relative;margin-bottom:13px}.body li:before{content:"";position:absolute;left:3px;top:.47em;width:19px;height:18px;background:${t.stroke};-webkit-mask:url(${data('assets/orn/brush-dot.png')}) center/contain no-repeat}
.body ol{counter-reset:n}.body ol li{counter-increment:n;padding-left:55px}.body ol li:before{content:counter(n);background:none;-webkit-mask:none;font:520 44px/1 N;color:${t.num};top:.1em;left:3px}
.two{display:flex;gap:34px;margin-top:27px;align-items:center;max-width:100%}.side{width:262px;height:424px;object-fit:cover;border-radius:131px 131px 0 0;outline:4px solid ${t.num};outline-offset:9px;margin:13px;flex:none}
.bar{margin:21px 0 8px}.bar span{display:block;font-weight:600;color:${t.ink};margin-bottom:8px}.bar div{display:flex;align-items:center;gap:21px;font:520 68px/1 N;color:${t.num}}.bar i{display:block;height:68px;border-radius:8px;background:linear-gradient(100deg,#f79610,#f7310f)}.bar.b i{background:#d9c9b6}.bar.b div{color:#7a6a5c}.note{font-size:28px}
.sun .body ul{display:inline-block;text-align:left}
.num{font:520 144px/.8 N;color:${t.num};letter-spacing:-.03em}
.foot{position:absolute;left:${IN + 74}px;right:${IN + 74}px;bottom:${IN + 47}px;display:flex;justify-content:space-between;align-items:center;font:600 26px/1 I;color:${t.kick}}
.pill{display:inline-block;background:linear-gradient(100deg,#f79610,#ef5a12 55%,#e3340e);color:#fff;font:600 36px/1 I;padding:27px 47px;border-radius:99px;white-space:nowrap}
.sun .pill{background:#fffcf7;color:#b4380a}
.kb{position:absolute;left:${PH}px;right:${PH}px;height:0;display:flex;align-items:center;gap:17px}.kb i{flex:1;height:4px;background:linear-gradient(90deg,#f79610,#f7310f)}.kb i:last-child{background:linear-gradient(270deg,#f79610,#f7310f)}.night .kb i,.sun .kb i{background:#fbf8f2;opacity:.9}
.kb s{width:42px;height:42px;text-decoration:none;flex:none}.kb s.c{width:68px;height:68px}.kb svg{width:100%;height:100%;display:block}.kb b{width:10px;height:10px;border-radius:50%;background:currentColor;flex:none}
.kbg{position:absolute;left:50%;transform:translateX(-50%);width:322px;background:${t.bg};border-radius:144px 144px 0 0;height:55px}
.on h1,.on .sub{color:#fff;text-shadow:0 2px 26px rgba(30,15,0,.5)}.on .k{color:#ffc46b;text-shadow:0 1px 13px rgba(30,15,0,.6)}
.shade{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(180deg,rgba(35,24,16,0),rgba(35,24,16,.62) 50%,rgba(35,24,16,.9))}.shade2{position:absolute;left:0;right:0;top:0;height:380px;background:linear-gradient(0deg,rgba(35,24,16,0),rgba(35,24,16,.5))}`;
const fit = `<script>document.fonts.ready.then(async()=>{await Promise.all([...document.images].map(i=>i.decode().catch(()=>{document.title='BROKEN '+i.src})));
for(const x of document.querySelectorAll('.txt')){const h=x.querySelector('h1'),b=x.querySelector('.body');let s=+(h?h.dataset.s:0),q=41;const over=()=>{let t=0;for(const c of x.children)t+=c.offsetHeight+parseFloat(getComputedStyle(c).marginTop)+parseFloat(getComputedStyle(c).marginBottom);return t>x.clientHeight||[...x.children].some(c=>c.scrollWidth>x.clientWidth+1)};
if(h)h.style.fontSize=s+'px';while(over()&&(s>50||q>31)){if(b&&q>34)b.style.fontSize=--q+'px';else if(h&&s>50)h.style.fontSize=(s-=2)+'px';else if(b)b.style.fontSize=--q+'px';else break}
if(over())document.title='OVERFLOW';const u=x.querySelector('u');if(u&&h){const r=document.createRange();r.selectNodeContents(h);const w=Math.max(...[...r.getClientRects()].map(c=>c.width));u.style.width=Math.max(144,w/1.618)+'px'}x.dataset.t=s+'/'+q}
document.body.dataset.ok=1})</script>`;
// a slide is { look: cover | page | photo | quote | close, theme, photo, kick, title, sub, body, num, cta, n, of }
function html(s) {
  const h = s.reel ? 1920 : H, name = s.theme || (s.look === 'close' ? 'sun' : 'linen'), t = T[name], g = (H - 2 * PH) / PHI;   // photo : text = φ : 1 inside the frame
  const head = (size, o = {}) => `${s.kick ? `<div class="k" style="margin-bottom:${o.kg || 13}px">${esc(s.kick)}</div>` : ''}<h1 data-s="${s.size || size}">${esc(s.title)}</h1>`;
  const foot = s.n ? `<div class="foot"><span>@sadhamayoga</span><span>${s.n} / ${s.of}</span></div>` : '';
  let b = '';
  if (s.look === 'cover') { const pg = s.ph || g, y = PH + pg; b = photo(s, PH, pg, R - (PH - IN)) + `<div class="kbg" style="top:${y - 55 + 1}px"></div>` + band(t, y) + frame(t) + (s.pend === false ? '' : pendant(t)) +
    `<div class="txt" style="top:${y + 57}px;height:${H - IN - 64 - y - 57}px">${head(96)}${stroke()}${s.sub ? `<div class="sub" style="margin-top:17px">${esc(s.sub).replace(/\*(.+?)\*/, '<b>$1</b>')}</div>` : ''}</div>`; }
  if (s.look === 'page') { const g2 = s.photo ? (s.tall ? g : (H - 2 * PH) / PHI / PHI + 34) : 0, y = PH + g2; b = (s.photo ? photo(s, PH, g2, R - (PH - IN)) + `<div class="kbg" style="top:${y - 54}px"></div>` + band(t, y) : '') + frame(t, { corners: !s.photo }) + (s.photo ? '' : pendant(t)) +
    `<div class="txt l" style="top:${s.photo ? y + 55 : 268}px;height:${H - IN - 107 - (s.photo ? y + 55 : 268)}px">${s.kick ? `<div class="k" style="margin-bottom:13px">${esc(s.kick)}</div>` : ''}<div style="display:flex;align-items:center;gap:34px;max-width:100%">${s.num ? `<div class="num">${s.num}</div>` : ''}<h1 data-s="${s.size || 72}">${esc(s.title)}</h1></div>${stroke('l')}${s.side ? `<div class="two"><div class="body">${s.body || ''}</div><img class="side" src="${uri(s.side)}"></div>` : `<div class="body" style="margin-top:27px">${s.body || ''}</div>`}</div>` + foot; }
  if (s.look === 'photo' || s.look === 'quote') { const p = typeof s.photo === 'string' ? { src: s.photo } : s.photo, tt = T.night; const q = s.look === 'quote';
    b = `<div class="full" style="top:${-(h - H) / 2}px"><img src="${uri(p.src)}" style="object-position:${p.pos || '50% 50%'};transform:scale(${p.zoom || 1});transform-origin:${p.origin || p.pos || '50% 50%'}"><div class="shade2"></div><div class="shade" style="height:${h * .62}px"></div></div>` + frame(tt) + `<div style="position:absolute;top:${INNER + 21}px;left:50%;transform:translateX(-50%)">${logo(tt, 157)}</div>` +
    `<div class="txt on" style="bottom:${IN + (s.n ? 89 : 55)}px;height:${g * .72}px;justify-content:flex-end">${head(q ? 92 : 89)}${stroke()}${s.sub ? `<div class="sub" style="margin-top:17px">${esc(s.sub).replace(/\*(.+?)\*/, '<b>$1</b>')}</div>` : ''}</div>` + foot.replace('class="foot"', 'class="foot" style="color:#fff"'); }
  if (s.look === 'close') { const wh = fs.readFileSync(PUB + 'app/unity-main.svg', 'utf8').replace(/<rect[^>]*\/>/, '').replace(/<title>.*?<\/title>/, '').replace(/width="600" height="600"/, 'width="' + (s.wheel || 373) + '" height="' + (s.wheel || 373) + '"'); const wz = s.wheel || 373;
    b = frame(t, { corners: true }) + `<div style="position:absolute;top:${PH + 34}px;left:0;right:0;text-align:center" class="wheel">${wh}</div>` +
    `<div class="txt" style="top:${PH + 34 + wz + 13}px;height:${H - IN - 34 - 144 - (PH + 34 + wz + 13)}px">${head(80)}${stroke()}<div class="body" style="margin-top:21px;color:#fff">${s.body || ''}</div><div style="margin-top:34px"><span class="pill">${esc(s.cta)}</span></div></div><div style="position:absolute;bottom:${IN + 47}px;left:50%;transform:translateX(-50%)">${logo(t, 157)}</div>`; }
  return `<!doctype html><meta charset="utf-8"><style>${css(t, h)}h1+u{margin-top:13px}</style><body class="${name}"><div class="card">${b}</div>${fit}`;
}
// v2: the photo is the whole picture. Words, frame and logo sit straight on it; nothing white behind them.
// photo.fh = height the sharp photo takes from the top; below it the same photo carries on, soft and dark, under the words.
// each retreat has its own logo and colour (from Dmitry's Canva schedule and Drive "Logos & Icon"); everything else is Sadhama orange
const RET = {
  flow: { c: '#a9cc76', d: '22,32,12', logo: 'natural-flow.png', cut: 26, w: 400 }, insight: { c: '#72c2ae', d: '10,32,28', logo: 'insight-vipassana.png', cut: 23, w: 380 }, sweat: { c: '#f07f5d', d: '40,16,10', logo: 'sweat-and-serenity.png', cut: 21, w: 330 },
  thailand: { c: '#f28d4d', d: '40,20,8', logo: 'thailand-vipassana.png', cut: 0, w: 300 }, peace: { c: '#b695c5', d: '28,18,36', logo: 'practice-of-peace.png', cut: 29, w: 350 } };
// borders and signs from the approved merch: the sauna border (endless-knot ends, double rule, corner keys), the painted tigers, the Unity Wheel
const MB = JSON.parse(fs.readFileSync(__dirname + '/merch/border.json'));
// the corner sign: key = the hem's square spiral; flip = its mirror image; sun = the four-armed spiral of the logo
const CORNER = process.env.CORNER || 'sun', SPI = fs.readFileSync(__dirname + '/../../src/spiral-mask.svg', 'utf8').replace(/<\?xml.*?\?>/, '');
const sq = (x, y, w, col) => { const u = w / 7;
  if (CORNER === 'sun') return SPI.replace('<svg', `<svg x="${x - 6}" y="${y - 10}" width="${w * 1.45}" height="${w * 1.45}" style="color:${col}"`).replace(/fill="#?\w+"/g, `fill="${col}"`);
  return `<path transform="translate(${x} ${y}) scale(${u})${CORNER === 'flip' ? ' translate(7.6 0) scale(-1 1)' : ''}" d="M7.6,6.5H.5V.5H6.5V4.5H3.2V3" fill="none" stroke="${col}" stroke-width="1"/>`; };
const endK = (x, y, k, col) => `<g transform="translate(${x} ${y}) scale(${k}) translate(-69.71 -69.71)" style="color:${col}">${MB.end}</g>`, keyK = (x, y, k, col) => `<g transform="translate(${x} ${y}) scale(${k}) translate(-800 -69.71)" style="color:${col}">${MB.key}</g>`;
const rule = (c, key, o = 1) => { const w = 700, m = w / 2, y = 42; return `<svg class="rule" style="opacity:${o}" viewBox="0 0 ${w} 84" width="${w}" height="84">${endK(36, y, .6, c)}${endK(w - 36, y, .6, c)}${key ? keyK(m, y, .64, c) : endK(m, y, .72, c)}${[[82, m - 55], [m + 55, w - 82]].map(([a, b]) => `<path d="M${a},${y - 4}H${b}" stroke="${c}" stroke-width="5.6"/><path d="M${a},${y + 6}H${b}" stroke="${c}" stroke-width="3.5"/>`).join('')}</svg>`; };
// the other borders: merch (chain, knotkey), app (plait, wave, sown) and the art folder's sayagata. Each file is a mask, so it takes the post's colour
const BAND = { chain: { w: 700, h: 102 }, knotkey: { w: 640, h: 100 }, plait: { w: 760, h: 48, t: [136, 48], lum: 1 }, wave: { w: 760, h: 52, t: [89, 52] }, sown: { w: 780, h: 76, t: [114, 76] }, sayagata: { w: 760, h: 55, t: [89, 89] } };
const strip = (n, c, o) => { const b = BAND[n], m = `url(data:image/svg+xml;base64,${fs.readFileSync(__dirname + '/merch/' + n + '.svg').toString('base64')})`;
  return `<div class="rule" style="opacity:${o};width:${b.w}px;height:${b.h}px${b.t ? ';-webkit-mask:linear-gradient(90deg,transparent,#000 21%,#000 79%,transparent)' : ''}"><i style="display:block;width:100%;height:100%;background:${c};mask:${m} ${b.t ? `center/${b.t[0]}px ${b.t[1]}px repeat-x` : 'center/100% 100% no-repeat'};${b.lum ? 'mask-mode:luminance' : ''}"></i></div>`; };
// the websites' and app's own border: a line that fades at the ends, brush dots, and one symbol in the middle, chosen for the feeling of the post
const SYM = JSON.parse(fs.readFileSync(__dirname + '/merch/symbols.json'));
const line = (n, c, o) => `<div class="rule ln${n === 'unity' ? ' uw' : ''}" style="opacity:${o};color:${c}"><i></i><b></b><s>${SYM[n]}</s><b></b><i></i></div>`;
// Natural Flow's own border: the thunder flower with two flowing brush strokes, taken from the strokes of its logo (made by merch/flow.py)
const FLOW = fs.readFileSync(__dirname + '/merch/flow.svg', 'utf8'), flowing = (c, o) => `<div class="rule" style="opacity:${o};color:${c};width:700px;height:110px">${FLOW}</div>`;
const FAINT = .38;   // every border is see-through (Dmitry, 29th December 2026): 1/φ² of full strength
function full(s, h) {
  const tr = s.trim, fo = tr ? tr.o || FAINT : .94;
  const rt = RET[s.ret], col = rt ? rt.c : '#ffab2e', dk = rt ? rt.d : '28,18,10';
  const t = T.night, p = typeof s.photo === 'string' ? { src: s.photo } : s.photo, src = uri(p.src), off = (h - H) / 2, page = s.look === 'page', close = s.look === 'close', fh = p.fh || 0, pos = p.pos || '50% 50%', z = p.zoom || 1;
  const im = `style="object-position:${pos};transform:scale(${z});transform-origin:${p.origin || pos};${p.filter ? 'filter:' + p.filter : ''}"`, dy = p.dy || 0, sy = (s.reel ? off - 60 : 0) + dy;
  // no blur: the photo stays sharp to its own last row. Water and meadows carry on as their reflection (p.mir); people fade into the deep colour of the post
  // p.h = the photo's full height at 1080 wide, when it is taller than fh: show all of it, with the faces where they were
  const y0 = parseFloat(pos.split(' ')[1]) / 100, more = p.h ? Math.max(0, p.h - fh - (s.reel ? 60 : 0)) : 0, bh = fh + (s.reel ? 60 : 0) + more, ty = sy - more * y0;
  const part = (top, flip, m) => `<div class="full${flip ? ' mir' : ''}" style="top:${top}px;height:${bh}px;${flip ? 'transform:scaleY(-1);' : ''}${m ? `-webkit-mask-image:linear-gradient(180deg,${m});` : ''}"><img src="${src}" ${im}></div>`;
  // people: the photo's own last rows run on under the words as soft colour, so the bottom is never a flat dark block and nobody is mirrored (Dmitry, 29th December 2026)
  const run = (top, H, up) => H <= 0 ? '' : `<div style="position:absolute;left:-260px;width:${W + 520}px;top:${top}px;height:${H}px;filter:blur(${s.reel ? 110 : 68}px)"><div style="position:absolute;inset:0;overflow:hidden"><div style="position:absolute;left:0;width:100%;height:${bh}px;${up ? 'top' : 'bottom'}:0;transform:scaleY(${H / (bh * .07)});transform-origin:${up ? 'top' : 'bottom'}"><img src="${src}" style="width:100%;height:100%;object-fit:cover;object-position:${pos};transform:scale(${z});transform-origin:${p.origin || pos};${p.filter ? 'filter:' + p.filter : ''}"></div></div></div>`;
  const soft = (ty > 0 ? run(-200, ty + 400, 1) : '') + run(ty + bh - 300, h - ty - bh + 560);
  const pic = fh ? `<div class="full" style="background:rgb(${dk})"></div>` + (p.mir ? (ty > 0 ? part(ty - bh + 13, 1) : '') + part(ty + bh - 13, 1) : soft) + part(ty, 0, p.mir ? `${ty > 0 ? 'transparent,#000 34px' : '#000 0'},#000 calc(100% - 11px),transparent` : `${ty > 0 ? 'transparent,#000 89px' : '#000 0'},#000 calc(100% - 144px),transparent`) : `<div class="full"><img src="${src}" ${im}></div>`;
  const i2 = IN + 13, fr = tr && tr.frame === false ? '' : `<svg class="fr" viewBox="0 0 ${W} ${H}"><path d="${arch(IN, R)}" fill="none" stroke="${rt ? col : '#fffaf0'}" stroke-width="6"/><path d="${arch(i2, R - 13)}" fill="none" stroke="#fffaf0" stroke-width="2.6"/>${tr ? (tr.corners === false ? '' : endK(163, 163, .74, rt ? col : '#fffaf0') + endK(W - 163, 163, .74, rt ? col : '#fffaf0')) + sq(IN + 26, H - IN - 26 - 34, 34, rt ? col : '#fffaf0') + sq(W - IN - 26 - 37, H - IN - 26 - 34, 34, rt ? col : '#fffaf0') : ''}</svg>`;
  const tig = tr && tr.tigers ? [0, 1].map(k => `<img src="${uri(__dirname + '/merch/tiger.svg')}" style="position:absolute;top:${tr.ty || 236}px;height:${tr.th || 430}px;${k ? 'right' : 'left'}:${IN + 14}px;${k ? 'transform:scaleX(-1);' : ''}filter:drop-shadow(0 4px 21px rgba(0,0,0,.45))">`).join('') : '';
  const whl = tr && tr.wheel ? `<div style="position:absolute;left:50%;top:${tr.wy || 233}px;width:${tr.ww || 412}px;transform:translateX(-50%);opacity:.92;filter:drop-shadow(0 2px 18px rgba(0,0,0,.35))">${fs.readFileSync(PUB + 'app/unity-main.svg', 'utf8').replace(/<rect[^>]*\/>/, '').replace(/<title>.*?<\/title>/, '').replace(/width="600" height="600"/, 'width="100%"').replace(/#fbf8f2/g, '#WHL').replace(/#f15a29/g, 'rgba(30,18,8,.55)').replace(/#WHL/g, tr.wc || '#fbf8f2')}</div>` : '';
  const kn = tr ? (tr.band === 'flow' ? flowing(rt ? col : '#ffc36a', fo + .24) : SYM[tr.band] ? line(tr.band, rt ? col : '#ffc36a', fo + (tr.band === 'unity' ? .27 : .17)) : BAND[tr.band] ? strip(tr.band, rt ? col : '#ffc36a', fo + (tr.band === 'wave' ? .24 : .08)) : rule(rt ? col : '#ffc36a', tr.key, fo + .08)) : `<div class="kn"><s>${K.left}</s><s class="c">${K.mid}</s><s>${K.right}</s></div>`;
  const title = `<h1 data-s="${Math.round((s.size || (page ? 76 : close ? 84 : tr && (s.reel || s.title.length > 40) ? 82 : 96)) * (FONT === 'flyer' ? .8 : 1))}">${esc(s.title)}</h1>`, sub = s.sub ? `<div class="sub" style="margin-top:17px">${esc(s.sub).replace(/\*(.+?)\*/, '<b>$1</b>')}</div>` : '', kick = s.kick ? `<div class="k" style="margin-bottom:13px">${esc(s.kick)}</div>` : '';
  const mark = rt && rt.logo ? (() => { const b = fs.readFileSync(__dirname + '/logos/' + rt.logo), a = b.readUInt32BE(16) + '/' + b.readUInt32BE(20), m = `url(data:image/png;base64,${b.toString('base64')}) center/100% 100% no-repeat`; return `<div class="rl"><i style="display:block;width:${rt.w}px;aspect-ratio:${a};background:linear-gradient(90deg,${col} ${rt.cut}%,#fffaf0 ${rt.cut}%);-webkit-mask:${m}"></i></div>`; })() : rt ? `<div class="k" style="margin-bottom:13px">${rt.name}</div>` : '';
  const max = page ? (s.th || 640) : close ? 700 : tr ? 610 : 500, foot = page ? `<div class="foot"><span>@sadhamayoga</span><span>${s.n} / ${s.of}</span></div>` : '';
  const body = page || close ? (s.side ? `<div class="two"><div class="body">${s.body}</div><img class="side" src="${uri(s.side)}"></div>` : `<div class="body" style="margin-top:24px">${s.body || ''}</div>`) : sub;
  const head = s.num ? `<div style="display:flex;align-items:center;gap:30px;max-width:100%"><div class="num">${s.num}</div>${title}</div>` : title;
  return `<!doctype html><meta charset="utf-8"><style>${css(t, h)}h1+u,div+u{margin-top:13px}.mir{filter:blur(2px)}.fr{opacity:${fo}}.txt{justify-content:flex-end}.txt h1{text-shadow:0 1px 5px rgba(${dk},.4),0 2px 26px rgba(${dk},.6)}.sub,.body{color:#fffaf0;text-shadow:0 1px 4px rgba(${dk},.5),0 1px 18px rgba(${dk},.75)}.body b,.sub b{color:#fff}.k{color:#ffc36a;text-shadow:0 1px 13px rgba(25,14,4,.7)}.foot{color:#fdf5e8}.num{color:#ffab2e}.body ol li:before{color:#ffab2e}.body ul,.body ol{text-align:left;width:fit-content;margin-left:auto;margin-right:auto}.l .body ul,.l .body ol{margin-left:0}
.rule.ln{display:flex;align-items:center;gap:21px;width:700px;height:76px}.ln i{flex:1;height:4px;background:linear-gradient(90deg,transparent,currentColor 61.8%)}.ln i:last-child{background:linear-gradient(270deg,transparent,currentColor 61.8%)}.ln b{flex:none;width:11px;height:11px;border-radius:50%;background:currentColor}.ln s{flex:none;margin:-7px 0;width:89px;height:89px;text-decoration:none}.uw{height:110px!important}.uw s{width:144px!important;height:144px!important;margin:-17px 0!important}.ln svg{width:100%;height:100%;display:block}
.kn{display:flex;gap:17px;align-items:center;color:#fffaf0;margin-bottom:17px;filter:drop-shadow(0 1px 8px rgba(25,14,4,.6))}.kn s{width:34px;height:34px;text-decoration:none}.kn s.c{width:55px;height:55px}.kn svg{width:100%;height:100%;display:block}
.sh{position:absolute;left:0;width:${W}px;bottom:0}.bar.b i{background:#e9dcc8}.bar.b div,.bar div{color:#fff}.bar span{color:#fff}${rt ? `u,.body li:before{background:${col}!important}.body ol li:before{background:none!important}.pill{background:${col}!important;color:rgb(${dk})}` : ''}.num,.body ol li:before,.k{color:${col}}.rule{display:block;flex:none;margin-bottom:21px;filter:drop-shadow(0 1px 8px rgba(25,14,4,.6))}.rl{display:block;aspect-ratio:var(--a);margin-bottom:21px;filter:drop-shadow(0 1px 8px rgba(${dk},.6))}</style><body class="night">${pic}<div class="sh" id="sh" data-dk="${dk}" data-goal="${page || close ? .37 : .42}"></div><div class="sh" style="bottom:auto;top:0;height:${off + 300}px;background:linear-gradient(0deg,rgba(${dk},0),rgba(${dk},.4) 300px)"></div>${s.blur ? '<style>.full img{filter:blur(3px) brightness(.5)!important}</style>' : ''}<div class="card">${tig}${whl}${fr}<div style="position:absolute;top:${INNER + 17}px;left:50%;transform:translateX(-50%);filter:drop-shadow(0 1px 10px rgba(25,14,4,.55))${s.pend === false ? ';display:none' : ''}">${logo(t, 157)}</div>
  <div class="txt ${page ? 'l' : ''}" style="${page ? 'justify-content:flex-end;' : ''}bottom:${IN + (page ? 92 : 47)}px;height:${max}px">${page ? '' : rt ? (tr && !s.nokn ? kn : '') + mark : (close && !tr) || s.nokn ? '' : kn}${rt ? '' : kick}${head}<u class="${page ? 'l' : ''}"></u>${body}${close ? `<div style="margin-top:34px"><span class="pill">${esc(s.cta)}</span></div>` : ''}</div>${foot}</div>${fit}
  <script>document.fonts.ready.then(()=>{const f=()=>{if(!document.body.dataset.ok)return setTimeout(f,5);const y=document.querySelector('.txt').firstElementChild.getBoundingClientRect().top;document.getElementById('sh').style.height=(${h}-y+170)+'px';document.body.dataset.sh=1};f()})</script>`;
}
// lettering: web = the websites' fonts; flyer = Montserrat, as in the Canva flyers; logo = Asul, the closest match to the retreat logos' capitals, with Montserrat; mix = Newsreader with Montserrat
const FD = 'file://' + __dirname + '/fonts/', M = `@font-face{font-family:Mo;font-weight:100 900;src:url(${FD}montserrat-latin-wght-normal.woff2)}@font-face{font-family:Mo;font-weight:100 900;src:url(${FD}montserrat-latin-ext-wght-normal.woff2);unicode-range:U+0100-02BA,U+1E00-1EFF}.card,.sub,.body,.k,.foot,.pill,.bar span{font-family:Mo,sans-serif!important}.sub{font-size:31px}.k{letter-spacing:.166em}.body{line-height:1.42;font-weight:500}.foot{font-size:23px}`;
const FONTS = { web: '', mix: M, flyer: M + `h1{font-family:Mo;font-weight:600;letter-spacing:-.015em;line-height:1.14}.num,.body ol li:before,.bar div{font-family:Mo;font-weight:600}`,
  logo: M + `@font-face{font-family:As;font-weight:400;src:url(${FD}asul-latin-400-normal.woff2)}@font-face{font-family:As;font-weight:700;src:url(${FD}asul-latin-700-normal.woff2)}h1,.num,.body ol li:before,.bar div{font-family:As,N;font-weight:400}h1{letter-spacing:.005em;line-height:1.08}` };
const FONT = process.env.FONT || 'logo';
// the shading under the words is measured, not guessed: only as strong as white text needs on this very photo, from 0.21 up to 0.8
async function shade(pg) {
  await pg.addStyleTag({ content: 'body.m .card,body.m #sh{visibility:hidden}' }); await pg.evaluate(() => document.body.classList.add('m'));
  const b = (await pg.screenshot({ type: 'jpeg', quality: 80 })).toString('base64');
  await pg.evaluate(async b => { const im = new Image(); im.src = 'data:image/jpeg;base64,' + b; await im.decode();
    const c = document.createElement('canvas'), w = c.width = 108, h = c.height = Math.round(innerHeight / 10), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h);
    const sh = document.getElementById('sh'), dk = sh.dataset.dk, goal = +sh.dataset.goal, d = dk.split(',').map(Number), L = (r, g, b) => (.2126 * r + .7152 * g + .0722 * b) / 255, ld = L(...d);
    const y0 = document.querySelector('.txt').firstElementChild.getBoundingClientRect().top / 10, need = (a, z) => { const v = [], q = x.getImageData(12, Math.max(0, Math.round(a)), w - 24, Math.max(1, Math.round(z - a))).data; for (let i = 0; i < q.length; i += 4) v.push(L(q[i], q[i + 1], q[i + 2])); v.sort((m, n) => m - n); const l = v[Math.floor(v.length * .92)]; return Math.min(.8, Math.max(.21, (l - goal) / Math.max(.01, l - ld))); };
    const m = (y0 + h) / 2, a1 = need(y0, m), a2 = Math.max(need(m, h - 8), a1 * .8), H0 = sh.offsetHeight, top = 170 / H0 * 100;
    sh.style.background = `linear-gradient(180deg,rgba(${dk},0),rgba(${dk},${a1 * .62}) ${top * .62}%,rgba(${dk},${a1}) ${top + 6}%,rgba(${dk},${a2}) 78%,rgba(${dk},${a2}) 100%)`; document.body.classList.remove('m'); document.body.dataset.a = a1.toFixed(2) + '/' + a2.toFixed(2); }, b);
}
async function render(list, out, scale = 1) {
  const { chromium } = require('playwright'), br = await chromium.launch(), bad = [];
  fs.mkdirSync(out, { recursive: true });
  const todo = [...list];
  await Promise.all([0, 1, 2, 3].map(async k => { const pg = await br.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: scale }), f = `${out}/.t${k}.html`;
    for (let s; (s = todo.shift());) { await pg.setViewportSize({ width: W, height: s.reel ? 1920 : H }); fs.writeFileSync(f, s.framed ? html(s) : full(s, s.reel ? 1920 : H).replace('</style><body', FONTS[FONT] + '</style><body')); await pg.goto('file://' + path.resolve(f)); await pg.waitForSelector(s.framed ? 'body[data-ok]' : 'body[data-sh]'); if (!s.framed) await shade(pg); const t = await pg.title(); if (t) bad.push(s.id + ': ' + t); await pg.screenshot({ path: `${out}/${s.id}.jpg`, type: 'jpeg', quality: 92 }); }
    fs.rmSync(f, { force: true }); }));
  await br.close(); return bad;
}
module.exports = { html, render, T, PHI };
if (require.main === module) { const [spec, out, only] = process.argv.slice(2); const l = JSON.parse(fs.readFileSync(spec)).filter(s => !only || only.split(',').some(o => s.id.startsWith(o))); render(l, out).then(b => { console.log(l.length + ' pictures', b.length ? 'CHECK: ' + b.join(' | ') : 'all fit'); }); }
