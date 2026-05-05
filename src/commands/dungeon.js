const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer, savePlayer } = require('../utils/db');
const { applyEquipment } = require('../utils/items');
const { startBattle } = require('../utils/battleManager');
const { getRealmLabel, REALMS, getExpNeeded } = require('../utils/cultivation');
const { getBaseStats } = require('../utils/db');

const COOLDOWN_MS = 2 * 60 * 60 * 1000; // 2 hours

// ── Dungeon definitions ───────────────────────────────────────────────────────
// minRealm: player must be at least this realm index
// boss.realmMod: boss realm = player realm + this (can be negative for easy)
// boss.statMod: multiplier on base stats
const DUNGEONS = [
  // ── Tier 1 Dungeons (realms 0–4) ──────────────────────────────────────────
  {
    name: '🕸️ Spider Cave',
    tier: 1, minRealm: 0,
    desc: 'A damp cave overrun with venom spiders and their demonic brood mother.',
    boss: { name: 'Venom Brood Mother', daoPath: 'Shadow', realmMod: 0, statMod: 0.75,
      intro: 'Eight eyes open in the dark. She was not expecting prey that fought back.' },
    expPct: 0.25, stoneMult: 3, matChance: 0.20, eggChance: 0.12,
  },
  {
    name: '🔥 Flame Beast Den',
    tier: 1, minRealm: 1,
    desc: 'A volcanic cavern home to fire-affinity demonic beasts led by a blazing boar king.',
    boss: { name: 'Inferno Boar King', daoPath: 'Flame', realmMod: 0, statMod: 0.90,
      intro: 'The boar\'s charge melts the cave floor. You\'ve been running from lesser things. Not this.' },
    expPct: 0.30, stoneMult: 4, matChance: 0.25, eggChance: 0.15,
  },
  {
    name: '⚡ Thunder Peaks',
    tier: 1, minRealm: 2,
    desc: 'Storm-lashed mountain peaks where lightning wyverns nest.',
    boss: { name: 'Storm Wyvern Alpha', daoPath: 'Lightning', realmMod: 1, statMod: 0.95,
      intro: 'The alpha calls lightning from a clear sky. The other wyverns scatter. This one has been waiting.' },
    expPct: 0.35, stoneMult: 5, matChance: 0.30, eggChance: 0.18,
  },
  {
    name: '🌿 Cursed Ancient Forest',
    tier: 1, minRealm: 3,
    desc: 'A forest warped by centuries of demonic corruption. The trees remember.',
    boss: { name: 'Ancient Wood Demon', daoPath: 'Nature', realmMod: 1, statMod: 1.00,
      intro: 'It was a cultivator once. The forest absorbed them over three centuries. What remains is neither.' },
    expPct: 0.40, stoneMult: 6, matChance: 0.35, eggChance: 0.20,
  },
  {
    name: '👻 Haunted Battlefield',
    tier: 1, minRealm: 4,
    desc: 'An ancient battlefield where the dead refuse to rest. A vengeful general leads them.',
    boss: { name: 'Wraith General', daoPath: 'Shadow', realmMod: 1, statMod: 1.05,
      intro: 'He died mid-charge three hundred years ago and never stopped. The sword in his hand still moves.' },
    expPct: 0.45, stoneMult: 7, matChance: 0.38, eggChance: 0.22,
  },

  // ── Tier 2 Dungeons (realms 5–9) ──────────────────────────────────────────
  {
    name: '🌀 Void Rift Labyrinth',
    tier: 2, minRealm: 5,
    desc: 'A collapsed void rift formed a pocket labyrinth. Space folds on itself inside.',
    boss: { name: 'Void Stalker', daoPath: 'Shadow', realmMod: 0, statMod: 1.0,
      intro: 'It moves between spaces. You can\'t track it by sight. You have to feel it.' },
    expPct: 0.28, stoneMult: 5, matChance: 0.35, eggChance: 0.18,
  },
  {
    name: '🏛️ Sunken Spirit Temple',
    tier: 2, minRealm: 6,
    desc: 'A temple that sank underground centuries ago. Its guardian never left.',
    boss: { name: 'Temple Guardian Golem', daoPath: 'Nature', realmMod: 0, statMod: 1.05,
      intro: 'Stone grinds against stone. It hasn\'t moved in decades. You changed that.' },
    expPct: 0.32, stoneMult: 6, matChance: 0.40, eggChance: 0.20,
  },
  {
    name: '🌊 Abyssal Trench',
    tier: 2, minRealm: 7,
    desc: 'An underwater trench filled with pressure-adapted spirit beasts and a leviathan.',
    boss: { name: 'Deep Sea Leviathan', daoPath: 'Sword', realmMod: 1, statMod: 1.10,
      intro: 'The water goes black below you. Then the black moves.' },
    expPct: 0.36, stoneMult: 7, matChance: 0.45, eggChance: 0.22,
  },
  {
    name: '🌋 Magma Core Fortress',
    tier: 2, minRealm: 8,
    desc: 'A fortress built inside an active volcano. Fire cultivators used it as a proving ground.',
    boss: { name: 'Magma Titan', daoPath: 'Flame', realmMod: 1, statMod: 1.15,
      intro: 'The lava doesn\'t hurt it. The lava is it.' },
    expPct: 0.40, stoneMult: 8, matChance: 0.50, eggChance: 0.25,
  },
  {
    name: '⚔️ Sword Ancestor\'s Tomb',
    tier: 2, minRealm: 9,
    desc: 'The sealed tomb of an ancient Sword Ancestor. His sword intent still guards it.',
    boss: { name: 'Sword Ancestor\'s Will', daoPath: 'Sword', realmMod: 1, statMod: 1.20,
      intro: 'Not a body. Not a ghost. Pure sword intent that never dispersed. It tests you by trying to kill you.' },
    expPct: 0.45, stoneMult: 10, matChance: 0.55, eggChance: 0.28,
  },

  // ── Tier 3 Dungeons (realms 10–14) ────────────────────────────────────────
  {
    name: '🌿 Immortal Realm Corrupted Garden',
    tier: 3, minRealm: 10,
    desc: 'An immortal\'s private garden overtaken by demonic corruption over millennia.',
    boss: { name: 'Corrupted Garden Deity', daoPath: 'Nature', realmMod: 0, statMod: 1.05,
      intro: 'It remembers being beautiful. That memory is the saddest thing about fighting it.' },
    expPct: 0.28, stoneMult: 6, matChance: 0.45, eggChance: 0.22,
  },
  {
    name: '🌟 Fallen Star Crater',
    tier: 3, minRealm: 11,
    desc: 'A crater where a star fragment fell. The impact fused celestial and earth energy into something alive.',
    boss: { name: 'Star Fragment Elemental', daoPath: 'Lightning', realmMod: 1, statMod: 1.10,
      intro: 'It radiates heat visible from a mile away. Up close it\'s worse.' },
    expPct: 0.32, stoneMult: 7, matChance: 0.50, eggChance: 0.25,
  },
  {
    name: '👑 Immortal King\'s Treasury',
    tier: 3, minRealm: 12,
    desc: 'The treasury of a deceased Immortal King, protected by his final will made manifest.',
    boss: { name: 'Immortal King\'s Remnant', daoPath: 'Sword', realmMod: 1, statMod: 1.15,
      intro: 'His body is ash. His will is not. It fights with every technique he mastered in three thousand years.' },
    expPct: 0.36, stoneMult: 9, matChance: 0.55, eggChance: 0.28,
  },
  {
    name: '🌋 Heaven Fire Mountain',
    tier: 3, minRealm: 13,
    desc: 'A mountain that burns with heavenly flame, not earthly fire. The beast inside was born from it.',
    boss: { name: 'Heaven Fire Phoenix Beast', daoPath: 'Flame', realmMod: 1, statMod: 1.20,
      intro: 'Not a true phoenix — a beast that absorbed too much heaven fire and began the transformation. It\'s stuck halfway.' },
    expPct: 0.40, stoneMult: 10, matChance: 0.60, eggChance: 0.30,
  },
  {
    name: '⚜️ Immortal Emperor\'s Trial Ground',
    tier: 3, minRealm: 14,
    desc: 'A trial realm created by an Immortal Emperor to test worthy successors. None have passed in five centuries.',
    boss: { name: 'Trial Phantom Emperor', daoPath: 'Sword', realmMod: 2, statMod: 1.25,
      intro: 'It wears the Emperor\'s face and uses his techniques. It is not him. But it might as well be.' },
    expPct: 0.45, stoneMult: 12, matChance: 0.65, eggChance: 0.32,
  },

  // ── Tier 4 Dungeons (realms 15–19) ────────────────────────────────────────
  {
    name: '🌤️ Shattered Divine Palace',
    tier: 4, minRealm: 15,
    desc: 'A divine palace that fell from the heavens. Something moved in when the divine inhabitants fled.',
    boss: { name: 'Palace Usurper Demon', daoPath: 'Shadow', realmMod: 0, statMod: 1.10,
      intro: 'It sits on the divine throne wearing the previous occupant\'s robes. The smell of old blood is everywhere.' },
    expPct: 0.28, stoneMult: 8, matChance: 0.55, eggChance: 0.25,
  },
  {
    name: '⚡ Divine Lightning Prison',
    tier: 4, minRealm: 16,
    desc: 'A prison built to contain the most dangerous divine-realm criminals. One escaped. The warden chased it in. Neither came back.',
    boss: { name: 'Warden\'s Fused Form', daoPath: 'Lightning', realmMod: 1, statMod: 1.15,
      intro: 'The warden merged with the prisoner to prevent its escape. The merger was permanent. It hasn\'t decided which personality to keep.' },
    expPct: 0.32, stoneMult: 10, matChance: 0.60, eggChance: 0.28,
  },
  {
    name: '🌩️ Storm God\'s Dojo',
    tier: 4, minRealm: 17,
    desc: 'A divine dojo where the Storm God once trained. His echo still fights anyone who enters.',
    boss: { name: 'Storm God\'s Battle Echo', daoPath: 'Lightning', realmMod: 1, statMod: 1.20,
      intro: 'Not a person. Not a spirit. A perfect recording of the Storm God at his peak, replaying on loop.' },
    expPct: 0.38, stoneMult: 12, matChance: 0.65, eggChance: 0.30,
  },
  {
    name: '🌪️ Sovereign Wind Labyrinth',
    tier: 4, minRealm: 18,
    desc: 'A divine labyrinth where the wind itself has will. Wrong turns cost more than time.',
    boss: { name: 'Sovereign Wind Elemental', daoPath: 'Lightning', realmMod: 2, statMod: 1.25,
      intro: 'The labyrinth didn\'t have a boss when it was built. Over millennia the wind inside coalesced into one.' },
    expPct: 0.42, stoneMult: 14, matChance: 0.70, eggChance: 0.32,
  },
  {
    name: '🌈 Divine Emperor\'s Inheritance Realm',
    tier: 4, minRealm: 19,
    desc: 'A pocket realm left by a Divine Emperor as an inheritance test. The test is not survivable by design.',
    boss: { name: 'Divine Emperor\'s Final Form', daoPath: 'Flame', realmMod: 2, statMod: 1.30,
      intro: 'The inheritance activates. The Emperor\'s final cultivation state manifests as your opponent. He died at his absolute peak.' },
    expPct: 0.48, stoneMult: 16, matChance: 0.75, eggChance: 0.35,
  },

  // ── Tier 5 Dungeons (realms 20–24) ────────────────────────────────────────
  {
    name: '🌙 Fallen Moon Palace',
    tier: 5, minRealm: 20,
    desc: 'A palace that orbited the heavens before being cast down. Its sovereign still sleeps inside.',
    boss: { name: 'Sleeping Moon Sovereign', daoPath: 'Nature', realmMod: 0, statMod: 1.15,
      intro: 'You woke it. It does not appreciate that. It has been asleep for six thousand years and it is not well-rested.' },
    expPct: 0.28, stoneMult: 12, matChance: 0.65, eggChance: 0.28,
  },
  {
    name: '🌠 Celestial Graveyard',
    tier: 5, minRealm: 21,
    desc: 'Where celestial sovereigns are buried. The burial rites failed on one of them.',
    boss: { name: 'Undying Celestial Sovereign', daoPath: 'Sword', realmMod: 1, statMod: 1.20,
      intro: 'It should be dead. The burial formation was perfect. It just didn\'t agree.' },
    expPct: 0.34, stoneMult: 15, matChance: 0.70, eggChance: 0.30,
  },
  {
    name: '🌌 Primordial Chaos Rift',
    tier: 5, minRealm: 22,
    desc: 'A rift into primordial chaos where the rules of reality are suggestions.',
    boss: { name: 'Primordial Chaos Avatar', daoPath: 'Shadow', realmMod: 1, statMod: 1.25,
      intro: 'It has no fixed form. It copies your technique, reflects your Dao back at you. The only way to beat it is to be better than yourself.' },
    expPct: 0.38, stoneMult: 18, matChance: 0.75, eggChance: 0.32,
  },
  {
    name: '🌑 Eternal Dark Domain',
    tier: 5, minRealm: 23,
    desc: 'A domain where light is consumed. Navigation is impossible. The sovereign inside hunts by Dao resonance.',
    boss: { name: 'Eternal Dark Sovereign', daoPath: 'Shadow', realmMod: 2, statMod: 1.30,
      intro: 'You can\'t see it. You can\'t hear it. You feel it the moment before it strikes.' },
    expPct: 0.44, stoneMult: 22, matChance: 0.80, eggChance: 0.35,
  },
  {
    name: '♾️ Eternal Sovereign\'s Forbidden Archive',
    tier: 5, minRealm: 24,
    desc: 'A library of forbidden cultivation techniques sealed by an Eternal Sovereign. The seal is the guardian.',
    boss: { name: 'Archive Seal Manifestation', daoPath: 'Sword', realmMod: 2, statMod: 1.35,
      intro: 'The seal became self-aware over time. It sealed itself. Now it tests whether you\'re worthy of what\'s inside — by fighting you at full power.' },
    expPct: 0.50, stoneMult: 26, matChance: 0.85, eggChance: 0.38,
  },

  // ── Tier 6 Dungeons (realms 25–29) ────────────────────────────────────────
  {
    name: '☀️ Heaven\'s Threshold Fortress',
    tier: 6, minRealm: 25,
    desc: 'The boundary fortress between mortal cosmos and the transcendent planes. It was breached once.',
    boss: { name: 'Heaven\'s Gate Warden', daoPath: 'Lightning', realmMod: 0, statMod: 1.20,
      intro: 'It was appointed by heaven to guard this door. It takes the appointment seriously. Extremely seriously.' },
    expPct: 0.25, stoneMult: 20, matChance: 0.75, eggChance: 0.30,
  },
  {
    name: '🔆 Dao Origin Wellspring',
    tier: 6, minRealm: 26,
    desc: 'The source of a Dao Origin cultivator\'s power, left unguarded after their reincarnation. Something moved in.',
    boss: { name: 'Dao Origin Remnant Beast', daoPath: 'Nature', realmMod: 1, statMod: 1.25,
      intro: 'It absorbed residual Dao Origin energy for centuries. It understands reality at a level that should be impossible for a beast.' },
    expPct: 0.30, stoneMult: 25, matChance: 0.80, eggChance: 0.33,
  },
  {
    name: '🌍 World Creator\'s Unfinished Realm',
    tier: 6, minRealm: 27,
    desc: 'A half-formed pocket world created by a World Creator who died mid-creation. Physics here are incomplete.',
    boss: { name: 'Half-Real World Sovereign', daoPath: 'Shadow', realmMod: 1, statMod: 1.30,
      intro: 'The boss exists in an unfinished state. Sometimes it\'s solid. Sometimes it phases through your attacks. The world being half-real works in its favour.' },
    expPct: 0.36, stoneMult: 30, matChance: 0.85, eggChance: 0.36,
  },
  {
    name: '💥 Heaven Defiance Proving Ground',
    tier: 6, minRealm: 28,
    desc: 'Where Heaven Defiers tested themselves against the laws of reality. The laws fought back and left something behind.',
    boss: { name: 'Heaven\'s Law Enforcer', daoPath: 'Lightning', realmMod: 1, statMod: 1.40,
      intro: 'Heaven\'s will condensed into a single entity to suppress those who defy it. It is not negotiating.' },
    expPct: 0.42, stoneMult: 38, matChance: 0.90, eggChance: 0.40,
  },
  {
    name: '🌌 Dao Ancestor\'s Crucible',
    tier: 6, minRealm: 29,
    desc: 'The ultimate proving ground — only those at the apex of existence may enter. Completion is theoretically possible.',
    boss: { name: 'Primordial Dao Avatar', daoPath: 'Sword', realmMod: 0, statMod: 1.50,
      intro: 'The Dao itself manifests to test you. It knows every technique. It has no weaknesses. This is not a fight — it is a conversation conducted through combat.' },
    expPct: 0.50, stoneMult: 50, matChance: 0.95, eggChance: 0.45,
  },
];

