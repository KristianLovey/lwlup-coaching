---
name: design
description: Design system and visual language for this project (one home-page language across public pages, admin OS and the lifter training panel). Use when styling anything - layout, colors, typography, cards, modals, charts, animations, responsive. Triggers - dizajn, design, stil, izgled, boje, tipografija, tema, dark mode, animacija, responsive.
---

# Design — vizualni jezik LWL UP-a

Cijeli projekt govori **jezikom naslovnice**: crna podloga, neutralne plohe, tanke linije, oštri rubovi, veliki Oswald,
numerirane oznake sekcija, ljubičasta samo kao signal. Admin je prešao na taj jezik slojem `admin-site.css`
(prosinac 2026.), trening panel kroz `training.css`.

Jezik je zajednički, ali **klase i tokeni su odvojeni po području** i ne miješaju se:

| Područje | Omotač | CSS | Klase / tokeni |
|---|---|---|---|
| Javne stranice (`/`, `/team`, `/records`, `/competitions`…) | — | `src/app/site.css` (+ CSS stranice) | `.s-*` / `--s-*` |
| Admin i trener (`/admin`, `/trainer`) | `.lwl-admin-os` | `admin-os.css` (baza) → `admin-site.css` (izgled naslovnice, učitava se nakon baze) | scopane pod `.lwl-admin-os` / `--bg`, `--surface-*`… |
| Lifterov trening panel (`/training`) | `.lwl-panel` > `.tp` | `src/app/training/training.css` | `.tp-*` (`.te-*` = trenerovi dodaci) / `--t-*`, `--tp-*` |

Editor treninga i meet card renderiraju se i u adminu; ondje su njihovi `--t-*` i `--tp-*` tokeni vezani na admin
tokene (`admin-os.css`, `admin-site.css`), pa prate admin i njegovu svijetlu temu.

## Zajednički jezik

- **Pozadina**: crna (`#0a0a0a`, trening `#08070a`), plohe neprozirne sive koje se jasno odvajaju od pozadine.
  Ljubičasto svjetlo i zrno postoje samo u `::before` ljuske (`.lwl-admin-os::before`, `.tp::before`) i gase se u
  `html[data-perf]`.
- **Linije**: bijela s prozirnošću, ~10 % obično, ~20 % jače (rub polja i gumba), ~38 % obrub sekundarnog gumba.
- **Tipografija**:
  - Oswald (`--fd`, `--font-display`) za naslove, imena i velike brojke, često VELIKIM SLOVIMA;
  - tekst: Inter na javnim stranicama (`--fm`), Archivo u panelima (`--fb`, `--font-body`; `.lwl-panel` i
    `.lwl-admin-os` preusmjeravaju `--fm` na Archivo);
  - brojke su tablične (`tabular-nums` je na korijenu panela).
- **Male oznake** (eyebrow, oznaka polja, KPI oznaka, zaglavlje tablice, gumb):
  - tekstni font, `font-weight: 800`, VELIKA SLOVA, 8.5–10.5px, `letter-spacing: 0.18–0.32em`, prigušena boja;
  - u adminu je `--font-mono` zapravo Archivo (ime je ostalo iz starog dizajna);
  - JetBrains Mono (`--font-jb`) je ostao samo na `.ui-confirm .ui-btn`, ne koristi ga za nove stvari.
- **Numerirane oznake sekcija** `01 | PREGLED`: broj bijel, okomita crtica, naziv prigušen. Klase su
  `.s-eyebrow .s-idx .s-sep` (javno), `.nav-section .ix` i `.topbar .eyebrow .ix .sep` (admin).
- **Oblik**:
  - oštri rubovi na javnim stranicama i u adminu; trening panel još ima 6px / 4px (`--t-r`, `--t-r-sm` iz `globals.css`);
  - radius uvijek kroz token, nikad broj u komponenti.
- **Mreže s linijama** umjesto zasebnih kartica s razmakom kad se prikazuje skupina brojki: omotač ima rub gore i
  lijevo, ćelije desno i dolje (KPI traka, popis blokova `.bp-list`).
