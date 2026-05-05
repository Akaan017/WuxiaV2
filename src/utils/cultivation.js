const REALMS = [
  { name: 'Mortal',                emoji: '🌱', expPerStage: 80,        tier: 1, statMult: 1.20 },
  { name: 'Qi Condensation',       emoji: '💨', expPerStage: 200,       tier: 1, statMult: 1.22 },
  { name: 'Foundation Building',   emoji: '🏗️',  expPerStage: 450,       tier: 1, statMult: 1.24 },
  { name: 'Core Formation',        emoji: '💠', expPerStage: 900,       tier: 1, statMult: 1.26 },
  { name: 'Nascent Soul',          emoji: '👁️',  expPerStage: 1800,      tier: 1, statMult: 1.30 },
  { name: 'Soul Transformation',   emoji: '🔮', expPerStage: 3500,      tier: 2, statMult: 1.30 },
  { name: 'Void Refinement',       emoji: '🌀', expPerStage: 6500,      tier: 2, statMult: 1.32 },
  { name: 'Spirit Severing',       emoji: '⚔️',  expPerStage: 12000,     tier: 2, statMult: 1.32 },
  { name: 'Dao Seeking',           emoji: '🔍', expPerStage: 22000,     tier: 2, statMult: 1.34 },
  { name: 'Dao Comprehension',     emoji: '📜', expPerStage: 40000,     tier: 2, statMult: 1.36 },
  { name: 'Earthly Immortal',      emoji: '🌿', expPerStage: 75000,     tier: 3, statMult: 1.36 },
  { name: 'True Immortal',         emoji: '✨', expPerStage: 140000,    tier: 3, statMult: 1.38 },
  { name: 'Grand Immortal',        emoji: '🌟', expPerStage: 260000,    tier: 3, statMult: 1.40 },
  { name: 'Immortal King',         emoji: '👑', expPerStage: 480000,    tier: 3, statMult: 1.42 },
  { name: 'Immortal Emperor',      emoji: '⚜️',  expPerStage: 900000,    tier: 3, statMult: 1.45 },
  { name: 'Half-Step Divine',      emoji: '🌤️', expPerStage: 1700000,   tier: 4, statMult: 1.45 },
  { name: 'Divine Realm',          emoji: '⚡', expPerStage: 3200000,   tier: 4, statMult: 1.48 },
  { name: 'Divine Lord',           emoji: '🌩️', expPerStage: 6000000,   tier: 4, statMult: 1.50 },
  { name: 'Divine Sovereign',      emoji: '🌪️', expPerStage: 11000000,  tier: 4, statMult: 1.52 },
  { name: 'Divine Emperor',        emoji: '🌈', expPerStage: 20000000,  tier: 4, statMult: 1.55 },
  { name: 'Heavenly Sovereign',    emoji: '🌙', expPerStage: 38000000,  tier: 5, statMult: 1.55 },
  { name: 'Celestial Sovereign',   emoji: '🌠', expPerStage: 70000000,  tier: 5, statMult: 1.58 },
  { name: 'Primordial Sovereign',  emoji: '🌌', expPerStage: 130000000, tier: 5, statMult: 1.60 },
  { name: 'Chaos Sovereign',       emoji: '🌑', expPerStage: 240000000, tier: 5, statMult: 1.62 },
  { name: 'Eternal Sovereign',     emoji: '♾️',  expPerStage: 450000000, tier: 5, statMult: 1.65 },
  { name: 'Transcendence',         emoji: '☀️', expPerStage: 850000000, tier: 6, statMult: 1.65 },
  { name: 'Dao Origin',            emoji: '🔆', expPerStage: 1600000000,tier: 6, statMult: 1.70 },
  { name: 'World Creator',         emoji: '🌍', expPerStage: 3000000000,tier: 6, statMult: 1.75 },
  { name: 'Heaven Defier',         emoji: '💥', expPerStage: 6000000000,tier: 6, statMult: 1.80 },
  { name: 'Dao Ancestor',          emoji: '🌌', expPerStage: Infinity,  tier: 6, statMult: 2.00 },
];

const STAGES = ['Early', 'Middle', 'Late', 'Peak', 'Pinnacle'];
const PINNACLE_STAGE = 4; // index of Pinnacle

const TIER_NAMES = {
  1: '🌱 Mortal Path',   2: '🔮 Spirit Path',
  3: '✨ Immortal Path', 4: '⚡ Divine Path',
  5: '🌙 Sovereign Path',6: '☀️ Transcendent Path',
};

const FINAL_REALM_INDEX = REALMS.length - 1;

function getRealmLabel(player) {
  const realm = REALMS[player.realmIndex];
  if (!realm) return '❓ Unknown';
  if (player.realmIndex === FINAL_REALM_INDEX) return `${realm.emoji} ${realm.name}`;
  return `${realm.emoji} ${STAGES[player.stageIndex]} ${realm.name}`;
}