const MATERIALS = [
  'mat_void_crystal','mat_phoenix_feather','mat_dragon_scale','mat_spirit_ore',
  'mat_thunder_essence','mat_moon_petal','mat_ancient_bone','mat_shadow_silk',
];
const MAT_NAMES = {
  mat_void_crystal:'🔷 Void Crystal', mat_phoenix_feather:'🐦 Phoenix Feather',
  mat_dragon_scale:'🐉 Dragon Scale', mat_spirit_ore:'⛏️ Spirit Ore',
  mat_thunder_essence:'⚡ Thunder Essence', mat_moon_petal:'🌸 Moon Petal',
  mat_ancient_bone:'🦴 Ancient Bone', mat_shadow_silk:'🕷️ Shadow Silk',
};
const EGG_RARITIES = ['common','rare','epic','legendary'];
const EGG_WEIGHTS  = [0.60, 0.28, 0.10, 0.02];

function rollEggRarity() {
  const r = Math.random();
  let acc = 0;
  for (let i = 0; i < EGG_WEIGHTS.length; i++) {
    acc += EGG_WEIGHTS[i];
    if (r < acc) return EGG_RARITIES[i];
  }
  return 'common';
}

function buildBossPlayer(player, dungeon) {
  const boss       = dungeon.boss;
  const realmIndex = Math.max(0, Math.min(player.realmIndex + boss.realmMod, REALMS.length - 1));
  const stageIndex = Math.min(player.stageIndex, 4);
  const baseStats  = getBaseStats(boss.daoPath);
  const realmBonus = (realmIndex * 4 + stageIndex) * 5;
  const stats      = {};
  for (const [k, v] of Object.entries(baseStats)) {
    stats[k] = Math.floor((v + realmBonus) * boss.statMod);
  }
  return {
    userId:      'npc_' + Date.now(),
    username:    boss.name,
    daoPath:     boss.daoPath,
    realmIndex,
    stageIndex,
    spiritRoot:  { grade: 'Earth', multiplier: 1.5 },
    bloodline:   { name: 'Demonic Beast', emoji: '👹', passive: 'none' },
    stats,
    equipment:   { weapon: null, armor: null, accessory: null },
    skillTree:   {},
    pets:        [],
    activePet:   null,
    battleRecord:{ wins: 0, losses: 0 },
    titles:      [],
  };
}

