// ── Pet Species ───────────────────────────────────────────────────────────────
// rarity: common / rare / epic / legendary
// affinity: matches Dao paths or is universal
// passive: the bonus the pet provides to its owner in combat/general

const PET_SPECIES = [
  // ── Common ────────────────────────────────────────────────────────────────
  {
    id: 'fire_fox',       name: 'Fire Fox',        emoji: '🦊🔥', rarity: 'common',
    affinity: 'Flame',    hatchMsg: 'A tiny fox kit tumbles out, its fur flickering with small flames.',
    baseStats: { hp: 60, attack: 10, defense: 6,  speed: 12, special: 8 },
    passive: { id: 'flame_affinity', desc: '+8% Flame special damage for owner.' },
    moves: ['ember_bite', 'heat_aura', 'flame_tackle', 'scorch_tail'],
  },
  {
    id: 'shadow_cat',     name: 'Shadow Cat',      emoji: '🐱🌑', rarity: 'common',
    affinity: 'Shadow',   hatchMsg: 'A sleek black kitten melts out of shadow, eyes glowing violet.',
    baseStats: { hp: 55, attack: 8,  defense: 5,  speed: 16, special: 10 },
    passive: { id: 'shadow_step', desc: '+6% evasion for owner in battle.' },
    moves: ['shadow_scratch', 'veil_dash', 'night_pounce', 'stealth_bite'],
  },
  {
    id: 'stone_tortoise', name: 'Stone Tortoise',  emoji: '🐢🪨', rarity: 'common',
    affinity: 'Nature',   hatchMsg: 'A small tortoise lumbers out, shell glowing with earthy runes.',
    baseStats: { hp: 90, attack: 6,  defense: 18, speed: 4,  special: 6  },
    passive: { id: 'iron_shell', desc: '+10% owner DEF in battle.' },
    moves: ['shell_bash', 'earth_pulse', 'mudslide', 'endure'],
  },
  {
    id: 'thunder_hare',   name: 'Thunder Hare',    emoji: '🐇⚡', rarity: 'common',
    affinity: 'Lightning',hatchMsg: 'A white hare zips out crackling with static electricity.',
    baseStats: { hp: 50, attack: 9,  defense: 4,  speed: 20, special: 7  },
    passive: { id: 'lightning_dash', desc: '+8% owner SPD in battle.' },
    moves: ['zap_kick', 'static_burst', 'thunder_hop', 'lightning_fur'],
  },
  {
    id: 'jade_sparrow',   name: 'Jade Sparrow',    emoji: '🐦💚', rarity: 'common',
    affinity: 'Nature',   hatchMsg: 'A tiny sparrow with jade-green feathers chirps and circles your head.',
    baseStats: { hp: 45, attack: 7,  defense: 5,  speed: 14, special: 12 },
    passive: { id: 'healing_song', desc: 'Owner restores 3% HP at start of each battle turn.' },
    moves: ['wing_slash', 'healing_trill', 'gust', 'jade_peck'],
  },
  {
    id: 'iron_boar',      name: 'Iron Boar',       emoji: '🐗⚙️', rarity: 'common',
    affinity: 'Sword',    hatchMsg: 'A stout boar with metal-plated tusks charges out snorting.',
    baseStats: { hp: 80, attack: 14, defense: 10, speed: 6,  special: 4  },
    passive: { id: 'tusk_charge', desc: '+10% owner ATK on first move of battle.' },
    moves: ['tusk_ram', 'iron_hide', 'gore', 'snort'],
  },

  // ── Rare ──────────────────────────────────────────────────────────────────
  {
    id: 'wind_wolf',      name: 'Wind Wolf',        emoji: '🐺💨', rarity: 'rare',
    affinity: 'Lightning',hatchMsg: 'A sleek silver wolf leaps out, leaving afterimages in the air.',
    baseStats: { hp: 75, attack: 14, defense: 8,  speed: 18, special: 10 },
    passive: { id: 'pack_hunter', desc: '+12% ATK and SPD for owner. Howl debuffs enemy SPD by 5%.' },
    moves: ['fang_strike', 'wind_howl', 'pack_charge', 'storm_bite'],
  },
  {
    id: 'azure_serpent',  name: 'Azure Serpent',    emoji: '🐍💧', rarity: 'rare',
    affinity: 'Shadow',   hatchMsg: 'A sleek blue serpent uncoils and tastes the air with its forked tongue.',
    baseStats: { hp: 70, attack: 12, defense: 7,  speed: 14, special: 16 },
    passive: { id: 'venom_touch', desc: 'Owner\'s bleed/poison effects last 1 turn longer.' },
    moves: ['venom_fang', 'constrict', 'poison_mist', 'water_lash'],
  },
  {
    id: 'flame_lion',     name: 'Flame Lion',       emoji: '🦁🔥', rarity: 'rare',
    affinity: 'Flame',    hatchMsg: 'A lion cub with a mane of actual fire lets out a tiny but scorching roar.',
    baseStats: { hp: 85, attack: 16, defense: 10, speed: 12, special: 14 },
    passive: { id: 'lion_roar', desc: '+15% owner special damage. Enemies have 8% chance to flinch.' },
    moves: ['flame_roar', 'blazing_claw', 'inferno_mane', 'pounce'],
  },
  {
    id: 'spirit_crane',   name: 'Spirit Crane',     emoji: '🕊️✨', rarity: 'rare',
    affinity: 'Sword',    hatchMsg: 'An elegant white crane lands before you, bowing its head gracefully.',
    baseStats: { hp: 65, attack: 10, defense: 8,  speed: 16, special: 18 },
    passive: { id: 'crane_blessing', desc: '+15% EXP from all sources while active.' },
    moves: ['wing_blade', 'feather_storm', 'celestial_dance', 'healing_grace'],
  },

  // ── Epic ──────────────────────────────────────────────────────────────────
  {
    id: 'thunder_tiger',  name: 'Thunder Tiger',    emoji: '🐯⚡', rarity: 'epic',
    affinity: 'Lightning',hatchMsg: 'A massive tiger cub striped with living lightning crashes out of the egg.',
    baseStats: { hp: 100, attack: 20, defense: 14, speed: 16, special: 16 },
    passive: { id: 'thunder_king', desc: '+15% ATK, SPD. Lightning moves have +10% stun chance.' },
    moves: ['thunder_claw', 'roaring_bolt', 'storm_pounce', 'tribulation_roar'],
  },
  {
    id: 'void_serpent',   name: 'Void Serpent',     emoji: '🐍🌌', rarity: 'epic',
    affinity: 'Shadow',   hatchMsg: 'A serpent of pure darkness slithers out, half-phased into void space.',
    baseStats: { hp: 90, attack: 18, defense: 10, speed: 18, special: 20 },
    passive: { id: 'void_phase', desc: '+20% owner evasion. Attacks have 10% pierce chance.' },
    moves: ['void_bite', 'phase_strike', 'dimension_coil', 'null_field'],
  },
  {
    id: 'celestial_deer', name: 'Celestial Deer',   emoji: '🦌☀️', rarity: 'epic',
    affinity: 'Nature',   hatchMsg: 'A deer with antlers of light steps out, blessing the ground it touches.',
    baseStats: { hp: 120, attack: 12, defense: 20, speed: 14, special: 18 },
    passive: { id: 'celestial_aura', desc: '+20% owner HP and DEF. Owner heals 5% HP per turn.' },
    moves: ['light_stomp', 'sacred_beam', 'nature_blessing', 'divine_antler'],
  },

  // ── Legendary ─────────────────────────────────────────────────────────────
  {
    id: 'azure_dragon',   name: 'Azure Dragon',     emoji: '🐲💙', rarity: 'legendary',
    affinity: 'universal',hatchMsg: 'The egg shatters as a tiny dragon unfurls its wings and roars, shaking the heavens.',
    baseStats: { hp: 150, attack: 25, defense: 20, speed: 20, special: 25 },
    passive: { id: 'dragon_might', desc: '+25% ALL stats for owner. Dragon Breath once per battle: guaranteed 50 damage.' },
    moves: ['dragon_claw', 'azure_breath', 'heaven_scale', 'true_dragon_form'],
  },
  {
    id: 'sun_phoenix',    name: 'Sun Phoenix',      emoji: '🦅☀️', rarity: 'legendary',
    affinity: 'universal',hatchMsg: 'A blinding flash — and a golden phoenix chick sits in the ashes of the egg, singing.',
    baseStats: { hp: 130, attack: 22, defense: 18, speed: 22, special: 28 },
    passive: { id: 'eternal_flame', desc: 'Owner revives twice per battle (at 40% HP). +20% special damage.' },
    moves: ['sun_dive', 'rebirth_flame', 'solar_flare', 'nirvana_song'],
  },
];

