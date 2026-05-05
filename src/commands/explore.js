const {
  SlashCommandBuilder, EmbedBuilder,
  ActionRowBuilder, ButtonBuilder, ButtonStyle,
} = require('discord.js');
const { getPlayer, savePlayer } = require('../utils/db');
const { addExp, getRealmLabel, REALMS } = require('../utils/cultivation');
const { checkTitles } = require('../utils/titles');

const COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes

// ── Crafting material pool ────────────────────────────────────────────────────
const MATERIALS = [
  'mat_void_crystal', 'mat_phoenix_feather', 'mat_dragon_scale',
  'mat_spirit_ore', 'mat_thunder_essence', 'mat_moon_petal',
  'mat_ancient_bone', 'mat_shadow_silk',
];
const MAT_NAMES = {
  mat_void_crystal:    '🔷 Void Crystal',
  mat_phoenix_feather: '🐦 Phoenix Feather',
  mat_dragon_scale:    '🐉 Dragon Scale',
  mat_spirit_ore:      '⛏️ Spirit Ore',
  mat_thunder_essence: '⚡ Thunder Essence',
  mat_moon_petal:      '🌸 Moon Petal',
  mat_ancient_bone:    '🦴 Ancient Bone',
  mat_shadow_silk:     '🕷️ Shadow Silk',
};

// ── Shop items that can be found ──────────────────────────────────────────────
const FINDABLE_ITEMS = ['qi_pill', 'healing_herb', 'spirit_talisman', 'focus_ring'];
const ITEM_NAMES = {
  qi_pill: '💊 Qi Condensation Pill',
  healing_herb: '🌿 Jade Healing Herb',
  spirit_talisman: '📜 Spirit Talisman',
  focus_ring: '💍 Focus Ring',
};

// ── Exploration nodes ─────────────────────────────────────────────────────────
// Each node is a self-contained scenario with outcome(s).
// type: 'instant' = resolves immediately
//       'choice'  = presents 2 buttons, each leading to an outcome
//       'combat'  = triggers a PvE dungeon-style battle (handled separately)

