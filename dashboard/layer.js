// Channel Studio: Review, the player and the owner's notes. Sits on top of app.js and changes nothing in it.
// The same file runs on the public dashboard: there it plays videos, and feedback opens the private page, because only the signed-in owner may write notes.
// videos.json / marbles.json: the small copies. covers.json: their covers. Notes live in the page's database: "notes" and "marks".
{ // everything below stays in here, so its names never clash with app.js or analytics.js
const L_ = { V: [], C: {}, notes: [], marks: {}, db: null, conn: 'wait', open: null, order: [], show: 'todo', at: null, drafts: {} };
const PUBLIC = !/claude/.test(location.hostname) && !self.claude, PRIVATE = 'https://claude.ai/artifact/Rs9HR5jm1k2Vf3Nzcm1sLK';
try { L_.drafts = JSON.parse(localStorage.getItem('drafts') || '{}'); } catch {}
const SHOW = [['todo', 'To review'], ['next', 'Going out'], ['out', 'Posted'], ['wait', 'Not dated yet'], ['yes', 'Needs your yes'], ['said', 'With your notes'], ['all', 'All']];
const VERDICT = [['post', 'Yes, post it'], ['more', 'More like this'], ['fine', 'Fine'], ['less', 'Less like this'], ['stop', "Don't post"]];
const WHY = { line: 'Ready. It goes up in the coming nights.', hold: 'On hold.', fixing: 'Being corrected.', yes: 'Waits for your yes.', uploaded: 'Uploaded. It gets its time tonight.', finished: 'Finished, not uploaded yet.' };
const plain = k => k.replace(/[^A-Za-z0-9-]/g, ''), ytId = u => /(?:shorts\/|v=|youtu\.be\/)([\w-]{11})/.exec(u || '')?.[1], mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
// Every video once: d is the dashboard's record (numbers, time), r the small copy. Either can be missing.
const items = () => {
  const used = new Set(), out = [];
  for (const d of D.videos) { const c = chan(d.ch); if (!c || c.platform !== 'YouTube' || d.state === 'failed') continue; const r = L_.V.find(r => !used.has(r.key) && ((r.yt && r.yt === ytId(d.url)) || (r.channel === c.name && r.title === d.title))); if (r) used.add(r.key); out.push({ id: d.id, key: r?.key || 'v-' + (ytId(d.url) || d.id), d, r, ch: d.ch, title: d.title, film: !!d.film, at: d.at, g: d.state === 'live' ? 'out' : 'next' }); }
  for (const r of L_.V) if (!used.has(r.key)) { const gone = r.state === 'released' || (r.state === 'scheduled' && new Date(r.at) <= new Date()); out.push({ id: 'r:' + r.key, key: r.key, d: null, r, ch: D.channels.find(c => c.name === r.channel)?.key, title: r.title, film: !!r.film, at: r.at, g: gone ? 'out' : r.state === 'scheduled' ? 'next' : r.state === 'yes' ? 'yes' : 'wait' }); }
  return out;
}
const notesOf = f => L_.notes.filter(f).sort((a, b) => a.at < b.at ? 1 : -1), touched = i => !!L_.marks[i.key] || L_.notes.some(n => n.video === i.key), shows = (i, s) => s === 'all' || (s === 'todo' ? !touched(i) && i.g !== 'yes' : s === 'said' ? touched(i) : i.g === s);
const coverOf = i => L_.C[i.key] ? 'data:image/webp;base64,' + L_.C[i.key] : i.d?.pic ? (typeof PIC === 'function' ? PIC(i.d.pic) : `pics/${i.d.pic}.jpg`) : '';
const place = i => i.g === 'out' ? (i.d ? `${many(i.d.views, 'view')}, ${low(day(i.at))}` : `Posted ${low(day(i.at))}`) : i.g === 'next' ? `Goes out ${low(day(i.at))} at ${time(i.at)}` : WHY[i.r?.state] || '';

const review = () => {
  if (!$('#view')) return; const all = items().filter(i => (S.ch === 'all' || i.ch === S.ch) && (S.len === 'all' || (S.len === 'long') === i.film) && (!q || i.title.toLowerCase().includes(q))), L = all.filter(i => shows(i, L_.show)), rank = { next: 0, out: 1, wait: 2, yes: 3 };
  L.sort((a, b) => rank[a.g] - rank[b.g] || (a.g === 'next' ? new Date(a.at) - new Date(b.at) : a.g === 'out' ? new Date(b.at) - new Date(a.at) : 0));
  const G = new Map(); for (const i of L) { const k = i.g === 'next' ? `Going out ${low(day(i.at))}` : i.g === 'out' ? `Posted ${low(day(i.at))}` : i.g === 'yes' ? 'Needs your yes' : WHY[i.r?.state] || 'Not dated yet'; G.has(k) ? G.get(k).push(i) : G.set(k, [i]); } L_.order = [];
  const card = i => { const m = L_.marks[i.key], n = L_.notes.filter(n => n.video === i.key).length, tag = m ? VERDICT.find(v => v[0] === m.verdict)?.[1] : n ? many(n, 'note') : '', s = i.r?.seconds || i.d?.seconds, src = coverOf(i); L_.order.push(i.id); return `<button data-video="${esc(i.id)}"><span class="p">${src ? `<img src="${src}" alt="" loading="lazy">` : ''}${tag ? `<u>${esc(tag)}</u>` : ''}${s ? `<em>${mmss(s)}</em>` : ''}</span><b>${esc(i.title)}</b><small>${S.ch === 'all' ? esc(chan(i.ch)?.name || i.r?.channel || '') + '<br>' : ''}${esc(place(i))}</small></button>`; };
  $('#view').innerHTML = `<section class="card reviewing"><div class="chips">${SHOW.map(([k, t]) => { const n = all.filter(i => shows(i, k)).length; return n || k === 'todo' || k === L_.show ? `<button class="chip" data-show="${k}" aria-pressed="${L_.show === k}">${t} <span class="num">${n}</span></button>` : ''; }).join('')}</div>${L_.V.length || L_.ready ? '' : '<p class="none">Loading the videos.</p>'}${L.length ? [...G].map(([k, g]) => `<h2 class="when">${esc(k)}</h2>` + [true, false].map(w => { const x = g.filter(i => i.film === w); return x.length ? `<div class="wall${w ? ' films' : ''}">${x.map(card).join('')}</div>` : ''; }).join('')).join('') : `<p class="none">${q ? 'No video matches your search.' : L_.show === 'todo' ? 'You have looked at everything here.' : L_.show === 'said' ? 'No notes yet. Open a video to leave one.' : 'No videos here.'}</p>`}</section>`;
}
const keepDraft = (k, t) => { t.trim() ? L_.drafts[k] = t : delete L_.drafts[k]; try { localStorage.setItem('drafts', JSON.stringify(L_.drafts)); } catch {} };
const say = (el, t, bad) => { el.textContent = t; el.classList.toggle('bad', !!bad); }, noDb = () => L_.conn === 'wait' ? 'Still connecting. Try again in a moment.' : 'Notes can only be saved on claude.ai, signed in as the owner.';
const save = d => L_.db.doc('notes/n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).set({ ...d, text: d.text.slice(0, 4000), at: new Date().toISOString(), done: false });
function noteList(ul, list) {
  ul.replaceChildren(...list.map(n => { const li = document.createElement('li'), add = (tag, cls, text, on) => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; if (on) { e.type = 'button'; e.onclick = on; } li.append(e); return e; };
    if (n.t != null) add('button', 'where', 'At ' + mmss(n.t), () => { const p = $('#box .player'); if (p) { p.currentTime = n.t; p.play().catch(() => {}); } }); else if (n.about === 'numbers') add('span', 'where', `About the numbers${n.numbers ? `, at ${many(n.numbers.views, 'view')}` : ''}, ${low(day(n.at))}`);
    add('span', '', n.text); add('button', 'del', 'Delete', async () => { try { await L_.db.doc('notes/' + n.id).delete(); } catch (e) { const s = ul.closest('.say')?.querySelector('.said'); if (s) say(s, 'Not deleted: ' + (e?.message || 'unknown error'), true); } }); if (n.reply) add('span', 'answer', n.reply); return li; }));
}
// One feedback block. ctx: { key, about: [[value, label]], facts() -> what goes with the note, list: note -> true if it belongs here }
function block(ctx) {
  const el = document.createElement('section'); el.className = 'say';
  if (PUBLIC) { el.innerHTML = `<h3>${ctx.title}</h3><a class="save open" target="_blank" rel="noopener">${ctx.verdict ? 'Give feedback' : 'Comment on these numbers'}</a><p class="said">Opens your private Studio${ctx.verdict ? ' at this video' : ''}, where notes are saved.</p>`; const a = $('a', el); a.onpointerdown = a.onfocus = a.onclick = () => { a.href = PRIVATE + '#' + (ctx.verdict ? `t${Math.floor($('#box video.player')?.currentTime || 0)}-${plain(ctx.key)}` : 'c-' + S.ch); $('#box video.player')?.pause(); }; a.onfocus(); el.paint = () => {}; return el; }
  el.innerHTML = `<h3>${ctx.title}</h3>${ctx.verdict ? '<div class="verdict" role="group" aria-label="Your verdict"></div>' : ''}<form><textarea aria-label="${esc(ctx.title)}" placeholder="${esc(ctx.hint)}"></textarea><fieldset class="about" aria-label="What is it about?">${ctx.about.map(([v, t], i) => `<label><input type="radio" name="about" value="${v}"${i ? '' : ' checked'}><span>${t}</span></label>`).join('')}<button class="save">Save</button></fieldset></form><p class="said" role="status"></p><ul class="mynotes"></ul>`;
  const ta = $('textarea', el), out = $('.said', el); ta.value = L_.drafts[ctx.key] || '';
  ta.oninput = () => { ctx.typing?.(ta.value); keepDraft(ctx.key, ta.value); };
  $('form', el).onsubmit = async e => { e.preventDefault(); const text = ta.value.trim(); if (!text) return say(out, 'Write something first.', true); if (!L_.db) return say(out, noDb(), true); const b = $('.save', el); b.disabled = true; try { await save({ ...ctx.facts($('[name=about]:checked', el)?.value), text }); ta.value = ''; keepDraft(ctx.key, ''); ctx.typing?.(''); say(out, 'Saved. It is read before the next videos are made.'); } catch (x) { say(out, `Not saved: ${x?.message || 'unknown error'}. Your text is still here.`, true); } b.disabled = false; };
  el.paint = () => { noteList($('.mynotes', el), notesOf(ctx.list)); if (ctx.verdict) { const i = ctx.verdict, now_ = L_.marks[i.key]?.verdict; $('.verdict', el).replaceChildren(...VERDICT.filter(([k]) => k === 'post' ? i.g === 'yes' && i.film : k !== 'stop' || i.g !== 'out').map(([k, t]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; if (k === 'stop') b.className = 'no'; b.setAttribute('aria-pressed', now_ === k); b.onclick = async () => { if (!L_.db) return say(out, noDb(), true); const off = L_.marks[i.key]?.verdict === k, doc = L_.db.doc('marks/' + i.key); try { off ? await doc.delete() : await doc.set({ video: i.key, title: i.title, channel: chan(i.ch)?.name || i.r?.channel || null, verdict: k, state: i.g, at: new Date().toISOString() }); say(out, off ? 'Verdict removed.' : k === 'post' ? 'Saved. That is your yes for this film and its Shorts. They get a last check, then they go out.' : k === 'stop' ? 'Saved. It is taken off the plan tonight at 2:09. If it goes out before that, tell Claude in the chat.' : 'Saved.'); } catch (x) { say(out, `Not saved: ${x?.message || 'unknown error'}`, true); } }; return b; })); } };
  el.paint(); return el;
}

// ---- the video window: player, feedback, then the numbers
const box_ = $('#box');
box_.addEventListener('close', () => { if (box_.open) return; $('.tube', box_)?.remove(); const p = $('.player', box_); if (p) { p.pause(); p.removeAttribute('src'); p.load(); } box_.classList.remove('watch'); L_.open = null; if (S.view === 'review') { const y = scrollY; review(); scrollTo(0, y); } });
video = (first => id => {
  const i = items().find(i => i.id === id); if (!i) return first(id); if (box_.open) { box_.onclose?.(); $('video.player', box_)?.pause(); }
  if (i.d) first(id); else { box_.onclose = null; const c = chan(i.ch); box_.innerHTML = `<button class="round x" aria-label="Close">${icon('close')}</button><div class="one"><span class="shot"></span><div><h2>${esc(i.title)}</h2><p class="by">${c ? face(c, 24) : ''} ${esc(i.r.channel)} · ${esc(place(i))}</p>${i.r.why ? `<p class="soft">${esc(i.r.why)}</p>` : ''}</div></div>`; if (!box_.open) box_.showModal(); $('.x', box_).onclick = () => box_.close(); }
  L_.open = i; L_.at = null; box_.classList.add('watch'); const one = $('.one', box_), right = one.lastElementChild; one.classList.toggle('film', i.film); let p = null;
  if (i.r) { p = document.createElement('video'); p.className = 'player'; p.controls = true; p.playsInline = true; p.preload = 'metadata'; p.poster = coverOf(i); p.src = `v/${encodeURIComponent(i.r.key)}.mp4?${i.r.v}`; $('.shot', one).replaceWith(p); } else if (PUBLIC && i.g === 'out' && ytId(i.d?.url)) { const f = document.createElement('iframe'); f.className = 'player tube'; f.src = `https://www.youtube-nocookie.com/embed/${ytId(i.d.url)}?autoplay=1&playsinline=1&rel=0`; f.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture'; f.allowFullscreen = true; f.title = i.title; $('.shot', one).replaceWith(f); } else { const n = document.createElement('p'); n.className = 'soft'; n.textContent = i.g === 'out' ? 'This one does not play here yet. The link to YouTube is below.' : 'This one does not play here yet. It is being added.'; right.append(n); }
  const ctx = { key: i.key, title: 'Your feedback', hint: 'What works? What would you change?', verdict: i, about: [...(p ? [['moment', 'At 0:00']] : []), ['video', 'Whole video'], ...(i.g === 'out' ? [['numbers', 'Its numbers']] : [])], list: n => n.video === i.key, typing: t => { L_.at = t ? L_.at ?? (p ? p.currentTime : null) : null; stamp(); },
    facts: a => ({ video: i.key, title: i.title, channel: chan(i.ch)?.name || i.r?.channel || null, about: a, t: a === 'moment' && p ? Math.round(L_.at ?? p.currentTime) : null, state: i.g, ...(a === 'numbers' && i.d ? { numbers: { views: i.d.views, likes: i.d.likes, comments: i.d.comments, watched: i.d.watched } } : {}) }) };
  const el = block(ctx), stamp = () => { const s = $('[value=moment] + span', el); if (s) s.textContent = 'At ' + mmss(L_.at ?? p?.currentTime ?? 0); }; ($('.by', right) || right.firstElementChild).after(el); L_.block = el;
  if (p) { p.ontimeupdate = stamp; p.onerror = () => p.getAttribute('src') && say($('.said', el), 'This video did not load. Check your connection and open it again.', true); p.play().catch(() => {}); }
  const at_ = L_.order.indexOf(id); if (S.view === 'review' && at_ >= 0) { const nav = document.createElement('div'); nav.className = 'steps'; for (const [t, n] of [['Previous', -1], ['Next', 1]]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; const to = L_.order[at_ + n]; b.disabled = !to; b.onclick = () => video(to); nav.append(b); } right.prepend(nav); }
  box_.scrollTop = 0;
})(video);

// ---- the menu, the tab and the comment box under the numbers
const toReview = () => items().filter(i => shows(i, 'todo')).length;
side = (first => () => { first(); $('#side a[href^="https://claude.ai/"]')?.remove(); const a = [...$$('#side > a')].find(a => a.textContent.trim() === 'Content'); if (!a) return; const n = document.createElement('a'); n.href = link({ view: 'review' }); if (S.view === 'review') n.setAttribute('aria-current', 'page'); n.innerHTML = icon('play') + `Review<b style="margin-left:auto">${toReview() || ''}</b>`; a.after(n); })(side);
overview = (first => () => S.view === 'review' ? review() : first())(overview);
draw = (first => () => {
  first(); const t = document.createElement('a'); t.href = link({ view: 'review' }); t.textContent = 'Review'; $('.tabs')?.append(t);
  if (S.view === 'review') { t.setAttribute('aria-current', 'page'); if (S.ch === 'all') $('h1').textContent = 'Review'; $('#range')?.remove(); return; }
  if (S.view === 'content') return; const c = S.ch === 'all' ? null : chan(S.ch), name = c?.name || null, card = document.createElement('section'); card.className = 'card comment';
  const el = block({ key: 'ch:' + (name || 'all'), title: `Your comments on ${name ? esc(name) + "'s" : 'these'} numbers`, hint: 'What do you see here? What should change?', about: [], list: n => !n.video && (n.channel || null) === name, facts: () => ({ video: null, title: null, channel: name, about: 'numbers', t: null, looking_at: { page: S.view, period: S.range, length: S.len, metric: S.metric }, numbers: chosen().reduce((s, c) => ({ views: s.views + c.views, likes: s.likes + c.likes, followers: s.followers + c.followers }), { views: 0, likes: 0, followers: 0 }) }) });
  card.append(el); L_.card = el; const first_ = $('#view > .cols') || $('#view > .card'); first_ ? first_.after(card) : $('#view').append(card);
})(draw);
// Links into the private page: claude.ai passes on only a plain name. #review, #c-<channel>, #t<second>-<video>
const arrive = () => { const h = location.hash.slice(1), m = /^t(\d+)-(.+)$/.exec(h), c = /^c-(.+)$/.exec(h)?.[1]; if (!D || !L_.ready || !(m || c || h === 'review')) return; history.replaceState(null, '', link(c ? { view: 'overview', ch: c === 'all' || chan(c) ? c : 'all' } : { view: 'review' })); readAddress(); draw(); if (!m) return; const i = items().find(i => plain(i.key) === m[2]); if (!i) return; video(i.id); const v = $('video.player', box_), to = () => { v.currentTime = +m[1]; v.pause(); }; if (v && +m[1]) v.readyState ? to() : v.addEventListener('loadedmetadata', to, { once: true }); };
addEventListener('hashchange', () => { if (!D) return; if (!box_.open) { readAddress(); draw(); } arrive(); });
document.addEventListener('click', e => { const b = e.target.closest('[data-show]'); if (b) { L_.show = b.dataset.show; review(); } });

// ---- load the copies and the notes
const paint = () => { if (!D) return; if (box_.open) return L_.block?.isConnected && L_.block.paint(); side(); if (S.view === 'review') { const y = scrollY; review(); scrollTo(0, y); } else if (L_.card?.isConnected) L_.card.paint(); };
(async () => {
  const get = async f => { const r = await fetch(f, { cache: 'no-store' }); if (!r.ok) throw new Error(f); return r.json(); };
  const [a, b, c] = await Promise.all([get('videos.json').catch(() => ({ videos: [] })), get('marbles.json').catch(() => ({ videos: [] })), get('covers.json').catch(() => ({}))]); L_.V = [...a.videos, ...b.videos]; L_.C = c; L_.ready = true; paint();
  const hot = self.claude?.hot, back = d => { const w = setInterval(() => { if (!D) return; clearInterval(w); arrive(); if (d?.id && !box_.open) { video(d.id); const p = $('.player', box_); if (p && d.t) p.currentTime = d.t; } }, 200); }; hot?.snapshot?.(() => ({ id: L_.open?.id, t: $('.player', box_)?.currentTime })); hot?.ready ? hot.ready(back) : back(hot?.data);
  if (PUBLIC) return; L_.db = await self.claude?.use?.('db') ?? null; L_.conn = L_.db ? 'on' : 'off'; if (!L_.db) return; const bad = e => console.warn('notes', e?.message);
  L_.db.collection('marks').limit(1000).onSnapshot(s => { L_.marks = Object.fromEntries(s.docs.map(x => [x.id, x.data()])); paint(); }, bad);
  L_.db.collection('notes').limit(1000).onSnapshot(s => { L_.notes = s.docs.map(x => ({ ...x.data(), id: x.id })); paint(); }, bad);
})();
}
