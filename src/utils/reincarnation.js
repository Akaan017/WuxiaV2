// ── Reincarnation System ──────────────────────────────────────────────────────
// Only available at Transcendence realm (realmIndex 9)
// Player sacrifices their character to be reborn as Mortal
// but retains: prestige bonuses, legacy titles, pets, and a portion of stones

// ── Prestige Bonuses (stack per reincarnation) ────────────────────────────────
const PRESTIGE_BONUSES = [
  // 1st reincarnation
  { rank: 1, title: '🔄 First Reborn',      expBonus: 0.10, stoneBonus: 0.05, statBonus: 0.05, startStones: 500  },
  // 2nd
  { rank: 2, title: '🌀 Twice Reborn',      expBonus: 0.20, stoneBonus: 0.10, statBonus: 0.10, startStones: 1000 },
  // 3rd
  { rank: 3, title: '💠 Thrice Reborn',     expBonus: 0.30, stoneBonus: 0.15, statBonus: 0.15, startStones: 2000 },
  // 4th
  { rank: 4, title: '🌟 Ascendant',         expBonus: 0.45, stoneBonus: 0.20, statBonus: 0.20, startStones: 3500 },
  // 5th
  { rank: 5, title: '☀️ Eternal Cultivator', expBonus: 0.60, stoneBonus: 0.30, statBonus: 0.30, startStones: 5000 },
  // 6th+
  { rank: 99, title: '🌌 Dao Ancestor',     expBonus: 0.75, stoneBonus: 0.40, statBonus: 0.40, startStones: 7500 },
];

function getPrestigeBonus(reincarnations) {
  if (!reincarnations || reincarnations === 0) return null;
  for (let i = PRESTIGE_BONUSES.length - 1; i >= 0; i--) {
    if (reincarnations >= PRESTIGE_BONUSES[i].rank) return PRESTIGE_BONUSES[i];
  }
  return null;
}

// ── What carries over on reincarnation ───────────────────────────────────────
function performReincarnation(player, newDaoPath) {
  const reincCount  = (player.reincarnations || 0) + 1;
  const bonus       = PRESTIGE_BONUSES[Math.min(reincCount - 1, PRESTIGE_BONUSES.length - 1)];
  const startStones = bonus.startStones + Math.floor(player.spiritStones * 0.10); // keep 10% of old stones

  // Build legacy record
  const legacy = {
    daoPath:      player.daoPath,
    peakRealm:    require('./cultivation').getRealmLabel(player),
    pvpWins:      player.battleRecord.wins,
    pveWins:      player.battleRecord.pveWins || 0,
    spiritRoot:   player.spiritRoot.grade,
    bloodline:    player.bloodline?.name || 'Mortal',
    reincarnatedAt: Date.now(),
  };

  // Keep: pets, legacy titles list, reincarnation history, bloodline
  const legacyTitles = [
    ...(player.legacyTitles || []),
    bonus.title,
    ...player.titles.filter(t => !( player.legacyTitles || []).includes(t)),
  ];

  // Build new player state
  const { getBaseStats } = require('./db');
  const { rollSpiritRoot, rollBloodline } = require('./db');
  const newStats = getBaseStats(newDaoPath);

  // Apply stat bonus from prestige (permanent flat boost)
  const statMult = 1 + bonus.statBonus;
  Object.keys(newStats).forEach(k => { newStats[k] = Math.floor(newStats[k] * statMult); });

  const newPlayer = {
    // Identity
    userId:       player.userId,
    username:     player.username,
    daoPath:      newDaoPath,
    // Fresh progression
    realmIndex:   0,
    stageIndex:   0,
    exp:          0,
    spiritStones: startStones,
    spiritRoot:   rollSpiritRoot(), // reroll spirit root
    bloodline:    player.bloodline, // bloodline stays
    stats:        newStats,
    // Gear reset
    inventory:    [],
    equipment:    { weapon: null, armor: null, accessory: null },
    // Pets carry over
    pets:         player.pets || [],
    activePet:    player.activePet || null,
    // Sect reset
    sect:         null,
    sectRank:     null,
    // Records reset
    battleRecord: { wins: 0, losses: 0, pveWins: 0, pveLosses: 0 },
    // Titles — only legacy titles remain
    titles:       [],
    legacyTitles,
    // Reputation reset
    reputation:   0,
    // Skills reset
    skillPoints:  1, // bonus skill point to start
    skillTree:    {},
    // Prestige
    reincarnations: reincCount,
    prestige:       bonus,
    reincarnationHistory: [...(player.reincarnationHistory || []), legacy],
    // Lifespan
    lifespan:     100,
    age:          16,
    // Cooldowns
    lastTrain:    null,
    lastMission:  null,
    lastDungeon:  null,
    lastGamble:   null,
    lastExplore:  null,
    lastMeditate: null,
    lastCultivate: null,
    lastCollect: null,
    meditationQi: 0,
    loginStreak: 0,
    lastStreakDate: null,
    // Misc
    dailyFortune: null,
    lastFortune:  null,
    comboPrev:    null,
    dungeonStreak: 0,
    expBoost:     null,
    createdAt:    player.createdAt, // original creation date preserved
    reincarnatedAt: Date.now(),
  };

  return { newPlayer, bonus, legacy, reincCount, startStones };
}

// Apply prestige bonuses to addExp result
function applyPrestigeExpBonus(player, baseExp) {
  const bonus = getPrestigeBonus(player.reincarnations);
  if (!bonus) return baseExp;
  return Math.floor(baseExp * (1 + bonus.expBonus));
}

// Apply prestige stone bonus
function applyPrestigeStoneBonu(player, baseStones) {
  const bonus = getPrestigeBonus(player.reincarnations);
  if (!bonus) return baseStones;
  return Math.floor(baseStones * (1 + bonus.stoneBonus));
}

module.exports = {
  PRESTIGE_BONUSES,
  getPrestigeBonus,
  performReincarnation,
  applyPrestigeExpBonus,
  applyPrestigeStoneBonu,
};