// Exported for reference

module.exports = {
  data: new SlashCommandBuilder()
    .setName('dungeon')
    .setDescription('Enter a dungeon and fight a powerful boss')
    .addSubcommand(s => s.setName('list')
      .setDescription('View all dungeons available at your current realm'))
    .addSubcommand(s => s.setName('enter')
      .setDescription('Enter a dungeon by name — use /dungeon list to see options (2-hour cooldown)')
      .addStringOption(opt =>
        opt.setName('name')
          .setDescription('Dungeon name (copy from /dungeon list)')
          .setRequired(true)
      )),

  async execute(interaction, client) {
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    const sub = interaction.options.getSubcommand();

    // ── List ──────────────────────────────────────────────────────────────────
    if (sub === 'list') {
      const tierLabels = { 1:'🌱 Mortal', 2:'🔮 Spirit', 3:'✨ Immortal', 4:'⚡ Divine', 5:'🌙 Sovereign', 6:'☀️ Transcendent' };
      const embed = new EmbedBuilder()
        .setColor(0x8B0000)
        .setTitle('🗺️ Dungeon Directory')
        .setDescription(`Your realm: **${getRealmLabel(player)}** (${player.realmIndex + 1}/30)\n*Use \`/dungeon enter <name>\` to enter — copy the name exactly.*`);

      const tiers = {};
      for (const d of DUNGEONS) {
        if (!tiers[d.tier]) tiers[d.tier] = [];
        tiers[d.tier].push(d);
      }

      for (const [tier, dungeons] of Object.entries(tiers)) {
        const lines = dungeons.map(d => {
          const unlocked = player.realmIndex >= d.minRealm;
          const req = REALMS[d.minRealm];
          return `${unlocked ? '✅' : '🔒'} **${d.name}** — req: ${req.emoji} ${req.name} · Boss: ${d.boss.name}`;
        });
        embed.addFields({
          name: `${tierLabels[tier]} Dungeons`,
          value: lines.join('\n'),
          inline: false,
        });
      }

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    // ── Enter ─────────────────────────────────────────────────────────────────
    const now = Date.now();
    if (player.lastDungeon && now - player.lastDungeon < COOLDOWN_MS) {
      const mins = Math.ceil((COOLDOWN_MS - (now - player.lastDungeon)) / 60000);
      const h = Math.floor(mins / 60), m = mins % 60;
      return interaction.reply({
        content: `⏳ Still recovering from your last dungeon. Available in **${h > 0 ? `${h}h ` : ''}${m}m**.`,
        ephemeral: true,
      });
    }

    const dungeonName = interaction.options.getString('name').trim();
    // Fuzzy match — case insensitive, strip emoji for comparison
    const dungeon = DUNGEONS.find(d =>
      d.name.toLowerCase() === dungeonName.toLowerCase() ||
      d.name.toLowerCase().includes(dungeonName.toLowerCase())
    );
    if (!dungeon) {
      return interaction.reply({
        content: `⚠️ Dungeon **"${dungeonName}"** not found. Use \`/dungeon list\` to see available dungeons and copy the name exactly.`,
        ephemeral: true,
      });
    }

    if (player.realmIndex < dungeon.minRealm) {
      const reqRealm = REALMS[dungeon.minRealm];
      return interaction.reply({
        content: `⚠️ **${dungeon.name}** requires at least **${reqRealm.emoji} ${reqRealm.name}** realm (${dungeon.minRealm + 1}/30).\nYou are at **${getRealmLabel(player)}** (${player.realmIndex + 1}/30).`,
        ephemeral: true,
      });
    }

    applyEquipment(player);

    const stageReq    = getExpNeeded(player);
    const expReward   = stageReq === Infinity ? 50000 : Math.floor(stageReq * dungeon.expPct);
    const stoneBase   = [0, 30, 200, 600, 2000, 8000][dungeon.tier] || 30;
    const stoneReward = Math.floor(stoneBase * dungeon.stoneMult);
    const tierLabels  = { 1:'🌱 Mortal', 2:'🔮 Spirit', 3:'✨ Immortal', 4:'⚡ Divine', 5:'🌙 Sovereign', 6:'☀️ Transcendent' };

    const embed = new EmbedBuilder()
      .setColor(0x8B0000)
      .setTitle(`🗺️ Entering ${dungeon.name}`)
      .setDescription(`*${dungeon.desc}*\n\n*"${dungeon.boss.intro}"*`)
      .addFields(
        { name: '🎖️ Tier',       value: tierLabels[dungeon.tier] || 'Unknown',                        inline: true },
        { name: '👹 Boss',        value: dungeon.boss.name,                                            inline: true },
        { name: '🌟 Boss Realm',  value: getRealmLabel({ realmIndex: Math.max(0, player.realmIndex + dungeon.boss.realmMod), stageIndex: player.stageIndex }), inline: true },
        { name: '🏆 Rewards',     value: `~${expReward.toLocaleString()} EXP · ~${stoneReward.toLocaleString()} SS · materials & pet eggs`, inline: false },
      )
      .setFooter({ text: 'Battle begins in 2 seconds...' });

    await interaction.reply({ embeds: [embed] });

    player.lastDungeon = now;
    savePlayer(player.userId, player);

    setTimeout(async () => {
      const freshPlayer = getPlayer(player.userId);
      applyEquipment(freshPlayer);
      const boss   = buildBossPlayer(freshPlayer, dungeon);
      const battle = await startBattle(interaction, freshPlayer, boss, true, `⚔️ Boss: ${dungeon.boss.name}`, client);
      if (battle) {
        battle.dungeonReward = {
          expPct: dungeon.expPct, stoneMult: dungeon.stoneMult,
          matChance: dungeon.matChance, eggChance: dungeon.eggChance,
          tier: dungeon.tier,
        };
      }
    }, 2000);
  },

  DUNGEONS,
  buildBossPlayer,
  rollEggRarity,
  MATERIALS,
  MAT_NAMES,
};