const NODES = [
  // ── Treasure / loot ────────────────────────────────────────────────────────
  {
    id: 'hidden_cache',
    title: '🏺 Hidden Spirit Cache',
    type: 'instant',
    flavor: 'Beneath a mossy boulder you find a cloth-wrapped bundle left by a cultivator long dead. The seal on it is old — but it yields to your qi.',
    outcome: (player) => {
      const stones = 30 + Math.floor(Math.random() * 70) + player.realmIndex * 10;
      player.spiritStones += stones;
      return { lines: [`💎 Found **${stones} Spirit Stones**!`] };
    },
  },
  {
    id: 'spirit_herb',
    title: '🌿 Rare Spirit Herb Patch',
    type: 'instant',
    flavor: 'A cluster of luminescent herbs grows in a sheltered hollow, untouched by other cultivators. Their fragrance alone clears your mind.',
    outcome: (player) => {
      const mat = MATERIALS[Math.floor(Math.random() * MATERIALS.length)];
      player.inventory.push(mat);
      const exp = 20 + Math.floor(Math.random() * 30);
      const { gained } = addExp(player, exp);
      return { lines: [`🪨 Harvested **${MAT_NAMES[mat]}**!`, `✨ Gained **${gained} EXP** from absorbing residual qi.`] };
    },
  },
  {
    id: 'abandoned_weapon',
    title: '⚔️ Abandoned Cultivation Weapon',
    type: 'instant',
    flavor: 'Lodged in a cracked stone pillar is a weapon nobody has touched in decades. It hums faintly when you approach.',
    outcome: (player) => {
      const stones = 50 + Math.floor(Math.random() * 100);
      player.spiritStones += stones;
      return { lines: [`💎 Sold it to a passing merchant for **${stones} Spirit Stones**.`] };
    },
  },
  {
    id: 'ancient_inscription',
    title: '📜 Ancient Dao Inscription',
    type: 'instant',
    flavor: 'Carved into a cliffside are characters of an old Dao script. You spend an hour deciphering them. Something clicks inside your cultivation base.',
    outcome: (player) => {
      const exp = 60 + Math.floor(Math.random() * 60) + player.realmIndex * 15;
      const { gained, breakthroughs, tribulations } = addExp(player, exp);
      const lines = [`✨ Comprehended the inscription — gained **${gained} EXP**!`];
      if (breakthroughs.length) lines.push(`🌟 **BREAKTHROUGH!** ${breakthroughs.join(', ')}`);
      return { lines };
    },
  },
  {
    id: 'spirit_stone_vein',
    title: '💎 Exposed Spirit Stone Vein',
    type: 'instant',
    flavor: 'A recent rockslide has cracked open a hillside, revealing a glittering vein of spirit stones beneath. You chip out what you can before others arrive.',
    outcome: (player) => {
      const stones = 60 + Math.floor(Math.random() * 80) + player.realmIndex * 15;
      player.spiritStones += stones;
      return { lines: [`💎 Mined **${stones} Spirit Stones** from the exposed vein!`] };
    },
  },
  {
    id: 'dead_cultivator',
    title: '💀 Fallen Cultivator',
    type: 'instant',
    flavor: 'You find a cultivator\'s body, still warm. Their storage ring is intact. It would be wrong to leave it here to be claimed by beasts...',
    outcome: (player) => {
      const roll = Math.random();
      if (roll < 0.4) {
        const stones = 40 + Math.floor(Math.random() * 80);
        player.spiritStones += stones;
        return { lines: [`💎 Found **${stones} Spirit Stones** in their ring.`, `📣 Reputation -1 (scavenging the dead).`], rep: -1 };
      } else if (roll < 0.7) {
        const mat = MATERIALS[Math.floor(Math.random() * MATERIALS.length)];
        player.inventory.push(mat);
        return { lines: [`🪨 Found **${MAT_NAMES[mat]}** in their ring.`, `📣 Reputation -1 (scavenging the dead).`], rep: -1 };
      } else {
        return { lines: [`🙏 You bury them instead and leave. Reputation +2 (honourable act).`], rep: 2 };
      }
    },
  },

  // ── Choice nodes ────────────────────────────────────────────────────────────
  {
    id: 'mysterious_merchant',
    title: '🛒 Mysterious Travelling Merchant',
    type: 'choice',
    flavor: 'A robed figure sits beside the road with a single item displayed on a silk cloth. "Rare goods," they say. "Price negotiable."',
    choiceA: { label: '💎 Buy their wares (50 SS)', emoji: '💰' },
    choiceB: { label: '🚶 Continue walking',        emoji: '🚶' },
    outcomeA: (player) => {
      if (player.spiritStones < 50) return { lines: [`⚠️ You reach for your purse — not enough stones. They shrug and pack up.`] };
      player.spiritStones -= 50;
      const roll = Math.random();
      if (roll < 0.15) {
        player.skillPoints = (player.skillPoints || 0) + 1;
        return { lines: [`📜 They sold you a **Dao Insight Scroll**! Gained **1 Skill Point**.`] };
      } else if (roll < 0.5) {
        const mat = MATERIALS[Math.floor(Math.random() * MATERIALS.length)];
        player.inventory.push(mat);
        return { lines: [`🪨 You bought **${MAT_NAMES[mat]}** — a fair deal.`] };
      } else {
        const item = FINDABLE_ITEMS[Math.floor(Math.random() * FINDABLE_ITEMS.length)];
        player.inventory.push(item);
        return { lines: [`🎁 You bought **${ITEM_NAMES[item]}** — not bad.`] };
      }
    },
    outcomeB: (player) => ({ lines: [`🚶 You nod politely and walk on. Some deals aren't worth it.`] }),
  },
  {
    id: 'injured_cultivator',
    title: '🩸 Injured Cultivator on the Road',
    type: 'choice',
    flavor: 'A wounded cultivator is slumped against a tree, clutching their side. They look up at you with wary eyes. "Just passing through," they grunt.',
    choiceA: { label: '💚 Help them (give 20 SS)',  emoji: '💚' },
    choiceB: { label: '⚔️ Demand their valuables',  emoji: '⚔️' },
    outcomeA: (player) => {
      if (player.spiritStones < 20) return { lines: [`⚠️ You have no stones to spare. You offer a word of encouragement and move on.`] };
      player.spiritStones -= 20;
      const exp = 40 + Math.floor(Math.random() * 40);
      const { gained } = addExp(player, exp);
      return { lines: [`💚 You share your spirit stones and help bind their wounds.`, `✨ Gained **${gained} EXP** from the karma.`, `📣 Reputation **+3**.`], rep: 3 };
    },
    outcomeB: (player) => {
      const roll = Math.random();
      if (roll < 0.4) {
        const stones = 20 + Math.floor(Math.random() * 50);
        player.spiritStones += stones;
        return { lines: [`💀 They were too weak to resist. You took **${stones} Spirit Stones**.`, `📣 Reputation **-5** — the heavens note your cruelty.`], rep: -5 };
      } else {
        return { lines: [`⚠️ They had nothing. You wasted time on an empty threat.`, `📣 Reputation **-3**.`], rep: -3 };
      }
    },
  },
  {
    id: 'fork_in_path',
    title: '🌲 Fork in the Path',
    type: 'choice',
    flavor: 'The road splits. The left path leads into dark forest — birds have gone silent there. The right path is wider and well-trodden.',
    choiceA: { label: '🌑 Take the dark path (risky)', emoji: '🌑' },
    choiceB: { label: '🌾 Take the safe road',          emoji: '🌾' },
    outcomeA: (player) => {
      const roll = Math.random();
      if (roll < 0.35) {
        const mat = MATERIALS[Math.floor(Math.random() * MATERIALS.length)];
        player.inventory.push(mat);
        const stones = 80 + Math.floor(Math.random() * 120);
        player.spiritStones += stones;
        return { lines: [`🏆 The dark path held a hidden ruin! Found **${MAT_NAMES[mat]}** and **${stones} SS**.`] };
      } else if (roll < 0.65) {
        const exp = 80 + Math.floor(Math.random() * 80);
        const { gained, breakthroughs, tribulations } = addExp(player, exp);
        const lines = [`📜 You found an ancient meditation cave. Gained **${gained} EXP**.`];
        if (breakthroughs.length) lines.push(`🌟 BREAKTHROUGH! ${breakthroughs.join(', ')}`);
        return { lines };
      } else {
        const stones = Math.min(player.spiritStones, 30 + Math.floor(Math.random() * 40));
        player.spiritStones -= stones;
        return { lines: [`👹 Ambushed by shadow beasts! Lost **${stones} Spirit Stones** fleeing.`] };
      }
    },
    outcomeB: (player) => {
      const stones = 20 + Math.floor(Math.random() * 30);
      player.spiritStones += stones;
      const exp = 25 + Math.floor(Math.random() * 25);
      const { gained } = addExp(player, exp);
      return { lines: [`🌾 Uneventful but steady. Found **${stones} SS** by the roadside and gained **${gained} EXP** from the walk.`] };
    },
  },
  {
    id: 'sealed_cave',
    title: '🏔️ Sealed Cultivation Cave',
    type: 'choice',
    flavor: 'A cave entrance is sealed with a crumbling formation. The seal looks ancient — and very nearly broken already. The qi inside feels dense.',
    choiceA: { label: '🔓 Force open the seal',    emoji: '🔓' },
    choiceB: { label: '🚪 Leave it undisturbed',   emoji: '🚪' },
    outcomeA: (player) => {
      const roll = Math.random();
      if (roll < 0.5) {
        const exp = 100 + Math.floor(Math.random() * 150) + player.realmIndex * 20;
        const mat = MATERIALS[Math.floor(Math.random() * MATERIALS.length)];
        player.inventory.push(mat);
        const { gained, breakthroughs, tribulations } = addExp(player, exp);
        const lines = [`✨ Inside: a dense qi pool and scattered treasures! Gained **${gained} EXP** and **${MAT_NAMES[mat]}**.`];
        if (breakthroughs.length) lines.push(`🌟 BREAKTHROUGH! ${breakthroughs.join(', ')}`);
        return { lines };
      } else {
        const stones = Math.min(player.spiritStones, 50 + Math.floor(Math.random() * 50));
        player.spiritStones -= stones;
        return { lines: [`💥 The seal explosion knocked you back! Lost **${stones} Spirit Stones** worth of gear to the blast.`] };
      }
    },
    outcomeB: (player) => {
      const exp = 15 + Math.floor(Math.random() * 20);
      const { gained } = addExp(player, exp);
      return { lines: [`🙏 Wisdom is knowing when not to act. Gained **${gained} EXP** from the restraint.`, `📣 Reputation **+1**.`], rep: 1 };
    },
  },
  {
    id: 'gambling_den',
    title: '🎲 Underground Cultivator Gambling Den',
    type: 'choice',
    flavor: 'Behind a waterfall, a dozen cultivators crowd around a dice table. The host eyes you. "Care to try your luck, friend?"',
    choiceA: { label: '🎲 Bet 40 Spirit Stones',  emoji: '🎲' },
    choiceB: { label: '🚶 Watch and leave',        emoji: '🚶' },
    outcomeA: (player) => {
      if (player.spiritStones < 40) return { lines: [`⚠️ "No stones, no game," the host says. You leave empty-handed.`] };
      player.spiritStones -= 40;
      const roll = Math.random();
      if (roll < 0.45) {
        const win = 60 + Math.floor(Math.random() * 80);
        player.spiritStones += win;
        return { lines: [`🎉 You won! Walked out with **+${win - 40} net SS** (${win} total).`] };
      } else {
        return { lines: [`😮‍💨 Lost the bet. Down **40 Spirit Stones**.`] };
      }
    },
    outcomeB: (player) => ({ lines: [`👀 You watch three rounds, study the pattern, and leave. Nothing gained but knowledge.`] }),
  },
  {
    id: 'sparring_offer',
    title: '🥋 Wandering Fighter Seeks Sparring',
    type: 'choice',
    flavor: 'A lean cultivator blocks your path and bows. "I\'ve been travelling alone for months. I only wish to test my technique — no malice intended."',
    choiceA: { label: '⚔️ Accept the spar',       emoji: '⚔️' },
    choiceB: { label: '🚶 Politely decline',       emoji: '🚶' },
    outcomeA: (player) => {
      const roll = Math.random();
      const exp = 50 + Math.floor(Math.random() * 80) + player.realmIndex * 10;
      if (roll < 0.6) {
        const { gained, breakthroughs, tribulations } = addExp(player, exp);
        const stones = 20 + Math.floor(Math.random() * 30);
        player.spiritStones += stones;
        const lines = [`⚔️ You won the spar! Gained **${gained} EXP** and **${stones} SS** as their concession gift.`];
        if (breakthroughs.length) lines.push(`🌟 BREAKTHROUGH! ${breakthroughs.join(', ')}`);
        player.battleRecord.wins = (player.battleRecord.wins || 0) + 1;
        return { lines };
      } else {
        const { gained } = addExp(player, Math.floor(exp * 0.6));
        return { lines: [`🤝 You lost, but learned much. Gained **${gained} EXP** from the experience.`] };
      }
    },
    outcomeB: (player) => ({ lines: [`🙇 You bow back and walk around them. They nod respectfully.`] }),
  },

  // ── Instant events — themed ────────────────────────────────────────────────
  {
    id: 'spirit_beast_cub',
    title: '🐾 Lost Spirit Beast Cub',
    type: 'instant',
    flavor: 'A small, glowing cub stumbles out from the undergrowth and stares at you with enormous golden eyes. Its mother is nowhere to be seen.',
    outcome: (player) => {
      const roll = Math.random();
      if (roll < 0.5) {
        const mat = MATERIALS[Math.floor(Math.random() * MATERIALS.length)];
        player.inventory.push(mat);
        return { lines: [`🐾 You guide it back to a safe valley. Its grateful mother leaves a **${MAT_NAMES[mat]}** in your path.`, `📣 Reputation **+2**.`], rep: 2 };
      } else {
        const exp = 30 + Math.floor(Math.random() * 40);
        const { gained } = addExp(player, exp);
        return { lines: [`🐾 You spend time with it until it wanders home on its own. Gained **${gained} EXP** from the peaceful moment.`] };
      }
    },
  },
  {
    id: 'qi_whirlpool',
    title: '🌀 Spontaneous Qi Whirlpool',
    type: 'instant',
    flavor: 'The air around you begins to spin. A natural qi whirlpool forms — rare and dangerous, but also full of raw cultivation potential.',
    outcome: (player) => {
      const roll = Math.random();
      if (roll < 0.6) {
        const exp = 80 + Math.floor(Math.random() * 100) + player.realmIndex * 20;
        const { gained, breakthroughs, tribulations } = addExp(player, exp);
        const lines = [`🌀 You circulate your qi with the whirlpool and absorb a surge of energy! Gained **${gained} EXP**.`];
        if (breakthroughs.length) lines.push(`🌟 BREAKTHROUGH! ${breakthroughs.join(', ')}`);
        return { lines };
      } else {
        const stones = Math.min(player.spiritStones, 20 + Math.floor(Math.random() * 30));
        player.spiritStones -= stones;
        return { lines: [`💥 The whirlpool destabilises your qi! Your meridians ache and **${stones} SS** worth of pills are wasted stabilising yourself.`] };
      }
    },
  },
  {
    id: 'pillaging_bandits',
    title: '🗡️ Road Bandits',
    type: 'instant',
    flavor: 'Three rogue cultivators step onto the road ahead and draw weapons. "Stones or blood," the leader says.',
    outcome: (player) => {
      const roll = Math.random();
      const power = player.realmIndex * 4 + player.stageIndex;
      const fightChance = 0.4 + power * 0.04;
      if (Math.random() < fightChance) {
        const exp = 60 + Math.floor(Math.random() * 80);
        const stones = 40 + Math.floor(Math.random() * 60);
        const { gained, breakthroughs, tribulations } = addExp(player, exp);
        player.spiritStones += stones;
        player.battleRecord.wins = (player.battleRecord.wins || 0) + 1;
        const lines = [`⚔️ You fight back — and win! Defeated all three bandits. Gained **${gained} EXP** and seized **${stones} SS** from them.`];
        if (breakthroughs.length) lines.push(`🌟 BREAKTHROUGH! ${breakthroughs.join(', ')}`);
        return { lines };
      } else {
        const lost = Math.min(player.spiritStones, 30 + Math.floor(Math.random() * 50));
        player.spiritStones -= lost;
        return { lines: [`😤 Outnumbered, you flee. They grab **${lost} Spirit Stones** from your dropped pack.`] };
      }
    },
  },
  {
    id: 'meditation_spring',
    title: '💧 Quiet Meditation Spring',
    type: 'instant',
    flavor: 'A perfectly still spring reflects the sky like a mirror. The qi here is calming, almost reverent. You sit and breathe.',
    outcome: (player) => {
      const exp = 50 + Math.floor(Math.random() * 60) + player.realmIndex * 10;
      const { gained, breakthroughs, tribulations } = addExp(player, exp);
      const lines = [`💧 You meditate for an hour at the spring. Gained **${gained} EXP** from the deep stillness.`];
      if (breakthroughs.length) lines.push(`🌟 BREAKTHROUGH! ${breakthroughs.join(', ')}`);
      return { lines };
    },
  },
  {
    id: 'crumbling_pagoda',
    title: '🏛️ Crumbling Spirit Pagoda',
    type: 'instant',
    flavor: 'A three-storey pagoda leans dangerously to one side. Its lower floor is accessible. The qi inside is stale but potent.',
    outcome: (player) => {
      const roll = Math.random();
      if (roll < 0.5) {
        const mat = MATERIALS[Math.floor(Math.random() * MATERIALS.length)];
        player.inventory.push(mat);
        const exp = 40 + Math.floor(Math.random() * 50);
        const { gained } = addExp(player, exp);
        return { lines: [`🏛️ Found old cultivation records and materials inside. Gained **${gained} EXP** and **${MAT_NAMES[mat]}**.`] };
      } else if (roll < 0.8) {
        const stones = 40 + Math.floor(Math.random() * 80);
        player.spiritStones += stones;
        return { lines: [`💎 Found a hidden compartment in the floor — **${stones} Spirit Stones** inside.`] };
      } else {
        return { lines: [`💥 The second floor collapsed as you poked around. You escaped but found nothing.`] };
      }
    },
  },
  {
    id: 'heavenly_omen',
    title: '✨ Heavenly Omen in the Sky',
    type: 'instant',
    flavor: 'The clouds part to form a perfect spiral above you. A pulse of heavenly qi washes over the area. You have perhaps ten seconds before it dissipates.',
    outcome: (player) => {
      const exp = 120 + Math.floor(Math.random() * 120) + player.realmIndex * 25;
      const { gained, breakthroughs, tribulations } = addExp(player, exp);
      let spGain = false;
      if (Math.random() < 0.2) { player.skillPoints = (player.skillPoints || 0) + 1; spGain = true; }
      const lines = [`✨ You absorb the heavenly qi instantly! Gained **${gained} EXP**!`];
      if (spGain) lines.push(`📈 The omen granted you **1 Skill Point**!`);
      if (breakthroughs.length) lines.push(`🌟 BREAKTHROUGH! ${breakthroughs.join(', ')}`);
      return { lines };
    },
  },
];