// ── Pet moves ─────────────────────────────────────────────────────────────────
const PET_MOVES = {
  // Fire Fox
  ember_bite:      { name: '🔥 Ember Bite',       power: 35, type: 'attack',  effect: 'burn',  desc: 'A biting attack that may burn.' },
  heat_aura:       { name: '🌡️ Heat Aura',         power: 0,  type: 'utility', effect: 'boost_atk', desc: 'Raises ATK.' },
  flame_tackle:    { name: '💥 Flame Tackle',      power: 45, type: 'attack',  effect: null,    desc: 'A fiery body slam.' },
  scorch_tail:     { name: '🔥 Scorch Tail',       power: 40, type: 'special', effect: 'burn',  desc: 'Tail swipe that burns.' },
  // Shadow Cat
  shadow_scratch:  { name: '🌑 Shadow Scratch',    power: 30, type: 'attack',  effect: 'bleed', desc: 'Quick claw from shadows.' },
  veil_dash:       { name: '💨 Veil Dash',         power: 0,  type: 'utility', effect: 'boost_spd', desc: 'Boosts speed.' },
  night_pounce:    { name: '🌃 Night Pounce',      power: 50, type: 'attack',  effect: null,    desc: 'Leaps from darkness.' },
  stealth_bite:    { name: '👁️ Stealth Bite',      power: 40, type: 'special', effect: 'bleed', desc: 'An unseen bite.' },
  // Stone Tortoise
  shell_bash:      { name: '🪨 Shell Bash',        power: 35, type: 'attack',  effect: null,    desc: 'Smashes with shell.' },
  earth_pulse:     { name: '🌍 Earth Pulse',       power: 40, type: 'special', effect: null,    desc: 'Ground shockwave.' },
  mudslide:        { name: '🌊 Mudslide',          power: 45, type: 'special', effect: 'stun',  desc: 'May stun.' },
  endure:          { name: '🛡️ Endure',            power: 0,  type: 'defense', effect: 'boost_def', desc: 'Boosts DEF.' },
  // Thunder Hare
  zap_kick:        { name: '⚡ Zap Kick',          power: 35, type: 'attack',  effect: 'stun',  desc: 'Electric kick, may stun.' },
  static_burst:    { name: '💥 Static Burst',      power: 45, type: 'special', effect: 'stun',  desc: 'Static explosion.' },
  thunder_hop:     { name: '🌩️ Thunder Hop',       power: 40, type: 'attack',  effect: null,    desc: 'Rapid lightning hop.' },
  lightning_fur:   { name: '⚡ Lightning Fur',     power: 0,  type: 'utility', effect: 'boost_spd', desc: 'Fur crackles with speed.' },
  // Jade Sparrow
  wing_slash:      { name: '🪶 Wing Slash',        power: 30, type: 'attack',  effect: null,    desc: 'Quick wing cut.' },
  healing_trill:   { name: '💚 Healing Trill',     power: 0,  type: 'utility', effect: 'heal',  desc: 'Song heals owner.' },
  gust:            { name: '💨 Gust',              power: 35, type: 'special', effect: null,    desc: 'Wing gust.' },
  jade_peck:       { name: '💚 Jade Peck',         power: 25, type: 'attack',  effect: null,    desc: 'Precise beak strike.' },
  // Iron Boar
  tusk_ram:        { name: '🐗 Tusk Ram',          power: 50, type: 'attack',  effect: null,    desc: 'Charges with tusks.' },
  iron_hide:       { name: '⚙️ Iron Hide',         power: 0,  type: 'defense', effect: 'boost_def', desc: 'Hardens hide.' },
  gore:            { name: '🩸 Gore',              power: 45, type: 'attack',  effect: 'bleed', desc: 'Goring attack.' },
  snort:           { name: '💨 Battle Snort',      power: 0,  type: 'utility', effect: 'boost_atk', desc: 'Psyches up for battle.' },
  // Wind Wolf
  fang_strike:     { name: '🐺 Fang Strike',       power: 45, type: 'attack',  effect: null,    desc: 'Precise fang attack.' },
  wind_howl:       { name: '💨 Wind Howl',         power: 0,  type: 'utility', effect: 'boost_spd', desc: 'Howl boosts speed.' },
  pack_charge:     { name: '💥 Pack Charge',       power: 55, type: 'attack',  effect: null,    desc: 'High-speed charge.' },
  storm_bite:      { name: '🌪️ Storm Bite',        power: 50, type: 'special', effect: 'stun',  desc: 'Bites with wind force.' },
  // Azure Serpent
  venom_fang:      { name: '☠️ Venom Fang',        power: 40, type: 'attack',  effect: 'bleed', desc: 'Venomous bite.' },
  constrict:       { name: '🐍 Constrict',         power: 45, type: 'attack',  effect: 'stun',  desc: 'Crushes the foe.' },
  poison_mist:     { name: '☠️ Poison Mist',       power: 35, type: 'special', effect: 'bleed', desc: 'Toxic cloud.' },
  water_lash:      { name: '💧 Water Lash',        power: 40, type: 'attack',  effect: null,    desc: 'Tail whip like water.' },
  // Flame Lion
  flame_roar:      { name: '🦁 Flame Roar',        power: 0,  type: 'utility', effect: 'boost_atk', desc: 'Terrifying roar boosts ATK.' },
  blazing_claw:    { name: '🔥 Blazing Claw',      power: 55, type: 'attack',  effect: 'burn',  desc: 'Claw strike on fire.' },
  inferno_mane:    { name: '🌋 Inferno Mane',      power: 60, type: 'special', effect: 'burn',  desc: 'Mane erupts with fire.' },
  pounce:          { name: '💥 Pounce',            power: 50, type: 'attack',  effect: null,    desc: 'Full-force pounce.' },
  // Spirit Crane
  wing_blade:      { name: '🕊️ Wing Blade',        power: 40, type: 'attack',  effect: null,    desc: 'Razor-sharp wing.' },
  feather_storm:   { name: '🪶 Feather Storm',     power: 50, type: 'special', effect: 'bleed', desc: 'Storm of cutting feathers.' },
  celestial_dance: { name: '✨ Celestial Dance',   power: 0,  type: 'utility', effect: 'boost_spd', desc: 'Dance boosts speed.' },
  healing_grace:   { name: '💚 Healing Grace',     power: 0,  type: 'utility', effect: 'heal',  desc: 'Heals owner.' },
  // Thunder Tiger
  thunder_claw:    { name: '⚡ Thunder Claw',      power: 60, type: 'attack',  effect: 'stun',  desc: 'Lightning-charged claw.' },
  roaring_bolt:    { name: '🌩️ Roaring Bolt',      power: 65, type: 'special', effect: 'stun',  desc: 'Roar launches lightning.' },
  storm_pounce:    { name: '🌪️ Storm Pounce',      power: 55, type: 'attack',  effect: null,    desc: 'Leaps through a storm.' },
  tribulation_roar:{ name: '☄️ Tribulation Roar', power: 70, type: 'special', effect: 'stun',  desc: 'Heavenly tribulation roar.' },
  // Void Serpent
  void_bite:       { name: '🌌 Void Bite',         power: 55, type: 'attack',  effect: 'pierce',desc: 'Bite from void space.' },
  phase_strike:    { name: '👻 Phase Strike',      power: 60, type: 'special', effect: 'pierce',desc: 'Phases through DEF.' },
  dimension_coil:  { name: '🌀 Dimension Coil',    power: 50, type: 'attack',  effect: 'stun',  desc: 'Coils across dimensions.' },
  null_field:      { name: '🌑 Null Field',        power: 0,  type: 'defense', effect: 'boost_def', desc: 'Void dampens attacks.' },
  // Celestial Deer
  light_stomp:     { name: '✨ Light Stomp',       power: 45, type: 'attack',  effect: null,    desc: 'Glowing hoof stomp.' },
  sacred_beam:     { name: '☀️ Sacred Beam',       power: 60, type: 'special', effect: null,    desc: 'Beam of holy light.' },
  nature_blessing: { name: '💚 Nature Blessing',   power: 0,  type: 'utility', effect: 'heal',  desc: 'Blesses owner with HP.' },
  divine_antler:   { name: '🦌 Divine Antler',     power: 55, type: 'attack',  effect: 'boost_def', desc: 'Antler strike + shield.' },
  // Azure Dragon
  dragon_claw:     { name: '🐲 Dragon Claw',       power: 70, type: 'attack',  effect: null,    desc: 'Ancient dragon strike.' },
  azure_breath:    { name: '💙 Azure Breath',      power: 80, type: 'special', effect: 'burn',  desc: 'Blue dragon breath.' },
  heaven_scale:    { name: '🌌 Heaven Scale',      power: 0,  type: 'defense', effect: 'boost_def', desc: 'Scales harden to iron.' },
  true_dragon_form:{ name: '🐲 True Dragon Form',  power: 90, type: 'special', effect: 'pierce',desc: 'Ultimate dragon strike.' },
  // Sun Phoenix
  sun_dive:        { name: '☀️ Sun Dive',          power: 70, type: 'attack',  effect: 'burn',  desc: 'Dives like a falling sun.' },
  rebirth_flame:   { name: '🔥 Rebirth Flame',     power: 0,  type: 'utility', effect: 'heal',  desc: 'Flames heal the owner.' },
  solar_flare:     { name: '🌟 Solar Flare',       power: 85, type: 'special', effect: 'burn',  desc: 'Blinding solar explosion.' },
  nirvana_song:    { name: '🎵 Nirvana Song',      power: 0,  type: 'utility', effect: 'boost_atk', desc: 'Song empowers all attacks.' },
};

