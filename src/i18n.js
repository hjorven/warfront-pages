// Sprachumschaltung Englisch/Deutsch. Funktioniert auch ohne DOM (Smoke-Test in Node).

const STORAGE_KEY = "warfront-pages-lang";
export const LANGS = ["en", "de"];

const en = {
  "meta.description": "WarFront.pages – OpenFront-inspired 2D territorial strategy game in the browser",
  "top.playerName": "Player name",
  "top.new": "New game",
  "top.save": "Save",
  "top.load": "Load",
  "top.lang": "Switch language",
  "panel.quick": "Quick select",
  "panel.diplomacy": "Diplomacy",
  "panel.leaderboard": "Leaderboard",
  "panel.highscores": "Online high scores",
  "panel.credit": "Map: WarFront.io (MIT) · Mechanics: OpenFront wiki (CC BY-SA 4.0)",
  "tool.attack": "Attack",
  "tool.leftClick": "Left click",
  "tool.city": "City",
  "tool.factory": "Factory",
  "tool.port": "Port",
  "tool.defense": "Post",
  "tool.silo": "Silo",
  "tool.sam": "SAM",
  "tool.atom": "Atom bomb",
  "tool.atomShort": "Atom",
  "tool.hydrogen": "H-bomb",
  "tool.warship": "Warship",
  "hint.default": "Left click attacks adjacent land. Right click opens the build menu.",
  "hint.attack": "Left click attacks adjacent land; right click opens the build or diplomacy menu.",
  "hint.mode": "{mode}: click a target. Right click opens the build menu.",
  "start.pick": "Click the map to choose your starting point.",
  "map.aria": "World map",
  "overlay.again": "Play again",
  "overlay.win": "Victory!",
  "overlay.lose": "Defeat",
  "overlay.text": "You reached {tiles} tiles and {score} points.",
  "dip.ally": "Alliance",
  "dip.allyFor": "Alliance {s} s",
  "dip.embargo": "Embargo",
  "dip.traitor": "Traitor",
  "dip.neutral": "neutral",
  "dip.break": "Break",
  "dip.betray": "Betray",
  "dip.trade": "Trade",
  "dip.gold": "+50k gold",
  "dip.troops": "+5k troops",
  "radial.build": "Build",
  "stats.player": "Player",
  "stats.gold": "Gold",
  "stats.troops": "Troops",
  "stats.tiles": "Tiles",
  "stats.cities": "Cities",
  "stats.warships": "Warships",
  "stats.traitor": "Traitor",
  "stats.tick": "Tick",
  "price.gold": "{n} gold",
  "price.silo": "{n} gold + silo",
  "board.tiles": "{name}: {n} tiles",
  "board.tiles.one": "{name}: 1 tile",
  "scores.empty": "No entries",
  "backend.checking": "Backend: checking …",
  "backend.on": "Backend: Supabase active",
  "backend.off": "Backend: local (Supabase not set up)",
  "neutral": "Neutral",
  "nation.USA": "North America",
  "nation.BRA": "South America",
  "nation.EUR": "Europe",
  "nation.NGA": "Africa",
  "nation.CHN": "Asia",
  "nation.AUS": "Oceania",
  "build.1": "City",
  "build.2": "Factory",
  "build.3": "Port",
  "build.4": "Defense post",
  "build.5": "Missile silo",
  "build.6": "SAM launcher",
  "log.spawn": "Spawn: {nation}. Expand your borders!",
  "log.traitor": "{nation} is a traitor (30 s, -50 % defense, -20 % attack speed).",
  "log.noAllianceToBreak": "There is no alliance to break.",
  "log.allianceBroken": "{a} broke the alliance with {b}.",
  "log.alreadyAllied": "You are already allied.",
  "log.allianceFormed": "Alliance with {nation} formed for 5 minutes.",
  "log.allianceRejected": "{nation} rejects the alliance.",
  "log.embargo": "Embargo imposed on {nation}.",
  "log.tradeAllowed": "Trade with {nation} allowed again.",
  "log.notEnoughGoldSend": "Not enough gold to send.",
  "log.goldAlliesOnly": "Gold can only be sent to allies.",
  "log.goldSent": "{n} gold sent to {nation}.",
  "log.troopsAlliesOnly": "Troops can only be sent to allies.",
  "log.troopsSent": "{n} troops sent to {nation}.",
  "log.warshipWater": "Warships are launched on water next to one of your ports.",
  "log.needPort": "This requires a finished port.",
  "log.notEnoughGold": "Not enough gold ({have}/{need}).",
  "log.warshipLaunched": "Warship launched.",
  "log.ownLandOnly": "You can only build on your own land.",
  "log.otherBuilding": "There is another building on this tile.",
  "log.underConstruction": "Building is still under construction.",
  "log.tooClose": "Too close to another building ({n} tiles apart required).",
  "log.portNeedsWater": "A port needs an adjacent water tile.",
  "log.upgraded": "{building} upgraded to level {level}.",
  "log.building": "{building} under construction.",
  "log.captured": "Captured: {x},{y}",
  "log.ownTerritory": "That is already your territory.",
  "log.noAttackAlly": "You can't attack allies – break the alliance first.",
  "log.adjacentOnly": "You can only attack directly adjacent land.",
  "log.attackFailed": "Attack failed – {have}/{need} troops.",
  "log.noSilo": "No missile silo with ammunition ready.",
  "log.nukeAtom": "Atom bomb launched!",
  "log.nukeHydrogen": "Hydrogen bomb launched!",
  "log.samIntercept": "SAM shot down a missile.",
  "log.impact": "Impact confirmed.",
  "log.warshipSunk": "One of your warships was sunk.",
  "log.enemyWarshipSunk": "Enemy warship sunk – veterancy increased.",
  "log.tradeShip": "Trade ship: +{n} gold",
  "log.tradeShipCaptured": "Trade ship captured: +{n} gold",
  "log.finished": "{building} completed.",
  "log.offersAlliance": "{nation} offers an alliance.",
  "log.loaded": "Game loaded.",
  "log.saved": "Game saved.",
  "log.saveFailed": "Saving failed.",
  "log.noSave": "No valid save game found.",
};