- **Boje**:
  - ljubičasta `#9b5cff` (`--s-accent`, admin `--accent`, trening `--tp-vio`) = signal: aktivna stavka,
    "gdje si sada", danas, potez ispod naslova, ključni broj. Štedljivo.
  - crvena `#ef3535` = greška, brisanje, nepročitano (admin `--danger`; u treningu je to `--accent`!).
  - zelena `--t-ok` `#22c55e` = odrađeno (ploha `--t-done`).
  - zlatna `--bp-comp` `#fbbf24` = natjecanje na planu blokova.
  - boje blokova (`BLOCK_COLORS` u `admin-os-dashboard.tsx`: `#22c55e #6b8cff #f59e0b #a78bfa #ef4444 #14b8a6`)
    su podatkovne boje, ne ukras.
  - Bez novih višebojnih ljubičasto-plavih gradijenata i bez sjaja na pojedinim karticama. Jedini ljubičasti
    prijelazi su svjetlo ljuske, aktivna stavka izbornika i `--tp-raise-hi` ("gdje si sada").
- **Gumbi**: kvadratni, oznaka velikim slovima. Obrubljeni se na hover pune bijelim odozdo (`::before` +
  `scaleY`), glavni (bijeli) se pune ljubičastim. Klase su `.s-btn` (javno), `.btn-a` i `.btn-a.primary` (admin).
- **Pokret**:
  - ulazi `cubic-bezier(0.16,1,0.3,1)` (`--s-ease`, `--os-ease`, `--tp-ease`);
  - reveal na javnim stranicama traje ~0.7–1 s, u panelima kraće (ulaz sekcije 0.6 s, `os-sectionIn`);
  - trake se iscrtaju (`os-bar`, `scaleX`);
  - hover na kartici: `translateY(-3px)` + `--card-shadow-hi`;
  - uvijek poštuj `prefers-reduced-motion`. U panelima nema showpiece efekata.
- **Dojam**: snažno, sportski, ozbiljno, powerlifting klub. Ako izgleda kao generički SaaS (zaobljene kartice,
  pilule, sjene u boji), nije dobro.

## Javne stranice (`site.css`)

- Tokeni:
  - plohe `--s-bg`, `--s-bg-2`, `--s-card`, `--s-card-2/3`;
  - linije `--s-line`, `--s-line-2/3`;
  - tekst `--s-text`, `--s-dim`, `--s-mute`, `--s-faint`;
  - akcent `--s-accent`;
  - razmaci `--s-pad-x`, `--s-max`, `--s-sec-y`;
  - sjena `--s-card-shadow`.
- Hero naslovi `clamp(3rem, 8–10vw, 6–8rem)`, `line-height: 0.9`.
- Efekti: reveal-on-scroll (`useReveal`), zvjezdano nebo / `ParticleCanvas` u heroju, fotografije u grayscaleu koje se
  otkrivaju na hover.
- Najviše jedan animirani showpiece po stranici.
- `.section-eyebrow` (`globals.css`) je jedan stil oznake sekcije za sve javne stranice.

## Admin OS (`.lwl-admin-os`)

Sav CSS je scopan pod `.lwl-admin-os`, nikad globalni selektori.
- `admin-os.css` je baza: tokeni, klase, raspored.
- `admin-site.css` se učitava nakon baze i daje oblik, ritam i pokret naslovnice (`--t-r: 0`, neutralne sive plohe).
- Promjena izgleda postojeće klase ide u `admin-site.css`.
- Nova komponenta ide u svoj CSS (`training-calendar.css`, `planer/planer.css`, `athlete-editor.css`) ili u novu
  sekciju `admin-site.css`.

### Tokeni (tamna tema, nakon `admin-site.css`)