// ── Rarity config ─────────────────────────────────────────────────────────────
const RARITY_CONFIG = {
  common:    { color: 0xAAAAAA, label: '⬜ Common',    expMult: 1.0, hatchCost: 200  },
  rare:      { color: 0x4169E1, label: '🟦 Rare',      expMult: 0.8, hatchCost: 500  },
  epic:      { color: 0x9400D3, label: '🟪 Epic',      expMult: 0.6, hatchCost: 1200 },
  legendary: { color: 0xFFD700, label: '🟨 Legendary', expMult: 0.4, hatchCost: 3000 },
};

// Egg drop rates from dungeons
const EGG_DROP_RATES = {
  common:    0.25,
  rare:      0.12,
  epic:      0.04,
  legendary: 0.01,
};

// ── Pet helper functions ──────────────────────────────────────────────────────

function getSpecies(id) { return PET_SPECIES.find(p => p.id === id) || null; }

function rollEggSpecies(rarity) {
  const pool = PET_SPECIES.filter(s => s.rarity === rarity);
  return pool[Math.floor(Math.random() * pool.length)];
}

function rollEggDrop() {
  const r = Math.random();
  if (r < EGG_DROP_RATES.legendary) return 'legendary';
  if (r < EGG_DROP_RATES.epic)      return 'epic';
  if (r < EGG_DROP_RATES.rare)      return 'rare';
  if (r < EGG_DROP_RATES.common)    return 'common';
  return null;
}

