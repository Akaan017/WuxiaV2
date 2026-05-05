const ITEMS = {
  // Consumables
  qi_pill: {
    id: 'qi_pill', name: '💊 Qi Condensation Pill', type: 'consumable',
    price: 50, description: 'Grants 150 EXP. Useful for early cultivation.',
    effect: { exp: 150 },
  },
  foundation_pill: {
    id: 'foundation_pill', name: '💊 Foundation Pill', type: 'consumable',
    price: 200, description: 'Grants 500 EXP. Aids Foundation Building.',
    effect: { exp: 500 },
  },
  core_pill: {
    id: 'core_pill', name: '💊 Core Formation Pill', type: 'consumable',
    price: 800, description: 'Grants 1500 EXP. For advanced cultivators.',
    effect: { exp: 1500 },
  },
  healing_herb: {
    id: 'healing_herb', name: '🌿 Jade Healing Herb', type: 'consumable',
    price: 30, description: 'Restores HP during battle by 40%.',
    effect: { heal_pct: 0.4 },
  },
  spirit_talisman: {
    id: 'spirit_talisman', name: '📜 Spirit Talisman', type: 'consumable',
    price: 120, description: 'Doubles EXP from the next training session.',
    effect: { exp_boost: 2 },
  },

  // Weapons
  iron_sword: {
    id: 'iron_sword', name: '🗡️ Iron Sword', type: 'weapon',
    price: 150, description: '+8 ATK, +3 SPD',
    stats: { attack: 8, speed: 3 },
  },
  spirit_saber: {
    id: 'spirit_saber', name: '⚔️ Spirit Saber', type: 'weapon',
    price: 500, description: '+15 ATK, +5 SPD',
    stats: { attack: 15, speed: 5 },
  },
  heaven_sword: {
    id: 'heaven_sword', name: '🌟 Heaven-Splitting Sword', type: 'weapon',
    price: 2000, description: '+30 ATK, +10 SPD, +5 DEF',
    stats: { attack: 30, speed: 10, defense: 5 },
  },

  // Armor
  cloth_robe: {
    id: 'cloth_robe', name: '👘 Mortal Robe', type: 'armor',
    price: 80, description: '+6 DEF, +5 HP',
    stats: { defense: 6, hp: 5 },
  },
  spirit_armor: {
    id: 'spirit_armor', name: '🛡️ Spirit Armor', type: 'armor',
    price: 400, description: '+15 DEF, +20 HP',
    stats: { defense: 15, hp: 20 },
  },
  jade_robe: {
    id: 'jade_robe', name: '💚 Jade Celestial Robe', type: 'armor',
    price: 1800, description: '+30 DEF, +50 HP, +5 SPD',
    stats: { defense: 30, hp: 50, speed: 5 },
  },

  // Accessories
  focus_ring: {
    id: 'focus_ring', name: '💍 Focus Ring', type: 'accessory',
    price: 120, description: '+5 Special, +3 SPD',
    stats: { special: 5, speed: 3 },
  },
  spirit_jade: {
    id: 'spirit_jade', name: '🟢 Spirit Jade Pendant', type: 'accessory',
    price: 600, description: '+10 Special, +8 SPD, +5 ATK',
    stats: { special: 10, speed: 8, attack: 5 },
  },
};

const SHOP_CATEGORIES = {
  pills: ['qi_pill', 'foundation_pill', 'core_pill'],
  consumables: ['healing_herb', 'spirit_talisman'],
  weapons: ['iron_sword', 'spirit_saber', 'heaven_sword'],
  armor: ['cloth_robe', 'spirit_armor', 'jade_robe'],
  accessories: ['focus_ring', 'spirit_jade'],
};

function getItem(id) {
  return ITEMS[id] || null;
}

function applyEquipment(player) {
  // Recalculate stats with equipment bonuses
  const { getBaseStats } = require('./db');
  const base = getBaseStats(player.daoPath);
  const realmBonus = (player.realmIndex * 4 + player.stageIndex) * 5;

  const stats = {
    hp:      base.hp      + realmBonus,
    attack:  base.attack  + Math.floor(realmBonus / 4),
    defense: base.defense + Math.floor(realmBonus / 6),
    speed:   base.speed   + Math.floor(realmBonus / 5),
    special: base.special + Math.floor(realmBonus / 4),
  };

  ['weapon', 'armor', 'accessory'].forEach(slot => {
    const itemId = player.equipment[slot];
    if (!itemId) return;
    const item = ITEMS[itemId];
    if (!item || !item.stats) return;
    Object.entries(item.stats).forEach(([stat, val]) => {
      if (stats[stat] !== undefined) stats[stat] += val;
    });
  });

  player.stats = stats;
  return player;
}

module.exports = { ITEMS, SHOP_CATEGORIES, getItem, applyEquipment };
