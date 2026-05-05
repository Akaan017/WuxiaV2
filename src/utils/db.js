const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function loadDB(name) {
  const file = path.join(DATA_DIR, `${name}.json`);
  if (!fs.existsSync(file)) return {};
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function saveDB(name, data) {
  const file = path.join(DATA_DIR, `${name}.json`);
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

// ── Players ──────────────────────────────────────────────────────────────────

function getPlayer(userId) {
  const db = loadDB('players');
  return db[userId] || null;
}

function savePlayer(userId, data) {
  const db = loadDB('players');
  db[userId] = data;
  saveDB('players', db);
}

function getAllPlayers() {
  return loadDB('players');
}

function createPlayer(userId, username, daoPath) {
  const player = {
    userId,
    username,
    daoPath,
    realmIndex: 0,
    stageIndex: 0,
    exp: 0,
    spiritStones: 100,
    spiritRoot: rollSpiritRoot(),
    bloodline: rollBloodline(),
    stats: getBaseStats(daoPath),
    inventory: [],
    equipment: { weapon: null, armor: null, accessory: null },
    sect: null,
    sectRank: null,
    battleRecord: { wins: 0, losses: 0, pveLosses: 0, pveWins: 0 },
    titles: [],
    reputation: 0,   // positive = prestige, negative = infamy
    skillPoints: 0,
    skillTree: {},   // e.g. { sword_mastery: 2, swift_blade: 1 }
    lifespan: 100,   // years, extended per realm
    age: 16,
    dailyFortune: null,
    lastFortune: null,
    lastTrain: null,
    lastMission: null,
    lastDungeon: null,
    lastGamble: null,
    lastExplore: null,
    lastMeditate: null,
    lastCultivate: null,
    lastCollect: null,
    meditationQi: 0,
    loginStreak: 0,
    lastStreakDate: null,
    pendingTribulation: null,
    comboPrev: null, // last move id for combo tracking
    dungeonStreak: 0,
    expBoost: null,
    pets: [],
    activePet: null,
    reincarnations: 0,
    reincarnationHistory: [],
    legacyTitles: [],
    prestige: null,
    createdAt: Date.now(),
  };
  savePlayer(userId, player);
  return player;
}

// ── Sects ────────────────────────────────────────────────────────────────────

function getSect(name) {
  const db = loadDB('sects');
  return db[name] || null;
}

function saveSect(name, data) {
  const db = loadDB('sects');
  db[name] = data;
  saveDB('sects', db);
}

function getAllSects() {
  return loadDB('sects');
}

function deleteSect(name) {
  const db = loadDB('sects');
  delete db[name];
  saveDB('sects', db);
}

// ── World Events ─────────────────────────────────────────────────────────────

function getWorldEvent() {
  const db = loadDB('world');
  return db.activeEvent || null;
}

function setWorldEvent(event) {
  const db = loadDB('world');
  db.activeEvent = event;
  saveDB('world', db);
}

function clearWorldEvent() {
  const db = loadDB('world');
  db.activeEvent = null;
  saveDB('world', db);
}

// ── Auction House ─────────────────────────────────────────────────────────────

function getAuctions() {
  return loadDB('auctions');
}

function saveAuction(id, data) {
  const db = loadDB('auctions');
  db[id] = data;
  saveDB('auctions', db);
}

function deleteAuction(id) {
  const db = loadDB('auctions');
  delete db[id];
  saveDB('auctions', db);
}

// ── Crafting Materials ────────────────────────────────────────────────────────

function getCraftingMaterials() {
  return loadDB('materials');
}

function saveMaterials(data) {
  saveDB('materials', data);
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function rollSpiritRoot() {
  const roll = Math.random();
  if (roll < 0.01) return { grade: 'Heavenly', multiplier: 2.0 };
  if (roll < 0.05) return { grade: 'Earth', multiplier: 1.5 };
  if (roll < 0.15) return { grade: 'Profound', multiplier: 1.3 };
  if (roll < 0.40) return { grade: 'Common', multiplier: 1.1 };
  return { grade: 'Dull', multiplier: 0.9 };
}

function getBaseStats(daoPath) {
  const bases = {
    Sword:     { hp: 90,  attack: 14, defense: 8,  speed: 12, special: 10 },
    Flame:     { hp: 80,  attack: 16, defense: 6,  speed: 10, special: 14 },
    Shadow:    { hp: 85,  attack: 12, defense: 8,  speed: 16, special: 10 },
    Nature:    { hp: 100, attack: 10, defense: 12, speed: 8,  special: 12 },
    Lightning: { hp: 75,  attack: 15, defense: 6,  speed: 18, special: 8  },
  };
  return bases[daoPath] || bases.Sword;
}

function rollBloodline() {
  const roll = Math.random();
  if (roll < 0.005) return { name: 'True Dragon',    emoji: '🐲', passive: 'dragon',    desc: 'Immune to fear. +20% all stats.' };
  if (roll < 0.02)  return { name: 'Phoenix',        emoji: '🐦', passive: 'phoenix',   desc: 'Revive once per battle at 30% HP.' };
  if (roll < 0.05)  return { name: 'Demon God',      emoji: '😈', passive: 'demon',     desc: '+25% ATK. Skills may terrify foes.' };
  if (roll < 0.10)  return { name: 'Celestial',      emoji: '👼', passive: 'celestial', desc: '+15% Special. Holy damage ignores DEF.' };
  if (roll < 0.20)  return { name: 'Ancient Beast',  emoji: '🦁', passive: 'beast',     desc: '+15% HP and DEF.' };
  if (roll < 0.40)  return { name: 'Spirit Vein',    emoji: '💎', passive: 'vein',      desc: '+10% EXP and Spirit Stone drops.' };
  return               { name: 'Mortal',           emoji: '👤', passive: 'none',     desc: 'No special bloodline ability.' };
}

module.exports = {
  getPlayer, savePlayer, getAllPlayers, createPlayer,
  getSect, saveSect, getAllSects, deleteSect,
  getWorldEvent, setWorldEvent, clearWorldEvent,
  getAuctions, saveAuction, deleteAuction,
  getCraftingMaterials, saveMaterials,
  rollSpiritRoot, rollBloodline, getBaseStats,
};
