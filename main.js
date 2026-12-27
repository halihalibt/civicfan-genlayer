import {
  $,
  esc,
  read,
  cache,
  short,
  report,
  send,
  start,
  wallet,
} from './chain.js'
import './style.css'
import { createIcons, Plus, Check } from 'lucide'
const icons = () => createIcons({ icons: { Plus, Check } })
let current = Number(new URLSearchParams(location.search).get('id')) || 1
let generation = 0,
  total = Math.max(...cache.keys()),
  record = cache.get(current)
const mark = (id) => String(id).padStart(2, '0')
const open = (selector) => () => $(selector).showModal()
$('#guide').onclick = open('#help')
$('#new').onclick = open('#editor')
$('#lookup').onsubmit = (e) => {
  e.preventDefault()
  go(Number($('#id').value))
}
$('#refresh').onclick = () => refresh().catch(report)
function go(id) {
  if (!Number.isSafeInteger(id) || id < 1)
    return report(Error('Enter a positive record number.'))
  current = id
  record = cache.get(id)
  reset()
  history.replaceState(null, '', '?id=' + id)
  if (record) render()
  else $('#board').textContent = 'Loading…'
  refresh().catch(report)
}
async function refresh(focus, actor) {
  const token = ++generation
  $('#fresh').textContent = 'Reading finalized state…'
  try {
    const n = Number(await read('size'))
    if (token !== generation) return
    total = n
    let id = focus === 'new' ? n : focus || current
    if (id < 1 || id > total)
      throw Error('Record unavailable. Open a number from 1 to ' + total)
    let next = JSON.parse(await read('inspect', id))
    if (focus === 'new') {
      while (
        (next.clerk || next.author) !== actor &&
        id > Math.max(1, n - 12)
      ) {
        next = JSON.parse(await read('inspect', --id))
      }
      if ((next.clerk || next.author) !== actor)
        throw Error('Look up your signed record by number.')
    }
    if (token !== generation) return
    if (id !== current || focus) reset()
    current = id
    record = next
    cache.set(id, record)
    history.replaceState(null, '', '?id=' + id)

    $('#fresh').textContent = 'Finalized · ' + total + ' records'
    render()
  } catch (e) {
    if (token !== generation) return
    $('#fresh').textContent = record
      ? 'Saved chain snapshot'
      : 'No record loaded'
    if (!record) {
      $('#board').textContent =
        'Unable to load this number. Try record 1 or refresh.'
      report(e)
    }
    if (focus) throw e
  }
}
function pager() {
  $('#id').value = current
  $('#total').textContent = '/ ' + mark(total)
  $('#prev').disabled = current <= 1
  $('#next').disabled = current >= total
  $('#prev').onclick = () => go(current - 1)
  $('#next').onclick = () => go(current + 1)
}

