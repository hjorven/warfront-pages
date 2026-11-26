# WarFront.pages

Ein **OpenFront.io-naher Nachbau** als statische GitHub-Pages-App: echte Weltkarte, Nationenwahl, Grenzen ausbreiten, Gold verdienen und **Städte, Fabriken, Häfen, Verteidigungsposten, Raketensilos, SAMs und Kriegsschiffe** einsetzen. Kein Build-Step, kein Server – Supabase ist optional und nur für Online-Highscores zuständig.

> Abstammung: `Territorial.io → WarFront.io (MIT) → OpenFront.io (AGPL) → TERRON`. Dieses Projekt ist kein Fork, sondern ein eigenständiger Nachbau der Mechaniken auf Basis der [OpenFront-Community-Wiki](https://openfront.wiki/Buildings/) und der MIT-lizenzierten WarFront-Weltkarte. Siehe [ATTRIBUTION.md](ATTRIBUTION.md).

## Features

- **Nationenwahl beim Start**: USA, Brasilien, Europa, Nigeria, China, Australien – der gewählte Spawn wird immer Spieler 1, die anderen Nationen sind Bots. Namen erscheinen als Labels auf der Karte.
- **Echte 96×48-Weltkarte** mit Gebirge/Hügeln/Ebene/Grasland, abgeleitet aus `WarFrontIO/client/resources/maps/World.png`
- **Stadt**: +250.000 Truppenlimit pro Stufe; ausbaubar
- **Hafen**: nur an Küsten; verschickt Handelsschiffe zu anderen Spielern. Beide Seiten verdienen Gold, mehr bei großer Entfernung
- **Fabrik**: verbindet nahe Städte/Häfen/Fabriken mit Eisenbahnen und verschickt Züge, die Gold auszahlen
- **Verteidigungsposten**: fünffacher Verteidigungsbonus im Umkreis von 8 Feldern
- **Raketensilo + Atombombe/Wasserstoffbombe**: 750k / 5M Gold, Munition pro Stufe, 90 Ticks Cooldown; Einschlag verwüstet Land
- **SAM-Stellung**: fängt gegnerische Raketen im Umkreis von 10 Feldern ab (ebenfalls 90 Ticks Cooldown)
- **Kriegsschiff**: startet ab eigenem Hafen auf Wasser, steigender Preis, kapert nahe Handelsschiffe
- **Preisleitern wie OpenFront**: 125k → 250k → 500k → 1M (Hafen und Fabrik teilen sich eine Leiter)
- Bauzeit, Mindestabstand zwischen Gebäuden, Truppenwachstum, Eroberung inkl. Gebäudeübernahme
- **Rechtsklick-Baumenü** (radial) für alle Gebäude und Waffen; Tastenkürzel `0`–`9`
- Rangliste, Sieg/Niederlage, Speichern/Laden via `localStorage`, optionale Highscores via Supabase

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

Der Smoke-Test prüft Karte, Preisleitern, Bauzeit, Nationenwahl, Verteidigungsbonus, Kriegsschiff-Preise, Silo-Cooldown, SAM-Abfang und Save/Load.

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
| Nation wählen | Startbildschirm beim Laden / „Neues Spiel“ |
| Angreifen | Linksklick auf angrenzendes Feld (Angriffswerkzeug aktiv) |
| Bauen / Waffe einsetzen | Rechtsklick öffnet das radiale Menü, oder Werkzeug wählen und anklicken |
| Schnellwahl | `0` Angriff · `1` Stadt · `2` Fabrik · `3` Hafen · `4` Posten · `5` Silo · `6` SAM · `7` Atom · `8` H-Bombe · `9` Kriegsschiff |
| Ausbauen | Gleiches Gebäude erneut auf dem Feld platzieren |
| Speichern / Laden | Buttons oben rechts |

## Skalierung gegenüber OpenFront

Damit es auf GitHub Pages ohne Server läuft, sind einige Werte angepasst:

- Karte 96×48 statt über 1000×1000; Gebäudeabstand 8 statt 15, Bahnreichweite 12 statt 100, Posten-/SAM-Radius 8/10 statt größerer Originalwerte
- Ticks laufen alle 100 ms; Gold 100/Tick Spieler, 50/Tick Bots
- Silos, SAMs und Kriegsschiffe sind nach den Wiki-Beschreibungen vereinfacht (keine echten Flugbahnen, kein Schiffs-KI-Verhalten über das Kapern hinaus)
- Keine Allianzen, Embargos oder diplomatischen Nachrichten; Handel und Züge sind nach den Wiki-Formeln implementiert
- Kein echtes Multiplayer: Die 5 Gegner sind Bots; Supabase speichert nur Highscores

## Dateien

| Pfad | Zweck |
| --- | --- |
| `index.html`, `styles.css` | UI inkl. Nationenwahl und radialem Baumenü |
| `config.js` | Supabase-Zugangsdaten (öffentlicher anon key) |
| `src/world-map.js` | Weltkarten-Terrainraster (aus WarFront.io, MIT) |
| `src/map.js` | Kartenaufbau, Nationen, Starts, Terrainkosten |
| `src/game.js` | Regeln, Preise, Handel, Züge, Waffen, Bots, Save/Load |
| `src/storage.js` | LocalStorage + Supabase REST |
| `src/main.js` | Canvas-Rendering, Labels und Events |
| `supabase/schema.sql` | Highscore-Tabelle |
| `ATTRIBUTION.md` | Quellen und Lizenzen |
| `.github/workflows/deploy-pages.yml` | Pages-Deployment |