// ── Dao-specific bonus nodes ──────────────────────────────────────────────────
// Each Dao path has one extra node that only they can fully benefit from
const DAO_NODES = {
  Sword: {
    id: 'dao_sword_cliff',
    title: '⚔️ Sword-Scarred Cliff Face',
    flavor: 'An entire cliff face is scored with thousands of sword marks, each one left by a different cultivator over centuries. The sword intent here is palpable.',
    outcome: (player) => {
      const exp = 100 + Math.floor(Math.random() * 100) + player.realmIndex * 20;
      const { gained, breakthroughs, tribulations } = addExp(player, exp);
      const lines = [`⚔️ Your Sword Dao resonates powerfully with the cliff! Gained **${gained} EXP** (bonus for Sword cultivators).`];
      if (breakthroughs.length) lines.push(`🌟 BREAKTHROUGH! ${breakthroughs.join(', ')}`);
      return { lines };
    },
  },
  Flame: {
    id: 'dao_flame_vent',
    title: '🔥 Natural Flame Spirit Vent',
    flavor: 'A fissure in the earth breathes tongues of blue spirit flame. Most cultivators fear it. You step closer.',
    outcome: (player) => {
      const exp = 100 + Math.floor(Math.random() * 100) + player.realmIndex * 20;
      const { gained, breakthroughs, tribulations } = addExp(player, exp);
      const mat = 'mat_thunder_essence';
      player.inventory.push(mat);
      const lines = [`🔥 You bathe in the spirit flame and emerge stronger! Gained **${gained} EXP** and **${MAT_NAMES[mat]}**.`];
      if (breakthroughs.length) lines.push(`🌟 BREAKTHROUGH! ${breakthroughs.join(', ')}`);
      return { lines };
    },
  },
  Shadow: {
    id: 'dao_shadow_void',
    title: '🌑 Shadow Void Crack',
    flavor: 'A tear in reality leaks shadow qi in wisps. Ordinary cultivators see nothing — but your shadow dao lets you perceive it clearly.',
    outcome: (player) => {
      const exp = 100 + Math.floor(Math.random() * 100) + player.realmIndex * 20;
      const { gained, breakthroughs, tribulations } = addExp(player, exp);
      const mat = 'mat_shadow_silk';
      player.inventory.push(mat);
      const lines = [`🌑 You step through the crack briefly and return with deeper insight. Gained **${gained} EXP** and **${MAT_NAMES[mat]}**.`];
      if (breakthroughs.length) lines.push(`🌟 BREAKTHROUGH! ${breakthroughs.join(', ')}`);
      return { lines };
    },
  },
  Nature: {
    id: 'dao_nature_heart',
    title: '🌿 World Tree Sapling',
    flavor: 'In a clearing, a sapling glows with pure wood qi. It shouldn\'t exist here — yet here it is, pulsing gently like a heartbeat.',
    outcome: (player) => {
      const exp = 100 + Math.floor(Math.random() * 100) + player.realmIndex * 20;
      const { gained, breakthroughs, tribulations } = addExp(player, exp);
      const mat = 'mat_moon_petal';
      player.inventory.push(mat);
      const lines = [`🌿 The sapling recognises your affinity and shares its qi freely. Gained **${gained} EXP** and **${MAT_NAMES[mat]}**.`];
      if (breakthroughs.length) lines.push(`🌟 BREAKTHROUGH! ${breakthroughs.join(', ')}`);
      return { lines };
    },
  },
  Lightning: {
    id: 'dao_lightning_peak',
    title: '⚡ Lightning-Struck Summit',
    flavor: 'The highest peak for miles is blackened from thousands of lightning strikes. The air crackles with residual tribulation energy.',
    outcome: (player) => {
      const exp = 100 + Math.floor(Math.random() * 100) + player.realmIndex * 20;
      const { gained, breakthroughs, tribulations } = addExp(player, exp);
      const mat = 'mat_thunder_essence';
      player.inventory.push(mat);
      const lines = [`⚡ You stand at the summit and invite the lightning. Gained **${gained} EXP** and **${MAT_NAMES[mat]}**.`];
      if (breakthroughs.length) lines.push(`🌟 BREAKTHROUGH! ${breakthroughs.join(', ')}`);
      return { lines };
    },
  },
};