const de = {
  "meta.description": "WarFront.pages – OpenFront-inspiriertes 2D-Territorial-Strategiespiel im Browser",
  "top.playerName": "Spielername",
  "top.new": "Neues Spiel",
  "top.save": "Speichern",
  "top.load": "Laden",
  "top.lang": "Sprache wechseln",
  "panel.quick": "Schnellwahl",
  "panel.diplomacy": "Diplomatie",
  "panel.leaderboard": "Rangliste",
  "panel.highscores": "Online-Highscores",
  "panel.credit": "Karte: WarFront.io (MIT) · Mechaniken: OpenFront-Wiki (CC BY-SA 4.0)",
  "tool.attack": "Angriff",
  "tool.leftClick": "Linksklick",
  "tool.city": "Stadt",
  "tool.factory": "Fabrik",
  "tool.port": "Hafen",
  "tool.defense": "Posten",
  "tool.silo": "Silo",
  "tool.sam": "SAM",
  "tool.atom": "Atombombe",
  "tool.atomShort": "Atom",
  "tool.hydrogen": "H-Bombe",
  "tool.warship": "Kriegsschiff",
  "hint.default": "Linksklick greift angrenzendes Land an. Rechtsklick öffnet das Baumenü.",
  "hint.attack": "Linksklick greift angrenzendes Land an; Rechtsklick öffnet Bau- oder Diplomatiemenü.",
  "hint.mode": "{mode}: Ziel anklicken. Rechtsklick öffnet das Baumenü.",
  "start.pick": "Klicke auf die Karte, um deinen Startpunkt zu wählen.",
  "map.aria": "Weltkarte",
  "overlay.again": "Nochmal spielen",
  "overlay.win": "Sieg!",
  "overlay.lose": "Niederlage",
  "overlay.text": "Du hast {tiles} Felder und {score} Punkte erreicht.",
  "dip.ally": "Bündnis",
  "dip.allyFor": "Bündnis {s} s",
  "dip.embargo": "Embargo",
  "dip.traitor": "Verräter",
  "dip.neutral": "neutral",
  "dip.break": "Brechen",
  "dip.betray": "Verrat",
  "dip.trade": "Handel",
  "dip.gold": "+50k Gold",
  "dip.troops": "+5k Truppen",
  "radial.build": "Bau",
  "stats.player": "Spieler",
  "stats.gold": "Gold",
  "stats.troops": "Truppen",
  "stats.tiles": "Felder",
  "stats.cities": "Städte",
  "stats.warships": "Kriegsschiffe",
  "stats.traitor": "Verräter",
  "stats.tick": "Tick",
  "price.gold": "{n} Gold",
  "price.silo": "{n} Gold + Silo",
  "board.tiles": "{name}: {n} Felder",
  "board.tiles.one": "{name}: 1 Feld",
  "scores.empty": "Keine Einträge",
  "backend.checking": "Backend: wird geprüft …",
  "backend.on": "Backend: Supabase aktiv",
  "backend.off": "Backend: lokal (Supabase leer)",
  "neutral": "Neutral",
  "nation.USA": "Nordamerika",
  "nation.BRA": "Südamerika",
  "nation.EUR": "Europa",
  "nation.NGA": "Afrika",
  "nation.CHN": "Asien",
  "nation.AUS": "Ozeanien",
  "build.1": "Stadt",
  "build.2": "Fabrik",
  "build.3": "Hafen",
  "build.4": "Verteidigungsposten",
  "build.5": "Raketensilo",
  "build.6": "SAM-Stellung",
  "log.spawn": "Spawn: {nation}. Grenzen ausbreiten!",
  "log.traitor": "{nation} ist Verräter (30 s, -50 % Verteidigung, -20 % Angriffstempo).",
  "log.noAllianceToBreak": "Es besteht kein Bündnis, das gebrochen werden kann.",
  "log.allianceBroken": "{a} hat das Bündnis mit {b} gebrochen.",
  "log.alreadyAllied": "Ihr seid bereits verbündet.",
  "log.allianceFormed": "Bündnis mit {nation} für 5 Minuten geschlossen.",
  "log.allianceRejected": "{nation} lehnt das Bündnis ab.",
  "log.embargo": "Embargo gegen {nation} verhängt.",
  "log.tradeAllowed": "Handel mit {nation} wieder erlaubt.",
  "log.notEnoughGoldSend": "Zu wenig Gold, um es zu senden.",
  "log.goldAlliesOnly": "Gold kann nur an Verbündete gesendet werden.",
  "log.goldSent": "{n} Gold an {nation} gesendet.",
  "log.troopsAlliesOnly": "Truppen können nur an Verbündete gesendet werden.",
  "log.troopsSent": "{n} Truppen an {nation} gesendet.",
  "log.warshipWater": "Kriegsschiffe werden auf Wasser neben einem eigenen Hafen gestartet.",
  "log.needPort": "Dafür wird ein fertiger Hafen benötigt.",
  "log.notEnoughGold": "Zu wenig Gold ({have}/{need}).",
  "log.warshipLaunched": "Kriegsschiff gestartet.",
  "log.ownLandOnly": "Bauen nur auf eigenem Land.",
  "log.otherBuilding": "Auf diesem Feld steht ein anderes Gebäude.",
  "log.underConstruction": "Gebäude wird noch gebaut.",
  "log.tooClose": "Zu nah an einem anderen Gebäude ({n} Felder Abstand nötig).",
  "log.portNeedsWater": "Ein Hafen braucht einen Wasser-Nachbarn.",
  "log.upgraded": "{building} auf Stufe {level} ausgebaut.",
  "log.building": "{building} in Bau.",
  "log.captured": "Eingenommen: {x},{y}",
  "log.ownTerritory": "Das ist bereits dein Gebiet.",
  "log.noAttackAlly": "Verbündete greift man nicht an – erst das Bündnis brechen.",
  "log.adjacentOnly": "Nur direkt angrenzendes Land angreifbar.",
  "log.attackFailed": "Angriff gescheitert – {have}/{need} Truppen.",
  "log.noSilo": "Kein Raketensilo mit Munition bereit.",
  "log.nukeAtom": "Atombombe gestartet!",
  "log.nukeHydrogen": "Wasserstoffbombe gestartet!",
  "log.samIntercept": "SAM hat eine Rakete abgeschossen.",
  "log.impact": "Einschlag bestätigt.",
  "log.warshipSunk": "Eines deiner Kriegsschiffe wurde versenkt.",
  "log.enemyWarshipSunk": "Feindliches Kriegsschiff versenkt – Veterancy gestiegen.",
  "log.tradeShip": "Handelsschiff: +{n} Gold",
  "log.tradeShipCaptured": "Handelsschiff gekapert: +{n} Gold",
  "log.finished": "{building} fertiggestellt.",
  "log.offersAlliance": "{nation} bietet ein Bündnis an.",
  "log.loaded": "Spielstand geladen.",
  "log.saved": "Spielstand gespeichert.",
  "log.saveFailed": "Speichern fehlgeschlagen.",
  "log.noSave": "Kein gültiger Spielstand gefunden.",
};

