'use client'
import { useState, useMemo, useEffect } from 'react'
import type { CSSProperties } from 'react'
import Footer from '@/app/components/Footer'
import Navbar from '@/app/components/Navbar'
import PageHero from '@/app/components/site/PageHero'
import PageCta from '@/app/components/site/PageCta'
import { Num } from '@/components/ui/num'
import { Search, Trophy } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useLanguage } from '@/context/LanguageContext'
import '@/app/site.css'

const supabase = createClient()

type RecordEntry = {
  lifter: string
  weight: number
  date: string
  fed: string
}

type CategoryRecords = {
  squat:    RecordEntry | null
  bench:    RecordEntry | null
  deadlift: RecordEntry | null
  total:    RecordEntry | null
}

type AgeCategory = 'Kadeti' | 'Juniori' | 'Open' | 'Master I' | 'Master II' | 'Master III' | 'Master IV'

type Records = {
  [weightClass: string]: {
    [age in AgeCategory]?: CategoryRecords
  }
}

// ── MEN ──────────────────────────────────────────────────────────────────────
const MEN_RECORDS: Records = {
  '53': {
    Kadeti:   { squat: { lifter: 'Leon Hadeljan', weight: 98,    date: '2021-12-18', fed: 'HPLS' }, bench: { lifter: 'Leon Hadeljan', weight: 57.5, date: '2021-12-18', fed: 'HPLS' }, deadlift: { lifter: 'Leon Hadeljan', weight: 118,   date: '2021-12-18', fed: 'HPLS' }, total: { lifter: 'Leon Hadeljan', weight: 273.5, date: '2021-12-18', fed: 'HPLS' } },
    Juniori:  { squat: { lifter: 'Leon Hadeljan', weight: 98,    date: '2021-12-18', fed: 'HPLS' }, bench: { lifter: 'Leon Hadeljan', weight: 57.5, date: '2021-12-18', fed: 'HPLS' }, deadlift: { lifter: 'Leon Hadeljan', weight: 118,   date: '2021-12-18', fed: 'HPLS' }, total: { lifter: 'Leon Hadeljan', weight: 273.5, date: '2021-12-18', fed: 'HPLS' } },
    Open:     { squat: null, bench: null, deadlift: null, total: null },
  },
  '59': {
    Kadeti:   { squat: { lifter: 'Josip Buzov Matuzović', weight: 132.5, date: '2023-10-10', fed: 'HPLS' }, bench: { lifter: 'Hrvoj Fras',  weight: 80,    date: '2017-12-09', fed: 'HPLS' }, deadlift: { lifter: 'Jakov Sirovica', weight: 174,   date: '2024-12-20', fed: 'HPLS' }, total: { lifter: 'Hrvoj Fras',  weight: 380,   date: '2017-12-09', fed: 'HPLS' } },
    Juniori:  { squat: { lifter: 'Josip Kovač',           weight: 147.5, date: '2021-09-18', fed: 'HPLS' }, bench: { lifter: 'Josip Kovač', weight: 100,   date: '2021-09-18', fed: 'HPLS' }, deadlift: { lifter: 'Jakov Sirovica', weight: 174,   date: '2024-12-20', fed: 'HPLS' }, total: { lifter: 'Josip Kovač',  weight: 417.5, date: '2021-09-18', fed: 'HPLS' } },
    Open:     { squat: { lifter: 'Josip Kovač',           weight: 147.5, date: '2021-09-18', fed: 'HPLS' }, bench: { lifter: 'Josip Kovač', weight: 100,   date: '2021-09-18', fed: 'HPLS' }, deadlift: { lifter: 'Jakov Sirovica', weight: 174,   date: '2024-12-20', fed: 'HPLS' }, total: { lifter: 'Josip Kovač',  weight: 417.5, date: '2021-09-18', fed: 'HPLS' } },
  },
  '66': {
    Kadeti:   { squat: { lifter: 'Andrija Potrebica', weight: 180.5, date: '2021-12-18', fed: 'HPLS' }, bench: { lifter: 'Leon Rogina',       weight: 111,   date: '2017-06-24', fed: 'HPLS' }, deadlift: { lifter: 'Leon Rogina',      weight: 220,   date: '2017-06-24', fed: 'HPLS' }, total: { lifter: 'Andrija Potrebica', weight: 480.5, date: '2021-12-18', fed: 'HPLS' } },
    Juniori:  { squat: { lifter: 'Luka Babić',        weight: 202.5, date: '2024-10-09', fed: 'HPLS' }, bench: { lifter: 'Leon Rogina',       weight: 111,   date: '2017-06-24', fed: 'HPLS' }, deadlift: { lifter: 'Eugen Čaušević',   weight: 220.5, date: '2025-05-30', fed: 'HPLS' }, total: { lifter: 'Luka Babić',        weight: 522.5, date: '2024-10-09', fed: 'HPLS' } },
    Open:     { squat: { lifter: 'Luka Babić',        weight: 202.5, date: '2024-10-09', fed: 'HPLS' }, bench: { lifter: 'Miljenko Peček',    weight: 115,   date: '2017-06-24', fed: 'HPLS' }, deadlift: { lifter: 'Eugen Čaušević',   weight: 220.5, date: '2025-05-30', fed: 'HPLS' }, total: { lifter: 'Luka Babić',        weight: 522.5, date: '2024-10-09', fed: 'HPLS' } },
  },
  '74': {
    Kadeti:   { squat: { lifter: 'Teo Kalogjera', weight: 231,   date: '2021-12-18', fed: 'HPLS' }, bench: { lifter: 'Teo Kalogjera',        weight: 190,   date: '2021-12-18', fed: 'HPLS' }, deadlift: { lifter: 'Andrija Železnjak', weight: 260,   date: '2024-12-20', fed: 'HPLS' }, total: { lifter: 'Teo Kalogjera',          weight: 676,   date: '2021-12-18', fed: 'HPLS' } },
    Juniori:  { squat: { lifter: 'Teo Kalogjera', weight: 231,   date: '2021-12-18', fed: 'HPLS' }, bench: { lifter: 'Teo Kalogjera',        weight: 190,   date: '2021-12-18', fed: 'HPLS' }, deadlift: { lifter: 'Alen Kurtović',     weight: 263,   date: '2022-12-18', fed: 'HPLS' }, total: { lifter: 'Teo Kalogjera',          weight: 676,   date: '2021-12-18', fed: 'HPLS' } },
    Open:     { squat: { lifter: 'Teo Kalogjera', weight: 231,   date: '2021-12-18', fed: 'HPLS' }, bench: { lifter: 'Teo Kalogjera',        weight: 190,   date: '2021-12-18', fed: 'HPLS' }, deadlift: { lifter: 'Alen Kurtović',     weight: 275,   date: '2023-12-10', fed: 'HPLS' }, total: { lifter: 'Teo Kalogjera',          weight: 676,   date: '2021-12-18', fed: 'HPLS' } },
    'Master I': { squat: { lifter: 'Goran Karamarković', weight: 212.5, date: '2019-12-14', fed: 'HPLS' }, bench: { lifter: 'Goran Karamarković', weight: 162.5, date: '2019-12-14', fed: 'HPLS' }, deadlift: { lifter: 'Goran Karamarković', weight: 225, date: '2019-12-14', fed: 'HPLS' }, total: { lifter: 'Goran Karamarković', weight: 600, date: '2019-12-14', fed: 'HPLS' } },
  },
  '83': {
    Kadeti:   { squat: { lifter: 'Luka Benčić',      weight: 235.5, date: '2024-12-20', fed: 'HPLS' }, bench: { lifter: 'Juraj Kostelić',  weight: 143.5, date: '2025-05-30', fed: 'HPLS' }, deadlift: { lifter: 'Luka Benčić',      weight: 290,   date: '2024-10-06', fed: 'HPLS' }, total: { lifter: 'Luka Benčić',      weight: 655,   date: '2024-10-06', fed: 'HPLS' } },
    Juniori:  { squat: { lifter: 'Gabriel Frišćić', weight: 246,   date: '2025-05-30', fed: 'HPLS' }, bench: { lifter: 'Teo Kalogjera',   weight: 190,   date: '2022-03-12', fed: 'HPLS' }, deadlift: { lifter: 'Luka Benčić',      weight: 305.5, date: '2025-05-30', fed: 'HPLS' }, total: { lifter: 'Luka Keček',       weight: 702.5, date: '2025-12-18', fed: 'HPLS' } },
    Open:     { squat: { lifter: 'Walter Smajlović', weight: 262.5, date: '2025-03-18', fed: 'EPF'  }, bench: { lifter: 'Teo Kalogjera',   weight: 190,   date: '2022-03-12', fed: 'HPLS' }, deadlift: { lifter: 'Luka Benčić',      weight: 305.5, date: '2025-05-30', fed: 'HPLS' }, total: { lifter: 'Walter Smajlović', weight: 735,   date: '2025-03-18', fed: 'EPF'  } },
    'Master I': { squat: { lifter: 'Siniša Knežević', weight: 193,  date: '2025-09-06', fed: 'HPLS' }, bench: { lifter: 'Siniša Knežević', weight: 137.5, date: '2015-01-24', fed: 'HPLS' }, deadlift: { lifter: 'Mate Maleš',       weight: 253.5, date: '2025-09-06', fed: 'HPLS' }, total: { lifter: 'Mate Maleš',       weight: 576.5, date: '2025-09-06', fed: 'HPLS' } },
    'Master II': { squat: { lifter: 'Vjekoslav Babić', weight: 80.5, date: '2025-12-18', fed: 'HPLS' }, bench: { lifter: 'Vjekoslav Babić', weight: 55.5, date: '2025-12-18', fed: 'HPLS' }, deadlift: { lifter: 'Vjekoslav Babić', weight: 115.5, date: '2025-12-18', fed: 'HPLS' }, total: { lifter: 'Vjekoslav Babić', weight: 251.5, date: '2025-12-18', fed: 'HPLS' } },
  },
  '93': {
    Kadeti:   { squat: { lifter: 'Dorian Mutak',       weight: 275.5, date: '2025-12-18', fed: 'HPLS' }, bench: { lifter: 'Dorian Mutak',   weight: 179,   date: '2025-12-18', fed: 'HPLS' }, deadlift: { lifter: 'Dorian Mutak',       weight: 282.5, date: '2025-12-01', fed: 'HPLS' }, total: { lifter: 'Dorian Mutak',       weight: 735,   date: '2025-12-01', fed: 'HPLS' } },
    Juniori:  { squat: { lifter: 'Dorian Mutak',       weight: 275.5, date: '2025-12-18', fed: 'HPLS' }, bench: { lifter: 'Leon Piškač',    weight: 188,   date: '2025-12-18', fed: 'HPLS' }, deadlift: { lifter: 'Gabriel Višek',      weight: 312.5, date: '2025-12-18', fed: 'HPLS' }, total: { lifter: 'Leon Piškač',       weight: 745.5, date: '2025-12-18', fed: 'HPLS' } },
    Open:     { squat: { lifter: 'Leonardo Blažeković', weight: 290,  date: '2025-05-30', fed: 'HPLS' }, bench: { lifter: 'Leon Piškač',    weight: 188,   date: '2025-12-18', fed: 'HPLS' }, deadlift: { lifter: 'Leonardo Blažeković', weight: 325, date: '2025-05-30', fed: 'HPLS' }, total: { lifter: 'Leonardo Blažeković', weight: 782.5, date: '2025-05-30', fed: 'HPLS' } },
    'Master I': { squat: { lifter: 'Nikola Dajković', weight: 211.5, date: '2024-09-28', fed: 'HPLS' }, bench: { lifter: 'Nikola Dajković', weight: 150.5, date: '2021-09-18', fed: 'HPLS' }, deadlift: { lifter: 'Mate Maleš',       weight: 263,   date: '2025-03-08', fed: 'HPLS' }, total: { lifter: 'Emir Hadžić',        weight: 615.5, date: '2024-09-28', fed: 'HPLS' } },
    'Master II': { squat: { lifter: 'Ivan Ovčar',     weight: 145,   date: '2022-05-28', fed: 'HPLS' }, bench: { lifter: 'Žarko Novak',    weight: 133,   date: '2025-12-18', fed: 'HPLS' }, deadlift: { lifter: 'Ivan Ovčar',        weight: 195,   date: '2022-05-28', fed: 'HPLS' }, total: { lifter: 'Ivan Ovčar',         weight: 460,   date: '2022-05-28', fed: 'HPLS' } },
    'Master III': { squat: { lifter: 'Vlaho Zlošilo', weight: 137.5, date: '2025-12-18', fed: 'HPLS' }, bench: { lifter: 'Žarko Novak',    weight: 133,   date: '2025-12-18', fed: 'HPLS' }, deadlift: { lifter: 'Vlaho Zlošilo',      weight: 172.5, date: '2025-12-18', fed: 'HPLS' }, total: { lifter: 'Vlaho Zlošilo',      weight: 400,   date: '2025-12-18', fed: 'HPLS' } },
  },
  '105': {
    Kadeti:   { squat: { lifter: 'Dorian Mutak',   weight: 265,   date: '2025-05-30', fed: 'HPLS' }, bench: { lifter: 'Dorian Mutak',   weight: 175,   date: '2025-05-30', fed: 'HPLS' }, deadlift: { lifter: 'Dorian Mutak',   weight: 280,   date: '2025-05-30', fed: 'HPLS' }, total: { lifter: 'Dorian Mutak',   weight: 720,   date: '2025-05-30', fed: 'HPLS' } },
    Juniori:  { squat: { lifter: 'Bepo Pedišić',   weight: 290.5, date: '2020-09-05', fed: 'HPLS' }, bench: { lifter: 'Oliver Ozvaćić',  weight: 200,   date: '2025-12-18', fed: 'HPLS' }, deadlift: { lifter: 'Karlo Mikešić',  weight: 330,   date: '2023-10-16', fed: 'HPLS' }, total: { lifter: 'Karlo Mikešić',  weight: 800,   date: '2023-10-16', fed: 'HPLS' } },
    Open:     { squat: { lifter: 'Karlo Mikešić',  weight: 315,   date: '2025-03-18', fed: 'EPF'  }, bench: { lifter: 'Gordan Klasić',   weight: 202.5, date: '2025-03-18', fed: 'EPF'  }, deadlift: { lifter: 'Karlo Mikešić',  weight: 340,   date: '2024-03-15', fed: 'HPLS' }, total: { lifter: 'Karlo Mikešić',  weight: 835,   date: '2024-03-15', fed: 'HPLS' } },
    'Master I': { squat: { lifter: 'Goran Šimić',  weight: 230,   date: '2025-02-16', fed: 'HPLS' }, bench: { lifter: 'Goran Šimić',    weight: 197.5, date: '2025-02-16', fed: 'HPLS' }, deadlift: { lifter: 'Goran Šimić',    weight: 255,   date: '2025-02-16', fed: 'HPLS' }, total: { lifter: 'Goran Šimić',    weight: 682.5, date: '2025-02-16', fed: 'HPLS' } },
    'Master II': { squat: { lifter: 'Nikola Dajković', weight: 217.5, date: '2025-02-09', fed: 'HPLS' }, bench: { lifter: 'Nikola Dajković', weight: 140, date: '2025-02-09', fed: 'HPLS' }, deadlift: { lifter: 'Nikola Dajković', weight: 228, date: '2025-05-30', fed: 'HPLS' }, total: { lifter: 'Nikola Dajković', weight: 567.5, date: '2025-02-09', fed: 'HPLS' } },
  },
  '120': {
    Kadeti:   { squat: { lifter: 'Luka Grežina',         weight: 267.5, date: '2023-12-09', fed: 'HPLS' }, bench: { lifter: 'Andrija Juginović',      weight: 147.5, date: '2025-12-02', fed: 'HPLS' }, deadlift: { lifter: 'Luka Grežina',         weight: 290.5, date: '2023-12-09', fed: 'HPLS' }, total: { lifter: 'Luka Grežina',         weight: 683,   date: '2023-12-09', fed: 'HPLS' } },
    Juniori:  { squat: { lifter: 'Luka Grežina',         weight: 292.5, date: '2024-10-13', fed: 'HPLS' }, bench: { lifter: 'Nikola Nikolić',         weight: 186,   date: '2022-03-13', fed: 'HPLS' }, deadlift: { lifter: 'Luka Šimundić Ljubičić', weight: 332.5, date: '2023-10-17', fed: 'HPLS' }, total: { lifter: 'Luka Udiljak',         weight: 747,   date: '2017-06-24', fed: 'HPLS' } },
    Open:     { squat: { lifter: 'Karlo Mikešić',        weight: 310.5, date: '2025-05-30', fed: 'HPLS' }, bench: { lifter: 'Miro Novaković',         weight: 200,   date: '2025-02-16', fed: 'HPLS' }, deadlift: { lifter: 'Karlo Mikešić',        weight: 339.5, date: '2025-05-20', fed: 'HPLS' }, total: { lifter: 'Karlo Mikešić',        weight: 837.5, date: '2025-05-30', fed: 'HPLS' } },
    'Master I': { squat: { lifter: 'Miro Novaković',     weight: 300,   date: '2025-05-30', fed: 'HPLS' }, bench: { lifter: 'Miro Novaković',         weight: 200,   date: '2025-02-16', fed: 'HPLS' }, deadlift: { lifter: 'Miro Novaković',       weight: 337.5, date: '2025-05-30', fed: 'HPLS' }, total: { lifter: 'Miro Novaković',       weight: 827.5, date: '2025-05-30', fed: 'HPLS' } },
    'Master II': { squat: { lifter: 'Dejan Rodiger',     weight: 221,   date: '2025-12-18', fed: 'HPLS' }, bench: { lifter: 'Dejan Rodiger',          weight: 140.5, date: '2025-12-18', fed: 'HPLS' }, deadlift: { lifter: 'Dejan Rodiger',        weight: 230.5, date: '2025-12-18', fed: 'HPLS' }, total: { lifter: 'Dejan Rodiger',        weight: 592,   date: '2025-12-18', fed: 'HPLS' } },
  },
  '120+': {
    Kadeti:   { squat: { lifter: 'Marin Štambuk',     weight: 245.5, date: '2018-12-15', fed: 'HPLS' }, bench: { lifter: 'Andrija Juginović', weight: 150.5, date: '2025-05-30', fed: 'HPLS' }, deadlift: { lifter: 'Andrija Juginović', weight: 260.5, date: '2025-12-18', fed: 'HPLS' }, total: { lifter: 'Andrija Juginović', weight: 620.5, date: '2025-05-30', fed: 'HPLS' } },
    Juniori:  { squat: { lifter: 'Ilija Petrovič',    weight: 287.5, date: '2022-12-17', fed: 'HPLS' }, bench: { lifter: 'Ilija Petrovič',    weight: 200,   date: '2022-12-17', fed: 'HPLS' }, deadlift: { lifter: 'Ilija Petrovič',    weight: 325,   date: '2022-12-17', fed: 'HPLS' }, total: { lifter: 'Ilija Petrovič',    weight: 812.5, date: '2022-12-17', fed: 'HPLS' } },
    Open:     { squat: { lifter: 'Ilija Petrovič',    weight: 325,   date: '2024-06-01', fed: 'HPLS' }, bench: { lifter: 'Jakov Tenšera',     weight: 206,   date: '2025-12-18', fed: 'HPLS' }, deadlift: { lifter: 'Ilija Petrovič',    weight: 325.5, date: '2023-06-03', fed: 'HPLS' }, total: { lifter: 'Ilija Petrovič',    weight: 830,   date: '2024-06-01', fed: 'HPLS' } },
    'Master I': { squat: { lifter: 'Robert Blešč',   weight: 275,   date: '2024-12-20', fed: 'HPLS' }, bench: { lifter: 'Robert Blešč',      weight: 140,   date: '2023-09-02', fed: 'HPLS' }, deadlift: { lifter: 'Robert Blešč',      weight: 262.5, date: '2023-09-02', fed: 'HPLS' }, total: { lifter: 'Robert Blešč',      weight: 672.5, date: '2023-09-02', fed: 'HPLS' } },
  },
}

