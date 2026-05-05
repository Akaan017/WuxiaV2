// Each move: { name, type, power, accuracy, pp, effect?, description }
// types: attack, special, defense, utility
// effects: burn, stun, bleed, heal, boost_atk, boost_def, boost_spd, drain, pierce, lifesteal

const DAO_MOVES = {
  Sword: [
    { id: 'sword_strike',    name: '⚔️ Sword Strike',      type: 'attack',  power: 40, accuracy: 100, pp: 30, description: 'A clean, precise slash.' },
    { id: 'flying_sword',    name: '🗡️ Flying Sword',       type: 'special', power: 60, accuracy: 90,  pp: 20, description: 'Launch your sword as a projectile.' },
    { id: 'sword_rain',      name: '🌧️ Ten Thousand Swords',type: 'special', power: 80, accuracy: 80,  pp: 10, effect: 'bleed', description: 'A rain of spectral blades causes bleeding.' },
    { id: 'sword_intent',    name: '🔵 Sword Intent',       type: 'utility', power: 0,  accuracy: 100, pp: 15, effect: 'boost_atk', description: 'Concentrate killing intent. Raises ATK.' },
    { id: 'parry',           name: '🛡️ Iron Parry',         type: 'defense', power: 0,  accuracy: 100, pp: 20, effect: 'boost_def', description: 'Deflect the next blow, raise DEF.' },
    { id: 'void_slash',      name: '🌌 Void Slash',         type: 'special', power: 100, accuracy: 75, pp: 5,  effect: 'pierce', description: 'A slash that cuts through defense.' },
  ],
  Flame: [
    { id: 'flame_burst',     name: '🔥 Flame Burst',        type: 'special', power: 50, accuracy: 95,  pp: 25, description: 'Hurl a ball of scorching flame.' },
    { id: 'scorching_palm',  name: '🖐️ Scorching Palm',     type: 'attack',  power: 45, accuracy: 100, pp: 25, effect: 'burn', description: 'A burning palm strike that may burn.' },
    { id: 'inferno_wave',    name: '🌊 Inferno Wave',        type: 'special', power: 75, accuracy: 85,  pp: 10, effect: 'burn', description: 'A wave of inextinguishable fire.' },
    { id: 'phoenix_rebirth', name: '🐦 Phoenix Rebirth',    type: 'utility', power: 0,  accuracy: 100, pp: 5,  effect: 'heal', description: 'Channel phoenix qi to restore HP.' },
    { id: 'flame_shield',    name: '🔴 Flame Mantle',        type: 'defense', power: 0,  accuracy: 100, pp: 20, effect: 'boost_def', description: 'Wrap body in flame. Raises DEF.' },
    { id: 'true_sun_fire',   name: '☀️ True Sun Fire',       type: 'special', power: 110, accuracy: 70, pp: 5,  effect: 'burn', description: 'The purest flame in heaven. Burns fiercely.' },
  ],
  Shadow: [
    { id: 'shadow_step',     name: '👣 Shadow Step',        type: 'utility', power: 0,  accuracy: 100, pp: 20, effect: 'boost_spd', description: 'Melt into shadow. Raises SPD drastically.' },
    { id: 'dark_stab',       name: '🗡️ Dark Stab',          type: 'attack',  power: 50, accuracy: 95,  pp: 20, description: 'A blade strike from the shadows.' },
    { id: 'shadow_clone',    name: '👤 Shadow Clone',        type: 'defense', power: 0,  accuracy: 100, pp: 10, effect: 'boost_def', description: 'Create a decoy to absorb one hit.' },
    { id: 'poison_mist',     name: '☠️ Poison Mist',         type: 'special', power: 30, accuracy: 90,  pp: 20, effect: 'bleed', description: 'Toxic mist that poisons the enemy.' },
    { id: 'soul_drain',      name: '💀 Soul Drain',          type: 'special', power: 60, accuracy: 85,  pp: 15, effect: 'drain', description: 'Drain the enemy\'s life force.' },
    { id: 'death_mark',      name: '🎯 Death Mark',          type: 'special', power: 90, accuracy: 80,  pp: 5,  effect: 'pierce', description: 'Mark an enemy for death. Ignores defense.' },
  ],
  Nature: [
    { id: 'vine_whip',       name: '🌿 Vine Whip',          type: 'attack',  power: 40, accuracy: 100, pp: 30, description: 'Lash the enemy with thorned vines.' },
    { id: 'petal_storm',     name: '🌸 Petal Storm',         type: 'special', power: 55, accuracy: 90,  pp: 20, description: 'A storm of razor-sharp petals.' },
    { id: 'root_prison',     name: '🌳 Root Prison',         type: 'utility', power: 0,  accuracy: 80,  pp: 15, effect: 'stun', description: 'Entangle the foe with roots. May stun.' },
    { id: 'healing_mist',    name: '💚 Healing Mist',        type: 'utility', power: 0,  accuracy: 100, pp: 10, effect: 'heal', description: 'Absorb wood qi to restore HP.' },
    { id: 'barkskin',        name: '🪨 Barkskin',            type: 'defense', power: 0,  accuracy: 100, pp: 20, effect: 'boost_def', description: 'Harden skin like ancient bark. Raises DEF.' },
    { id: 'world_tree_slam', name: '🌲 World Tree Slam',    type: 'attack',  power: 100, accuracy: 80, pp: 5,  description: 'Channel the World Tree\'s force.' },
  ],
  Lightning: [
    { id: 'thunder_step',    name: '⚡ Thunder Step',        type: 'utility', power: 0,  accuracy: 100, pp: 20, effect: 'boost_spd', description: 'Move at the speed of lightning.' },
    { id: 'lightning_strike',name: '🌩️ Lightning Strike',    type: 'special', power: 55, accuracy: 95,  pp: 20, effect: 'stun', description: 'Bolt of lightning that may paralyze.' },
    { id: 'thunder_palm',    name: '👊 Thunder Palm',        type: 'attack',  power: 50, accuracy: 100, pp: 25, description: 'A powerful strike charged with lightning.' },
    { id: 'storm_aura',      name: '🌀 Storm Aura',          type: 'utility', power: 0,  accuracy: 100, pp: 15, effect: 'boost_atk', description: 'Surround yourself with storm qi. Raises ATK.' },
    { id: 'tribulation_arc', name: '☄️ Tribulation Arc',     type: 'special', power: 85, accuracy: 80,  pp: 10, effect: 'stun', description: 'Channel heavenly tribulation lightning.' },
    { id: 'nine_heaven_thunder',name:'🌌 Nine Heaven Thunder',type:'special', power: 120, accuracy: 65, pp: 5,  description: 'The supreme lightning of the nine heavens.' },
  ],
};

