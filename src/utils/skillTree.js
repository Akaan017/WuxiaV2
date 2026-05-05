// Skill trees per Dao path
// Each skill: { id, name, desc, maxRank, requires?, effect }
// Effects applied during combat or stat calculation

const SKILL_TREES = {
  Sword: [
    { id: 'sword_mastery',  name: '⚔️ Sword Mastery',    desc: 'Each rank: +5% ATK with sword moves.',         maxRank: 5, requires: null },
    { id: 'swift_blade',    name: '💨 Swift Blade',        desc: 'Each rank: +4% SPD.',                         maxRank: 3, requires: 'sword_mastery:2' },
    { id: 'keen_edge',      name: '🔪 Keen Edge',          desc: 'Each rank: +3% crit chance.',                 maxRank: 3, requires: 'sword_mastery:2' },
    { id: 'sword_domain',   name: '🌌 Sword Domain',       desc: 'Passive: reduce enemy DEF by 10% per rank.',  maxRank: 3, requires: 'swift_blade:2' },
    { id: 'ten_thousand',   name: '🌧️ Ten Thousand Cuts',  desc: 'Unlocks combo bonus: Sword Strike → Flying Sword = +40% damage.', maxRank: 1, requires: 'keen_edge:2' },
    { id: 'immortal_sword', name: '✨ Immortal Sword Art', desc: 'Ultimate: Void Slash power ×2, once per battle.', maxRank: 1, requires: 'sword_domain:2' },
  ],
  Flame: [
    { id: 'flame_mastery',  name: '🔥 Flame Mastery',     desc: 'Each rank: +5% Special ATK.',                 maxRank: 5, requires: null },
    { id: 'burning_soul',   name: '🔴 Burning Soul',       desc: 'Burn DoT damage +20% per rank.',              maxRank: 3, requires: 'flame_mastery:2' },
    { id: 'flame_body',     name: '🛡️ Flame Body',         desc: 'Attackers who hit you take 5% of dmg as burn per rank.', maxRank: 3, requires: 'flame_mastery:2' },
    { id: 'phoenix_heart',  name: '🐦 Phoenix Heart',      desc: 'Phoenix Rebirth heals +15% HP per rank.',     maxRank: 3, requires: 'burning_soul:2' },
    { id: 'flame_combo',    name: '💥 Scorching Combo',    desc: 'Unlocks combo: Scorching Palm → Flame Burst = guaranteed burn.', maxRank: 1, requires: 'flame_body:2' },
    { id: 'true_flame',     name: '☀️ True Flame Ascension',desc: 'Ultimate: True Sun Fire power ×2.5, once per battle.', maxRank: 1, requires: 'phoenix_heart:2' },
  ],
  Shadow: [
    { id: 'shadow_mastery', name: '🌑 Shadow Mastery',     desc: 'Each rank: +5% SPD.',                         maxRank: 5, requires: null },
    { id: 'venom_art',      name: '☠️ Venom Art',           desc: 'Bleed/Poison DoT +20% per rank.',             maxRank: 3, requires: 'shadow_mastery:2' },
    { id: 'death_step',     name: '👻 Death Step',          desc: 'Each rank: +5% evasion chance.',              maxRank: 3, requires: 'shadow_mastery:2' },
    { id: 'soul_devour',    name: '💀 Soul Devour',         desc: 'Soul Drain lifesteal +10% per rank.',         maxRank: 3, requires: 'venom_art:2' },
    { id: 'shadow_combo',   name: '🎯 Shadow Combo',        desc: 'Unlocks combo: Shadow Step → Dark Stab = pierce + bleed.', maxRank: 1, requires: 'death_step:2' },
    { id: 'death_god',      name: '💀 Death God Descent',  desc: 'Ultimate: Death Mark deals triple damage once per battle.', maxRank: 1, requires: 'soul_devour:2' },
  ],
  Nature: [
    { id: 'nature_mastery', name: '🌿 Nature Mastery',     desc: 'Each rank: +5% HP and DEF.',                  maxRank: 5, requires: null },
    { id: 'iron_bark',      name: '🪨 Iron Bark',           desc: 'DEF +4% per rank.',                           maxRank: 3, requires: 'nature_mastery:2' },
    { id: 'life_force',     name: '💚 Life Force',          desc: 'Healing moves +15% per rank.',                maxRank: 3, requires: 'nature_mastery:2' },
    { id: 'root_mastery',   name: '🌳 Root Mastery',        desc: 'Root Prison stun chance +10% per rank.',      maxRank: 3, requires: 'life_force:2' },
    { id: 'nature_combo',   name: '🌲 Ancient Combo',       desc: 'Unlocks combo: Healing Mist → Vine Whip = attack heals 30% of damage dealt.', maxRank: 1, requires: 'iron_bark:2' },
    { id: 'world_tree',     name: '🌍 World Tree Avatar',   desc: 'Ultimate: World Tree Slam hits twice once per battle.', maxRank: 1, requires: 'root_mastery:2' },
  ],
  Lightning: [
    { id: 'lightning_mastery', name: '⚡ Lightning Mastery', desc: 'Each rank: +5% ATK and SPD.',               maxRank: 5, requires: null },
    { id: 'chain_lightning',   name: '🔗 Chain Lightning',   desc: 'Each rank: 10% chance to hit twice.',       maxRank: 3, requires: 'lightning_mastery:2' },
    { id: 'thunder_body',      name: '💪 Thunder Body',       desc: 'Each rank: stun chance on attacks +5%.',   maxRank: 3, requires: 'lightning_mastery:2' },
    { id: 'storm_surge',       name: '🌀 Storm Surge',        desc: 'Storm Aura now also raises SPD per rank.',  maxRank: 3, requires: 'chain_lightning:2' },
    { id: 'lightning_combo',   name: '⚡ Thunder Combo',      desc: 'Unlocks combo: Thunder Step → Lightning Strike = guaranteed stun.', maxRank: 1, requires: 'thunder_body:2' },
    { id: 'heavenly_tribulation', name: '🌌 Heavenly Tribulation', desc: 'Ultimate: Nine Heaven Thunder hits all effects simultaneously once per battle.', maxRank: 1, requires: 'storm_surge:2' },
  ],
};