// ── Exploration areas ─────────────────────────────────────────────────────────
const AREAS = [
  { name: 'Ancient Ruins',      emoji: '🏛️', nodePool: ['hidden_cache','ancient_inscription','sealed_cave','crumbling_pagoda','dead_cultivator'] },
  { name: 'Spirit Beast Forest',emoji: '🌲', nodePool: ['spirit_herb','spirit_beast_cub','fork_in_path','qi_whirlpool','meditation_spring'] },
  { name: 'Outer Sect Roads',   emoji: '🛤️', nodePool: ['mysterious_merchant','injured_cultivator','pillaging_bandits','abandoned_weapon','gambling_den'] },
  { name: 'Forbidden Mountain', emoji: '⛰️', nodePool: ['sealed_cave','qi_whirlpool','heavenly_omen','spirit_stone_vein','pillaging_bandits'] },
  { name: 'Spirit Market Town', emoji: '🏘️', nodePool: ['mysterious_merchant','gambling_den','injured_cultivator','abandoned_weapon','dead_cultivator'] },
  { name: 'Deep Wilderness',    emoji: '🌿', nodePool: ['fork_in_path','sparring_offer','spirit_herb','spirit_beast_cub','heavenly_omen'] },
];

// ── Helpers ───────────────────────────────────────────────────────────────────
function pickNode(player) {
  const area = AREAS[Math.floor(Math.random() * AREAS.length)];
  // 20% chance of Dao-specific node
  if (Math.random() < 0.20 && DAO_NODES[player.daoPath]) {
    const daoNode = DAO_NODES[player.daoPath];
    return { area, node: { ...daoNode, type: 'instant', outcome: daoNode.outcome } };
  }
  const nodeId = area.nodePool[Math.floor(Math.random() * area.nodePool.length)];
  const node = NODES.find(n => n.id === nodeId) || NODES[0];
  return { area, node };
}