| Token | Vrijednost | Svrha |
|---|---|---|
| `--bg` | `#0a0a0a` | pozadina |
| `--surface-1/2/3/hi` | `#111 / #161616 / #1d1d1d / #262626` | plohe, polja, hover |
| `--card-bg` + `--card-shadow` (hover `--card-shadow-hi`) | `#131313` | kartica (`.os-panel`, `.card`) |
| `--well-bg` + `--well-shadow` | `#0d0d0d` | udubljenje u kartici (kalendar, mreža, statistike) |
| `--nav-bg` | `#0b0b0b` | lijevi izbornik i desni panel liftera |
| `--border` / `--border-strong` / `--line-3` | bijela 10 / 20 / 38 % | linije |
| `--text` / `--text-dim` / `--text-muted` / `--text-faint` | bijela 100 / 74 / 56 / 40 % | hijerarhija teksta |
| `--accent` / `--accent-soft` / `--accent-glow` | `#9b5cff` / 16 % / 45 % | signal |
| `--danger` / `--danger-soft` | `#ef3535` / 12 % | greška, brisanje |
| `--t-r`, `--t-r-sm` (→ `--radius-*`) | `0` | oštri rubovi |
| `--font-display` / `--font-body` / `--font-mono` | Oswald / Archivo / Archivo | tipografija |
| `--os-ease`, `--os-x` | `cubic-bezier(0.16,1,0.3,1)`, `clamp(20px,3vw,44px)` | pokret, vodoravni razmak sadržaja |

Svijetla tema (`.lwl-admin-os[data-theme="light"]` u `admin-os.css`) je specifičnija od `admin-site.css`.
- Redefinira samo boje; akcent je ondje crven (`#d92e26`).
- Nova boja treba vrijednost u obje teme.

### Obrasci (postojeće klase, koristi njih)

- **Ljuska** `.admin-shell`: izbornik 264px | sadržaj | panel liftera 312px.
  - Izbornik `.nav` ima znak i natpis (`.nav-brand`), profil na vrhu (`.nav-me`) i numerirane grupe (`.nav-section .ix`).
  - Aktivna stavka ima ljubičasti prijelaz i crticu od 2px lijevo.
  - Lifter se bira samo u desnom panelu (`.rail`), koji zrcali izbornik.
- **Zaglavlje sekcije** `.topbar`:
  - eyebrow `01 | SEKCIJA`;
  - veliki h1 (`clamp(32px,3.7vw,58px)`, drugi dio u `.dim`);
  - zvijezde iza naslova;
  - ljubičasti potez od 72px na donjoj crti, iscrta se pri promjeni sekcije.

  Gumbi u zaglavlju su `.ctrl`, kvadratni, 42px.
- **Kartica** `.card` + `.card-head` (mala oznaka `.t` + `.card-tools`); na dashboardu `DashCard`. Ne dodaji inline
  kartice sa `surface-1` + `border`.
- **KPI** `.kpi-strip` > `.kpi`:
  - jedna mreža s linijama;
  - raspored preko container queryja: 5 u redu, 3 + 2, pa 2 + 2 + 1;
  - broj u Oswaldu `clamp(36px,3.2vw,48px)` s malom jedinicom.
- **Zaglavlje liftera** `.ath-hero`: kvadratni avatar, ime, mreža e1RM brojki desno.
- **Kontrole i forme**:
  - `.seg`: linije između opcija, odabrana je bijela s tamnim tekstom;
  - `.field` (rub se na fokusu zabijeli), `.field-row`;
  - `.edit-grid` / `.edit-card`;
  - `.os-select`, `.range-select`, `.search-box`, `.icon-sm`, `.btn-a`;
  - `.saved-flash` za potvrdu spremanja.
- **Oznake i avatari**:
  - `.tag` i `.comp-status` su pravokutnici, ne pilule;
  - `.a-avatar` i `.circle` su kvadratne pločice s inicijalima u Oswaldu (`initials()`);
  - status `.sdot` ostaje okrugla točka.
- **Pločice liftera** `.lifter-cell`: redni broj (CSS `counter`), podizanje na hover.
- **Stanja**:
  - prazno stanje je `.os-empty`; kao cijela sekcija ima isprekidan okvir i VELIKA SLOVA, a poruka kaže što napraviti;
  - učitavanje: `Loader2` s klasom `.os-spin`.
