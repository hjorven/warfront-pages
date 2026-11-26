# WarFront.pages

Ein **OpenFront.io-inspiriertes** 2D-Territorial-Strategiespiel für den Browser: echte Weltkarte, Grenzen ausbreiten, Gold verdienen und **Städte, Fabriken und Häfen** bauen. Reines statisches Frontend (HTML/CSS/ES-Module, Canvas) für GitHub Pages – Supabase ist optional und nur für Online-Highscores zuständig.

> Abstammung: `Territorial.io → WarFront.io (MIT) → OpenFront.io (AGPL) → TERRON`. Dieses Projekt ist kein Fork, sondern ein eigenständiger Nachbau der Mechaniken auf Basis der [OpenFront-Community-Wiki](https://openfront.wiki/Buildings/) und der MIT-lizenzierten WarFront-Weltkarte. Siehe [ATTRIBUTION.md](ATTRIBUTION.md).

## Features

- **Echte 96×48-Weltkarte** mit Gebirge/Hügeln/Ebene/Grasland, abgeleitet aus `WarFrontIO/client/resources/maps/World.png`
- 6 Fraktionen (du + 5 Bots), kleine Startgebiete, Rest neutral
- **Stadt**: +250.000 Truppenlimit pro Stufe; ausbaubar
- **Hafen**: nur an Küsten; verschickt Handelsschiffe zu anderen Spielern. Beide Seiten verdienen Gold, mehr bei großer Entfernung
- **Fabrik**: verbindet nahe Städte/Häfen/Fabriken mit Eisenbahnen und verschickt Züge, die Gold auszahlen
- **Preisleitern** wie OpenFront: 125k → 250k → 500k → 1M (Hafen und Fabrik teilen sich eine Leiter)
- Bauzeit, Mindestabstand zwischen Gebäuden, Truppenwachstum, Eroberung inkl. Gebäudeübernahme
- Tastenkürzel `1`/`2`/`3`, Rechtsklick = Angriff, Rangliste, Sieg/Niederlage
- Speichern/Laden via `localStorage`, optionale Highscores via Supabase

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

1. Repo anlegen und diesen Ordner dorthin pushen (Branch `main`).
2. In den Repo-Einstellungen **Pages → Source → GitHub Actions** wählen.
3. `.github/workflows/deploy-pages.yml` deployed bei jedem Push auf `main`.

Es gibt keinen Build-Step; das Workflow lädt das Verzeichnis als Pages-Artefakt hoch. `.nojekyll` verhindert das Herausfiltern statischer Dateien.

Live: **https://hjorven.github.io/warfront-pages/**

## Supabase (optional)

1. Supabase-Projekt anlegen und `supabase/schema.sql` im SQL-Editor ausführen.
2. In `config.js` Project URL und **anon/public key** eintragen:
   ```js
   window.WARFRONT_CONFIG = {
     supabaseUrl: "https://xxxx.supabase.co",
     supabaseAnonKey: "eyJhbGciOi...",
   };
   ```
3. Committen und pushen – Pages deployed automatisch neu.

Der anon key ist öffentlich; die Tabelle hat Row Level Security mit Lese- und Insert-Rechten. Ohne Konfiguration läuft alles lokal und die Highscoreliste bleibt leer.

## Bedienung

| Aktion | Eingabe |
| --- | --- |
| Angreifen | Angriffswerkzeug + Linksklick auf angrenzendes Feld, oder Rechtsklick |
| Stadt / Fabrik / Hafen | Werkzeug wählen (oder `1`/`2`/`3`) und eigenes Feld anklicken |
| Ausbauen | Gleiches Gebäude erneut auf dem Feld platzieren |
| Speichern / Laden | Buttons oben rechts |

## Skalierung gegenüber OpenFront

Damit es auf GitHub Pages ohne Server läuft, sind einige Werte angepasst:

- Karte 96×48 statt über 1000×1000; Gebäudeabstand 8 statt 15, Bahnreichweite 12 statt 100
- Ticks laufen alle 100 ms; Gold 100/Tick Spieler, 50/Tick Bots
- Keine Allianzen, Embargos, Atomwaffen, SAMs oder Uglier-Modelle; Handel und Züge sind vereinfacht, aber nach den Wiki-Formeln implementiert
- Kein echtes Multiplayer: Die 5 Gegner sind Bots; Supabase speichert nur Highscores

## Dateien

| Pfad | Zweck |
| --- | --- |
| `index.html`, `styles.css` | UI |
| `config.js` | Supabase-Zugangsdaten (öffentlicher anon key) |
| `src/world-map.js` | Weltkarten-Terrainraster (aus WarFront.io, MIT) |
| `src/map.js` | Kartenaufbau, Starts, Terrainkosten |
| `src/game.js` | Regeln, Preise, Handel, Züge, Bots, Save/Load |
| `src/storage.js` | LocalStorage + Supabase REST |
| `src/main.js` | Canvas-Rendering und Events |
| `supabase/schema.sql` | Highscore-Tabelle |
| `ATTRIBUTION.md` | Quellen und Lizenzen |
| `.github/workflows/deploy-pages.yml` | Pages-Deployment |
