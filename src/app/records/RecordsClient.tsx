'use client'
import { useState, useMemo, useEffect } from 'react'
import type { CSSProperties } from 'react'
import Footer from '@/app/components/Footer'
import Navbar from '@/app/components/Navbar'
import PageHero from '@/app/components/site/PageHero'
import PageCta from '@/app/components/site/PageCta'
import { Num } from '@/components/ui/num'
import { Search, Trophy } from 'lucide-react'
import { useLanguage } from '@/context/LanguageContext'
import '@/app/site.css'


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

// Izvor: službeni registar HPLS-a (hpls-powerlifting.hr/rekordi, klasični powerlifting),
// stanje 2026-12-08. Četvrti argument je savez kad rekord nije postavljen na HPLS natjecanju.
const R = (w: number, l: string, d: string, fed = 'HPLS'): RecordEntry => ({ weight: w, lifter: l, date: d, fed })

// ── MEN ──────────────────────────────────────────────────────────────────────
const MEN_RECORDS: Records = {
  '53': {
    Kadeti: {
      squat:    R(98, 'Leon Hadeljan', '2021-12-18'),
      bench:    R(57.5, 'Leon Hadeljan', '2021-12-18'),
      deadlift: R(118, 'Leon Hadeljan', '2021-12-18'),
      total:    R(273.5, 'Leon Hadeljan', '2021-12-18'),
    },
    Juniori: {
      squat:    R(98, 'Leon Hadeljan', '2021-12-18'),
      bench:    R(57.5, 'Leon Hadeljan', '2021-12-18'),
      deadlift: R(118, 'Leon Hadeljan', '2021-12-18'),
      total:    R(273.5, 'Leon Hadeljan', '2021-12-18'),
    },
    Open: {
      squat:    null,
      bench:    null,
      deadlift: null,
      total:    null,
    },
  },
  '59': {
    Kadeti: {
      squat:    R(132.5, 'Josip Buzov Matuzović', '2023-10-10'),
      bench:    R(80, 'Hrvoj Fras', '2017-12-09'),
      deadlift: R(174, 'Jakov Sirovica', '2024-12-20'),
      total:    R(380, 'Hrvoj Fras', '2017-12-09'),
    },
    Juniori: {
      squat:    R(147.5, 'Josip Kovač', '2021-09-18'),
      bench:    R(100, 'Josip Kovač', '2021-09-18'),
      deadlift: R(174, 'Jakov Sirovica', '2024-12-20'),
      total:    R(417.5, 'Josip Kovač', '2021-09-18'),
    },
    Open: {
      squat:    R(147.5, 'Josip Kovač', '2021-09-18'),
      bench:    R(100, 'Josip Kovač', '2021-09-18'),
      deadlift: R(174, 'Jakov Sirovica', '2024-12-20'),
      total:    R(417.5, 'Josip Kovač', '2021-09-18'),
    },
  },
  '66': {
    Kadeti: {
      squat:    R(180.5, 'Andrija Potrebica', '2021-12-18'),
      bench:    R(112.5, 'Dorian Bencal Perčić', '2026-11-08'),
      deadlift: R(220, 'Leon Rogina', '2017-06-24'),
      total:    R(480.5, 'Andrija Potrebica', '2021-12-18'),
    },
    Juniori: {
      squat:    R(202.5, 'Luka Babić', '2024-10-09'),
      bench:    R(112.5, 'Dorian Bencal Perčić', '2026-11-08'),
      deadlift: R(220.5, 'Eugen Čaušević', '2025-05-30'),
      total:    R(522.5, 'Luka Babić', '2024-10-09'),
    },
    Open: {
      squat:    R(202.5, 'Luka Babić', '2024-10-09'),
      bench:    R(115, 'Miljenko Peček', '2017-06-24'),
      deadlift: R(220.5, 'Eugen Čaušević', '2025-05-30'),
      total:    R(522.5, 'Luka Babić', '2024-10-09'),
    },
  },
  '74': {
    Kadeti: {
      squat:    R(231, 'Teo Kalogjera', '2021-12-18'),
      bench:    R(190, 'Teo Kalogjera', '2021-12-18'),
      deadlift: R(260, 'Andrija Železnjak', '2024-12-20'),
      total:    R(676, 'Teo Kalogjera', '2021-12-18'),
    },
    Juniori: {
      squat:    R(231, 'Teo Kalogjera', '2021-12-18'),
      bench:    R(190, 'Teo Kalogjera', '2021-12-18'),
      deadlift: R(263, 'Alen Kurtović', '2022-12-18'),
      total:    R(676, 'Teo Kalogjera', '2021-12-18'),
    },
    Open: {
      squat:    R(231, 'Teo Kalogjera', '2021-12-18'),
      bench:    R(190, 'Teo Kalogjera', '2021-12-18'),
      deadlift: R(275, 'Alen Kurtović', '2023-12-10'),
      total:    R(676, 'Teo Kalogjera', '2021-12-18'),
    },
    'Master I': {
      squat:    R(212.5, 'Goran Karamarković', '2019-12-14'),
      bench:    R(162.5, 'Goran Karamarković', '2019-12-14'),
      deadlift: R(225, 'Goran Karamarković', '2019-12-14'),
      total:    R(600, 'Goran Karamarković', '2019-12-14'),
    },
    'Master II': {
      squat:    R(100, 'Milivoj Lokas', '2026-11-08'),
      bench:    R(75, 'Milivoj Lokas', '2026-11-08'),
      deadlift: R(125, 'Milivoj Lokas', '2026-11-08'),
      total:    R(300, 'Milivoj Lokas', '2026-11-08'),
    },
    'Master III': {
      squat:    R(100, 'Milivoj Lokas', '2026-11-08'),
      bench:    R(75, 'Milivoj Lokas', '2026-11-08'),
      deadlift: R(125, 'Milivoj Lokas', '2026-11-08'),
      total:    R(300, 'Milivoj Lokas', '2026-11-08'),
    },
  },
  '83': {
    Kadeti: {
      squat:    R(235.5, 'Luka Benšić', '2024-12-20'),
      bench:    R(145, 'Juraj Kostelić', '2026-06-05'),
      deadlift: R(290, 'Luka Benšić', '2024-10-06'),
      total:    R(655, 'Luka Benšić', '2024-10-06'),
    },
    Juniori: {
      squat:    R(247.5, 'Luka Benšić', '2026-11-07'),
      bench:    R(190, 'Teo Kalogjera', '2022-03-12'),
      deadlift: R(315.5, 'Luka Benšić', '2026-11-07'),
      total:    R(710.5, 'Luka Benšić', '2026-11-07'),
    },
    Open: {
      squat:    R(263, 'William Vičević', '2026-06-05'),
      bench:    R(190, 'Teo Kalogjera', '2022-03-12'),
      deadlift: R(315.5, 'Luka Benšić', '2026-11-07'),
      total:    R(735, 'Walter Smajlović', '2025-03-18', 'EPF'),
    },
    'Master I': {
      squat:    R(193, 'Mate Maleš', '2025-09-06'),
      bench:    R(137.5, 'Siniša Knežević', '2015-01-24'),
      deadlift: R(253.5, 'Mate Maleš', '2025-09-06'),
      total:    R(576.5, 'Mate Maleš', '2025-09-06'),
    },
    'Master II': {
      squat:    R(125.5, 'Goran Bokun', '2026-06-05'),
      bench:    R(78, 'Goran Bokun', '2026-06-05'),
      deadlift: R(153, 'Goran Bokun', '2026-06-05'),
      total:    R(356.5, 'Goran Bokun', '2026-06-05'),
    },
  },
  '93': {
    Kadeti: {
      squat:    R(275.5, 'Dorian Mutak', '2025-12-18'),
      bench:    R(179, 'Dorian Mutak', '2025-12-18'),
      deadlift: R(282.5, 'Dorian Mutak', '2025-12-01'),
      total:    R(735, 'Dorian Mutak', '2025-12-01'),
    },
    Juniori: {
      squat:    R(280, 'Dorian Mutak', '2026-06-05'),
      bench:    R(188, 'Leon Piskač', '2025-12-18'),
      deadlift: R(312.5, 'Gabriel Višek', '2025-12-18'),
      total:    R(745.5, 'Leon Piskač', '2025-12-18'),
    },
    Open: {
      squat:    R(303, 'Leonardo Blažeković', '2026-11-08'),
      bench:    R(193, 'Walter Smajlović', '2026-06-05'),
      deadlift: R(328, 'Leonardo Blažeković', '2026-11-08'),
      total:    R(803.5, 'Leonardo Blažeković', '2026-11-08'),
    },
    'Master I': {
      squat:    R(211.5, 'Nikola Dajković', '2024-09-28'),
      bench:    R(150.5, 'Nikola Dajković', '2021-09-18'),
      deadlift: R(264, 'Mate Maleš', '2026-03-07'),
      total:    R(615.5, 'Emir Hadžić', '2024-09-28'),
    },
    'Master II': {
      squat:    R(145, 'Ivan Ovčar', '2022-05-28'),
      bench:    R(133, 'Žarko Novak', '2025-12-18'),
      deadlift: R(195, 'Ivan Ovčar', '2022-05-28'),
      total:    R(460, 'Ivan Ovčar', '2022-05-28'),
    },
    'Master III': {
      squat:    R(140, 'Vlaho Zlošilo', '2026-03-07'),
      bench:    R(133, 'Žarko Novak', '2025-12-18'),
      deadlift: R(175.5, 'Vlaho Zlošilo', '2026-03-07'),
      total:    R(400.5, 'Vlaho Zlošilo', '2026-03-07'),
    },
  },
  '105': {
    Kadeti: {
      squat:    R(265, 'Dorian Mutak', '2025-05-30'),
      bench:    R(175, 'Dorian Mutak', '2025-05-30'),
      deadlift: R(280, 'Dorian Mutak', '2025-05-30'),
      total:    R(720, 'Dorian Mutak', '2025-05-30'),
    },
    Juniori: {
      squat:    R(290.5, 'Bepo Pedisić', '2020-09-05'),
      bench:    R(200, 'Oliver Ozvačić', '2025-12-18'),
      deadlift: R(330, 'Karlo Mikešić', '2023-10-16'),
      total:    R(800, 'Karlo Mikešić', '2023-10-16'),
    },
    Open: {
      squat:    R(315, 'Karlo Mikešić', '2025-03-18', 'EPF'),
      bench:    R(203, 'Gordan Klasić', '2026-11-08'),
      deadlift: R(340, 'Karlo Mikešić', '2024-03-15'),
      total:    R(840, 'Karlo Mikešić', '2026-03-15'),
    },
    'Master I': {
      squat:    R(230, 'Goran Šimić', '2025-02-16'),
      bench:    R(197.5, 'Goran Šimić', '2025-02-16'),
      deadlift: R(255, 'Goran Šimić', '2025-02-16'),
      total:    R(682.5, 'Goran Šimić', '2025-02-16'),
    },
    'Master II': {
      squat:    R(217.5, 'Nikola Dajković', '2025-02-09'),
      bench:    R(140, 'Nikola Dajković', '2025-02-09'),
      deadlift: R(228, 'Nikola Dajković', '2025-05-30'),
      total:    R(567.5, 'Nikola Dajković', '2025-02-09'),
    },
  },
  '120': {
    Kadeti: {
      squat:    R(267.5, 'Luka Grežina', '2023-12-09'),
      bench:    R(147.5, 'Andrija Juginović', '2025-12-02'),
      deadlift: R(290.5, 'Luka Grežina', '2023-12-09'),
      total:    R(683, 'Luka Grežina', '2023-12-09'),
    },
    Juniori: {
      squat:    R(292.5, 'Luka Grežina', '2024-10-13'),
      bench:    R(186, 'Nikola Nikolić', '2022-03-13'),
      deadlift: R(332.5, 'Luka Šimundić Ljubičić', '2023-10-17'),
      total:    R(767.5, 'Luka Hrgarek', '2026-11-08'),
    },
    Open: {
      squat:    R(312, 'Miro Novaković', '2026-11-08'),
      bench:    R(207.5, 'Goran Šimić', '2026-11-08'),
      deadlift: R(339.5, 'Karlo Mikešić', '2025-05-30'),
      total:    R(842, 'Miro Novaković', '2026-11-08'),
    },
    'Master I': {
      squat:    R(312, 'Miro Novaković', '2026-11-08'),
      bench:    R(207.5, 'Goran Šimić', '2026-11-08'),
      deadlift: R(337.5, 'Miro Novaković', '2025-05-30'),
      total:    R(842, 'Miro Novaković', '2026-11-08'),
    },
    'Master II': {
      squat:    R(225.5, 'Dejan Rodiger', '2026-06-05'),
      bench:    R(140.5, 'Dejan Rodiger', '2025-12-18'),
      deadlift: R(237.5, 'Dejan Rodiger', '2026-11-08'),
      total:    R(592.5, 'Dejan Rodiger', '2026-11-08'),
    },
  },
  '120+': {
    Kadeti: {
      squat:    R(245.5, 'Marin Štambuk', '2018-12-15'),
      bench:    R(150.5, 'Andrija Juginović', '2025-05-30'),
      deadlift: R(260.5, 'Andrija Juginović', '2025-12-18'),
      total:    R(620.5, 'Andrija Juginović', '2025-05-30'),
    },
    Juniori: {
      squat:    R(287.5, 'Ilija Petrović', '2022-12-17'),
      bench:    R(200, 'Ilija Petrović', '2022-12-17'),
      deadlift: R(325, 'Ilija Petrović', '2022-12-17'),
      total:    R(812.5, 'Ilija Petrović', '2022-12-17'),
    },
    Open: {
      squat:    R(325.5, 'Josip Mihaljević', '2026-06-05'),
      bench:    R(218, 'Jakov Tenžera', '2026-11-08'),
      deadlift: R(325.5, 'Ilija Petrović', '2023-06-03'),
      total:    R(830, 'Ilija Petrović', '2024-06-01'),
    },
    'Master I': {
      squat:    R(275, 'Robert Blešć', '2024-12-20'),
      bench:    R(140, 'Robert Blešć', '2023-09-02'),
      deadlift: R(262.5, 'Robert Blešć', '2023-09-02'),
      total:    R(672.5, 'Robert Blešć', '2023-09-02'),
    },
  },
}