// ── WOMEN ─────────────────────────────────────────────────────────────────────
const W = (w: number, l: string, d: string): RecordEntry => ({ weight: w, lifter: l, date: d, fed: 'HPLS' })
const WOMEN_RECORDS: Records = {
  '43': {
    Kadeti: { squat: null, bench: null, deadlift: null, total: null },
    Juniori: { squat: null, bench: null, deadlift: null, total: null },
    Open:    { squat: null, bench: null, deadlift: null, total: null },
  },
  '47': {
    Juniori: {
      squat:    W(82.5,  'Sara Hegedis',  '2018-03-10'),
      bench:    W(40.0,  'Sara Hegedis',  '2017-06-24'),
      deadlift: W(120.0, 'Sara Hegedis',  '2018-03-10'),
      total:    W(240.0, 'Sara Hegedis',  '2018-03-10'),
    },
    Open: {
      squat:    W(98.0,  'Ira Tasić', '2024-12-20'),
      bench:    W(45.5,  'Ira Tasić', '2024-12-20'),
      deadlift: W(140.0, 'Ira Tasić', '2024-09-29'),
      total:    W(276.0, 'Ira Tasić', '2024-12-20'),
    },
  },
  '52': {
    Kadeti: {
      squat:    W(102.5, 'Anamarija Mamić',  '2024-09-29'),
      bench:    W(65.0,  'Anamarija Mamić',  '2024-12-20'),
      deadlift: W(128.0, 'Tara Petrović',    '2024-05-31'),
      total:    W(290.0, 'Anamarija Mamić',  '2024-12-20'),
    },
    Juniori: {
      squat:    W(122.5, 'Tatjana Vugrinec', '2023-10-14'),
      bench:    W(65.0,  'Anamarija Mamić',  '2024-12-20'),
      deadlift: W(147.5, 'Tatjana Vugrinec', '2023-10-14'),
      total:    W(330.0, 'Tatjana Vugrinec', '2023-10-14'),
    },
    Open: {
      squat:    W(122.5, 'Tatjana Vugrinec', '2023-10-14'),
      bench:    W(65.0,  'Anamarija Mamić',  '2024-12-20'),
      deadlift: W(147.5, 'Tatjana Vugrinec', '2023-10-14'),
      total:    W(330.0, 'Tatjana Vugrinec', '2023-10-14'),
    },
    'Master I': {
      squat:    W(120.0, 'Ivana Žonja', '2024-02-15'),
      bench:    W(57.5,  'Ivana Žonja', '2024-02-15'),
      deadlift: W(130.0, 'Ivana Žonja', '2023-03-04'),
      total:    W(307.5, 'Ivana Žonja', '2024-02-15'),
    },
  },
  '57': {
    Kadeti: {
      squat:    W(132.5, 'Lara Žic',          '2024-12-20'),
      bench:    W(80.0,  'Anamarija Mamić',   '2025-05-30'),
      deadlift: W(147.5, 'Hana Županović',    '2024-10-05'),
      total:    W(352.5, 'Anamarija Mamić',   '2025-05-30'),
    },
    Juniori: {
      squat:    W(140.0, 'Antonela Mahnet', '2025-05-30'),
      bench:    W(88.0,  'Melisa Matulin',  '2025-05-30'),
      deadlift: W(153.5, 'Lea Žunić',       '2022-12-17'),
      total:    W(367.5, 'Antonela Mahnet', '2025-05-30'),
    },
    Open: {
      squat:    W(157.5, 'Teuta Jakupović', '2025-03-18'),
      bench:    W(90.0,  'Teuta Jakupović', '2025-12-18'),
      deadlift: W(175.0, 'Teuta Jakupović', '2025-12-18'),
      total:    W(420.0, 'Teuta Jakupović', '2025-12-18'),
    },
    'Master I': {
      squat:    W(120.0, 'Ivana Žonja', '2024-12-20'),
      bench:    W(54.0,  'Ivana Žonja', '2024-12-20'),
      deadlift: W(137.0, 'Ivana Žonja', '2024-12-20'),
      total:    W(311.0, 'Ivana Žonja', '2024-12-20'),
    },
    'Master II': {
      squat:    W(65.0,  'Višnja Škevin', '2019-03-09'),
      bench:    W(50.0,  'Višnja Škevin', '2019-03-09'),
      deadlift: W(110.0, 'Višnja Škevin', '2019-03-09'),
      total:    W(225.0, 'Višnja Škevin', '2019-03-09'),
    },
  },
  '63': {
    Kadeti: {
      squat:    W(119.5, 'Anamarija Mamić', '2025-12-18'),
      bench:    W(76.0,  'Anamarija Mamić', '2025-12-18'),
      deadlift: W(144.0, 'Anamarija Mamić', '2025-12-18'),
      total:    W(339.5, 'Anamarija Mamić', '2025-12-18'),
    },
    Juniori: {
      squat:    W(147.5, 'Marčelina Filipović', '2024-12-20'),
      bench:    W(95.5,  'Melisa Matulin',      '2025-12-18'),
      deadlift: W(162.5, 'Iva Jurić',           '2024-03-14'),
      total:    W(380.5, 'Melisa Matulin',      '2025-12-18'),
    },
    Open: {
      squat:    W(151.5, 'Teuta Jakupović', '2025-09-06'),
      bench:    W(95.5,  'Melisa Matulin',  '2025-12-18'),
      deadlift: W(182.5, 'Lea Žunić',       '2025-06-08'),
      total:    W(412.5, 'Teuta Jakupović', '2025-09-06'),
    },
    'Master I': {
      squat:    W(120.0, 'Ivana Žonja',          '2021-09-19'),
      bench:    W(61.0,  'Ivana Valković Antić', '2019-12-15'),
      deadlift: W(150.0, 'Mirna Raspor Doričić', '2025-05-30'),
      total:    W(325.0, 'Mirna Raspor Doričić', '2025-05-30'),
    },
    'Master II': {
      squat:    W(114.0, 'Renata Gecan Milek', '2025-05-30'),
      bench:    W(53.5,  'Renata Gecan Milek', '2025-05-30'),
      deadlift: W(145.5, 'Renata Gecan Milek', '2024-05-31'),
      total:    W(302.5, 'Renata Gecan Milek', '2025-05-30'),
    },
  },
  '69': {
    Kadeti: {
      squat:    W(132.5, 'Marčelina Filipović', '2023-12-09'),
      bench:    W(77.5,  'Ana Jozinović',       '2023-12-09'),
      deadlift: W(155.0, 'Nikolina Kalaica',    '2024-05-31'),
      total:    W(330.0, 'Nikolina Kalaica',    '2024-05-31'),
    },
    Juniori: {
      squat:    W(157.0, 'Laura Vulić',      '2024-12-20'),
      bench:    W(90.0,  'Ana Jozinović',    '2024-10-12'),
      deadlift: W(180.0, 'Karla Baličevac', '2025-12-06'),
      total:    W(410.0, 'Karla Baličevac', '2025-12-06'),
    },
    Open: {
      squat:    W(165.0, 'Matea Bumba', '2025-06-08'),
      bench:    W(95.0,  'Matea Bumba', '2025-12-18'),
      deadlift: W(200.0, 'Matea Bumba', '2025-03-18'),
      total:    W(455.0, 'Matea Bumba', '2025-12-18'),
    },
    'Master I': {
      squat:    W(135.0, 'Branimira Novšak', '2025-12-18'),
      bench:    W(70.0,  'Branimira Novšak', '2025-12-18'),
      deadlift: W(150.0, 'Branimira Novšak', '2025-12-18'),
      total:    W(355.0, 'Branimira Novšak', '2025-12-18'),
    },
    'Master II': {
      squat:    W(97.5,  'Ivančica Koren', '2025-12-18'),
      bench:    W(60.0,  'Ivančica Koren', '2025-12-18'),
      deadlift: W(130.0, 'Ivančica Koren', '2025-12-18'),
      total:    W(287.5, 'Ivančica Koren', '2025-12-18'),
    },
    'Master III': {
      squat:    W(67.5,  'Zdenka Štimac', '2023-02-25'),
      bench:    W(35.0,  'Zdenka Štimac', '2020-09-06'),
      deadlift: W(106.0, 'Zdenka Štimac', '2023-02-25'),
      total:    W(206.0, 'Zdenka Štimac', '2023-02-25'),
    },
  },
  '76': {
    Kadeti: {
      squat:    W(160.0, 'Tea Tereza Jelinić', '2025-12-18'),
      bench:    W(70.0,  'Tea Tereza Jelinić', '2025-12-18'),
      deadlift: W(172.5, 'Tea Tereza Jelinić', '2025-12-18'),
      total:    W(402.5, 'Tea Tereza Jelinić', '2025-12-18'),
    },
    Juniori: {
      squat:    W(162.5, 'Maria Magdalena Goričanec', '2025-05-30'),
      bench:    W(100.0, 'Ana Jozinović',             '2025-12-18'),
      deadlift: W(183.5, 'Hana Vresk',                '2024-12-20'),
      total:    W(420.0, 'Maria Magdalena Goričanec', '2025-05-30'),
    },
    Open: {
      squat:    W(170.0, 'Kristina Horvat', '2021-10-01'),
      bench:    W(115.0, 'Kristina Horvat', '2021-10-01'),
      deadlift: W(196.0, 'Kristina Horvat', '2021-12-19'),
      total:    W(480.0, 'Kristina Horvat', '2021-10-01'),
    },
    'Master I': {
      squat:    W(135.0, 'Branimira Novšak', '2024-12-20'),
      bench:    W(72.5,  'Nataša Despinić',  '2025-12-18'),
      deadlift: W(150.0, 'Nataša Despinić',  '2025-12-18'),
      total:    W(343.0, 'Branimira Novšak', '2024-12-20'),
    },
    'Master II': {
      squat:    W(85.0,  'Isabell Meničanin', '2023-02-25'),
      bench:    W(50.0,  'Snježana Vencler',  '2014-03-01'),
      deadlift: W(117.5, 'Isabell Meničanin', '2023-02-25'),
      total:    W(250.0, 'Isabell Meničanin', '2023-02-25'),
    },
    'Master III': {
      squat:    W(50.0,  'Duška Šišul Crnčević', '2024-12-20'),
      bench:    W(40.0,  'Duška Šišul Crnčević', '2024-12-20'),
      deadlift: W(80.0,  'Duška Šišul Crnčević', '2024-12-20'),
      total:    W(170.0, 'Duška Šišul Crnčević', '2024-12-20'),
    },
  },
  '84': {
    Kadeti: {
      squat:    W(135.0, 'Iva Grahovac', '2023-12-09'),
      bench:    W(65.0,  'Sara Lukić',   '2024-12-20'),
      deadlift: W(157.5, 'Iva Grahovac', '2023-12-09'),
      total:    W(352.5, 'Iva Grahovac', '2023-12-09'),
    },
    Juniori: {
      squat:    W(192.5, 'Tara Bače', '2025-12-06'),
      bench:    W(105.0, 'Tara Bače', '2025-12-06'),
      deadlift: W(201.0, 'Tara Bače', '2025-12-18'),
      total:    W(497.5, 'Tara Bače', '2025-12-06'),
    },
    Open: {
      squat:    W(192.5, 'Tara Bače',      '2025-12-06'),
      bench:    W(112.5, 'Marinela Fras',  '2022-12-17'),
      deadlift: W(201.0, 'Tara Bače',      '2025-12-18'),
      total:    W(497.5, 'Tara Bače',      '2025-12-06'),
    },
    'Master I': {
      squat:    W(140.0, 'Branimira Novšak', '2025-05-30'),
      bench:    W(65.0,  'Branimira Novšak', '2025-05-30'),
      deadlift: W(150.0, 'Branimira Novšak', '2025-05-30'),
      total:    W(355.0, 'Branimira Novšak', '2025-05-30'),
    },
    'Master II': {
      squat:    W(107.0, 'Maja Ileš', '2021-09-19'),
      bench:    W(63.0,  'Maja Ileš', '2021-09-19'),
      deadlift: W(135.0, 'Maja Ileš', '2021-12-19'),
      total:    W(302.5, 'Maja Ileš', '2021-09-19'),
    },
  },
  '84+': {
    Kadeti: {
      squat:    W(150.0, 'Magdalena Farina',  '2024-09-29'),
      bench:    W(65.0,  'Valentina Velić',   '2023-12-09'),
      deadlift: W(165.0, 'Magdalena Farina',  '2023-10-12'),
      total:    W(375.0, 'Magdalena Farina',  '2024-09-29'),
    },
    Juniori: {
      squat:    W(150.0, 'Magdalena Farina', '2024-09-29'),
      bench:    W(67.5,  'Lucija Valinčić',  '2023-12-09'),
      deadlift: W(165.0, 'Magdalena Farina', '2023-10-12'),
      total:    W(375.0, 'Magdalena Farina', '2024-09-29'),
    },
    Open: {
      squat:    W(170.5, 'Jelena Ivančić', '2025-05-30'),
      bench:    W(86.5,  'Jelena Ivančić', '2025-05-30'),
      deadlift: W(170.5, 'Jelena Ivančić', '2025-05-30'),
      total:    W(427.5, 'Jelena Ivančić', '2025-05-30'),
    },
    'Master I': {
      squat:    W(125.0, 'Andrea Milanko', '2025-12-18'),
      bench:    W(80.0,  'Maja Ileš',      '2025-05-30'),
      deadlift: W(161.5, 'Andrea Milanko', '2025-12-18'),
      total:    W(351.5, 'Andrea Milanko', '2025-12-18'),
    },
    'Master II': {
      squat:    W(105.0, 'Maja Ileš', '2023-12-09'),
      bench:    W(80.0,  'Maja Ileš', '2025-05-30'),
      deadlift: W(130.0, 'Maja Ileš', '2025-05-30'),
      total:    W(310.0, 'Maja Ileš', '2025-05-30'),
    },
  },
}