function getExpNeeded(player) {
  const realm = REALMS[player.realmIndex];
  if (!realm || realm.expPerStage === Infinity) return Infinity;
  return realm.expPerStage;
}

// ── addExp ────────────────────────────────────────────────────────────────────
// Returns: { gained, breakthroughs, tribulations }
// tribulations = array of realm names that now require a tribulation battle
function addExp(player, amount) {
  const multiplied = Math.floor(amount * (player.spiritRoot?.multiplier || 1));
  player.exp += multiplied;
  const breakthroughs = [];
  const tribulations  = []; // realms where player hit Pinnacle and must fight

  let safety = 0;
  while (safety++ < 50) {
    const needed = getExpNeeded(player);
    if (needed === Infinity || player.exp < needed) break;

    // Don't auto-advance from Pinnacle — require tribulation
    if (player.stageIndex === PINNACLE_STAGE) {
      // Cap EXP at needed-1 so they don't over-flow, set pending tribulation
      player.exp = needed - 1;
      if (!player.pendingTribulation) {
        player.pendingTribulation = {
          realmIndex: player.realmIndex,
          realmName:  REALMS[player.realmIndex].name,
          attempts:   0,
        };
        tribulations.push(REALMS[player.realmIndex].name);
      }
      break;
    }

    player.exp -= needed;

    if (player.stageIndex < PINNACLE_STAGE) {
      player.stageIndex++;
      breakthroughs.push(`${STAGES[player.stageIndex]} ${REALMS[player.realmIndex].name}`);
    } else if (player.realmIndex < FINAL_REALM_INDEX) {
      // Advance to next realm (only reached here after tribulation clears Pinnacle)
      player.realmIndex++;
      player.stageIndex = 0;
      const newRealm = REALMS[player.realmIndex];
      breakthroughs.push(`${newRealm.emoji} ${newRealm.name}`);
      const mult = newRealm.statMult || 1.25;
      const s = player.stats;
      Object.keys(s).forEach(k => { s[k] = Math.floor(s[k] * mult); });
      if (player.realmIndex % 5 === 0) {
        player.skillPoints = (player.skillPoints || 0) + 1;
        breakthroughs.push(`📈 +1 Skill Point from tier breakthrough!`);
      }
    }
  }

  return { gained: multiplied, breakthroughs, tribulations };
}

// Called after winning a tribulation — advance from Pinnacle to next realm
function completeTribulation(player) {
  if (!player.pendingTribulation) return false;
  player.pendingTribulation = null;
  player.exp = 0;

  if (player.realmIndex < FINAL_REALM_INDEX) {
    player.realmIndex++;
    player.stageIndex = 0;
    const newRealm = REALMS[player.realmIndex];
    const mult = newRealm.statMult || 1.25;
    const s = player.stats;
    Object.keys(s).forEach(k => { s[k] = Math.floor(s[k] * mult); });
    if (player.realmIndex % 5 === 0) {
      player.skillPoints = (player.skillPoints || 0) + 1;
    }
    return newRealm;
  }
  return null;
}

function getCombatPower(player) {
  const realmPower = (player.realmIndex * 5 + player.stageIndex) * 80;
  const statPower  = Object.values(player.stats || {}).reduce((a, b) => a + b, 0);
  const rootMult   = player.spiritRoot?.multiplier || 1;
  return Math.floor((realmPower + statPower) * rootMult);
}

function getTrainExp(player) {
  const realm = REALMS[player.realmIndex];
  if (!realm || realm.expPerStage === Infinity) return 0;
  const pct = 0.004 + Math.random() * 0.003;
  return Math.max(50, Math.floor(realm.expPerStage * pct));
}

function getExpProgress(player) {
  const needed = getExpNeeded(player);
  if (needed === Infinity) return '`██████████` MAX';
  const pct    = Math.min(100, Math.floor((player.exp / needed) * 100));
  const filled = Math.round(pct / 10);
  const bar    = '█'.repeat(filled) + '░'.repeat(10 - filled);
  if (player.pendingTribulation) return `\`${bar}\` ${player.exp.toLocaleString()} / ${needed.toLocaleString()} ⚡ **TRIBULATION PENDING**`;
  return `\`${bar}\` ${player.exp.toLocaleString()} / ${needed.toLocaleString()} (${pct}%)`;
}

function getTierLabel(realmIndex) {
  const realm = REALMS[realmIndex];
  return TIER_NAMES[realm?.tier] || '?';
}

module.exports = {
  REALMS, STAGES, TIER_NAMES, FINAL_REALM_INDEX, PINNACLE_STAGE,
  getRealmLabel, getExpNeeded, addExp, getCombatPower, getTierLabel,
  getTrainExp, getExpProgress, completeTribulation,
};
