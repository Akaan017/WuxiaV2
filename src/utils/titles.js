// All available titles and the conditions to earn them
const TITLES = [
  // Battle
  { id: 'first_blood',    name: '🩸 First Blood',         check: p => p.battleRecord.wins >= 1 },
  { id: 'warrior',        name: '⚔️ Warrior',              check: p => p.battleRecord.wins >= 10 },
  { id: 'battle_hardened',name: '🛡️ Battle-Hardened',      check: p => p.battleRecord.wins >= 50 },
  { id: 'warlord',        name: '👑 Warlord',              check: p => p.battleRecord.wins >= 100 },
  { id: 'undefeated',     name: '🌟 Undefeated',           check: p => p.battleRecord.wins >= 10 && p.battleRecord.losses === 0 },
  // PvE
  { id: 'beast_slayer',   name: '🐉 Beast Slayer',         check: p => (p.battleRecord.pveWins||0) >= 10 },
  { id: 'dungeon_master', name: '🏚️ Dungeon Master',        check: p => (p.dungeonStreak||0) >= 5 },
  // Cultivation tiers
  { id: 't1_complete', name: '🔮 Spirit Path Seeker',     check: p => p.realmIndex >= 5  },
  { id: 't2_complete', name: '✨ Immortal Aspirant',      check: p => p.realmIndex >= 10 },
  { id: 't3_complete', name: '⚡ Divine Touched',         check: p => p.realmIndex >= 15 },
  { id: 't4_complete', name: '🌙 Sovereign Blooded',      check: p => p.realmIndex >= 20 },
  { id: 't5_complete', name: '☀️ Transcendent One',       check: p => p.realmIndex >= 25 },
  { id: 'dao_ancestor',name: '🌌 Dao Ancestor',           check: p => p.realmIndex >= 29 },
  // Spirit Root
  { id: 'heaven_root',    name: '🌌 Heavenly Root',        check: p => p.spiritRoot?.grade === 'Heavenly' },
  { id: 'earth_root',     name: '🌍 Earth Root',           check: p => p.spiritRoot?.grade === 'Earth' },
  // Wealth
  { id: 'rich',           name: '💰 Stone Rich',           check: p => p.spiritStones >= 1000 },
  { id: 'tycoon',         name: '💎 Stone Tycoon',         check: p => p.spiritStones >= 10000 },
  // Bloodline
  { id: 'dragon_heir',    name: '🐲 Dragon Heir',          check: p => p.bloodline?.passive === 'dragon' },
  { id: 'phoenix_born',   name: '🐦 Phoenix-Born',         check: p => p.bloodline?.passive === 'phoenix' },
  // Sect
  { id: 'sect_founder',   name: '🏯 Sect Founder',         check: p => !!p.sect },
  // Skills
  { id: 'dao_master',     name: '📜 Dao Master',           check: p => Object.values(p.skillTree||{}).reduce((a,b)=>a+b,0) >= 10 },
  // Reputation
  { id: 'venerated',      name: '🙏 Venerated Elder',      check: p => (p.reputation||0) >= 50 },
  { id: 'infamy',         name: '😈 Demon Cultivator',     check: p => (p.reputation||0) <= -30 },
  // Pets
  { id: 'beast_tamer',    name: '🐾 Beast Tamer',          check: p => (p.pets||[]).length >= 1 },
  { id: 'menagerie',      name: '🦁 Grand Menagerie',      check: p => (p.pets||[]).length >= 4 },
  { id: 'legendary_bond', name: '🐲 Legendary Bond',       check: p => (p.pets||[]).some(pt => pt.rarity === 'legendary') },
  { id: 'pet_master',     name: '⭐ Pet Master',           check: p => (p.pets||[]).some(pt => pt.level >= 50) },
  // Reincarnation
  { id: 'reborn',         name: '🔄 Once Reborn',          check: p => (p.reincarnations||0) >= 1 },
  { id: 'eternal',        name: '♾️ Eternal Cycle',        check: p => (p.reincarnations||0) >= 3 },
  // Streak
  { id: 'streak_7',       name: '🔥 Devoted Disciple',     check: p => (p.loginStreak||0) >= 7 },
  { id: 'streak_30',      name: '💫 Unwavering Heart',     check: p => (p.loginStreak||0) >= 30 },
  { id: 'streak_100',     name: '👑 Eternal Disciple',     check: p => (p.loginStreak||0) >= 100 },
];

function checkTitles(player) {
  if (!player.titles) player.titles = [];
  const newTitles = [];
  for (const title of TITLES) {
    if (!player.titles.includes(title.name) && title.check(player)) {
      player.titles.push(title.name);
      newTitles.push(title.name);
    }
  }
  return newTitles;
}

function getAllTitles() { return TITLES; }

module.exports = { checkTitles, getAllTitles, TITLES };
