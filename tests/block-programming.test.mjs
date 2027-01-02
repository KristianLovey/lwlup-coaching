// Testovi za src/lib/block-programming.ts — pokretanje: npm test
// Brojke su iz Walterovog priručnika (PDF) i iz video vodiča za probni planer.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  rpePct, plate, e1rmFrom, topSetKg, fatigueFactor, resolveSets, canMakeBackoff,
  weeklyVolume, rangeStatus, intensityZone, WEEKLY_SETS, fmtFactor, encodeRows, decodeRow,
  parseKgInput, kgRangeText, hasRange, validRange,
} from '../src/lib/block-programming.ts'

const top = (reps, rpe, kg = null) => ({ kind: 'top', reps, rpe, kg })
const bo = (reps, extra = {}) => ({ kind: 'backoff', reps, rpe: null, kg: null, ...extra })
const squat = { e1rm: 200, method: 'fatigue', k: 0.93 }
const pick = (sets, key) => sets.map(s => s[key])

test('RPE tablica: cijeli RPE iz priručnika, polovice su sredina', () => {
  assert.equal(rpePct(1, 10), 100)
  assert.equal(rpePct(5, 8), 81.1)
  assert.equal(rpePct(6, 7), 76.2)
  assert.equal(rpePct(1, 9.5), 97.75)
  assert.equal(rpePct(5, 7.5), 79.85)
})

test('RPE tablica: RPE 5–6 i 7 ponavljanja iz RTS tablice lifterovog ekrana', () => {
  assert.equal(rpePct(7, 10), 81.1)
  assert.equal(rpePct(7, 8), 76.2)
  assert.equal(rpePct(7, 5), 68)
  assert.equal(rpePct(1, 6), 86.3)
  assert.equal(rpePct(5, 5), 73.9)
  assert.equal(rpePct(5, 6.5), 77.4)
  assert.equal(rpePct(3, 5.5), 79.85)
})

test('RPE tablica: izvan 1–7 ponavljanja i RPE 5–10 nema automatike', () => {
  assert.equal(rpePct(8, 8), null)
  assert.equal(rpePct(0, 8), null)
  assert.equal(rpePct(5, 4.5), null)
  assert.equal(rpePct(5, 8.25), null)
  assert.equal(rpePct(5, null), null)
})

test('zaokruživanje na 2,5 kg', () => {
  assert.equal(plate(157.2), 157.5)
  assert.equal(plate(151.125), 150)
  assert.equal(plate(146.25), 147.5)
  assert.equal(plate(148.8), 150)
})

test('top set iz e1RM-a: 5 @7 s 200 kg → 157,5 (priručnik), 5 @8 → 162,5 (planer)', () => {
  assert.equal(topSetKg(200, 5, 7), 157.5)
  assert.equal(topSetKg(200, 5, 8), 162.5)
  assert.equal(topSetKg(null, 5, 8), null)
  assert.equal(topSetKg(200, 10, 8), null)
  assert.equal(topSetKg(200, 7, 6), 142.5) // 200 × 0,707
})

test('e1RM reda na 0,1 kg', () => {
  assert.equal(e1rmFrom(162.5, 5, 8), 200.4)
  assert.equal(e1rmFrom(160, 5, 8), 197.3)
  assert.equal(e1rmFrom(97.5, 5, 8), 120.2) // Bench press T1, D3
  assert.equal(e1rmFrom(155, 3, 8), 179.6) // Pauza ispod koljena, D4
  assert.equal(e1rmFrom(85, 5, 8), 104.8) // Uski bench, D4
  assert.equal(e1rmFrom(45, 10, 8), null) // izvan tablice
  assert.equal(e1rmFrom(150, 5, null), null) // back-off bez RPE-a
})

test('faktor prema zamoru: K, pa × 0,97 po koraku i po dodatnom ponavljanju', () => {
  assert.equal(fatigueFactor(0.93, 0), 0.93)
  assert.ok(Math.abs(fatigueFactor(0.93, 2) - 0.93 * 0.97 ** 2) < 1e-12)
  assert.ok(Math.abs(fatigueFactor(0.93, 0, 2) - 0.93 * 0.97 ** 2) < 1e-12)
  assert.ok(Math.abs(fatigueFactor(0.93, 1, -3) - 0.93 * 0.97) < 1e-12) // manje ponavljanja ne podiže
})