// ── WOMEN ─────────────────────────────────────────────────────────────────────
const WOMEN_RECORDS: Records = {
  '43': {
    Kadeti: {
      squat:    null,
      bench:    null,
      deadlift: null,
      total:    null,
    },
    Juniori: {
      squat:    null,
      bench:    null,
      deadlift: null,
      total:    null,
    },
    Open: {
      squat:    null,
      bench:    null,
      deadlift: null,
      total:    null,
    },
  },
  '47': {
    Juniori: {
      squat:    R(82.5, 'Sara Hegediš', '2018-03-10'),
      bench:    R(52.5, 'Tara Petrović', '2026-11-07'),
      deadlift: R(120, 'Sara Hegediš', '2018-03-10'),
      total:    R(240, 'Sara Hegediš', '2018-03-10'),
    },
    Open: {
      squat:    R(98, 'Ira Tasić', '2024-12-20'),
      bench:    R(52.5, 'Tara Petrović', '2026-11-07'),
      deadlift: R(140, 'Ira Tasić', '2024-09-29'),
      total:    R(276, 'Ira Tasić', '2024-12-20'),
    },
  },
  '52': {
    Kadeti: {
      squat:    R(102.5, 'Anamarija Mamić', '2024-09-29'),
      bench:    R(65, 'Anamarija Mamić', '2024-12-20'),
      deadlift: R(128, 'Tara Petrović', '2024-05-31'),
      total:    R(290, 'Anamarija Mamić', '2024-12-20'),
    },
    Juniori: {
      squat:    R(122.5, 'Tatjana Vugrinec', '2023-10-14'),
      bench:    R(65, 'Anamarija Mamić', '2024-12-20'),
      deadlift: R(147.5, 'Tatjana Vugrinec', '2023-10-14'),
      total:    R(330, 'Tatjana Vugrinec', '2023-10-14'),
    },
    Open: {
      squat:    R(131, 'Lorena Jauševac', '2026-06-05'),
      bench:    R(69, 'Lorena Stunja', '2026-11-07'),
      deadlift: R(147.5, 'Tatjana Vugrinec', '2023-10-14'),
      total:    R(330, 'Tatjana Vugrinec', '2023-10-14'),
    },
    'Master I': {
      squat:    R(120, 'Ivana Žonja', '2024-02-15'),
      bench:    R(58, 'Ivana Žonja', '2026-03-07'),
      deadlift: R(130.5, 'Ivana Žonja', '2026-03-07'),
      total:    R(307.5, 'Ivana Žonja', '2024-02-15'),
    },
  },
  '57': {
    Kadeti: {
      squat:    R(132.5, 'Lara Žic', '2024-12-20'),
      bench:    R(80, 'Anamarija Mamić', '2025-05-30'),
      deadlift: R(152.5, 'Anamarija Mamić', '2026-06-05'),
      total:    R(362.5, 'Anamarija Mamić', '2026-06-05'),
    },
    Juniori: {
      squat:    R(140, 'Antonela Mahnet', '2025-05-30'),
      bench:    R(88, 'Melisa Matulin', '2025-05-30'),
      deadlift: R(155, 'Dora Toša', '2026-06-05'),
      total:    R(367.5, 'Antonela Mahnet', '2025-05-30'),
    },
    Open: {
      squat:    R(158.5, 'Teuta Jakupović', '2026-06-05'),
      bench:    R(91.5, 'Teuta Jakupović', '2026-06-05'),
      deadlift: R(180.5, 'Teuta Jakupović', '2026-06-05'),
      total:    R(430.5, 'Teuta Jakupović', '2026-06-05'),
    },
    'Master I': {
      squat:    R(120, 'Ivana Žonja', '2024-12-20'),
      bench:    R(55, 'Aleksandra Stjepanović', '2026-03-07'),
      deadlift: R(137, 'Ivana Žonja', '2024-12-20'),
      total:    R(311, 'Ivana Žonja', '2024-12-20'),
    },
    'Master II': {
      squat:    R(65, 'Višnja Škevin', '2019-03-09'),
      bench:    R(50, 'Višnja Škevin', '2019-03-09'),
      deadlift: R(110, 'Višnja Škevin', '2019-03-09'),
      total:    R(225, 'Višnja Škevin', '2019-03-09'),
    },
  },
  '63': {
    Kadeti: {
      squat:    R(119.5, 'Anamarija Mamić', '2025-12-18'),
      bench:    R(76, 'Anamarija Mamić', '2025-12-18'),
      deadlift: R(144, 'Anamarija Mamić', '2025-12-18'),
      total:    R(339.5, 'Anamarija Mamić', '2025-12-18'),
    },
    Juniori: {
      squat:    R(155, 'Marčelina Filipović', '2026-06-05'),
      bench:    R(100, 'Melisa Matulin', '2026-11-07'),
      deadlift: R(162.5, 'Iva Jurić', '2024-03-14'),
      total:    R(400, 'Melisa Matulin', '2026-11-07'),
    },
    Open: {
      squat:    R(155.5, 'Karla Baličevac', '2026-11-07'),
      bench:    R(100, 'Melisa Matulin', '2026-11-07'),
      deadlift: R(190, 'Lea Žunić', '2026-06-13'),
      total:    R(425, 'Lea Žunić', '2026-11-07'),
    },
    'Master I': {
      squat:    R(135, 'Sandra Srdoč', '2026-11-07'),
      bench:    R(65, 'Sandra Srdoč', '2026-11-07'),
      deadlift: R(152, 'Mirna Raspor Doričić', '2026-03-07'),
      total:    R(347.5, 'Sandra Srdoč', '2026-11-07'),
    },
    'Master II': {
      squat:    R(114, 'Renata Gecan Milek', '2025-05-30'),
      bench:    R(53.5, 'Renata Gecan Milek', '2025-05-30'),
      deadlift: R(145.5, 'Renata Gecan Milek', '2024-05-31'),
      total:    R(302.5, 'Renata Gecan Milek', '2025-05-30'),
    },
  },
  '69': {
    Kadeti: {
      squat:    R(132.5, 'Marčelina Filipović', '2023-12-09'),
      bench:    R(77.5, 'Ana Jozinović', '2023-12-09'),
      deadlift: R(155, 'Nikolina Kalaica', '2024-05-31'),
      total:    R(330, 'Nikolina Kalaica', '2024-05-31'),
    },
    Juniori: {
      squat:    R(157.5, 'Marčelina Filipović', '2026-03-07'),
      bench:    R(95.5, 'Ana Jozinović', '2026-03-07'),
      deadlift: R(180, 'Karla Baličevac', '2025-12-06'),
      total:    R(410.5, 'Ana Jozinović', '2026-03-07'),
    },
    Open: {
      squat:    R(165, 'Matea Bumba', '2025-06-08'),
      bench:    R(95.5, 'Ana Jozinović', '2026-03-07'),
      deadlift: R(200, 'Matea Bumba', '2025-03-08'),
      total:    R(455, 'Matea Bumba', '2025-12-18'),
    },
    'Master I': {
      squat:    R(142.5, 'Branimira Novšak', '2026-03-07'),
      bench:    R(77.5, 'Nataša Despinić', '2026-11-07'),
      deadlift: R(165, 'Nataša Despinić', '2026-11-07'),
      total:    R(370, 'Nataša Despinić', '2026-11-07'),
    },
    'Master II': {
      squat:    R(127.5, 'Nataša Despinić', '2026-11-07'),
      bench:    R(77.5, 'Nataša Despinić', '2026-11-07'),
      deadlift: R(165, 'Nataša Despinić', '2026-11-07'),
      total:    R(370, 'Nataša Despinić', '2026-11-07'),
    },
    'Master III': {
      squat:    R(67.5, 'Zdenka Štimac', '2023-02-25'),
      bench:    R(35, 'Zdenka Štimac', '2020-09-06'),
      deadlift: R(106, 'Zdenka Štimac', '2023-02-25'),
      total:    R(206, 'Zdenka Štimac', '2023-02-25'),
    },
  },
  '76': {
    Kadeti: {
      squat:    R(163, 'Tea Tereza Jelinić', '2026-03-07'),
      bench:    R(72.5, 'Tea Tereza Jelinić', '2026-06-05'),
      deadlift: R(175, 'Tea Tereza Jelinić', '2026-03-07'),
      total:    R(408, 'Tea Tereza Jelinić', '2026-03-07'),
    },
    Juniori: {
      squat:    R(163, 'Tea Tereza Jelinić', '2026-03-07'),
      bench:    R(100, 'Ana Jozinović', '2025-12-18'),
      deadlift: R(183.5, 'Hana Vresk', '2024-12-20'),
      total:    R(420, 'Maria Magdalena Goričanec', '2025-05-30'),
    },
    Open: {
      squat:    R(171, 'Matea Bumba', '2026-11-07'),
      bench:    R(115, 'Kristina Horvat', '2021-10-01'),
      deadlift: R(201, 'Matea Bumba', '2026-11-07'),
      total:    R(480, 'Kristina Horvat', '2021-10-01'),
    },
    'Master I': {
      squat:    R(135, 'Branimira Novšak', '2024-12-20'),
      bench:    R(75, 'Nataša Despinić', '2026-03-07'),
      deadlift: R(162.5, 'Nataša Despinić', '2026-03-07'),
      total:    R(365, 'Nataša Despinić', '2026-03-07'),
    },
    'Master II': {
      squat:    R(127.5, 'Nataša Despinić', '2026-03-07'),
      bench:    R(75, 'Nataša Despinić', '2026-03-07'),
      deadlift: R(162.5, 'Nataša Despinić', '2026-03-07'),
      total:    R(365, 'Nataša Despinić', '2026-03-07'),
    },
    'Master III': {
      squat:    R(50, 'Duška Šišul Crnčević', '2024-12-20'),
      bench:    R(40, 'Duška Šišul Crnčević', '2024-12-20'),
      deadlift: R(80, 'Duška Šišul Crnčević', '2024-12-20'),
      total:    R(170, 'Duška Šišul Crnčević', '2024-12-20'),
    },
  },
  '84': {
    Kadeti: {
      squat:    R(135, 'Iva Grahovac', '2023-12-09'),
      bench:    R(65, 'Sara Lukić', '2024-12-20'),
      deadlift: R(157.5, 'Iva Grahovac', '2023-12-09'),
      total:    R(352.5, 'Iva Grahovac', '2023-12-09'),
    },
    Juniori: {
      squat:    R(192.5, 'Tara Baće', '2025-12-06'),
      bench:    R(105, 'Tara Baće', '2025-12-06'),
      deadlift: R(201, 'Tara Baće', '2025-12-18'),
      total:    R(497.5, 'Tara Baće', '2025-12-06'),
    },
    Open: {
      squat:    R(203, 'Tara Baće', '2026-11-07'),
      bench:    R(112.5, 'Marinela Fras', '2022-12-17'),
      deadlift: R(213, 'Tara Baće', '2026-06-05'),
      total:    R(516, 'Tara Baće', '2026-06-05'),
    },
    'Master I': {
      squat:    R(140, 'Branimira Novšak', '2025-05-30'),
      bench:    R(65.5, 'Ana Maslov', '2026-06-05'),
      deadlift: R(151, 'Ana Maslov', '2026-06-05'),
      total:    R(355, 'Branimira Novšak', '2025-05-30'),
    },
    'Master II': {
      squat:    R(107, 'Maja Ileš', '2021-09-19'),
      bench:    R(63, 'Maja Ileš', '2021-09-19'),
      deadlift: R(135, 'Maja Ileš', '2021-12-19'),
      total:    R(302.5, 'Maja Ileš', '2021-09-19'),
    },
  },
  '84+': {
    Kadeti: {
      squat:    R(150, 'Magdalena Farina', '2024-09-29'),
      bench:    R(65, 'Valentina Velić', '2023-12-09'),
      deadlift: R(165, 'Magdalena Farina', '2023-10-12'),
      total:    R(375, 'Magdalena Farina', '2024-09-29'),
    },
    Juniori: {
      squat:    R(150, 'Magdalena Farina', '2024-09-29'),
      bench:    R(67.5, 'Lucija Valinčić', '2023-12-09'),
      deadlift: R(165, 'Magdalena Farina', '2023-10-12'),
      total:    R(375, 'Magdalena Farina', '2024-09-29'),
    },
    Open: {
      squat:    R(170.5, 'Jelena Ivančić', '2025-05-30'),
      bench:    R(90, 'Julia Ivy McCullough Matijević', '2026-11-07'),
      deadlift: R(181.5, 'Martina Marjanović', '2026-11-07'),
      total:    R(427.5, 'Jelena Ivančić', '2025-05-30'),
    },
    'Master I': {
      squat:    R(125, 'Andrea Milanko', '2025-12-18'),
      bench:    R(80, 'Maja Ileš', '2025-05-30'),
      deadlift: R(161.5, 'Andrea Milanko', '2025-12-18'),
      total:    R(351.5, 'Andrea Milanko', '2025-12-18'),
    },
    'Master II': {
      squat:    R(110, 'Maja Ileš', '2026-02-08'),
      bench:    R(80, 'Maja Ileš', '2025-05-30'),
      deadlift: R(130, 'Maja Ileš', '2025-05-30'),
      total:    R(317.5, 'Maja Ileš', '2026-02-08'),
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

export default function RecordsClient({ clubMembers }: { clubMembers: string[] }) {
  const { t } = useLanguage()
  const [gender, setGender]       = useState<'men' | 'women'>('men')
  const [ageFilter, setAgeFilter] = useState<AgeCategory | 'all'>('Open')
  const [search, setSearch]       = useState('')
  const [liftFilter, setLiftFilter] = useState<'all' | keyof CategoryRecords>('all')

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
      <main>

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

      </main>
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
        .rc-lab { font-size: 0.5rem; font-weight: 800; letter-spacing: 0.24em; color: var(--s-mute); margin-bottom: 4px; }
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