function buildResultEmbed(player, area, node, lines, color = 0x228B22) {
  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(`${area.emoji} ${area.name} — ${node.title}`)
    .setDescription(`*${node.flavor}*`)
    .addFields(
      { name: '📜 Outcome', value: lines.join('\n'), inline: false },
      { name: '💎 Stones',  value: player.spiritStones.toLocaleString(), inline: true },
      { name: '🌟 Realm',   value: getRealmLabel(player),               inline: true },
    )
    .setFooter({ text: 'Explore again in 15 minutes.' });
  return embed;
}

// ── Active choice sessions: Map<userId, { area, node, player, interaction }> ──
const pendingChoices = new Map();

// ── Main command ──────────────────────────────────────────────────────────────
module.exports = {
  data: new SlashCommandBuilder()
    .setName('explore')
    .setDescription('Venture into the world — discover treasures, danger, and secrets (15 min cooldown)'),

  async execute(interaction, client) {
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    const now = Date.now();
    if (player.lastExplore && now - player.lastExplore < COOLDOWN_MS) {
      const remaining = Math.ceil((COOLDOWN_MS - (now - player.lastExplore)) / 60000);
      return interaction.reply({ content: `⏳ Still recovering from your last expedition. Explore again in **${remaining} min**.`, ephemeral: true });
    }

    player.lastExplore = now;

    const { area, node } = pickNode(player);

    // ── Instant node ──────────────────────────────────────────────────────────
    if (node.type === 'instant') {
      const result = node.outcome(player);
      if (result.rep) player.reputation = (player.reputation || 0) + result.rep;
      const newTitles = checkTitles(player);
      if (newTitles.length) result.lines.push(`🏅 New title: **${newTitles.join(', ')}**!`);
      savePlayer(player.userId, player);
      const embed = buildResultEmbed(player, area, node, result.lines);
      return interaction.reply({ embeds: [embed] });
    }

    // ── Choice node ───────────────────────────────────────────────────────────
    if (node.type === 'choice') {
      const embed = new EmbedBuilder()
        .setColor(0xB8860B)
        .setTitle(`${area.emoji} ${area.name} — ${node.title}`)
        .setDescription(`*${node.flavor}*\n\n**What do you do?**`)
        .setFooter({ text: 'Choose within 60 seconds.' });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`explore_A:${interaction.user.id}`)
          .setLabel(node.choiceA.label)
          .setEmoji(node.choiceA.emoji)
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId(`explore_B:${interaction.user.id}`)
          .setLabel(node.choiceB.label)
          .setEmoji(node.choiceB.emoji)
          .setStyle(ButtonStyle.Secondary),
      );

      // Save pending state (don't save player yet — they haven't chosen)
      pendingChoices.set(interaction.user.id, { area, node, savedPlayer: JSON.parse(JSON.stringify(player)) });
      // But DO set the cooldown now
      savePlayer(player.userId, player);

      await interaction.reply({ embeds: [embed], components: [row] });

      // Collector for this specific user
      const filter = i =>
        (i.customId === `explore_A:${interaction.user.id}` || i.customId === `explore_B:${interaction.user.id}`) &&
        i.user.id === interaction.user.id;

      const collector = interaction.channel.createMessageComponentCollector({ filter, time: 60_000, max: 1 });

      collector.on('collect', async btnInt => {
        const pending = pendingChoices.get(interaction.user.id);
        if (!pending) return btnInt.update({ content: '⚠️ Session expired.', embeds: [], components: [] });
        pendingChoices.delete(interaction.user.id);

        // Re-load fresh player data in case of race conditions
        const freshPlayer = getPlayer(interaction.user.id);
        const choice = btnInt.customId.startsWith(`explore_A:`) ? 'A' : 'B';
        const outcomeFn = choice === 'A' ? pending.node.outcomeA : pending.node.outcomeB;
        const result = outcomeFn(freshPlayer);
        if (result.rep) freshPlayer.reputation = (freshPlayer.reputation || 0) + result.rep;
        const newTitles = checkTitles(freshPlayer);
        if (newTitles.length) result.lines.push(`🏅 New title: **${newTitles.join(', ')}**!`);
        savePlayer(freshPlayer.userId, freshPlayer);

        const resultEmbed = buildResultEmbed(freshPlayer, pending.area, pending.node, result.lines);
        await btnInt.update({ embeds: [resultEmbed], components: [] });
      });

      collector.on('end', async (collected, reason) => {
        if (reason === 'time' && collected.size === 0) {
          pendingChoices.delete(interaction.user.id);
          try {
            await interaction.editReply({
              content: '⌛ You hesitated too long and the moment passed.',
              embeds: [],
              components: [],
            });
          } catch {}
        }
      });
    }
  },
};