const MEN_CLASSES   = ['53','59','66','74','83','93','105','120','120+']
const WOMEN_CLASSES = ['43','47','52','57','63','69','76','84','84+']
const ALL_AGE_CATS: AgeCategory[] = ['Kadeti','Juniori','Open','Master I','Master II','Master III','Master IV']
const LIFTS: { key: keyof CategoryRecords; label: string }[] = [
  { key: 'squat',    label: 'SQUAT'      },
  { key: 'bench',    label: 'BENCH PRESS' },
  { key: 'deadlift', label: 'DEADLIFT'   },
  { key: 'total',    label: 'TOTAL'      },
]

function isClubMember(name: string, members: string[]) {
  return members.some(m => name.toLowerCase().includes(m.toLowerCase()) || m.toLowerCase().includes(name.toLowerCase()))
}

function RecordCell({ entry, label, highlight, clubMembers }: { entry: RecordEntry | null; label: string; highlight: boolean; clubMembers: string[] }) {
  if (!entry) {
    return <div className="rc-cell rc-cell--empty"><span className="rc-lab">{label}</span><span className="rc-dash">—</span></div>
  }
  const isClub = isClubMember(entry.lifter, clubMembers)
  return (
    <div className={'rc-cell' + (isClub ? ' is-club' : '') + (highlight ? ' is-hit' : '')}>
      <span className="rc-lab">{label}</span>
      <span className="rc-kg">{entry.weight}<small>kg</small></span>
      <span className="rc-who">
        {entry.lifter}
        {isClub && <span className="rc-badge">LWL UP</span>}
      </span>
      <span className="rc-meta">{new Date(entry.date).toLocaleDateString('hr-HR', { day: 'numeric', month: 'short', year: 'numeric' })} · {entry.fed}</span>
    </div>
  )
}