- **Plan blokova** (dashboard, klase `bp-*`):
  - godina s gumbima naprijed / natrag, mjeseci kao trake;
  - tonirane trake blokova s rubom u boji bloka (`--c`);
  - oznake za danas (ljubičasto) i natjecanje (zlatno);
  - popis blokova ispod;
  - na ≤640px trake su bez teksta.
- **Upisivanje treninga** (`planer/`):
  - dani tjedna se slažu u jednako pune redove (`useDayCols`, najmanje 340px po danu);
  - tjedni volumen se lomi prema širini tjedna (container `plweek`).
- **Pregled treninga** (`training-calendar.tsx`, klase `tov-*`): kalendar i odabrani dan stoje jedan do drugoga, s
  velikom legendom.

### Grafovi (`admin-os-charts.tsx`, custom SVG)

- Glavna linija je bijela, naglasak `--accent`. Ispod linije je prijelaz, zadnja točka ima prsten i isprekidanu okomicu.
- Osi su minimalne: male oznake, bez mreže, kratki datumi.
- Blokovi su u boji bloka (`BLOCK_COLORS`), s nazivom VELIKIM SLOVIMA.

### Zamke

- `.lwl-admin-os button { background: none; border: none }` ima specifičnost (0,1,1), pa stil gumba piši kao
  `.lwl-admin-os .klasa`.
- `.lwl-admin-os .plan` ima `container-type`, pa unutarnji element s klasom `plan` dobije širinu 0.
  Nove klase prefiksiraj (`bp-`, `pl-`, `tov-`…).
- Containeri:
  - imenovani: `plweek` (`.tp-week-body`);
  - neimenovani: `.te-box`, `.plan`, `.kpi-strip`, `.cs-roster`.

  Za novi container query daj containeru ime.
- Na ≤900px izbornik je Vaul drawer s `transform`: popoveri iz njega idu kroz `Portal container={osRoot}`.
- Biblioteke za modale, izbornike, drawere, toastove, pretragu i brojeve: tablica u `CLAUDE.md`. Ručni modali u
  starom kodu nisu predložak.

## Lifterov trening panel (`.tp`, `training.css`)

- Isti jezik kao javne stranice: konture, veliki Oswald brojevi, mreže s tankim linijama, puno praznine.
- Tokeni:
  - plohe `--t-bg`, `--t-s1…3`, `--t-hi` (hladni podton `#08070a`…);
  - rubovi `--t-border(-hi)`, `--tp-edge`, `--tp-edge-hi`, `--tp-edge-now`, `--tp-line`.
- Dubina u tri razine:
  - `--tp-raise`: kartica;
  - `--tp-raise-hi`: ono na čemu si sada, u ljubičastom svjetlu;
  - `--tp-well`: udubljenje (trake dana, serije, polja).
- Boje:
  - `--tp-vio` (ljubičasta) = dubina i "gdje si sada";
  - `--t-ok` (zelena) = odrađeno;
  - `--accent` je u `.tp` **crven**: nepročitano i greška.
- Radius je 6px / 4px (`--t-r`, `--t-r-sm`).

## Responsive

- Admin:
  - `1180px`: desni panel postaje ladica;
  - `900px`: mobitel; izbornik ide u Vaul drawer, `--os-x: 16px`, KPI u dva stupca bez grafa;
  - `640px`: uski elementi; planer se lista prstom, plan blokova nema tekst na trakama.

  Unutar kartica radije koristi container queries nego `@media`.
- Provjeri na 390px i 1440px (javne stranice, admin i trening).
- Stranica se nikad ne skrola vodoravno: široki sadržaj (tablice, mjesečni plan) ide u vlastiti `overflow-x: auto`
  kontejner.
- Ono što treba odjednom (KPI, trenutni blok, dan) mora stati na prvi ekran, i na mobitelu i na desktopu.

## Mikrocopy

Hrvatski. Kratko i direktno: "Spremljeno", "Odustani", "Obriši", "Nema blokova", "Greška pri spremanju: …".
Prazna stanja uvijek kažu **što napraviti**: „Nema spremljenih predložaka. Klikni 'Kreiraj predložak'."