// Universal moves available to all
const UNIVERSAL_MOVES = [
  { id: 'meditate',    name: '🧘 Meditate',        type: 'utility', power: 0,  accuracy: 100, pp: 10, effect: 'heal', description: 'Focus qi to restore some HP.' },
  { id: 'qi_burst',   name: '💥 Qi Burst',         type: 'attack',  power: 35, accuracy: 100, pp: 35, description: 'A basic burst of qi energy.' },
  { id: 'iron_body',  name: '🔒 Iron Body',         type: 'defense', power: 0,  accuracy: 100, pp: 15, effect: 'boost_def', description: 'Circulate qi through the body. Raises DEF.' },
  { id: 'desperation',name: '😤 Desperate Strike',  type: 'attack',  power: 70, accuracy: 85,  pp: 5,  description: 'A risky all-out attack.' },
];

function getMoveset(daoPath) {
  const dao = DAO_MOVES[daoPath] || DAO_MOVES.Sword;
  // Return dao moves + 2 universal moves
  return [...dao, UNIVERSAL_MOVES[0], UNIVERSAL_MOVES[1]];
}

function getMoveById(id, daoPath) {
  const all = [...(DAO_MOVES[daoPath] || []), ...UNIVERSAL_MOVES];
  return all.find(m => m.id === id);
}

module.exports = { DAO_MOVES, UNIVERSAL_MOVES, getMoveset, getMoveById };