function getSkillTree(daoPath) {
  return SKILL_TREES[daoPath] || [];
}

function getSkillLevel(player, skillId) {
  return (player.skillTree || {})[skillId] || 0;
}

function canLearnSkill(player, skill) {
  if (!skill.requires) return true;
  const [reqId, reqRank] = skill.requires.split(':');
  return getSkillLevel(player, reqId) >= parseInt(reqRank);
}

function learnSkill(player, skillId) {
  const tree = getSkillTree(player.daoPath);
  const skill = tree.find(s => s.id === skillId);
  if (!skill) return { ok: false, reason: 'Skill not found.' };
  if (!canLearnSkill(player, skill)) return { ok: false, reason: `Requires **${skill.requires}** first.` };

  const current = getSkillLevel(player, skillId);
  if (current >= skill.maxRank) return { ok: false, reason: 'Already at max rank.' };

  const cost = (current + 1) * 2; // 2, 4, 6... skill points
  if ((player.skillPoints || 0) < cost) return { ok: false, reason: `Need **${cost} skill points** (have ${player.skillPoints || 0}).` };

  player.skillTree[skillId] = current + 1;
  player.skillPoints -= cost;
  return { ok: true, newRank: current + 1 };
}

// Compute stat bonuses from skill tree
function getSkillStatBonuses(player) {
  const bonuses = { atkPct: 0, defPct: 0, spdPct: 0, spePct: 0, hpPct: 0, critBonus: 0, evasion: 0 };
  const tree = getSkillTree(player.daoPath);
  const skills = player.skillTree || {};

  for (const skill of tree) {
    const rank = skills[skill.id] || 0;
    if (!rank) continue;
    switch (skill.id) {
      case 'sword_mastery':   bonuses.atkPct += rank * 0.05; break;
      case 'swift_blade':     bonuses.spdPct += rank * 0.04; break;
      case 'keen_edge':       bonuses.critBonus += rank * 0.03; break;
      case 'flame_mastery':   bonuses.spePct += rank * 0.05; break;
      case 'shadow_mastery':  bonuses.spdPct += rank * 0.05; break;
      case 'death_step':      bonuses.evasion += rank * 0.05; break;
      case 'nature_mastery':  bonuses.hpPct  += rank * 0.05; bonuses.defPct += rank * 0.05; break;
      case 'iron_bark':       bonuses.defPct += rank * 0.04; break;
      case 'lightning_mastery': bonuses.atkPct += rank * 0.05; bonuses.spdPct += rank * 0.05; break;
    }
  }
  return bonuses;
}

// Check for combos
const COMBOS = {
  ten_thousand:    { prev: 'sword_strike',  cur: 'flying_sword',  bonus: 1.4,  effect: null,  label: '🌟 Combo: Swift Follow-up!' },
  flame_combo:     { prev: 'scorching_palm',cur: 'flame_burst',   bonus: 1.0,  effect: 'burn_force', label: '🌟 Combo: Incinerate!' },
  shadow_combo:    { prev: 'shadow_step',   cur: 'dark_stab',     bonus: 1.0,  effect: 'pierce_bleed', label: '🌟 Combo: Shadow Assassination!' },
  nature_combo:    { prev: 'healing_mist',  cur: 'vine_whip',     bonus: 1.0,  effect: 'lifesteal30', label: '🌟 Combo: Life Drain Lash!' },
  lightning_combo: { prev: 'thunder_step',  cur: 'lightning_strike', bonus: 1.0, effect: 'stun_force', label: '🌟 Combo: Thunder Lock!' },
};

function checkCombo(player, prevMoveId, curMoveId) {
  for (const [skillId, combo] of Object.entries(COMBOS)) {
    if (combo.prev === prevMoveId && combo.cur === curMoveId) {
      if (getSkillLevel(player, skillId) >= 1) return combo;
    }
  }
  return null;
}

module.exports = { SKILL_TREES, getSkillTree, getSkillLevel, canLearnSkill, learnSkill, getSkillStatBonuses, checkCombo, COMBOS };