export default function RecordsPage() {
  const { t } = useLanguage()
  const [gender, setGender]       = useState<'men' | 'women'>('men')
  const [ageFilter, setAgeFilter] = useState<AgeCategory | 'all'>('Open')
  const [search, setSearch]       = useState('')
  const [liftFilter, setLiftFilter] = useState<'all' | keyof CategoryRecords>('all')
  const [clubMembers, setClubMembers] = useState<string[]>([])

  useEffect(() => {
    supabase.from('lwlup_members').select('name').eq('is_active', true)
      .then(({ data }) => { if (data) setClubMembers(data.map((r: any) => r.name)) })
  }, [])

  const records = gender === 'men' ? MEN_RECORDS : WOMEN_RECORDS
  const classes = gender === 'men' ? MEN_CLASSES : WOMEN_CLASSES
  const highlight = search.trim().length > 0
  const visibleLifts = liftFilter === 'all' ? LIFTS : LIFTS.filter(l => l.key === liftFilter)

  // Which age categories are available for current gender
  const availableAgeCats = useMemo(() => {
    const set = new Set<AgeCategory>()
    classes.forEach(cls => {
      Object.keys(records[cls] || {}).forEach(age => set.add(age as AgeCategory))
    })
    return ALL_AGE_CATS.filter(a => set.has(a))
  }, [gender, classes, records])

  // Rows to show: if ageFilter=all show all available, else just that one
  const agesToShow = ageFilter === 'all' ? availableAgeCats : (availableAgeCats.includes(ageFilter as AgeCategory) ? [ageFilter as AgeCategory] : availableAgeCats)

  const matchingClasses = useMemo(() => {
    if (!search.trim()) return classes
    const q = search.trim().toLowerCase()
    return classes.filter(cls =>
      agesToShow.some(age => {
        const cat = records[cls]?.[age]
        return cat && LIFTS.some(l => cat[l.key]?.lifter.toLowerCase().includes(q))
      })
    )
  }, [search, classes, records, agesToShow])

  // brojke za zaglavlje: svi državni rekordi i oni koje drže članovi kluba
  const kpi = useMemo(() => {
    let total = 0, club = 0
    for (const set of [MEN_RECORDS, WOMEN_RECORDS]) {
      for (const cls of Object.values(set)) for (const cat of Object.values(cls)) {
        if (!cat) continue
        for (const l of LIFTS) { const e = cat[l.key]; if (e) { total++; if (clubMembers.length && isClubMember(e.lifter, clubMembers)) club++ } }
      }
    }
    return { total, club }
  }, [clubMembers])

  const q = search.trim().toLowerCase()

  return (
    <div className="s-page">
      <Navbar variant="solid" />

      <PageHero eyebrow={t('rec.eyebrow')} title={t('rec.title1')} dim={t('rec.title2')}
        aside={
          <div className="s-kpis">
            <div className="s-kpi s-kpi--accent"><b>{clubMembers.length ? <Num value={kpi.club} /> : '—'}</b><span>{t('rec.kpi.club')}</span></div>
            <div className="s-kpi"><b><Num value={kpi.total} /></b><span>{t('rec.kpi.total')}</span></div>
          </div>
        } />

      {/* KONTROLE (ljepljive ispod navigacije) */}
      <div className="rc-bar">
        <div className="s-wrap rc-bar-in">
          <div className="rc-seg" role="group" aria-label="Spol">
            {(['men', 'women'] as const).map(g => (
              <button key={g} type="button" aria-pressed={gender === g} onClick={() => { setGender(g); setAgeFilter('Open') }}>
                {g === 'men' ? t('rec.men') : t('rec.women')}
              </button>
            ))}
          </div>
          <div className="s-chips rc-chips" role="group" aria-label="Dob">
            <button type="button" className="s-chip" aria-pressed={ageFilter === 'all'} onClick={() => setAgeFilter('all')}>{t('rec.allAges')}</button>
            {availableAgeCats.map(age => (
              <button key={age} type="button" className="s-chip" aria-pressed={ageFilter === age} onClick={() => setAgeFilter(age)}>{age}</button>
            ))}
          </div>
          <div className="rc-row2">
            <div className="s-chips rc-chips" role="group" aria-label="Disciplina">
              <button type="button" className="s-chip" aria-pressed={liftFilter === 'all'} onClick={() => setLiftFilter('all')}>{t('rec.all')}</button>
              {LIFTS.map(l => (
                <button key={l.key} type="button" className="s-chip" aria-pressed={liftFilter === l.key} onClick={() => setLiftFilter(l.key)}>{l.label}</button>
              ))}
            </div>
            <label className="rc-search">
              <Search size={15} aria-hidden />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder={t('rec.search')} aria-label={t('rec.search')} />
            </label>
          </div>
        </div>
      </div>

      {/* TABLICE PO TEŽINSKIM KATEGORIJAMA */}
      <section className="s-section s-section--tight rc-list">
        <div className="s-wrap">
          {matchingClasses.length === 0 ? (
            <div className="s-empty rc-empty">
              <Trophy size={32} style={{ opacity: 0.25, display: 'block', margin: '0 auto 14px' }} />
              {t('rec.noResults')} „{search}“
            </div>
          ) : matchingClasses.map((cls, i) => {
            const clsData = records[cls]
            if (!clsData) return null
            return (
              <div key={gender + cls} className="rc-class" style={{ '--d': `${Math.min(i, 7) * 60}ms` } as CSSProperties}>
                <div className="rc-class-h">
                  <span className="rc-class-n">{cls}<small>KG</small></span>
                  <i />
                </div>
                <div className="rc-rows">
                  {agesToShow.map(age => {
                    const cat = clsData[age]
                    if (!cat) return null
                    const hasAny = LIFTS.some(l => cat[l.key] !== null)
                    return (
                      <div key={age} className="rc-age">
                        <div className="rc-age-l">{age}</div>
                        {!hasAny ? (
                          <div className="rc-none">{t('rec.noRecords')}</div>
                        ) : (
                          <div className="rc-cells" style={{ '--n': visibleLifts.length } as CSSProperties}>
                            {visibleLifts.map(l => {
                              const entry = cat[l.key]
                              const hit = !!q && !!entry && entry.lifter.toLowerCase().includes(q)
                              return <RecordCell key={l.key} entry={entry} label={l.label} highlight={hit} clubMembers={clubMembers} />
                            })}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <PageCta title={t('team.cta.title1') + ' ' + t('team.cta.title2')} sub={t('team.cta.desc')}
        primary={{ href: '/survey', label: t('team.cta.btn') }} secondary={{ href: '/team', label: t('nav.team') }} />

      <Footer />

      <style>{`
        .rc-bar { position: sticky; top: var(--s-nav); z-index: 40; background: rgba(10,10,10,0.94); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border-bottom: 1px solid var(--s-line); padding: 14px var(--s-pad-x); }
        .rc-bar-in { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; }
        .rc-seg { display: inline-flex; border: 1px solid var(--s-line-2); }
        .rc-seg button { height: 38px; padding: 0 18px; background: transparent; border: none; color: var(--s-dim); font: inherit; font-size: 0.64rem; font-weight: 800; letter-spacing: 0.2em; cursor: pointer; transition: background 0.2s, color 0.2s; }
        .rc-seg button[aria-pressed="true"] { background: #fff; color: #000; }
        .rc-seg button[aria-pressed="true"]:hover { background: var(--s-accent); color: #fff; }
        .rc-chips { gap: 6px; }
        .rc-chips .s-chip { height: 34px; padding: 0 12px; font-size: 0.6rem; letter-spacing: 0.14em; }
        .rc-row2 { display: flex; flex-wrap: wrap; gap: 10px 14px; align-items: center; flex: 1 1 100%; }
        .rc-search { display: flex; align-items: center; gap: 10px; height: 38px; padding: 0 14px; margin-left: auto; min-width: 240px; border: 1px solid var(--s-line-2); background: var(--s-card); color: var(--s-mute); transition: border-color 0.2s; }
        .rc-search:focus-within { border-color: #fff; color: #fff; }
        .rc-search input { flex: 1; min-width: 0; background: transparent; border: none; outline: none; color: #fff; font: inherit; font-size: 0.85rem; }
        .rc-search input::placeholder { color: var(--s-faint); }

        .rc-class { display: grid; grid-template-columns: 150px minmax(0, 1fr); gap: clamp(16px, 3vw, 40px); padding: clamp(28px, 4vh, 44px) 0; border-top: 1px solid var(--s-line); animation: rcIn 0.7s var(--s-ease) both; animation-delay: var(--d, 0ms); }
        .rc-class:first-child { border-top: none; padding-top: 0; }
        .rc-class-h { position: sticky; top: calc(var(--s-nav) + 140px); align-self: start; }
        .rc-class-h i { display: none; }
        .rc-class-n { font-family: var(--fd); font-weight: 700; font-size: clamp(2.8rem, 4.4vw, 4rem); line-height: 0.9; display: flex; align-items: baseline; gap: 6px; }
        .rc-class-n small { font-size: 0.24em; letter-spacing: 0.22em; color: var(--s-mute); font-family: var(--fm); font-weight: 800; }
        .rc-rows { display: flex; flex-direction: column; gap: 14px; }
        .rc-age { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 14px; align-items: stretch; }
        .rc-age-l { display: flex; align-items: center; font-size: 0.6rem; font-weight: 800; letter-spacing: 0.22em; text-transform: uppercase; color: var(--s-dim); border-left: 2px solid var(--s-accent); padding-left: 12px; }
        .rc-none { display: flex; align-items: center; padding: 18px; border: 1px dashed var(--s-line-2); font-size: 0.62rem; font-weight: 700; letter-spacing: 0.2em; color: var(--s-mute); }
        .rc-cells { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 1px; background: var(--s-line); border: 1px solid var(--s-line); }
        .rc-cell { position: relative; background: var(--s-card); padding: 14px 16px; display: flex; flex-direction: column; gap: 4px; min-width: 0; transition: background 0.2s; }
        .rc-cell:hover { background: var(--s-card-2); }
        .rc-lab { font-size: 0.5rem; font-weight: 800; letter-spacing: 0.24em; color: var(--s-faint); margin-bottom: 4px; }
        .rc-kg { font-family: var(--fd); font-weight: 700; font-size: 1.5rem; line-height: 1; font-variant-numeric: tabular-nums; }
        .rc-kg small { font-size: 0.46em; color: var(--s-mute); margin-left: 4px; font-family: var(--fm); font-weight: 600; }
        .rc-who { font-size: 0.78rem; font-weight: 600; color: rgba(255,255,255,0.86); display: flex; flex-wrap: wrap; align-items: center; gap: 6px; line-height: 1.35; }
        .rc-meta { font-size: 0.62rem; color: var(--s-mute); letter-spacing: 0.04em; }
        .rc-dash { color: var(--s-faint); font-family: var(--fd); font-size: 1.4rem; }
        .rc-badge { font-size: 0.48rem; font-weight: 800; letter-spacing: 0.18em; padding: 3px 6px; background: var(--s-accent); color: #fff; }
        .rc-cell.is-club { background: linear-gradient(180deg, rgba(155,92,255,0.12), rgba(155,92,255,0.03)), var(--s-card); }
        .rc-cell.is-club::before { content: ''; position: absolute; left: 0; top: 0; right: 0; height: 2px; background: var(--s-accent); }
        .rc-cell.is-hit { outline: 1px solid #fff; outline-offset: -1px; }
        .rc-cell.is-hit .rc-who { color: #fff; }
        .rc-empty { margin-top: 8px; }
        @keyframes rcIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: none; } }

        @media (max-width: 1000px) {
          .rc-class { grid-template-columns: minmax(0, 1fr); gap: 14px; }
          .rc-class-h { position: static; display: flex; align-items: center; gap: 16px; }
          .rc-class-h i { display: block; flex: 1; height: 1px; background: var(--s-line); }
          .rc-search { margin-left: 0; flex: 1 1 100%; }
        }
        @media (max-width: 640px) {
          .rc-bar { position: static; padding: 14px 20px; }
          .rc-age { grid-template-columns: minmax(0, 1fr); gap: 8px; }
          .rc-age-l { padding: 2px 0 2px 10px; }
          .rc-cells { grid-template-columns: repeat(min(var(--n), 2), minmax(0, 1fr)); }
          .rc-chips { flex-wrap: nowrap; overflow-x: auto; margin: 0 -20px; padding: 0 20px; scrollbar-width: none; }
          .rc-chips::-webkit-scrollbar { display: none; }
        }
        @media (prefers-reduced-motion: reduce) { .rc-class { animation: none; } }
      `}</style>
    </div>
  )
}
