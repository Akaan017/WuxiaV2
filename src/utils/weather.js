const fs   = require('fs');
const path = require('path');

const WEATHER_TYPES = [
  { id: 'clear',      name: '☀️ Clear Skies',       desc: 'No special effects.',                                    daoBonus: null,    color: 0xFFD700 },
  { id: 'storm',      name: '⛈️ Thunder Storm',      desc: '⚡ Lightning moves +15% damage. All SPD +10%.',         daoBonus: 'Lightning', bonusMult: 1.15, color: 0x4169E1 },
  { id: 'volcanic',   name: '🌋 Volcanic Ash',       desc: '🔥 Flame moves +15% damage. All DEF -5%.',             daoBonus: 'Flame',     bonusMult: 1.15, color: 0xFF4500 },
  { id: 'moonlight',  name: '🌙 Moonlit Night',      desc: '🌑 Shadow evasion +15%. All moves +5% miss rate.',    daoBonus: 'Shadow',    bonusMult: 1.15, color: 0x4B0082 },
  { id: 'blossoming', name: '🌸 Spirit Blossom',     desc: '🌿 Nature healing +20%. All HP regen doubled.',        daoBonus: 'Nature',    bonusMult: 1.20, color: 0x228B22 },
  { id: 'crisp',      name: '💨 Crisp Sword Wind',  desc: '⚔️ Sword moves +15% damage. Crit +5%.',               daoBonus: 'Sword',     bonusMult: 1.15, color: 0x87CEEB },
  { id: 'tribulation',name: '⚡ Tribulation Clouds', desc: 'All moves +10% damage. Criticals +5%. Very dangerous.',daoBonus: null,    bonusMult: 1.10, color: 0x8B0000 },
  { id: 'fog',        name: '🌫️ Spirit Fog',         desc: 'All accuracy -10%. Evasion +10% for all.',             daoBonus: null,    color: 0xAAAAAA },
];

const WEATHER_DURATION_MS = 3 * 60 * 60 * 1000; // 3 hours

function getWorldData() {
  const file = path.join(__dirname, '..', '..', 'data', 'world.json');
  if (!fs.existsSync(file)) return {};
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; }
}

function saveWorldData(data) {
  const dir  = path.join(__dirname, '..', '..', 'data');
  const file = path.join(dir, 'world.json');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

function getCurrentWeather() {
  const world = getWorldData();
  if (!world.weather || Date.now() > world.weather.expiresAt) {
    // Roll new weather
    const weather    = WEATHER_TYPES[Math.floor(Math.random() * WEATHER_TYPES.length)];
    const newWeather = { ...weather, setAt: Date.now(), expiresAt: Date.now() + WEATHER_DURATION_MS };
    world.weather    = newWeather;
    saveWorldData(world);
    return newWeather;
  }
  return world.weather;
}

// Apply weather modifiers to a fighter in buildFighter
function applyWeatherToFighter(fighter, weather) {
  if (!weather || weather.id === 'clear') return;

  switch (weather.id) {
    case 'storm':
      fighter.speed = Math.floor(fighter.speed * 1.10);
      if (fighter.daoPath === 'Lightning') { fighter.special = Math.floor(fighter.special * 1.15); fighter.attack = Math.floor(fighter.attack * 1.15); }
      break;
    case 'volcanic':
      fighter.defense = Math.floor(fighter.defense * 0.95);
      if (fighter.daoPath === 'Flame') { fighter.special = Math.floor(fighter.special * 1.15); }
      break;
    case 'moonlight':
      fighter.evasion = (fighter.evasion || 0) + 0.05; // +5% global miss
      if (fighter.daoPath === 'Shadow') fighter.evasion += 0.15;
      break;
    case 'blossoming':
      fighter.regenPct = (fighter.regenPct || 0) + (fighter.daoPath === 'Nature' ? 0.08 : 0.03);
      break;
    case 'crisp':
      if (fighter.daoPath === 'Sword') { fighter.attack = Math.floor(fighter.attack * 1.15); fighter.critBonus = (fighter.critBonus||0) + 0.05; }
      break;
    case 'tribulation':
      fighter.attack  = Math.floor(fighter.attack  * 1.10);
      fighter.special = Math.floor(fighter.special * 1.10);
      fighter.critBonus = (fighter.critBonus||0) + 0.05;
      break;
    case 'fog':
      fighter.evasion = (fighter.evasion || 0) + 0.10;
      break;
  }
}

module.exports = { WEATHER_TYPES, getCurrentWeather, applyWeatherToFighter };
