# LWL UP — upute za rad na projektu

Detaljni projektni vodiči su skillovi u `.claude/skills/` (frontend, design, backend, database, workflow).
Ovdje su pravila koja vrijede uvijek.

## UI pravila

### Baza

- Stil je **ručno pisani CSS**, bez Tailwinda i bez shadcn/ui. Tailwind je u `package.json`, ali nije uključen
  (nema `@tailwind` direktiva). **Ne uključuj ga**: njegov globalni reset promijenio bi i javne stranice.
- **Jedan vizualni jezik: jezik naslovnice.** Ima tri područja s vlastitim klasama i tokenima. Klase i tokene ne
  miješaj između područja (detalji u skillu `design`):
  - **javne stranice** (`/`, `/team`, `/records`…): `src/app/site.css`, klase `.s-*`, tokeni `--s-*`;
  - **admin/trener**: `.lwl-admin-os`, `src/app/admin/admin-os.css` (baza) + `admin-site.css` (izgled naslovnice,
    učitava se nakon baze, pa promjena izgleda postojeće klase ide u njega);
  - **lifterov trening panel** (`/training`): omotan u `.lwl-panel` > `.tp`, `src/app/training/training.css`,
    tokeni `--t-*` (`globals.css`) i `--tp-*`.
- U panelima koristi **tokene, ne hex vrijednosti**. Nove boje, radiusi i fontovi idu u tokene, ne u komponentu.

### Brand tokeni

| Što | Token | Vrijednost |
|---|---|---|
| Pozadina i plohe | javno `--s-bg`, `--s-card*`; admin `--bg`, `--surface-*`, `--card-bg`, `--well-bg`; trening `--t-bg`, `--t-s1…3`, `--tp-raise`, `--tp-well` | crna `#0a0a0a` (trening `#08070a`), plohe `#111` → `#262626` |
| Linije | javno `--s-line(-2/-3)`; admin `--border`, `--border-strong`, `--line-3`; trening `--t-border(-hi)`, `--tp-edge*` | bijela 10 / 20 / 38 % |
| Akcent | `--s-accent`, admin `--accent`, trening `--tp-vio` | `#9b5cff` ljubičasta, štedljivo: aktivno, "gdje si sada", danas, ključni broj |
| Greška, brisanje, nepročitano | admin `--danger`, trening `--accent` (u `.tp` je `--accent` crven!) | `#ef3535` |
| Odrađeno | `--t-ok`, ploha `--t-done` | `#22c55e`, `#142b1d` |
| Naslovi, imena, veliki brojevi | `--fd`, `--font-display` | Oswald |
| Tekst i podaci | javno `--fm`; paneli `--fb`, `--font-body`, `--fm` (u adminu i `.lwl-panel`) | javno Inter, paneli Archivo, brojke tablične |
| Male oznake velikim slovima (eyebrow, oznaka polja, KPI oznaka, gumb) | tekstni font; u adminu `--font-mono` (= Archivo) | `font-weight: 800`, 8.5–10.5px, razmak slova 0.18–0.32em |
| Radius | `--t-r`, `--t-r-sm` (admin `--radius-*`) | javno i admin `0` (oštro); trening panel 6px / 4px |

- **Radius samo kroz tokene**, nikad broj u komponenti.
  - U adminu je sve oštro: oznake i statusi su pravokutnici, avatari kvadratne pločice; okrugla je samo status točka.
  - U trening panelu ništa nema veći radius od `--t-r`; iznimke su krugovi (`50%`) i pilule (`999px`).
- **Dubina u adminu** (tokeni u `admin-os.css`, tamna i svijetla tema): kartica = `.os-panel` ili
  `background: var(--card-bg); box-shadow: var(--card-shadow)` (hover `--card-shadow-hi`); udubljenje unutar
  kartice (kalendar, polja, statistike) = `.os-well` / `var(--well-bg)` + `var(--well-shadow)`.
  Dubinu nose razine svjetline i tanke linije, ne obojeni sjaj. Ljubičasto svjetlo i zrno postoje samo na pozadini
  ljuske (`.lwl-admin-os::before`, `.tp::before`) i gase se u `html[data-perf]`. Ne dodaji nove inline kartice sa
  `surface-1` + `border`.