function createPet(speciesId, ownerId) {
  const species = getSpecies(speciesId);
  if (!species) return null;
  return {
    id: `pet_${Date.now()}_${Math.floor(Math.random()*9999)}`,
    speciesId,
    ownerId,
    name: species.name,
    level: 1,
    exp: 0,
    expToNext: 100,
    stats: { ...species.baseStats },
    moves: species.moves,
    passive: species.passive,
    rarity: species.rarity,
    active: false,
    totalBattles: 0,
    wins: 0,
    createdAt: Date.now(),
  };
}

function addPetExp(pet, amount) {
  const species = getSpecies(pet.speciesId);
  const rarity  = RARITY_CONFIG[pet.rarity];
  const gained  = Math.floor(amount * rarity.expMult);
  pet.exp += gained;
  const levelUps = [];

  while (pet.exp >= pet.expToNext && pet.level < 100) {
    pet.exp      -= pet.expToNext;
    pet.level    += 1;
    pet.expToNext = Math.floor(100 * Math.pow(1.15, pet.level - 1));
    // Stat growth on level up
    const s = pet.stats;
    s.hp      = Math.floor(s.hp      * 1.08);
    s.attack  = Math.floor(s.attack  * 1.07);
    s.defense = Math.floor(s.defense * 1.06);
    s.speed   = Math.floor(s.speed   * 1.06);
    s.special = Math.floor(s.special * 1.07);
    levelUps.push(pet.level);
  }

  return { gained, levelUps };
}

