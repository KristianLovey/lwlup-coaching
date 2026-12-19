// Testovi za src/lib/block-programming.ts — pokretanje: npm test
// Brojke su iz Walterovog priručnika (PDF) i iz video vodiča za probni planer.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  rpePct, plate, e1rmFrom, topSetKg, backoffFactor, resolveSets, canMakeBackoff,
  weeklyVolume, rangeStatus, intensityZone, WEEKLY_SETS, fmtFactor,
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

test('RPE tablica: izvan 1–6 ponavljanja i RPE 7–10 nema automatike', () => {
  assert.equal(rpePct(7, 8), null)
  assert.equal(rpePct(0, 8), null)
  assert.equal(rpePct(5, 6.5), null)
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

test('faktor back-offa: K, pa × 0,97 po koraku i po dodatnom ponavljanju', () => {
  assert.equal(backoffFactor('fatigue', 0.93, 0), 0.93)
  assert.ok(Math.abs(backoffFactor('fatigue', 0.93, 2) - 0.93 * 0.97 ** 2) < 1e-12)
  assert.ok(Math.abs(backoffFactor('fatigue', 0.93, 0, 2) - 0.93 * 0.97 ** 2) < 1e-12)
  assert.ok(Math.abs(backoffFactor('fatigue', 0.93, 1, -3) - 0.93 * 0.97) < 1e-12) // manje ponavljanja ne podiže
  assert.equal(backoffFactor('fixed', 0.93, 3, 2), 0.9)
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
  const rows = [top(5, 8, 160), top(5, 8), bo(5, { from: 0 }), bo(5), bo(5)]
  const s = resolveSets(rows, squat)
  assert.equal(s[2].formula, 'T1 × 0,93')
  assert.equal(s[2].kg, 150)
  assert.equal(s[2].base, 0)
  assert.equal(s[3].formula, 'T2 × 0,93 × 0,97')
})

test('vlastiti K i faktor u formuli serije', () => {
  const s = resolveSets([top(5, 8), bo(5, { k: 0.9, step: 0.95 }), bo(5, { k: 0.9, step: 0.95 })], squat)
  assert.deepEqual(pick(s, 'formula').slice(1), ['T1 × 0,90', 'T1 × 0,90 × 0,95'])
  assert.deepEqual(pick(s, 'kg').slice(1), [plate(162.5 * 0.9), plate(162.5 * 0.9 * 0.95)])
})

test('back-off s više ponavljanja od top seta: još × 0,97 po ponavljanju', () => {
  const s = resolveSets([top(3, 8), bo(5)], squat)
  assert.equal(s[0].kg, 172.5) // 200 × 0,863
  assert.equal(s[1].formula, 'T1 × 0,93 × 0,97^2')
  assert.equal(s[1].kg, plate(172.5 * 0.93 * 0.97 ** 2))
})

test('fiksni pad 10 %: sve back-off serije top set × 0,90', () => {
  const s = resolveSets([top(5, 7), bo(5), bo(5)], { ...squat, method: 'fixed' })
  assert.deepEqual(pick(s, 'kg'), [157.5, 142.5, 142.5])
  assert.equal(s[1].formula, 'T1 × 0,90')
  // metoda pojedine serije pregazi metodu vježbe
  const t = resolveSets([top(5, 7), bo(5, { method: 'fatigue' })], { ...squat, method: 'fixed' })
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

test('bez e1RM-a nema automatskih kilaža', () => {
  const s = resolveSets([top(5, 8), bo(5)], { ...squat, e1rm: null })
  assert.deepEqual(pick(s, 'kg'), [null, null])
  assert.equal(s[0].formula, '—')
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

test('format koeficijenta', () => {
  assert.equal(fmtFactor(0.9), '0,90')
  assert.equal(fmtFactor(0.97), '0,97')
})