test('dodavanje vježbe: SQ 200, 5 @7, K 0,93 → 157,5 / 147,5 / 142,5 / 137,5', () => {
  const s = resolveSets([top(5, 7), bo(5), bo(5), bo(5)], squat)
  assert.deepEqual(pick(s, 'kg'), [157.5, 147.5, 142.5, 137.5])
  assert.deepEqual(pick(s, 'label'), ['T1', 'BO1', 'BO2', 'BO3'])
})

test('uredi serije: Čučanj 5 @8 i četiri back-offa', () => {
  const s = resolveSets([top(5, 8), bo(5), bo(5), bo(5), bo(5)], squat)
  assert.deepEqual(pick(s, 'kg'), [162.5, 150, 147.5, 142.5, 137.5])
  assert.deepEqual(pick(s, 'formula'), [
    'e1RM × 81,1 %', 'T1 × 0,93', 'T1 × 0,93 × 0,97', 'T1 × 0,93 × 0,97^2', 'T1 × 0,93 × 0,97^3',
  ])
  assert.deepEqual(pick(s, 'e1rm'), [200.4, null, null, null, null])
  assert.deepEqual(pick(s, 'auto'), [true, true, true, true, true])
})

test('T1 ručno 160 kg, T2 automatski: back-off računa od T2 (zadnji top set prije reda)', () => {
  const rows = [top(5, 8, 160), top(5, 8), bo(5), bo(5), bo(5)]
  const s = resolveSets(rows, squat)
  assert.deepEqual(pick(s, 'label'), ['T1', 'T2', 'BO1', 'BO2', 'BO3'])
  assert.deepEqual(pick(s, 'kg'), [160, 162.5, 150, 147.5, 142.5])
  assert.deepEqual(pick(s, 'e1rm').slice(0, 2), [197.3, 200.4])
  assert.deepEqual(pick(s, 'formula'), ['Ručno · 160 kg', 'e1RM × 81,1 %', 'T2 × 0,93', 'T2 × 0,93 × 0,97', 'T2 × 0,93 × 0,97^2'])
  assert.equal(s[0].auto, false)
})

test('formula BO1 prebačena na T1: 160 × 0,93 → 150; BO2 zadržava T2', () => {
  const rows = [top(5, 8, 160), top(5, 8), bo(5, { f: { kind: 'fatigue', from: 0 } }), bo(5), bo(5)]
  const s = resolveSets(rows, squat)
  assert.equal(s[2].formula, 'T1 × 0,93')
  assert.equal(s[2].kg, 150)
  assert.equal(s[2].base, 0)
  assert.equal(s[3].formula, 'T2 × 0,93 × 0,97')
})

test('vlastiti K i faktor u formuli serije', () => {
  const f = { kind: 'fatigue', k: 0.9, step: 0.95 }
  const s = resolveSets([top(5, 8), bo(5, { f }), bo(5, { f })], squat)
  assert.deepEqual(pick(s, 'formula').slice(1), ['T1 × 0,9', 'T1 × 0,9 × 0,95'])
  assert.deepEqual(pick(s, 'kg').slice(1), [plate(162.5 * 0.9), plate(162.5 * 0.9 * 0.95)])
})

test('back-off s više ponavljanja od top seta: još × 0,97 po ponavljanju', () => {
  const s = resolveSets([top(3, 8), bo(5)], squat)
  assert.equal(s[0].kg, 172.5) // 200 × 0,863
  assert.equal(s[1].formula, 'T1 × 0,93 × 0,97^2')
  assert.equal(s[1].kg, plate(172.5 * 0.93 * 0.97 ** 2))
})

test('fiksni pad 10 %: sve back-off serije top set × 0,9', () => {
  const s = resolveSets([top(5, 7), bo(5), bo(5)], { ...squat, method: 'fixed' })
  assert.deepEqual(pick(s, 'kg'), [157.5, 142.5, 142.5])
  assert.equal(s[1].formula, 'T1 × 0,9')
  // formula pojedine serije pregazi metodu vježbe
  const t = resolveSets([top(5, 7), bo(5, { f: { kind: 'fatigue' } })], { ...squat, method: 'fixed' })
  assert.equal(t[1].formula, 'T1 × 0,93')
})