// Get passive bonus object for use in battle
function getPetPassive(player) {
  if (!player.activePet) return null;
  const pet = (player.pets || []).find(p => p.id === player.activePet);
  if (!pet) return null;
  return { id: pet.passive.id, level: pet.level, rarity: pet.rarity };
}

// Apply pet passive to fighter stats
function applyPetPassive(fighter, passive) {
  if (!passive) return;
  const levelBonus = 1 + (passive.level - 1) * 0.005; // +0.5% per level

  switch (passive.id) {
    case 'flame_affinity':   fighter.special  = Math.floor(fighter.special  * 1.08 * levelBonus); break;
    case 'shadow_step':      fighter.evasion  = (fighter.evasion || 0) + 0.06 * levelBonus; break;
    case 'iron_shell':       fighter.defense  = Math.floor(fighter.defense  * 1.10 * levelBonus); break;
    case 'lightning_dash':   fighter.speed    = Math.floor(fighter.speed    * 1.08 * levelBonus); break;
    case 'healing_song':     fighter.regenPct = (fighter.regenPct || 0) + 0.03 * levelBonus; break;
    case 'tusk_charge':      fighter.firstAtkBonus = 1.10 * levelBonus; break;
    case 'pack_hunter':      fighter.attack   = Math.floor(fighter.attack   * 1.12 * levelBonus);
                             fighter.speed    = Math.floor(fighter.speed    * 1.12 * levelBonus); break;
    case 'venom_touch':      fighter.bleedExt = (fighter.bleedExt || 0) + 1; break;
    case 'lion_roar':        fighter.special  = Math.floor(fighter.special  * 1.15 * levelBonus); break;
    case 'crane_blessing':   fighter.expBoostPet = 1.15 * levelBonus; break;
    case 'thunder_king':     fighter.attack   = Math.floor(fighter.attack   * 1.15 * levelBonus);
                             fighter.speed    = Math.floor(fighter.speed    * 1.15 * levelBonus);
                             fighter.critBonus = (fighter.critBonus || 0) + 0.10 * levelBonus; break;
    case 'void_phase':       fighter.evasion  = (fighter.evasion || 0) + 0.20 * levelBonus; break;
    case 'celestial_aura':   fighter.maxHp    = Math.floor(fighter.maxHp   * 1.20 * levelBonus);
                             fighter.hp       = fighter.maxHp;
                             fighter.regenPct = (fighter.regenPct || 0) + 0.05 * levelBonus; break;
    case 'dragon_might':     ['attack','defense','speed','special'].forEach(s => {
                               fighter[s] = Math.floor(fighter[s] * 1.25 * levelBonus);
                             });
                             fighter.maxHp = Math.floor(fighter.maxHp * 1.25 * levelBonus);
                             fighter.hp    = fighter.maxHp;
                             fighter.dragonBreath = true; break;
    case 'eternal_flame':    fighter.phoenixCharges = 2; break; // override base phoenix
  }
}

module.exports = {
  PET_SPECIES, PET_MOVES, RARITY_CONFIG, EGG_DROP_RATES,
  getSpecies, rollEggSpecies, rollEggDrop, createPet, addPetExp,
  getPetPassive, applyPetPassive,
};