const DICTS = { en, de };

function readStored() {
  try {
    const v = globalThis.localStorage?.getItem(STORAGE_KEY);
    return LANGS.includes(v) ? v : null;
  } catch {
    return null;
  }
}

let lang = readStored() || "en";

export function getLang() {
  return lang;
}

export function locale() {
  return lang === "de" ? "de-DE" : "en-US";
}

// Ganze Zahlen im Format der aktuellen Sprache (150,000 bzw. 150.000).
export function fmtNum(n) {
  return Math.floor(n).toLocaleString(locale());
}

// Fehlender Schluessel: erst andere Sprache, dann Fallback, nie ein Absturz.
export function t(key, params = {}, fallback) {
  const other = lang === "en" ? de : en;
  let text = DICTS[lang][key] ?? other[key] ?? fallback ?? key;
  for (const [name, value] of Object.entries(params)) {
    text = text.split(`{${name}}`).join(String(value));
  }
  return text;
}

// Plural: nutzt "<key>.one", wenn n === 1.
export function tn(key, n, params = {}) {
  const k = n === 1 && (`${key}.one` in en) ? `${key}.one` : key;
  return t(k, { n, ...params });
}

export function setLang(next) {
  if (!LANGS.includes(next)) return;
  lang = next;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, next);
  } catch {
    // Speicher gesperrt: gilt nur fuer diese Sitzung.
  }
}

export function nationName(n) {
  return n ? t(`nation.${n.short}`, {}, n.name) : t("neutral");
}

// Statische Texte: data-i18n (Text), data-i18n-aria (aria-label), data-i18n-placeholder.
export function applyStatic(root = globalThis.document) {
  if (!root) return;
  root.documentElement.lang = lang;
  root.querySelectorAll("[data-i18n]").forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });
  root.querySelectorAll("[data-i18n-aria]").forEach((node) => {
    node.setAttribute("aria-label", t(node.dataset.i18nAria));
  });
  const meta = root.querySelector('meta[name="description"]');
  if (meta) meta.setAttribute("content", t("meta.description"));
}