let mode = 'proposed'
function reset() {
  mode = 'proposed'
}
function fan(seats) {
  const colors = ['#3154f6', '#fa8266', '#138775', '#edb933', '#9964df']
  let segments = ''
  for (let j = 0; j < 5; j++) {
    const active = seats.includes(j)
    for (let k = 0; k < 5; k++) {
      const radius = 90 + k * 26
      const count = 4 + k
      for (let i = 0; i < count; i++) {
        const a = Math.PI * (1 - (j + 0.045 + (0.91 * (i + 0.5)) / count) / 5)
        const x = 225 + radius * Math.cos(a),
          y = 220 - radius * Math.sin(a)
        segments +=
          '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="6.4" fill="' +
          (active ? colors[j] : '#d9dcd8') +
          '"/>'
      }
    }
  }
  return (
    '<svg class="fan" viewBox="0 0 450 240" role="img" aria-label="Highlighted nominee sectors">' +
    segments +
    '<text x="225" y="202" font-size="50" font-weight="700" text-anchor="middle">' +
    seats.length +
    '</text><text x="225" y="224" text-anchor="middle" font-size="11" letter-spacing="2">SEATS</text></svg>' +
    '<div class="legend">' +
    record.nominees
      .map(
        (n, j) =>
          '<span class="' +
          (seats.includes(j) ? 'on' : '') +
          '"><b style="background:' +
          colors[j] +
          '"></b>' +
          esc(n) +
          '</span>',
      )
      .join('') +
    '</div>'
  )
}
function render() {
  pager()
  const r = record,
    seat = r[mode] || r.proposed,
    names = (a) => a.map((i) => esc(r.nominees[i])).join(' + ')
  const excluded = (r.rows || []).filter(
    (row) => !seat.some((i) => row[i] === '1'),
  ).length
  const gap = r.breach
  $('#title').innerHTML =
    '<small>№ ' +
    mark(current) +
    '</small> ' +
    esc(r.title) +
    ' <span class="flag">' +
    esc(r.state) +
    '</span>'
  const slot = r.members.indexOf(wallet)
  const ready = !!r.rows
  const edit =
    slot >= 0 &&
    ((r.state === 'COLLECTING' && !r.letters[slot]) ||
      (r.state === 'CLARIFY' && r.rows[slot].includes('?')))
  const editor = edit
    ? '<form id="letter"><label>Your public letter<textarea required maxlength="220" rows="3"></textarea></label><button class="primary">' +
      (r.state === 'CLARIFY' ? 'Submit correction' : 'Sign letter') +
      '</button></form>'
    : ''
  const trail =
    '<article class="trail"><div class="row"><h2>Signature trail</h2><small>Revision ' +
    r.revision +
    ' · ' +
    r.letters.filter(Boolean).length +
    '/' +
    r.members.length +
    ' received</small></div>' +
    '<p>Clerk ' +
    short(r.clerk) +
    ' · Reviewer ' +
    short(r.reviewer) +
    '</p><div class="roster">' +
    r.members
      .map(
        (a, i) =>
          '<div><small title="' +
          a +
          '">L' +
          mark(i + 1) +
          ' · ' +
          short(a) +
          (a === wallet ? ' (you)' : '') +
          '</small><p>' +
          esc(r.letters[i] || 'Awaiting signature') +
          '</p></div>',
      )
      .join('') +
    '</div>' +
    editor +
    r.history
      .map(
        (h) =>
          '<details><summary>Revision ' +
          h.revision +
          ' · superseded L' +
          mark(h.slot + 1) +
          '</summary><p>' +
          esc(h.original) +
          '</p><small>Previous interpretation · ' +
          h.rows[h.slot] +
          '</small></details>',
      )
      .join('') +
    '</article>'
  const waiting =
    '<article class="decision"><div><div class="tag">Review status</div><h2>' +
    (r.state === 'SUBMITTED' ? 'Letters locked' : 'Collecting letters') +
    '</h2><p>' +
    (r.state === 'SUBMITTED'
      ? 'All members have signed. Start independent review.'
      : 'Share this page URL with your members. Connect the assigned wallet to sign below.') +
    '</p></div><div>' +
    (r.state === 'SUBMITTED'
      ? '<button id="assess" class="primary">Run consensus audit →</button>'
      : '<small>Each wallet owns one letter.</small>') +
    '</div></article>'
  $('#board').innerHTML =
    (ready
      ? `
    <article class="plot"><div class="row"><h2>Seat map</h2>
      <div id="switch"><button class="${mode === 'proposed' ? 'picked' : ''}" data-mode="proposed">Proposed</button>
      <button class="${mode === 'recommended' ? 'picked' : ''}" data-mode="recommended" ${r.recommended ? '' : 'disabled'}>Resolution</button></div></div>
      ${fan(seat)}<div class="strip"><strong>${r.letters.length - excluded}/${r.letters.length}</strong><p>letters with at least one<br>endorsement seated</p></div>
    </article>
    <article class="matrix"><div class="row"><h2>Endorsements</h2><small>${r.letters.length} letters</small></div>
      <div class="scroll"><table><thead><tr><th>Letter</th>${r.nominees.map((n) => '<th>' + esc(n) + '</th>').join('')}</tr></thead>
      <tbody>${r.rows.map((row, i) => '<tr><td><button data-index="' + i + '">L' + mark(i + 1) + ' ↗</button></td>' + Array.from(row, (v, j) => '<td class="' + (seat.includes(j) ? 'chosen' : '') + '">' + (v === '1' ? '<i data-lucide="check"></i>' : v === '?' ? '?' : '·') + '</td>').join('') + '</tr>').join('')}</tbody></table></div>
      <p id="quote" aria-live="polite">L01 &nbsp; “${esc(r.letters[0])}”</p>
    </article>
    <article class="decision"><div><div class="tag">Review finding</div><h2>${gap ? 'Representation gap' : r.recommended ? 'Proposal qualifies' : 'Clarification needed'}</h2>
    <p>${gap ? 'Letters ' + gap.letters.map((i) => 'L' + mark(i + 1)).join(', ') + ' share ' + names(gap.shared) + (gap.level === 1 ? '. None of their nominees has a seat.' : '. Each has fewer than ' + gap.level + ' approved seats in the proposal.') : r.recommended ? 'The proposal satisfies extended justified representation.' : 'Members marked ? can sign a correction below. Rerun the audit after each change.'}</p></div>
    <div><div class="tag">Resolution</div><h2>${r.recommended ? names(r.recommended) : 'On hold'}</h2>
    ${r.witness ? '<small>Signed by ' + short(r.witness) + '</small>' : r.recommended ? '<button id="sign" class="primary">Countersign resolution ↗</button>' : ''}</div></article>`
      : waiting) + trail
  if ($('#assess'))
    $('#assess').onclick = () => send('assess', [current, r.revision], current)
  if ($('#letter'))
    $('#letter').onsubmit = (e) => {
      e.preventDefault()
      const letter = $('#letter textarea').value.trim()
      if (!letter) return report(Error('Enter your position.'))
      if (r.state === 'CLARIFY')
        send('clarify', [current, r.revision, letter], current)
      else send('endorse', [current, letter], current)
    }
  document.querySelectorAll('[data-mode]').forEach(
    (b) =>
      (b.onclick = () => {
        mode = b.dataset.mode
        render()
      }),
  )
  document.querySelectorAll('[data-index]').forEach(
    (b) =>
      (b.onclick = () => {
        const i = Number(b.dataset.index)
        $('#quote').textContent = 'L' + mark(i + 1) + '  “' + r.letters[i] + '”'
      }),
  )
  if ($('#sign'))
    $('#sign').onclick = () =>
      wallet && wallet !== r.reviewer
        ? report(Error('Connect the preassigned reviewer wallet.'))
        : send('countersign', [current, r.revision, r.recommended], current)
  icons()
}
$('#file').onsubmit = (e) => {
  e.preventDefault()
  if (!wallet) {
    $('#access').showModal()
    return
  }
  const data = new FormData(e.target)
  const fields = (k) =>
    data
      .get(k)
      .split(',')
      .map((n) => n.trim())
  const names = fields('names'),
    seats = fields('seats')
      .map((s) => names.indexOf(s))
      .sort()
  const members = data
    .get('members')
    .trim()
    .split(/\s+/)
    .map((x) => x.toLowerCase())
  const reviewer = data.get('reviewer').trim().toLowerCase()
  const accounts = [...members, reviewer, wallet]
  const fail = (msg) => {
    $('#warning').textContent = msg
  }
  if (
    names.length !== 5 ||
    new Set(names.map((n) => n.toLowerCase())).size !== 5 ||
    names.some((n) => !n || n.length > 40) ||
    seats.includes(-1) ||
    ![2, 3].includes(seats.length) ||
    new Set(seats).size !== seats.length ||
    !data.get('title').trim()
  )
    return fail(
      'Use five unique names and two or three matching proposed names.',
    )
  if (
    members.length < 4 ||
    members.length > 9 ||
    new Set(accounts).size !== accounts.length ||
    accounts.some((x) => !/^0x[0-9a-f]{40}$/.test(x) || /^0x0+$/.test(x))
  )
    return fail(
      'Use 4–9 valid member addresses. The clerk, members and reviewer must all be different.',
    )
  $('#editor').close()
  send(
    'convene',
    [data.get('title').trim(), names, seats, members, reviewer],
    'new',
  )
}
if (record) render()
else icons()
start(refresh)
