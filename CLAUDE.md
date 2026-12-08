# LWL UP — upute za rad na projektu

Detaljni projektni vodiči su skillovi u `.claude/skills/` (frontend, design, backend, database, workflow).
Ovdje su pravila koja vrijede uvijek.

## UI pravila

### Baza

- Stil je **ručno pisani CSS**, bez Tailwinda i bez shadcn/ui. Tailwind je u `package.json`, ali nije uključen
  (nema `@tailwind` direktiva). **Ne uključuj ga**: njegov globalni reset promijenio bi i javne stranice.
- Dva vizualna svijeta, nikad ih ne miješaj (detalji u skillu `design`):
  - **javne stranice** (`/`, `/team`, `/records`…): oštri rubovi, Inter + Oswald;
  - **paneli**: admin/trener (`.lwl-admin-os`, `src/app/admin/admin-os.css`) i lifterov trening panel
    (`/training`, omotan u `.lwl-panel`, tokeni `--t-*` iz `src/app/globals.css`).
- Paneli imaju **izgled javnih stranica** (iste plohe, rubovi, fontovi i naglasak), ali svoj CSS i svoje tokene.
- U panelima koristi **tokene, ne hex vrijednosti**. Nove boje, radiusi i fontovi idu u tokene, ne u komponentu.

### Brand tokeni

| Što | Token | Vrijednost |
|---|---|---|
| Pozadina i plohe | `--t-bg`, `--t-s1` … `--t-hi` (admin: `--bg`, `--surface-*`) | `#0a0a0a`, `#161616` → `#303030` (= `--s-card*`) |
| Rubovi | `--t-border`, `--t-border-hi` | `#2e2e2e`, `#464646` |
| Akcent | `--accent`, `--accent-rgb` (meet card `--acc`) | `#9b5cff` (= `--s-accent`), štedljivo: signal, glavna akcija, ključni broj. Prozirno: `rgb(var(--accent-rgb) / 0.12)` |
| Brisanje, greška | `--danger` | `#ef4444`, nikad `--accent` |
| Naslovi, veliki brojevi | `--fd`, `--font-display` | Oswald, naslovi velikim slovima |
| Tekst i podaci u panelima | `--fb`, `--font-body`, `--fm` (u adminu i `.lwl-panel`) | Inter, brojke tablične |
| Male oznake velikim slovima (eyebrow, KPI oznaka, oznaka polja) | `--font-mono` (ime je ostalo) | Inter 800, razmak ~0.24em |
| Radius: kartice, sekcije, modali | `--t-r` (admin `--radius-md/lg/xl`) | 0 |
| Radius: polja, gumbi, chipovi | `--t-r-sm` (admin `--radius-xs/sm`) | 0 |

- **Oštri rubovi kao na javnim stranicama:** radius uvijek kroz `--t-r` / `--t-r-sm`, nikad broj u komponenti.
  Iznimke su samo krugovi (`50%`: avatari, točke) i prekidači.
- Gumbi kao `.s-btn`: glavna akcija bijela i puni se naglaskom odozdo, sporedna obrubljena i puni se bijelom
  (admin `.btn-a`, `.btn-a.primary` / `.accent`). Oznaka sekcije ima crticu u boji naglaska (kao `.s-eyebrow`).
- **Dubina u adminu** (tokeni u `admin-os.css`, tamna i svijetla tema): kartica = `.os-panel` ili
  `background: var(--card-bg); box-shadow: var(--card-shadow)` (hover `--card-shadow-hi`); udubljenje unutar
  kartice (kalendar, polja, statistike) = `.os-well` / `var(--well-bg)` + `var(--well-shadow)`.
  Dubinu nose svijetli gornji rub i razine svjetline, ne obojeni sjaj. Zrno postoji samo na pozadini ljuske
  (`.lwl-admin-os::before`) i gasi se u `html[data-perf]`. Ne dodaji nove inline kartice sa `surface-1` + `border`.
- Cijeli panel je u Interu; male oznake se razlikuju debljinom, velikim slovima i razmakom, ne fontom
  (`font-variant-numeric: tabular-nums` je već uključen na korijenu panela).
- Bez ljubičasto-indigo gradijenata i bez novih fontova. Ljubičasta je naglasak (signal), a boje blokova
  (`BLOCK_COLORS`) su podatkovne boje, ne ukras.
- Dojam: **snažno, sportski, ozbiljno, powerlifting klub.** Mono eyebrow labele velikim slovima, veliki Oswald brojevi,
  tanke linije, crvena samo kao signal.

### Koja biblioteka za koji problem

| Problem | Biblioteka |
|---|---|
| Obavijest nakon radnje (spremljeno, greška) | `sonner` |
| Potvrda nepovratne radnje (brisanje) | `@radix-ui/react-alert-dialog` |
| Modal / dijalog | `@radix-ui/react-dialog` (na mobitelu bottom sheet kroz `vaul`) |
| Drawer, bottom sheet, mobilni izbornik | `vaul` |
| Padajući izbornik (profil, akcije) | `@radix-ui/react-dropdown-menu` |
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
4. Mikrocopy je hrvatski, kratak i kaže što napraviti ("Nema blokova. Klikni 'Novi blok'.").
