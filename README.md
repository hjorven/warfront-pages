English | [Deutsch](README.de.md)

# WarFront.pages

An **OpenFront.io-style remake** as a static GitHub Pages app: a real world map, nation selection, expanding borders, earning gold, building **cities, factories, ports, defense posts, missile silos, SAMs and warships** – including **alliances, embargoes and betrayal**. No build step, no server; Supabase is optional and only used for online high scores.

The interface is in English by default. The **Deutsch / English** button in the top right switches the language; the choice is remembered in the browser.

> Lineage: `Territorial.io → WarFront.io (MIT) → OpenFront.io (AGPL) → TERRON`. This project is not a fork but an independent re-implementation of the mechanics, based on the [OpenFront community wiki](https://openfront.wiki/) and the MIT-licensed WarFront world map. See [ATTRIBUTION.md](ATTRIBUTION.md).

## Features

- **Pick your nation directly on the map**, like in OpenFront: on load and on "New game" a preview with six marked starting points appears; just click one (or use the buttons in the start banner). The chosen spawn is always player 1, the other 5 nations are bots. The preview uses exactly the same seed as the game that starts, so the borders shown are kept. Labels and alliance lines are drawn on the map.
- **Real 96×48 world map** with mountains/hills/plains/grassland, derived from `WarFrontIO/client/resources/maps/World.png`
- **Diplomacy**: offer an alliance (5 minutes, bots accept depending on the balance of power), attacks on allies are blocked, trade is preferred, warships don't capture allied ships, send gold/troops to allies. Bots can offer alliances or betray you on their own.
- **Betrayal & embargo**: breaking an alliance → 30 s traitor debuff (50 % less defense, 20 % slower attacks) and an automatic embargo; trade stays blocked until you are allied again or allow it manually. Attacking a traitor does not make you a traitor. Destroying ≥15 tiles of allied territory with a nuke also makes you a traitor.
- **City**: +250,000 troop limit per level; can be upgraded
- **Port**: coast only; trade ships to other players, gold for both sides, more for longer distances
- **Factory**: railways to nearby cities/ports, trains pay gold on arrival
- **Defense post**: 5× defense bonus within 8 tiles
- **Missile silo + atom bomb/hydrogen bomb**: 750k / 5M gold, ammunition per silo level, 90-tick cooldown, devastation in the impact area and **fallout** that stops troop growth and keeps killing troops (atom 10 s, H-bomb 30 s, marked green); the H-bomb has a much larger radius
- **SAM launcher**: only intercepts missiles aimed at your own or allied territory, prioritises **hydrogen bombs over atom bombs** and higher-level launchers, 75-tick cooldown, radius grows with level
- **Warship**: 1000 HP, price 250k → 500k → 750k → 1M, moves 1–2 tiles/tick, fires 200–300 damage every 20 ticks, captures trade ships (25 captures = 1 veterancy level), is repaired at ports and retreats on its own when badly damaged
- **Price ladders like OpenFront**: 125k → 250k → 500k → 1M (port and factory share one ladder)
- Build time, minimum spacing, troop growth, conquest including taking over buildings
- **Right-click context menu**: build menu on your own land/water, diplomacy menu on foreign territory; keyboard shortcuts `0`–`9`
- Leaderboard, victory/defeat, save/load via `localStorage`, optional high scores via Supabase

## Running locally

ES modules need HTTP (not `file://`):

```bash
cd warfront-pages
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

Tests (game logic without a browser):

```bash
npm test
# or directly, if npm is not on your PATH:
node tests/smoke.mjs
```

The smoke test checks the map, price ladders, build time, nation selection, defense and traitor bonus (incl. 20 % attack speed), ship movement/combat/capture, silo cooldown, fallout, SAM protection and prioritisation, alliances, embargo, troop/gold transfers and save/load.

## GitHub Pages

1. Create a repo and push this folder to it (branch `main`).
2. In the repo settings choose **Pages → Source → GitHub Actions**.
3. `.github/workflows/deploy-pages.yml` deploys on every push to `main`.

There is no build step; the workflow uploads the directory as a Pages artifact. `.nojekyll` prevents static files from being filtered out.

Live: **https://hjorven.github.io/warfront-pages/**

## Supabase (optional)

1. Create a Supabase project and run `supabase/schema.sql` in the SQL editor.
2. Enter the project URL and the **anon/public key** in `config.js`:
   ```js
   window.WARFRONT_CONFIG = {
     supabaseUrl: "https://xxxx.supabase.co",
     supabaseAnonKey: "eyJhbGciOi...",
   };
   ```
3. Commit and push – Pages redeploys automatically.

The anon key is public; the table uses Row Level Security with read and insert permissions. Without configuration everything runs locally and the high score list stays empty.

## Controls

| Action | Input |
| --- | --- |
| Pick a nation | Left click on a marked starting point in the map preview (on load / "New game") or a button in the start banner |
| Attack | Left click on an adjacent tile (attack tool active) |
| Build / use a weapon | Right click on your own land/water → build menu, or select a tool and click |
| Diplomacy | Right click on foreign territory → alliance, betray, embargo, trade, gold, troops; or use the panel on the left |
| Quick select | `0` attack · `1` city · `2` factory · `3` port · `4` post · `5` silo · `6` SAM · `7` atom · `8` H-bomb · `9` warship |
| Upgrade | Place the same building on the tile again |
| Save / load | Buttons in the top right |
| Language | **Deutsch / English** button in the top right |

## Scaling compared to OpenFront

To run on GitHub Pages without a server, some values have been adjusted:

- 96×48 map instead of over 1000×1000; building spacing 8 instead of 15, rail range 12 instead of 100, post/SAM radius 8/12–24 instead of 30/70–150, warship range 20 instead of 130
- Ticks run every 100 ms; gold 100/tick for the player, 50/tick for bots
- Attacks are one-click operations without an attack-ratio slider, retreat or naval transports; the complex v34 combat formulas are reduced to troop comparison + terrain + posts + traitor status
- No chat, no clans, no MIRVs, no AFK/connection rules; alliances, embargoes, betrayal, trade, trains, silos, SAMs, fallout and warships are implemented following the wiki descriptions
- No real multiplayer: the 5 opponents are bots; Supabase only stores high scores

## Files

| Path | Purpose |
| --- | --- |
| `index.html`, `styles.css` | UI incl. nation selection, diplomacy panel and context-dependent radial menu |
| `config.js` | Supabase credentials (public anon key) |
| `src/world-map.js` | World map terrain grid (from WarFront.io, MIT) |
| `src/map.js` | Map generation, nations, spawns, terrain costs |
| `src/game.js` | Rules, prices, diplomacy, trade, trains, weapons, bots, save/load |
| `src/i18n.js` | English/German texts and language switching |
| `src/storage.js` | LocalStorage + Supabase REST |
| `src/main.js` | Canvas rendering, labels and events |
| `supabase/schema.sql` | High score table |
| `ATTRIBUTION.md` | Sources and licences |
| `.github/workflows/deploy-pages.yml` | Pages deployment |
