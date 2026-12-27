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
  const excluded = r.rows.filter(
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
  $('#board').innerHTML = `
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
    <p>${gap ? 'Letters ' + gap.letters.map((i) => 'L' + mark(i + 1)).join(', ') + ' share ' + names(gap.shared) + (gap.level === 1 ? '. None of their nominees has a seat.' : '. Each has fewer than ' + gap.level + ' approved seats in the proposal.') : r.recommended ? 'The proposal satisfies extended justified representation.' : 'Resolve the uncertain positions and file a new assembly.'}</p></div>
    <div><div class="tag">Resolution</div><h2>${r.recommended ? names(r.recommended) : 'On hold'}</h2>
    ${r.witness ? '<small>Signed by ' + short(r.witness) + '</small>' : r.recommended ? '<button id="sign" class="primary">Countersign resolution ↗</button>' : ''}</div></article>`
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
      wallet === r.clerk
        ? report(Error('A different wallet must countersign.'))
        : send('countersign', [current, r.recommended], current)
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
  const letters = data
    .get('letters')
    .trim()
    .split('\n')
    .map((n) => n.trim())
  if (
    names.length !== 5 ||
    new Set(names.map((n) => n.toLowerCase())).size !== 5 ||
    names.some((n) => !n || n.length > 40) ||
    seats.includes(-1) ||
    ![2, 3].includes(seats.length) ||
    new Set(seats).size !== seats.length ||
    letters.length < 4 ||
    letters.length > 9 ||
    letters.some((l) => !l || l.length > 220) ||
    !data.get('title').trim()
  ) {
    $('#warning').textContent =
      'Check the five distinct names (40 characters each), exact seats and 4–9 letters (220 characters each).'
    return
  }
  $('#editor').close()
  send('file', [data.get('title').trim(), names, letters, seats], 'new')
}
if (record) render()
else icons()
start(refresh)