test('ručna kilaža back-offa ima prednost', () => {
  const s = resolveSets([top(5, 8), bo(5, { kg: 145 })], squat)
  assert.equal(s[1].kg, 145)
  assert.equal(s[1].auto, false)
  assert.equal(s[1].formula, 'Ručno · 145 kg')
})

test('ravne serije: ručni unos, redni brojevi, e1RM samo unutar tablice', () => {
  const flat = { e1rm: null, method: 'flat', k: 0.96 }
  const s = resolveSets([top(10, 8, 45), top(10, 8, 45), top(10, 8, 45)], flat)
  assert.deepEqual(pick(s, 'label'), ['1', '2', '3'])
  assert.deepEqual(pick(s, 'kg'), [45, 45, 45])
  assert.deepEqual(pick(s, 'e1rm'), [null, null, null])
  assert.equal(s[0].formula, 'Ručno · 45 kg')
  const u = resolveSets([top(5, 8, 85)], flat)
  assert.equal(u[0].e1rm, 104.8)
})

test('ravne serije varijacije: e1RM varijacije × RPE tablica, ručna kilaža ima prednost', () => {
  // bench s pauzom 3 s: e1RM bencha 120 × 95 % = 114
  const v = { e1rm: 114, method: 'flat', k: 0.96, flatAuto: true }
  const flatRow = (reps, rpe, kg = null) => ({ kind: 'top', reps, rpe, kg, manual: kg != null, f: null })
  const s = resolveSets([flatRow(5, 7), flatRow(5, 7), flatRow(5, 7, 85)], v)
  assert.deepEqual(pick(s, 'kg'), [90, 90, 85]) // 114 × 0,786 = 89,6 → 90
  assert.deepEqual(pick(s, 'auto'), [true, true, false])
  assert.equal(s[0].formula, 'e1RM × 78,6 %')
  assert.equal(resolveSets([flatRow(8, 7)], v)[0].formula, 'Upiši kg · tablica do 7 pon.')
  assert.equal(resolveSets([flatRow(5, null)], v)[0].formula, 'Upiši kg ili RPE 5–10')
  assert.equal(resolveSets([flatRow(5, 7)], { ...v, e1rm: null })[0].formula, 'Nema e1RM-a')
  // pomoćna vježba (bez postotka): ravne serije ostaju ručni unos
  const acc = resolveSets([flatRow(10, 8)], { e1rm: null, method: 'flat', k: 0.93 })
  assert.equal(acc[0].kg, null); assert.equal(acc[0].formula, '—')
})

test('bez e1RM-a nema automatskih kilaža', () => {
  const s = resolveSets([top(5, 8), bo(5)], { ...squat, e1rm: null })
  assert.deepEqual(pick(s, 'kg'), [null, null])
  assert.equal(s[0].formula, 'Nema e1RM-a')
})

test('back-off ispred svih top setova računa od prvog top seta', () => {
  const s = resolveSets([bo(5), top(5, 8)], squat)
  assert.deepEqual(pick(s, 'label'), ['BO1', 'T1'])
  assert.equal(s[0].kg, 150)
  assert.equal(s[0].base, 1)
})

test('vježba mora zadržati barem jedan top set', () => {
  assert.equal(canMakeBackoff([top(5, 8), bo(5)], 0), false)
  assert.equal(canMakeBackoff([top(5, 8), top(5, 8), bo(5)], 0), true)
  assert.equal(canMakeBackoff([top(5, 8), bo(5)], 1), true)
})

test('tjedni volumen: SQ 9 / BP 14 / DL 6, pomoćne 6, ukupno 35', () => {
  const v = weeklyVolume([
    [{ group: 'SQ', sets: 5 }, { group: 'BP', sets: 5 }, { group: 'ACC', sets: 3 }],
    [{ group: 'DL', sets: 3 }, { group: 'BP', sets: 4 }],
    [{ group: 'BP', sets: 5 }, { group: 'ACC', sets: 3 }],
    [{ group: 'SQ', sets: 4 }, { group: 'DL', sets: 3 }, { group: 'SQ', sets: 0 }],
  ])
  assert.deepEqual(v.lifts.SQ, { sets: 9, days: 2, status: 'u-rasponu' })
  assert.deepEqual(v.lifts.BP, { sets: 14, days: 3, status: 'u-rasponu' })
  assert.deepEqual(v.lifts.DL, { sets: 6, days: 2, status: 'u-rasponu' })
  assert.equal(v.acc, 6)
  assert.equal(v.total, 35)
})