- Svijetla tema admina (`[data-theme="light"]`, `admin-os.css`) redefinira samo boje; akcent je ondje crven. Nova
  boja treba vrijednost u obje teme.
- Tekst, vrijednosti i tablice idu u Archivo (`font-variant-numeric: tabular-nums` je već uključen na korijenu
  panela). JetBrains Mono (`--font-jb`) ne koristi za nove stvari i ne dodaji nove fontove.
- Ljubičasta je jedini ukrasni ton: svjetlo ljuske, aktivna stavka izbornika, `--tp-raise-hi`. Bez novih višebojnih
  ljubičasto-plavih gradijenata i bez sjaja na pojedinim karticama. Ostale boje (`BLOCK_COLORS`, zlatna za natjecanje)
  su podatkovne, ne ukras.
- Dojam: **snažno, sportski, ozbiljno, powerlifting klub, kao naslovnica.** Elementi tog dojma:
  - numerirane oznake sekcija (`01 | PREGLED`);
  - veliki Oswald naslovi i brojevi;
  - mreže s tankim linijama i oštri rubovi;
  - bijeli gumbi koji se pune odozdo;
  - ljubičasta samo kao signal.

### Koja biblioteka za koji problem

| Problem | Biblioteka |
|---|---|
| Obavijest nakon radnje (spremljeno, greška) | `sonner` |
| Potvrda nepovratne radnje (brisanje) | `@radix-ui/react-alert-dialog` |
| Modal / dijalog | `@radix-ui/react-dialog` (na mobitelu bottom sheet kroz `vaul`) |
| Drawer, bottom sheet, mobilni izbornik | `vaul` |
| Izbornik radnji (•••) | `ActionMenu` (`action-menu.tsx`): na računalu Radix, na mobitelu list od dna |
| Ostali padajući izbornici (profil) | `@radix-ui/react-dropdown-menu` |
| Picker / popover (odabir bloka, tjedna, natjecanja) | `@radix-ui/react-popover` |
| Pretraga, combobox, command menu (⌘K) | `cmdk` |
| Brojevi koji se mijenjaju (kg, total, %, KPI) | `@number-flow/react` |
| Collapse/expand, izlazne animacije, layout animacije | `motion` |

- Biblioteke su **headless**: stiliziraj ih postojećim tokenima i klasama. Ne kopiraj shadcn Tailwind klase.

### Zajednički UI sloj (`src/components/ui/`) — koristi ovo prije nego išta napišeš

| Datoteka | Što | Kako |
|---|---|---|
| `ui-hosts.tsx` | Toaster + host za potvrde | Montiran jednom: u korijenu AdminOS-a i u `training/layout.tsx`. Ne montiraj ga ponovno. |
| `toast.ts` | `toast.success / error / info` | Greške traju 6 s. Umjesto `alert()`. |
| `confirm.tsx` | `confirmDialog({ title, description, confirmLabel, destructive })` | `if (!(await confirmDialog({...}))) return` umjesto `confirm()`. |
| `action-menu.tsx` | `<ActionMenu title items={[…]}><button>…</button></ActionMenu>` | Sve sporedne radnje jednog elementa. `'sep'` je crta, `false` se preskače. Smije stajati u zaglavlju koje se klikom otvara. |
| `num.tsx` | `<Num value={…} />` | Animirani broj; tekst (`'—'`) ispiše kakav jest. Meet card: `locales="hr-HR"` + 1 decimala. |
| `collapse.tsx` | `<Collapse open={…}>` | Umjesto `{open && …}` za sadržaj koji se širi/skuplja. |
| `use-media-query.ts` | `useMediaQuery('(max-width: 900px)')` | Prvi render je `false` (desktop). Hook pozovi prije ranih `return`-ova. |
| `ui.css` | `.ui-menu`, `.ui-pop`, `.ui-item`, `.ui-cmd-item`, `.ui-cmd-empty` | Klase za Radix izbornike/popovere i cmdk stavke. |

