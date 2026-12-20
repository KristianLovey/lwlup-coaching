/**
 * Fotografije s natjecanja i izbor za naslovnicu.
 *
 * Kako dodati galeriju za natjecanje:
 *   1. slike u public/slike/natjecanja/<datum>-<kratki-naziv>/ (JPG, ~2400 px po duljoj strani)
 *   2. ovdje u MEET_GALLERIES pod id natjecanja (tablica competitions) dodaj redove
 *      { src, alt, w, h } — w i h su stvarne dimenzije slike (za ispravan omjer i bez skakanja)
 *   3. alt opisuje što se vidi (pristupačnost i tražilice), ne "slika 1"
 *
 * Natjecanje bez galerije jednostavno nema gumb "Galerija" na stranici natjecanja.
 */

export type GalleryPhoto = { src: string; alt: string; w: number; h: number }

const p = (src: string, alt: string, w = 2400, h = 1600): GalleryPhoto => ({ src, alt, w, h })

// Fotografije koje već postoje u public/slike; datum snimanja iz EXIF-a odgovara natjecanju.
const PHOTO = {
  squatMeet:   p('/slike/20251220-IMG_0729.jpg', 'Natjecatelj izvodi čučanj na državnom prvenstvu u powerliftingu, uz pomoćnike na platformi'),
  portrait:    p('/slike/20251220-IMG_0943.jpg', 'Crno-bijeli portret mladog liftera sa slušalicama, usredotočenog pogleda'),
  chalk:       p('/slike/IMG_0063.jpg',          'Crno-bijela fotografija: član tima posipa magnezij po leđima liftera u zoni za zagrijavanje'),
  squatSetup:  p('/slike/IMG_1844.jpg',          'Lifter u natjecateljskom dresu s oznakom CRO, sa šipkom na leđima, priprema se za čučanj'),
  squatEffort: p('/slike/IMG_1886-2.jpg',        'Lifter u dresu s oznakom CRO viče od napora s teškom šipkom na leđima, uz pomoćnike na platformi', 2400, 1599),
  hug:         p('/slike/IMG_1890.jpg',          'Dva liftera u zagrljaju nakon nastupa na natjecanju'),
  squat:       p('/slike/squat.jpg',             'Lifter sa šipkom na leđima na platformi u Zadru, uz pomoćnike sa strane', 1600, 2400),
  bench:       p('/slike/bench.jpg',             'Lifter izvodi bench press na natjecanju, uz pomoćnike i sutkinju', 2400, 1600),
  deadlift:    p('/slike/deadlift.jpg',          'Lifter stoji pred šipkom i priprema se za mrtvo dizanje na natjecanju', 1600, 2400),
}

const SENIORI_2026 = '/slike/natjecanja/2026-11-drzavno-seniori'
const BJELOVAR_2026 = '/slike/natjecanja/2026-06-bjelovar'

