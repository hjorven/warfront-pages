# WarFront.pages

Ein einfaches **2D-Territorial-Strategiespiel** für den Browser: Karte erobern, Gold verdienen, Städte, Fabriken und Häfen bauen. Reines statisches Frontend (HTML/CSS/ES-Module, Canvas) – läuft auf GitHub Pages ohne Build-Step. Supabase ist **optional** und nur für die Online-Highscores zuständig.

> Nicht zu verwechseln mit `WarFronts.IO` (einem 2D-Shooter). Dieses Projekt ist die "sich ausbreiten und ausbauen"-Variante.

## Features

- Prozedural erzeugte 2D-Welt (Land/Wasser, 6 Fraktionen: du + 5 Bots)
- Nachbarfelder angreifen; Truppen kosten Gold/Einheiten
- Gebäude: **Stadt** (Gold + Truppenlimit), **Fabrik** (Truppenproduktion), **Hafen** (nur an Küsten, Gold)
- Bots erobern und bauen selbstständig
- Rangliste, Spielende (Sieg/Niederlage), Speichern/Laden via `localStorage`
- Optional: Highscores in Supabase (REST, kein npm-Paket nötig)

## Lokal starten

ES-Module brauchen HTTP (nicht `file://`):

```bash
cd warfront-io
python3 -m http.server 8000
```

Dann `http://localhost:8000` öffnen.

Tests (Spiellogik ohne Browser):

```bash
npm test
# oder direkt, falls npm nicht im PATH liegt:
node tests/smoke.mjs
```

## GitHub Pages

1. Neues Repo auf GitHub anlegen, z. B. `warfront-pages`.
2. Diesen Ordner dorthin pushen:
   ```bash
   git init
   git add .
   git commit -m "WarFront.pages MVP"
   git branch -M main
   git remote add origin git@github.com:<USER>/warfront-pages.git
   git push -u origin main
   ```
3. In den Repo-Einstellungen bei **Pages → Source → GitHub Actions** das Workflow aus `.github/workflows/deploy-pages.yml` aktivieren (bei Push auf `main` wird automatisch deployed).

Es gibt keinen Build; das Workflow lädt das gesamte Verzeichnis als Pages-Artefakt hoch. `.nojekyll` verhindert, dass GitHub statische Dateien herausfiltert.

## Supabase (optional)

1. Supabase-Projekt anlegen.
2. `supabase/schema.sql` im SQL-Editor ausführen (Tabelle `scores` + RLS-Policies).
3. In `config.js` Project URL und **anon/public key** eintragen:
   ```js
   window.WARFRONT_CONFIG = {
     supabaseUrl: "https://xxxx.supabase.co",
     supabaseAnonKey: "eyJhbGciOi...",
   };
   ```
4. `config.js` committen und pushen.

Der anon key ist absichtlich öffentlich – die Tabelle hat Row Level Security mit Lese- und Insert-Rechten für alle. Für einen öffentlich zugänglichen Highscoreserver sind das akzeptable Demo-Defaults; bei Missbrauch später Rate-Limiting/Auth ergänzen. Ohne Konfiguration läuft alles lokal und die Highscoreliste zeigt "Keine Einträge".

## Bedienung

- **Angriff** (Standard): auf ein Landfeld direkt neben deinem Gebiet klicken. Das stärkste angrenzende eigene Feld greift an.
- **Stadt / Fabrik / Hafen**: Werkzeug wählen, dann eigenes Feld anklicken. Hafen braucht mindestens ein Wasserfeld als Nachbarn.
- Alle ~0,65 s läuft eine Runde: Einkommen, Truppenwachstum, Bots ziehen.
- **Speichern/Laden** in `localStorage` (pro Browser).

## Dateien

| Pfad | Zweck |
| --- | --- |
| `index.html`, `styles.css` | UI |
| `config.js` | Supabase-Zugangsdaten (öffentlicher anon key) |
| `src/map.js` | Kartengenerierung, RNG, Farben |
| `src/game.js` | Spielregeln, Bots, Save/Load |
| `src/storage.js` | LocalStorage + Supabase REST |
| `src/main.js` | Canvas-Rendering und Events |
| `tests/smoke.mjs` | einfacher Logiktest |
| `supabase/schema.sql` | Highscore-Tabelle |
| `.github/workflows/deploy-pages.yml` | Pages-Deployment |

## Bekannte Grenzen / Ideen für später

- Kein echter Multiplayer in Echtzeit (nur lokale Bots). Supabase-Scores sind asynchron.
- Keine Schiffe/Züge als animierte Einheiten – Häfen/Fabriken wirken rein ökonomisch.
- Keine mobile Optimierung der Bedienung (Canvas solltest du auf Desktop spielen).
- Mögliche nächste Schritte: Realtime-Multiplayer über Supabase Presence/Broadcast, Landkarten-Import, animierte Handelsrouten.