Zamke koje su se već dogodile:
- Admin resetira gumbe s `.lwl-admin-os button { background: none; border: none }` (0,1,1). Stil gumba kao sama klasa
  (0,1,0) tu gubi; scopaj ga (npr. `.ui-confirm .ui-btn`) ili koristi `.lwl-admin-os .klasa`.
- `globals.css` boji sve `h1–h5` u bijelo. Radix/Vaul `Title` je `<h2>`: daj mu `margin: 0; color: …` (svijetla tema).
- Popover/izbornik unutar Vaul drawera dobiva `data-vaul-no-drag=""`, inače povlačenje liste pomiče drawer.
- Sidebar admina na ≤900px ima `transform` i `overflow`: popoveri iz njega idu kroz `Portal container={osRoot}`.
- `.lwl-admin-os .plan` ima `container-type`: unutarnji element s klasom `plan` dobije širinu 0. Nove admin klase
  prefiksiraj (`bp-`, `pl-`, `tov-`…). Za novi container query daj containeru ime (postoji `plweek`).
- Radix izbornik bez portala ostaje u slojevima roditelja: ako mu je predak `position` + `z-index` (ili `transform`,
  `isolation`), izbornik ne može iznad elemenata koji slijede. Ne stavljaj `z-index` na omotače oko mreža s izbornicima.
- Globalni `:focus-visible` prsten (`globals.css`, `!important`) uokviruje i sam Radix kontejner kad dobije fokus;
  `.ui-menu` / `.ui-pop` ga gase u `ui.css`. Nove kontejnere stiliziraj tim klasama.
- Prije instalacije provjeri da biblioteka podržava React 18 (peer dependencies).
- Portali (Radix, Vaul, Sonner) moraju naslijediti tokene panela: montiraj ih unutar `.lwl-admin-os` odnosno
  `.lwl-panel` (prop `container`), inače dobiju font i boje javnih stranica.
- Jednostavni ulazi (fade, stagger) ostaju CSS keyframes. Uvijek poštuj `prefers-reduced-motion`.
- `next/image`: `sizes` mora odgovarati stvarnoj širini okvira, inače slika bude pikselasta (`sizes="56px"` na kartici
  od 106 px). Vodoravna fotografija u uspravnom okviru (`objectFit: 'cover'`) treba i širu verziju. Dopuštene
  kvalitete su samo `40, 50, 65, 75` (`next.config`).

### Pravila

1. **Ne piši ručno komponentu ako postoji biblioteka s popisa.** Bez novih `document.addEventListener('mousedown', …)`
   handlera za klik izvan, bez `alert()` i `confirm()`, bez ručnih drawera i modala.
2. **Najviše jedan animirani showpiece efekt po stranici** (Magic UI / Aceternity i slično). U panelima po pravilu nijedan:
   alat za trenere i liftere mora biti brz i miran.
3. UI posao ne mijenja logiku aplikacije, rute ni podatke.
4. **Raspored gumba:** u jednom redu najviše tri vidljive radnje, i to one koje se koriste svaki dan; sve ostalo ide u
   jedan `ActionMenu` (•••), brisanje uvijek zadnje. Ista radnja ne stoji na dva vidljiva mjesta. Na mobitelu su gumbi
   jednake širine, visoki barem 42px, polja imaju font od barem 16px (iOS inače zumira), a tablica s poljima postaje
   popis kartica umjesto vodoravnog povlačenja. Provjeri na 320 i 390 px.
5. Mikrocopy je hrvatski, kratak i kaže što napraviti ("Nema blokova. Klikni 'Novi blok'.").