/** Galerija po natjecanju: ključ je competitions.id. */
export const MEET_GALLERIES: Record<string, GalleryPhoto[]> = {
  // 15. Državno prvenstvo za seniore 2026 — Zagreb, 6.–8. 11. 2026.
  'abef7d4b-e890-4260-b6f6-174de1390136': [
    p(`${SENIORI_2026}/01.jpg`, 'Lifter u ružičastoj majici u dnu čučnja, uz pomoćnike oko šipke'),
    p(`${SENIORI_2026}/02.jpg`, 'Liftrica s rukama na šipki u stalku priprema se za čučanj'),
    p(`${SENIORI_2026}/03.jpg`, 'Nasmijani lifter u ljubičastoj majici u završnoj poziciji mrtvog dizanja'),
    p(`${SENIORI_2026}/04.jpg`, 'Lifter u tirkiznom dresu izlazi sa šipkom iz stalka za čučanj, uz pomoćnike', 2048, 1365),
    p(`${SENIORI_2026}/05.jpg`, 'Liftrica u bijeloj majici s hrvatskom zastavom i lifter u tirkiznom dresu rukuju se nakon nastupa', 2048, 1366),
    p(`${SENIORI_2026}/06.jpg`, 'Lifter kovrčave kose sa šipkom na leđima izlazi iz stalka, okružen pomoćnicima', 1500, 1000),
    p(`${SENIORI_2026}/07.jpg`, 'Crno-bijela fotografija: liftrica posipa magnezij po leđima liftera prije nastupa', 2048, 1366),
    p(`${SENIORI_2026}/08.jpg`, 'Lifter kovrčave kose namješta se pred šipkom za mrtvo dizanje', 1500, 1000),
    p(`${SENIORI_2026}/09.jpg`, 'Lifter u bijeloj majici sa šipkom na leđima prije čučnja, ispred grba prvenstva', 997, 1330),
    p(`${SENIORI_2026}/10.jpg`, 'Crno-bijela fotografija: liftrica na platformi među stalcima i pločama'),
    p(`${SENIORI_2026}/11.jpg`, 'Lifter u ružičastoj majici čeka nastup uz sutkinju; na ekranu je najavljen pokušaj od 245 kg'),
    p(`${SENIORI_2026}/12.jpg`, 'Nasmijana liftrica s pojasom u ruci pokazuje biceps u zoni za zagrijavanje', 1200, 1600),
    p(`${SENIORI_2026}/13.jpg`, 'Crno-bijela fotografija: lifter i član ekipe pljesnu se dlanom nakon pokušaja', 1315, 877),
  ],
  // Bjelovar Record Breakers 2026 — Bjelovar, 5. 6. 2026.
  'e22b8c2d-3e42-4449-bb5b-76da2e87e15c': [
    p(`${BJELOVAR_2026}/01.jpg`, 'Lifter viče od uzbuđenja nakon uspješnog pokušaja, uz suca i člana ekipe'),
    p(`${BJELOVAR_2026}/02.jpg`, 'Lifter u čučnju sa šipkom na leđima, okružen pomoćnicima'),
  ],
  // 14. Državno prvenstvo u powerliftingu i bench pressu — Zagreb, 18. 12. 2025.
  '107c6014-bfe6-48cd-90c8-d83374a09852': [PHOTO.squatMeet, PHOTO.portrait],
  // 15. Državno prvenstvo za kadete, juniore i veterane — Zadar, 7. 3. 2026.
  '6ea59dff-b22a-43ef-b86f-1d87cf009f1d': [PHOTO.squatSetup, PHOTO.squat, PHOTO.squatEffort, PHOTO.bench, PHOTO.deadlift, PHOTO.hug],
}

/** Natjecanja čije fotografije naslovnica vrti u galeriji "Tko smo mi" (sva iz 2026.). */
const HOME_MEETS = [
  'abef7d4b-e890-4260-b6f6-174de1390136', // Državno za seniore, Zagreb, 11/2026
  'e22b8c2d-3e42-4449-bb5b-76da2e87e15c', // Bjelovar Record Breakers, 6/2026
  '6ea59dff-b22a-43ef-b86f-1d87cf009f1d', // Državno za kadete, juniore i veterane, Zadar, 3/2026
]

/**
 * Izbor za galeriju "Tko smo mi" na naslovnici: pri svakom posjetu nasumičnih
 * HOME_PHOTO_COUNT iz ovih. Okvir galerije je vodoravan (3 : 2), pa uspravne
 * fotografije ne ulaze (bile bi jako odrezane).
 */
export const HOME_PHOTO_POOL: GalleryPhoto[] = HOME_MEETS.flatMap(id => MEET_GALLERIES[id] ?? []).filter(ph => ph.w > ph.h)
export const HOME_PHOTO_COUNT = 6

/**
 * Podaci s Instagram profila @plk.lwlup za mobitel na naslovnici (prepisano s profila 8. 12. 2026.).
 * Bio je doslovno kao na Instagramu; brojke povremeno osvježi.
 */
export const INSTAGRAM_PROFILE = {
  name: 'Powerlifting klub LWL UP',
  category: 'Sports Club',
  bio: ['HPLS/IPF', 'Powerlifting club and coaching system', 'Wanna get stronger? Click the link ⬇'],
  link: 'linktr.ee/lwlup',
  posts: 41,
  followers: 319,
  following: 40,
}

/**
 * Zadnje objave s profila za mrežu u mobitelu, redom kao na Instagramu (izrezano iz screenshota
 * profila 8. 12. 2026.; datoteke u public/slike/instagram/, 277 × 369 px, omjer 3 : 4).
 * Nova objava: dodaj datoteku i stavi je na početak popisa.
 */
export const INSTAGRAM_POSTS: string[] = Array.from({ length: 10 }, (_, i) => `/slike/instagram/${String(i + 1).padStart(2, '0')}.jpg`)