test('raspon serija: ispod, u rasponu, iznad', () => {
  assert.equal(rangeStatus(7, WEEKLY_SETS.SQ), 'ispod')
  assert.equal(rangeStatus(8, WEEKLY_SETS.SQ), 'u-rasponu')
  assert.equal(rangeStatus(15, WEEKLY_SETS.SQ), 'u-rasponu')
  assert.equal(rangeStatus(21, WEEKLY_SETS.BP), 'iznad')
})

test('zone intenziteta', () => {
  assert.equal(intensityZone(70), 'tehnika')
  assert.equal(intensityZone(81.1), 'snaga')
  assert.equal(intensityZone(92.2), 'specificnost')
  assert.equal(intensityZone(60), null)
})

test('format koeficijenta: bez nula na kraju, kao u planeru', () => {
  assert.equal(fmtFactor(0.9), '0,9')
  assert.equal(fmtFactor(0.97), '0,97')
})

test('mrtvo dizanje: 3 @8 iz 230, K 0,9 → 197,5 / 177,5 / 172,5 / 167,5', () => {
  const s = resolveSets([top(3, 8), bo(3), bo(3), bo(3)], { e1rm: 230, method: 'fatigue', k: 0.9 })
  assert.deepEqual(pick(s, 'kg'), [197.5, 177.5, 172.5, 167.5])
  assert.equal(s[0].e1rm, 228.9)
  assert.deepEqual(pick(s, 'formula').slice(1), ['T1 × 0,9', 'T1 × 0,9 × 0,97', 'T1 × 0,9 × 0,97^2'])
})

test('bench: 5 @8 iz 120, K 0,96 → 97,5 / 92,5 / 90 / 87,5 / 85', () => {
  const s = resolveSets([top(5, 8), bo(5), bo(5), bo(5), bo(5)], { e1rm: 120, method: 'fatigue', k: 0.96 })
  assert.deepEqual(pick(s, 'kg'), [97.5, 92.5, 90, 87.5, 85])
  assert.equal(s[0].e1rm, 120.2)
})

test('formule serije: fiksni pad od T1, pad od prethodne, postotak e1RM-a, RPE tablica', () => {
  const base = [top(5, 8, 160), top(5, 8)]
  const fixed = resolveSets([...base, bo(5, { f: { kind: 'fixed', from: 0, drop: 10 } })], squat)[2]
  assert.equal(fixed.formula, 'T1 × 0,9'); assert.equal(fixed.kg, 145)
  const prev = resolveSets([...base, bo(5, { f: { kind: 'prev', drop: 10 } })], squat)[2]
  assert.equal(prev.formula, 'T2 × 0,9'); assert.equal(prev.kg, 147.5)
  const pct = resolveSets([...base, bo(5, { f: { kind: 'pct', pct: 80 } })], squat)[2]
  assert.equal(pct.formula, 'e1RM × 0,8'); assert.equal(pct.kg, 160)
  const rpeEmpty = resolveSets([...base, bo(5, { f: { kind: 'rpe' } })], squat)[2]
  assert.equal(rpeEmpty.formula, 'Upiši kg ili RPE 5–10'); assert.equal(rpeEmpty.kg, null)
  const rpe = resolveSets([...base, { kind: 'backoff', reps: 5, rpe: 7, kg: null, f: { kind: 'rpe' } }], squat)[2]
  assert.equal(rpe.kg, 157.5)
})

test('pad od prethodne serije ide kaskadno od zaokružene kilaže', () => {
  const f = { kind: 'prev', drop: 10 }
  const s = resolveSets([top(5, 8), bo(5, { f }), bo(5, { f })], squat)
  assert.deepEqual(pick(s, 'kg'), [162.5, 147.5, 132.5])
  assert.equal(s[2].formula, 'BO1 × 0,9')
})

