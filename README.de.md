[English](README.md) | Deutsch

# WarFront.pages

Ein **OpenFront.io-naher Nachbau** als statische GitHub-Pages-App: echte Weltkarte, Nationenwahl, Grenzen ausbreiten, Gold verdienen, **Städte, Fabriken, Häfen, Verteidigungsposten, Raketensilos, SAMs und Kriegsschiffe** einsetzen – inklusive **Allianzen, Embargos und Verrat**. Kein Build-Step, kein Server; Supabase ist optional und nur für Online-Highscores zuständig.

> Abstammung: `Territorial.io → WarFront.io (MIT) → OpenFront.io (AGPL) → TERRON`. Dieses Projekt ist kein Fork, sondern ein eigenständiger Nachbau der Mechaniken auf Basis der [OpenFront-Community-Wiki](https://openfront.wiki/) und der MIT-lizenzierten WarFront-Weltkarte. Siehe [ATTRIBUTION.md](ATTRIBUTION.md).

## Features

- **Nationenwahl direkt auf der Karte** wie in OpenFront: Beim Laden und bei „Neues Spiel" erscheint eine Vorschau mit sechs markierten Startpunkten; anklicken genügt (alternativ die Buttons im Startbanner). Der gewählte Spawn ist immer Spieler 1, die anderen 5 Nationen sind Bots. Die Vorschau verwendet exakt denselben Seed wie das gestartete Spiel, d. h. die angezeigten Grenzen bleiben erhalten. Labels und Bündnislinien erscheinen auf der Karte.
- **Echte 96×48-Weltkarte** mit Gebirge/Hügeln/Ebene/Grasland, abgeleitet aus `WarFrontIO/client/resources/maps/World.png`
- **Diplomatie**: Bündnis anbieten (5 Minuten, Bots nehmen je nach Kräfteverhältnis an), Angriff auf Verbündete gesperrt, Handel bevorzugt, Kriegsschiffe kapern keine Verbündeten, Gold/Truppen an Verbündete senden. Bots können selbst Bündnisse anbieten oder verraten.
- **Verrat & Embargo**: Bündnis brechen → 30 s Verräter-Debuff (50 % weniger Verteidigung, 20 % langsamere Angriffe) und automatisch Embargo; Handel bleibt blockiert, bis man erneut verbündet ist oder ihn manuell erlaubt. Wer einen Verräter angreift, wird selbst nicht zum Verräter. Wer mit einer Atombombe ≥15Tiles eigenen Verbündetengebiets zerstört, wird ebenfalls zum Verräter.
- **Stadt**: +250.000 Truppenlimit pro Stufe; ausbaubar
- **Hafen**: nur an Küsten; Handelsschiffe zu anderen Spielern, Gold für beide Seiten, mehr bei großer Entfernung
- **Fabrik**: Eisenbahnen zu nahen Städten/Häfen, Züge zahlen Gold bei Ankunft
- **Verteidigungsposten**: 5× Verteidigungsbonus im Umkreis von 8 Feldern
- **Raketensilo + Atombombe/Wasserstoffbombe**: 750k / 5M Gold, Munition pro Silo-Stufe, 90 Ticks Cooldown, Verwüstung im Einschlaggebiet und **Fallout**, der Truppenwachstum stoppt und Truppen weiter dezimiert (Atom 10 s, H-Bombe 30 s, grün markiert); H-Bombe mit deutlich größerem Radius
- **SAM-Stellung**: fängt nur Raketen ab, die auf eigenes oder verbündetes Gebiet zielen, priorisiert **Wasserstoffbomben vor Atombomben** und höher levelte Stellungen, 75 Ticks Cooldown, Radius wächst mit Level
- **Kriegsschiff**: 1000 HP, 250k → 500k → 750k → 1M Preis, bewegt sich 1–2 Felder/Tick, feuert alle 20 Ticks 200–300 Schaden, kapert Handelsschiffe (25 Kaperungen = 1 Veterancy-Level), wird bei Häfen repariert und zieht sich bei schweren Schäden selbst zurück
- **Preisleitern wie OpenFront**: 125k → 250k → 500k → 1M (Hafen und Fabrik teilen sich eine Leiter)
- Bauzeit, Mindestabstand, Truppenwachstum, Eroberung inkl. Gebäudeübernahme
- **Rechtsklick-Kontextmenü**: Baumenü auf eigenem Land/Wasser, Diplomatiemenü auf fremdem Territorium; Tastenkürzel `0`–`9`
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

Der Smoke-Test prüft Karte, Preisleitern, Bauzeit, Nationenwahl, Verteidigungs- und Verräterbonus (inkl. 20 % Angriffstempo), Schiffsbewegung/-kampf/-kaperung, Silo-Cooldown, Fallout, SAM-Schutz und -Priorisierung, Allianz, Embargo, Truppen-/Goldtransfers und Save/Load.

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
| Nation wählen | Linksklick auf einen markierten Startpunkt in der Karten-Vorschau (beim Laden / „Neues Spiel") oder Button im Startbanner |
| Angreifen | Linksklick auf angrenzendes Feld (Angriffswerkzeug aktiv) |
| Bauen / Waffe einsetzen | Rechtsklick auf eigenes Land/Wasser → Baumenü, oder Werkzeug wählen und anklicken |
| Diplomatie | Rechtsklick auf fremdes Territorium → Bündnis, Verrat, Embargo, Handel, Gold, Truppen; alternativ das Panel links |
| Schnellwahl | `0` Angriff · `1` Stadt · `2` Fabrik · `3` Hafen · `4` Posten · `5` Silo · `6` SAM · `7` Atom · `8` H-Bombe · `9` Kriegsschiff |
| Ausbauen | Gleiches Gebäude erneut auf dem Feld platzieren |
| Speichern / Laden | Buttons oben rechts |

## Skalierung gegenüber OpenFront

Damit es auf GitHub Pages ohne Server läuft, sind einige Werte angepasst:

- Karte 96×48 statt über 1000×1000; Gebäudeabstand 8 statt 15, Bahnreichweite 12 statt 100, Posten-/SAM-Radius 8/12–24 statt 30/70–150, Kriegsschiff-Reichweite 20 statt 130
- Ticks laufen alle 100 ms; Gold 100/Tick Spieler, 50/Tick Bots
- Angriffe sind Ein-Klick-Operationen ohne Attack-Ratio-Regler, Rückzug oder Naval-Transports; die komplexen v34-Kampfformeln sind auf Truppenvergleich + Terrain + Posten + Verräter reduziert
- Kein Chat, keine Clans, keine MIRVs, keine AFK-/Verbindungsregeln; Allianzen, Embargos, Verrat, Handel, Züge, Silos, SAMs, Fallout und Kriegsschiffe sind nach den Wiki-Beschreibungen umgesetzt
- Kein echtes Multiplayer: Die 5 Gegner sind Bots; Supabase speichert nur Highscores

## Dateien

| Pfad | Zweck |
| --- | --- |
| `index.html`, `styles.css` | UI inkl. Nationenwahl, Diplomatie-Panel und kontextabhängigem Radialmenü |
| `config.js` | Supabase-Zugangsdaten (öffentlicher anon key) |
| `src/world-map.js` | Weltkarten-Terrainraster (aus WarFront.io, MIT) |
| `src/map.js` | Kartenaufbau, Nationen, Starts, Terrainkosten |
| `src/game.js` | Regeln, Preise, Diplomatie, Handel, Züge, Waffen, Bots, Save/Load |
| `src/i18n.js` | Englische/deutsche Texte und Sprachumschaltung |
| `src/storage.js` | LocalStorage + Supabase REST |
| `src/main.js` | Canvas-Rendering, Labels und Events |
| `supabase/schema.sql` | Highscore-Tabelle |
| `ATTRIBUTION.md` | Quellen und Lizenzen |
| `.github/workflows/deploy-pages.yml` | Pages-Deployment |
