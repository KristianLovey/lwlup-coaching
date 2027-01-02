// Walterov planer: katalog, mogući utjecaj na idući trening i ACC prijedlozi.
// Primjer je tjedan W3 iz Walterovog videa (D1 pon, D2 uto, D3 čet, D4 sub).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  CATALOG, ACC_GROUPS, itemsOf, describeExercise, nextTraining, whenLabel, possibleImpact, nextSbdWithin3, accSuggestions, parsePct, pctOf,
} from '../src/app/admin/planer/catalog.ts'

const day = (date, dayName, exercises) => ({ date, dayName, exercises })
const W3 = [
  day('2026-12-14', 'Ponedjeljak', [{ group: 'SQ', name: 'Čučanj' }, { group: 'BP', name: 'Bench s pauzom 3 s' }, { group: 'straznja', name: 'Pregib nogu' }]),
  day('2026-12-15', 'Utorak', [{ group: 'DL', name: 'Mrtvo dizanje' }, { group: 'leda', name: 'Veslanje s osloncem' }]),
  day('2026-12-17', 'Četvrtak', [{ group: 'BP', name: 'Bench press' }, { group: 'SQ', name: 'Čučanj s pauzom' }]),
  day('2026-12-19', 'Subota', [{ group: 'DL', name: 'Pauza ispod koljena' }, { group: 'BP', name: 'Uski bench' }]),
]
const item = key => CATALOG.find(i => i.key === key)

test('broj vježbi po mišićnim skupinama kao u planeru', () => {
  const counts = Object.fromEntries(ACC_GROUPS.map(g => [g, itemsOf(g).length]))
  assert.deepEqual(counts, { prsa: 6, leda: 7, ramena: 6, biceps: 5, triceps: 5, kvadricepsi: 6, straznja: 5, gluteusi: 5, listovi: 2, trup: 5, aduktori: 2 })
  assert.equal(new Set(CATALOG.map(i => i.key)).size, CATALOG.length)
})

test('idući trening: sutra ili naziv dana', () => {
  const n1 = nextTraining(W3, '2026-12-14')
  assert.equal(n1.day.dayName, 'Utorak'); assert.equal(whenLabel(n1), 'sutra')
  const n2 = nextTraining(W3, '2026-12-15')
  assert.equal(whenLabel(n2), 'četvrtak')
  assert.equal(nextTraining(W3, '2026-12-19'), null)
})

test('mogući utjecaj kao u videu', () => {
  const at = (date, key) => possibleImpact(item(key).affects, nextTraining(W3, date))
  assert.equal(at('2026-12-14', 'sq'), 'Mrtvo dizanje')
  assert.equal(at('2026-12-14', 'bp-3s'), null) // Bez očekivanog preklapanja
  assert.equal(at('2026-12-14', 'leg-curl'), 'Mrtvo dizanje')
  assert.equal(at('2026-12-15', 'dl'), 'Čučanj s pauzom')
  assert.equal(at('2026-12-15', 'row-supported'), 'Bench press')
  assert.equal(at('2026-12-17', 'bp'), 'Uski bench')
})

test('ACC prijedlozi za ponedjeljak: Pec deck, Bočno podizanje, Triceps na sajli, pa 6 ostalih', () => {
  const next = nextSbdWithin3(W3, '2026-12-14')
  assert.deepEqual(next.lifts, ['DL'])
  const r = accSuggestions({
    dayGroups: W3[0].exercises.map(e => e.group),
    nextGroups: next.day.exercises.map(e => e.group),
    weekAccSets: { straznja: 3, leda: 3 },
    nextLifts: next.lifts,
  })
  assert.deepEqual(r.picks.map(p => p.item.name), ['Pec deck', 'Bočno podizanje', 'Triceps na sajli'])
  assert.deepEqual(r.rest.map(p => p.group), ['listovi', 'biceps', 'kvadricepsi', 'gluteusi', 'trup', 'aduktori'])
  assert.deepEqual(r.rest.find(p => p.group === 'kvadricepsi').overlap, ['DL'])
})

test('prednost skupinama s manje ACC serija; L3 s preklapanjem nije prijedlog', () => {
  const r = accSuggestions({ dayGroups: [], nextGroups: [], weekAccSets: { prsa: 6 }, nextLifts: [] })
  assert.notEqual(r.picks[0].group, 'prsa')
  assert.equal(r.rest[r.rest.length - 1].group, 'prsa')
  for (const s of [...r.picks, ...r.rest]) assert.ok(s.item.level < 3 || s.overlap.length === 0)
})

test('vježba iz baze: katalog po nazivu i kategoriji, inače skupina po kategoriji', () => {
  assert.equal(describeExercise({ id: '1', name: 'Competition Squat', category: 'Squat' }).name, 'Čučanj')
  assert.equal(describeExercise({ id: '2', name: 'Paused Squat', category: 'Squat Variation' }).pct, 93)
  const rdlHam = describeExercise({ id: '3', name: 'RDL', category: 'Hamstring' })
  assert.equal(rdlHam.group, 'straznja')
  // varijacije koje su već u bazi (stari sustav) sad imaju postotak
  assert.equal(describeExercise({ id: '6', name: 'Bench 2cnt', category: 'Bench Variation' }).pct, 97)
  assert.equal(describeExercise({ id: '7', name: 'Tempo Deadlift', category: 'Deadlift Variation' }).pct, 87.5)
  assert.equal(describeExercise({ id: '8', name: 'Box Squat', category: 'Squat Variation' }).pct, 90)
  const unknownComp = describeExercise({ id: '4', name: 'Sumo Deadlift', category: 'Deadlift' })
  assert.equal(unknownComp.group, 'DL'); assert.equal(unknownComp.pct, 100)
  assert.equal(describeExercise({ id: '5', name: 'Pallof', category: 'Nešto' }).group, 'ostalo')
})

test('postotci varijacija u planeru jednaki su Projekcijama (lift-variations.ts)', async () => {
  const { pctForExercise } = await import('../src/app/training/lift-variations.ts')
  for (const i of CATALOG.filter(c => (c.group === 'SQ' || c.group === 'BP' || c.group === 'DL') && c.pct !== 100)) {
    assert.equal(pctForExercise(i.db ?? i.name), i.pct, i.name)
  }
})

test('postotak varijacije: trenerov za blok ima prednost, inače katalog', () => {
  const own = parsePct({ 'bp-3s': 91.5, sq: 80, 'sq-pause': 'x', 'dl-rdl': 20, 'dl-trap': 130 })
  assert.deepEqual(own, { 'bp-3s': 91.5, sq: 80, 'dl-trap': 130 }) // tekst i vrijednosti izvan 30–130 otpadaju
  assert.equal(pctOf(item('bp-3s'), own), 91.5)
  assert.equal(pctOf(item('sq-pause'), own), 93)
  assert.equal(pctOf(item('sq'), own), 100) // natjecateljski lift je uvijek 100
  assert.equal(pctOf({ key: 'db:1' }, own), null) // varijacija bez postotka
  assert.deepEqual([null, undefined, [], 'x', 5].map(parsePct), [{}, {}, {}, {}, {}])
})