test('set_plan: back-off se zapisuje kao postotak baznog reda (lifterov ekran ga računa isto)', () => {
  const rows = [top(5, 8, 160), top(5, 8), bo(5), bo(5), bo(5, { kg: 140 })]
  const s = resolveSets(rows, squat)
  const enc = encodeRows(rows, s)
  assert.deepEqual(enc.map(r => r.mode), ['manual', 'manual', 'backoff', 'backoff', 'manual'])
  assert.equal(enc[2].ref, 1)
  assert.equal(enc[2].pct, 93)
  assert.equal(enc[3].pct, 90.21)
  // lifterov račun: plate(bazni kg × pct / 100) daje istu kilažu
  for (const i of [2, 3]) assert.equal(plate(s[enc[i].ref].kg * enc[i].pct / 100), s[i].kg)
  assert.deepEqual(enc[0].w, { kind: 'top', manual: true, f: null })
})

test('set_plan: povratak iz baze', () => {
  const row = decodeRow({ mode: 'backoff', pct: 93, ref: 0, w: { kind: 'backoff', manual: false, f: { kind: 'fixed', drop: 12 } } },
    { weight_kg: 150, reps: '5', rpe: null, is_top_set: false }, true)
  assert.deepEqual(row, { kind: 'backoff', reps: 5, rpe: null, kg: null, manual: false, f: { kind: 'fixed', drop: 12 } })
  // stari zapis: ručni unos s kilažom iz baze, top set po zvjezdici
  const legacyTop = decodeRow({ mode: 'manual', pct: 92.5, ref: 1 }, { weight_kg: 180, reps: '3', rpe: 8, is_top_set: true }, true)
  assert.deepEqual(legacyTop, { kind: 'top', reps: 3, rpe: 8, kg: 180, manual: true, f: null })
  const legacyBo = decodeRow(null, { weight_kg: 165, reps: '3', rpe: null, is_top_set: false }, true)
  assert.equal(legacyBo.kind, 'backoff')
  const legacyFlat = decodeRow(null, { weight_kg: 60, reps: '8', rpe: null, is_top_set: false }, false)
  assert.equal(legacyFlat.kind, 'top')
})

test('raspon kilaže: upis "140-150" u polje kg', () => {
  assert.deepEqual(parseKgInput('140-150'), { kg: 140, kgMax: 150 })
  assert.deepEqual(parseKgInput(' 142,5 – 150 '), { kg: 142.5, kgMax: 150 })
  assert.deepEqual(parseKgInput('150—140'), { kg: 140, kgMax: 150 }) // obrnuto se okrene
  assert.deepEqual(parseKgInput('145-145'), { kg: 145, kgMax: null }) // isti brojevi = jedna kilaža
  assert.deepEqual(parseKgInput('142,5'), { kg: 142.5, kgMax: null })
  assert.equal(parseKgInput(''), null)
  assert.equal(parseKgInput('abc'), null)
  assert.equal(parseKgInput('0'), null)
  assert.equal(kgRangeText(140, 150), '140–150')
  assert.equal(kgRangeText(142.5, 150), '142,5–150')
  assert.equal(kgRangeText(142.5, null), '142,5')
})

test('raspon kilaže: formula, back-off od donje granice, zapis u set_plan i čitanje natrag', () => {
  const rows = [{ ...top(3, 8, 140), manual: true, kgMax: 150 }, bo(3, { f: { kind: 'fixed', drop: 10 } })]
  assert.equal(hasRange(rows[0]), true)
  const s = resolveSets(rows, squat)
  assert.equal(s[0].kg, 140)
  assert.equal(s[0].kgMax, 150)
  assert.equal(s[0].formula, 'Raspon · 140–150 kg')
  assert.equal(s[1].kg, 125) // 140 × 0,9 → 126 → ploča 125
  assert.equal(s[1].kgMax, null)

  const enc = encodeRows(rows, s)
  assert.deepEqual(enc[0].kgRange, [140, 150])
  assert.equal('kgRange' in enc[1], false)
  // lifter je u set_logs već upisao 147,5 (bez ✓): planer i dalje vidi trenerov raspon
  const back = decodeRow(enc[0], { weight_kg: 147.5, reps: '3', rpe: 8, is_top_set: true }, true)
  assert.equal(back.kg, 140)
  assert.equal(back.kgMax, 150)
  assert.equal(back.manual, true)
  assert.equal(validRange([150, 140]), null)
  assert.equal(validRange(['140', '150'])?.join('-'), '140-150')
})
