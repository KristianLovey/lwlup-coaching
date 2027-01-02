/**
 * Sažetak trenerskog priručnika "Programiranje blokova" za prozor Priručnik.
 * page = stranica u PDF-u (gumb vodi na nju).
 */
export type Chapter = { no: string; title: string; page: number; points: string[]; table?: 'rpe' }

export const CHAPTERS: Chapter[] = [
  {
    no: '03', title: 'Volumen i raspored', page: 3,
    points: [
      'Zone intenziteta: 65–80 % tehnika i volumen (back-off, varijacije, lakši dani), 80–90 % razvoj snage (2–5 ponavljanja), 90 % i više specifičnost (1–2 ponavljanja).',
      'Radne serije tjedno: SQ 8–15 (2–3× tjedno, do 6 pon.), BP 10–20 (2–4×, do 8 pon.), DL 4–10 (1–2×, do 6 pon.).',
      'Broji top set i back-off serije. Bliske varijacije pribroji liftu, pomoćne vodi zasebno.',
      'Raspored jednog lifta: G glavni, D srednje težak, T tehnički, L vrlo lagan dan.',
    ],
  },
  {
    no: '04', title: 'Zamor i oporavak', page: 4,
    points: [
      'Model pretpostavlja oko 1 % oporavka dnevno uz dobar san i prehranu. Dnevna bilanca = oporavak − zamor.',
      'Primjer: glavni dan 3,5 %, tehnički 1,5 %, sekundarni 2,5 %. Tri treninga daju 7,5 % zamora uz 7 % oporavka.',
      'Wave load: prvi tjedan novog bloka, malo manja kilaža, RPE i broj serija (SQ 4 × 5 sa 150 → 3 × 5 sa 145 kg).',
      'Deload: zaseban tjedan kad zamor raste i izvedba pada kroz više treninga. Oko 85–95 % radne kilaže, znatno manje serija (4 × 5 sa 150 → 2 × 5 sa 135 kg).',
    ],
  },
  {
    no: '05', title: 'e1RM, RPE i back-off', page: 5, table: 'rpe',
    points: [
      'Top set = e1RM × udio iz RPE tablice. 5 @7 s e1RM-om 200 kg: 200 × 0,786 ≈ 157,5 kg.',
      'e1RM = kg ÷ udio iz tablice. Za 150 kg × 5 @8 dobiješ 150 ÷ 0,811 ≈ 185 kg. Stupac e1RM prikazuje procjenu iz unesene serije na 0,1 kg.',
      'Kod varijacije procjena vrijedi za tu varijaciju. Planirani RPE daje plansku procjenu.',
      'Varijacija računa iz e1RM-a natjecateljskog lifta × postotak varijacije (npr. bench s pauzom 3 s 95 %). Tako se računaju i njene ravne serije. Postotak mijenjaš po bloku: Postavke bloka › Postotci varijacija.',
      'Tablica ide od RPE 5 do 10 i do 7 ponavljanja. Izvan nje kilažu upisuješ ručno.',
      'Raspon umjesto jedne kilaže: upiši 140-150 u polje Kg ili odaberi Formula › Raspon kilaže (slider). Lifter vidi 140–150 kao sivu sjenu i upisuje stvarnu kilažu; back-off računa od nje.',
      'Fiksni pad: back-off = top set × 0,90.',
      'Prema zamoru: back-off = top set × K × 0,97ⁿ × 0,97ᵐ. K: SQ 0,90–0,94, BP 0,93–0,96, DL 0,85–0,92. Veći zamor, manji K.',
      'U planeru svaka back-off serija ima svoj n: prvi back-off K, drugi K × 0,97, treći K × 0,97². m su dodatna ponavljanja u odnosu na top set.',
      'Sve kilaže zaokruži na 2,5 kg.',
    ],
  },
  {
    no: '06', title: 'Progresija i korekcije', page: 6,
    points: [
      'Mijenjaj jednu stvar odjednom: manji pad back-offa (−12 → −10 → −8 %), teži prvi back-off, piramida ili promjena ponavljanja.',
      'Ako top set raste uz isti RPE, raste i back-off. Pad ne treba dodatno smanjivati.',
      'Top set RPE iznad cilja: olakšaj back-off i provjeri prvu seriju. Prva dobra, zadnja loša: spusti K ili ukloni zadnju seriju.',
      'Glavni dan stalno pada: olakšaj prethodni sporedni dan. Više liftova pada u nizu: provjeri oporavak i razmotri raniji deload.',
    ],
  },
  {
    no: '07', title: 'Pomoćne vježbe i varijacije', page: 7,
    points: [
      '1–4 pomoćne po treningu. Izbjegni težak triceps prije BP-a i zamor leđa prije DL-a.',
      'Metode: dvostruka progresija (3 × 8–12 @8), top set + back-off, završni AMRAP, rastuća težina, rest-pause, myo-reps, drop set.',
      'e1RM varijacije kao postotak natjecateljskog: čučanj s pauzom 92–94 %, uski bench 96–98 %, trap bar 105–110 %, RDL 75–85 % (cijela tablica u PDF-u).',
    ],
  },
  {
    no: '08', title: 'Priprema i taper', page: 8,
    points: [
      'Offseason testira jednu promjenu; priprema drži provjeren raspored i približava sekundarni dan natjecateljskom liftu.',
      '14 tjedana prije: kreni od zadnjeg uspješnog bloka. 8 tjedana prije: pomoćne do @8. Pred nastup singlovi iznad 90 % samo ako je izvedba pouzdana.',
      'Deload oko 1 tjedan, 85–95 % radnih kg. Taper zadnjih 1–2 tjedna, volumen −40–60 %.',
      'Zadnji teži singlovi okvirno 7–10 dana prije nastupa na težini otvaranja, nakon toga lagano i brzo.',
    ],
  },
]
