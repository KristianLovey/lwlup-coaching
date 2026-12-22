// Testovi za src/lib/hpls.ts — pokretanje: npm test
// Primjeri su stvarni zapisi s www.hpls-powerlifting.hr (prosinac 2026.).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { planHplsSync, toCompetition, nameScore } from '../src/lib/hpls.ts'

const comp = (o) => ({ slug: '', end_date: null, month_only: false, city: null, country: null, venue: null, disciplines: null, event_url: null, ...o })

const HR = [
  comp({ id: 'ejr26', name: 'Europsko prvenstvo za mlađe juniore i juniore', start_date: '2026-12-03', end_date: '2026-12-13', scope: 'medunarodno', city: 'Kranjska Gora', country: 'Slovenija', event_url: 'https://www.europowerlifting.org/events/x' }),
  comp({ id: 'evet27', name: 'Europsko veteransko prvenstvo', start_date: '2027-01-31', end_date: '2027-02-07', scope: 'medunarodno', country: 'Malta', disciplines: 'Powerlifting, classic', event_url: 'https://www.europowerlifting.org/events/y' }),
  comp({ id: 'dp27', name: '16. Državno prvenstvo za mlađe juniore, juniore i veterane u powerliftingu', start_date: '2027-02-27', end_date: '2027-02-28', scope: 'domace', city: 'Zadar', venue: 'Sportski centar Ravnice', disciplines: 'Powerlifting' }),
  comp({ id: 'brb27', name: 'Bjelovar Record Breakers 2027', start_date: '2027-06-01', end_date: '2027-06-30', month_only: true, scope: 'domace', city: 'Bjelovar' }),
  comp({ id: 'bp27', name: '16. Državno prvenstvo u bench pressu', start_date: '2027-10-16', end_date: '2027-10-16', scope: 'domace', city: 'Vodice', disciplines: 'Bench press' }),
  comp({ id: 'wo27', name: 'Svjetsko seniorsko prvenstvo', start_date: '2027-06-04', end_date: '2027-06-12', scope: 'medunarodno', city: 'Sun City', country: 'JAR', event_url: 'https://www.powerlifting.sport/championships/calendar' }),
]
const EN = [
  { ...HR[0], name: 'European Sub-Junior and Junior Championships' },
  { ...HR[1], name: 'European Masters Championships' },
  { ...HR[2], name: '16th National Sub-Junior, Junior and Masters Powerlifting Championship' },
  { ...HR[3], name: 'Bjelovar Record Breakers 2027' },
  { ...HR[4], name: '16th National Bench Press Championship' },
  { ...HR[5], name: 'World Open Championships' },
]
const DB = [
  { id: 'db-ejr', name: 'European Sub-Junior & Junior Classic Powerlifting Championships', date: '2026-12-03', location: 'Kranjska Gora, Slovenija', status: 'completed' },
  { id: 'db-dp26', name: '15. Državno prvenstvo za seniore 2026', date: '2026-11-07', location: 'Zagreb, Hrvatska', status: 'completed' },
]

test('slično ime: englesko ime s HPLS-a prepoznaje ručno upisano natjecanje', () => {
  assert.ok(nameScore('European Sub-Junior and Junior Championships', DB[0].name) >= 0.6)
  assert.ok(nameScore('Europsko veteransko prvenstvo', 'European Masters Championships') < 0.6)
})

test('redak natjecanja: domaće hrvatsko ime, međunarodno englesko, mjesto i opis', () => {
  const dp = toCompetition(HR[2], EN[2])
  assert.equal(dp.name, '16. Državno prvenstvo za mlađe juniore, juniore i veterane u powerliftingu')
  assert.equal(dp.location, 'Zadar, Hrvatska')
  assert.equal(dp.description, '16. Državno prvenstvo za mlađe juniore, juniore i veterane u powerliftingu - HPLS. Powerlifting. Sportski centar Ravnice. Traje od 27. do 28. 2. 2027.')
  const ev = toCompetition(HR[1], EN[1])
  assert.equal(ev.name, 'European Masters Championships')
  assert.equal(ev.location, 'Malta')
  assert.equal(ev.description, 'Europsko veteransko prvenstvo - EPF. Powerlifting, classic. Traje od 31. 1. do 7. 2. 2027.')
  assert.equal(ev.status, 'announced')
  assert.equal(toCompetition(HR[4], EN[4]).description, '16. Državno prvenstvo u bench pressu - HPLS. Bench press. Održava se 16. 10. 2027.')
  assert.match(toCompetition(HR[5], EN[5]).description, /- IPF\./)
})

test('plan: dodaje buduća s datumom, preskače postojeća i ona bez datuma', () => {
  const p = planHplsSync(HR, EN, DB, '2026-12-22')
  assert.deepEqual(p.insert.map(c => c.name), [
    'European Masters Championships',
    '16. Državno prvenstvo za mlađe juniore, juniore i veterane u powerliftingu',
    'World Open Championships',
    '16. Državno prvenstvo u bench pressu',
  ])
  assert.deepEqual(p.waiting, ['Bjelovar Record Breakers 2027'])
  assert.deepEqual(p.matched.map(m => m.id), ['db-ejr'])
  assert.deepEqual(p.update, []) // završeno natjecanje se ne dira
})

test('drugi prolaz ne dodaje ništa (natjecanja su već u tablici)', () => {
  const first = planHplsSync(HR, EN, DB, '2026-12-22')
  const db2 = [...DB, ...first.insert.map((c, i) => ({ id: `n${i}`, name: c.name, date: c.date, location: c.location, status: 'announced' }))]
  const again = planHplsSync(HR, EN, db2, '2026-12-29')
  assert.deepEqual(again.insert, [])
  assert.deepEqual(again.update, [])
})

test('HPLS pomakne datum: isto ime → novi datum; prošlo najavljeno → completed', () => {
  const db = [
    { id: 'a', name: '16. Državno prvenstvo u bench pressu', date: '2027-10-09', location: null, status: 'announced' },
    { id: 'b', name: 'European Masters Championships', date: '2027-01-31', location: 'Malta', status: 'announced' },
  ]
  const p = planHplsSync(HR, EN, db, '2027-02-10')
  assert.deepEqual(p.update, [
    { id: 'b', name: 'European Masters Championships', set: { status: 'completed' } },
    { id: 'a', name: '16. Državno prvenstvo u bench pressu', set: { date: '2027-10-16', location: 'Vodice, Hrvatska' } },
  ])
})

test('natjecanje bez točnog datuma koje već postoji pod istim imenom se ne mijenja', () => {
  const db = [{ id: 'x', name: 'Bjelovar Record Breakers 2027', date: '2027-06-05', location: 'Bjelovar, Hrvatska', status: 'announced' }]
  const p = planHplsSync(HR, EN, db, '2026-12-22')
  assert.deepEqual(p.update, [])
  assert.deepEqual(p.waiting, [])
})
