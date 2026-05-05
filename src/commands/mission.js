const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer, savePlayer, getSect } = require('../utils/db');
const { addExp, getRealmLabel, getExpProgress, REALMS, getExpNeeded } = require('../utils/cultivation');
const { checkTitles } = require('../utils/titles');
const { applyPrestigeExpBonus, applyPrestigeStoneBonu } = require('../utils/reincarnation');

// Cooldown per tier
const TIER_COOLDOWNS = {
  1: 45  * 60 * 1000,
  2: 60  * 60 * 1000,
  3: 90  * 60 * 1000,
  4: 120 * 60 * 1000,
  5: 180 * 60 * 1000,
  6: 240 * 60 * 1000,
};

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

// Mission pools per tier — EXP/stone ranges are % of stage req, applied at runtime
const MISSION_POOLS = {
  1: [
    { name:'🐉 Hunt the Crimson Scale Serpent', difficulty:'Easy',
      desc:'A demonic serpent terrorises the outer fields.',
      flavor:'You tracked it through stinking marshland and drove your weapon through its skull.',
      expPct:[0.04,0.06], stonePct:[0.10,0.18], matChance:0.15 },
    { name:'🌿 Gather Azure Frost Herbs', difficulty:'Easy',
      desc:'The Pill Hall needs rare herbs found only atop Frozen Peak.',
      flavor:'The cold was absolute. Your body tempering was all that stood between you and death.',
      expPct:[0.03,0.05], stonePct:[0.08,0.14], matChance:0.20 },
    { name:'🏺 Retrieve the Shattered Jade Vessel', difficulty:'Medium',
      desc:'An elder dropped a priceless vessel in the Ruins of Antiquity.',
      flavor:'Ancient traps lined every corridor. You found the last fragment in a skeleton\'s ribcage.',
      expPct:[0.06,0.09], stonePct:[0.14,0.22], matChance:0.25 },
    { name:'👹 Purge the Road Bandits', difficulty:'Hard',
      desc:'Rogue cultivators ambush sect disciples on the trade road.',
      flavor:'Three against one. You moved first — two meridians broken before they finished their opening stance.',
      expPct:[0.09,0.14], stonePct:[0.20,0.32], matChance:0.35 },
    { name:'🕸️ Clear the Spider Nest', difficulty:'Easy',
      desc:'A venom spider colony has nested in the herb garden.',
      flavor:'You found the brood mother under the largest rock. One strike. The colony was done.',
      expPct:[0.03,0.05], stonePct:[0.08,0.14], matChance:0.15 },
    { name:'📜 Decode the Ancient Formation', difficulty:'Medium',
      desc:'A crumbled formation disrupts local spiritual energy.',
      flavor:'When the final node clicked, a pulse of pure qi swept the region like a breath of relief.',
      expPct:[0.06,0.10], stonePct:[0.14,0.24], matChance:0.28 },
  ],
  2: [
    { name:'👁️ Seal the Haunted Gorge', difficulty:'Medium',
      desc:'A ghost cultivator haunts the gorge south of the sect. Seal its lingering obsession.',
      flavor:'It took three days to unravel the spirit\'s grudge. When it finally dispersed, the gorge fell silent for the first time in decades.',
      expPct:[0.06,0.09], stonePct:[0.14,0.22], matChance:0.30 },
    { name:'🌀 Enter the Unstable Void Rift', difficulty:'Hard',
      desc:'A void rift has formed near the sect boundary. Collapse it before it widens.',
      flavor:'Inside was a pocket space frozen in time — cultivators from three generations ago still mid-battle. You destroyed the anchor and fled as reality folded.',
      expPct:[0.10,0.15], stonePct:[0.22,0.36], matChance:0.45 },
    { name:'🔍 Track the Dao Thief', difficulty:'Hard',
      desc:'A cultivator has been stealing cultivation insights from sect disciples through a forbidden soul technique.',
      flavor:'You chased the shadow for two weeks through three territories. The confrontation was brief and one-sided.',
      expPct:[0.10,0.16], stonePct:[0.24,0.38], matChance:0.40 },
    { name:'🌊 Stabilise the Collapsing Spirit Vein', difficulty:'Medium',
      desc:'A major spirit vein beneath the sect is destabilising. Reinforce it with a formation.',
      flavor:'Six hours underground, qi tides threatening to crush you, placing formation flags by hand in the dark.',
      expPct:[0.07,0.11], stonePct:[0.16,0.26], matChance:0.32 },
    { name:'⚔️ Suppress the Rogue Soul Transformation Cultivator', difficulty:'Hard',
      desc:'A cultivator who failed their transformation rampage is terrorising the frontier.',
      flavor:'Their mind was gone. You fought with precision — disabling their core without killing them. The sect healers might restore them. Might.',
      expPct:[0.12,0.18], stonePct:[0.26,0.40], matChance:0.50 },
  ],
  3: [
    { name:'🌿 Purge the Immortal Realm Corruption', difficulty:'Medium',
      desc:'An immortal domain is being corroded by demonic qi. Cleanse it before it collapses.',
      flavor:'The domain\'s spirit guardian wept when you finished. It had been suffering for three centuries.',
      expPct:[0.06,0.09], stonePct:[0.14,0.22], matChance:0.35 },
    { name:'🏛️ Recover the Heavenly Scripture Fragment', difficulty:'Hard',
      desc:'A fragment of a lost immortal scripture was detected in a collapsed realm.',
      flavor:'The collapsed realm was a graveyard of Immortal Kings. You found the scripture in the hand of one still sitting in meditation, long dead.',
      expPct:[0.10,0.15], stonePct:[0.22,0.35], matChance:0.50 },
    { name:'🐉 Subdue the Immortal Rank Demonic Dragon', difficulty:'Extreme',
      desc:'A demonic dragon at the True Immortal level has claimed a mountain range as its territory.',
      flavor:'Forty-seven moves. The dragon tested every boundary of your combat arts. On the forty-eighth, you placed your hand on its head and it submitted.',
      expPct:[0.16,0.24], stonePct:[0.35,0.55], matChance:0.65 },
    { name:'🌟 Investigate the Fallen Grand Immortal Sect', difficulty:'Hard',
      desc:'A once-great sect was annihilated overnight. Find out why.',
      flavor:'It was a Heaven\'s Tribulation. Artificially triggered. By someone inside. The trail you followed led somewhere you weren\'t supposed to see.',
      expPct:[0.11,0.17], stonePct:[0.24,0.38], matChance:0.55 },
  ],
  4: [
    { name:'⚡ Close the Divine Realm Breach', difficulty:'Hard',
      desc:'A breach between the mortal and divine realms is leaking unstable divine power.',
      flavor:'Standing at the breach felt like standing inside a thunderstorm made of pure law. You sealed it with your own divine essence as a plug.',
      expPct:[0.07,0.10], stonePct:[0.16,0.26], matChance:0.40 },
    { name:'🌩️ Confront the Fallen Divine Lord', difficulty:'Extreme',
      desc:'A Divine Lord who descended into madness has begun annihilating mortal cities.',
      flavor:'Their power dwarfed yours on paper. But they had abandoned reason. You hadn\'t.',
      expPct:[0.14,0.20], stonePct:[0.30,0.48], matChance:0.60 },
    { name:'🌈 Retrieve the Divine Emperor\'s Lost Inheritance', difficulty:'Extreme',
      desc:'A deceased Divine Emperor\'s inheritance realm has opened. Retrieve it before rivals do.',
      flavor:'Fourteen other claimants entered. You were the only one who came out. The inheritance chose you by elimination.',
      expPct:[0.18,0.26], stonePct:[0.40,0.62], matChance:0.70 },
  ],
  5: [
    { name:'🌙 Pacify the Heavenly Sovereign\'s Rage', difficulty:'Extreme',
      desc:'A grieving Heavenly Sovereign is tearing apart the fabric of a celestial territory.',
      flavor:'You sat with them for three years without speaking. Eventually they stopped destroying things. Sometimes that\'s all anyone needs.',
      expPct:[0.08,0.12], stonePct:[0.18,0.28], matChance:0.50 },
    { name:'♾️ Unravel the Eternal Sovereign\'s Curse Formation', difficulty:'Extreme',
      desc:'An ancient curse formation is slowly killing a Celestial Territory. Only a Sovereign can unravel it.',
      flavor:'The formation was a masterwork of malice — ten thousand years of hatred compressed into geometry. Dismantling it took everything.',
      expPct:[0.14,0.22], stonePct:[0.30,0.50], matChance:0.70 },
    { name:'🌌 Hunt the Primordial Chaos Beast', difficulty:'Extreme',
      desc:'A beast born from primordial chaos has awoken and is devouring celestial territories.',
      flavor:'It existed before the concept of death. You had to invent a new way to hurt it. Then use it.',
      expPct:[0.20,0.30], stonePct:[0.44,0.70], matChance:0.80 },
  ],
  6: [
    { name:'☀️ Resist the Heaven\'s Will', difficulty:'Extreme',
      desc:'The will of heaven itself has marked you for suppression. Survive and prove your right to exist.',
      flavor:'For seven days the sky rained divine punishment. You answered every bolt. On the eighth day, the sky was silent. It had accepted you.',
      expPct:[0.06,0.10], stonePct:[0.14,0.22], matChance:0.60 },
    { name:'💥 Seal the Heaven-Defying Rift', difficulty:'Extreme',
      desc:'A rift that defies the laws of causality has appeared. It threatens to unwrite entire histories.',
      flavor:'You reached into the rift and grabbed the causal anchor — an object that shouldn\'t exist — and crushed it. Your hand still feels wrong.',
      expPct:[0.10,0.16], stonePct:[0.22,0.36], matChance:0.75 },
    { name:'🌌 Challenge the Dao Ancestor\'s Echo', difficulty:'Extreme',
      desc:'A residual echo of an ancient Dao Ancestor tests those who approach the threshold.',
      flavor:'It fought you with your own Dao, reflected back at perfect efficiency. The only way to win was to transcend your current self mid-fight.',
      expPct:[0.18,0.28], stonePct:[0.40,0.64], matChance:0.90 },
  ],
};

// Spirit stone base per tier (in SS, scales with realm)
const TIER_BASE_STONES = { 1:30, 2:80, 3:200, 4:600, 5:2000, 6:8000 };

module.exports = {
  data: new SlashCommandBuilder()
    .setName('mission')
    .setDescription('Accept a mission — difficulty, rewards, and cooldown scale with your realm tier'),

  async execute(interaction) {
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    const realm    = REALMS[player.realmIndex];
    const tier     = realm?.tier || 1;
    const cooldown = TIER_COOLDOWNS[tier] || TIER_COOLDOWNS[1];
    const now      = Date.now();

    if (player.lastMission && now - player.lastMission < cooldown) {
      const remaining = Math.ceil((cooldown - (now - player.lastMission)) / 60000);
      const h = Math.floor(remaining / 60), m = remaining % 60;
      const timeStr = h > 0 ? `${h}h ${m}m` : `${m}m`;
      return interaction.reply({
        content: `⏳ Still on assignment. Return in **${timeStr}**.\n\n${getExpProgress(player)}`,
        ephemeral: true,
      });
    }

    // Pick mission from current tier pool
    const pool    = MISSION_POOLS[tier] || MISSION_POOLS[1];
    const mission = pool[Math.floor(Math.random() * pool.length)];

    // EXP = % of current stage requirement
    const stageReq = getExpNeeded(player);
    const expPct   = mission.expPct[0] + Math.random() * (mission.expPct[1] - mission.expPct[0]);
    let exp        = stageReq === Infinity ? 1000 : Math.floor(stageReq * expPct);

    // Stone reward = base for tier + random range
    const stoneBase = TIER_BASE_STONES[tier] || 30;
    const stonePct  = mission.stonePct[0] + Math.random() * (mission.stonePct[1] - mission.stonePct[0]);
    let stones      = Math.floor(stoneBase * (1 + stonePct * 10));

    // Apply boosts
    exp    = applyPrestigeExpBonus(player, exp);
    stones = applyPrestigeStoneBonu(player, stones);

    if (player.stoneBoost && now < player.stoneBoost.expires)
      stones = Math.floor(stones * player.stoneBoost.multiplier);

    if (player.sect) {
      const sect = getSect(player.sect);
      if (sect?.upgrades?.stone_boost) stones = Math.floor(stones * 1.10);
    }

    const { gained, breakthroughs, tribulations } = addExp(player, exp);
    player.spiritStones += stones;
    player.lastMission   = now;

    // Material drop
    let matDrop = null;
    if (Math.random() < mission.matChance) {
      matDrop = MATERIALS[Math.floor(Math.random() * MATERIALS.length)];
      player.inventory.push(matDrop);
    }

    const newTitles = checkTitles(player);
    savePlayer(player.userId, player);

    const diffColors  = { Easy:0x00FF00, Medium:0xFFA500, Hard:0xFF4500, Extreme:0xFF0000 };
    const tierColors  = { 1:0x4169E1, 2:0x9400D3, 3:0x00CED1, 4:0xFFD700, 5:0xFF8C00, 6:0xFF0000 };
    const tierLabels  = { 1:'🌱 Mortal', 2:'🔮 Spirit', 3:'✨ Immortal', 4:'⚡ Divine', 5:'🌙 Sovereign', 6:'☀️ Transcendent' };

    const embed = new EmbedBuilder()
      .setColor(breakthroughs.length ? 0xFFD700 : (diffColors[mission.difficulty] || 0xFFFFFF))
      .setTitle(mission.name)
      .setDescription(`*${mission.desc}*\n\n*${mission.flavor}*`)
      .addFields(
        { name: '🎖️ Tier',        value: `${tierLabels[tier]} Mission`,      inline: true },
        { name: '⚔️ Difficulty',  value: mission.difficulty,                  inline: true },
        { name: '✨ EXP',          value: `+${gained.toLocaleString()}`,       inline: true },
        { name: '💎 Stones',       value: `+${stones.toLocaleString()}`,       inline: true },
        { name: '📊 Progress',     value: getExpProgress(player),             inline: false },
      );

    if (matDrop)
      embed.addFields({ name: '🪨 Material Found!', value: `**${MAT_NAMES[matDrop] || matDrop}**`, inline: false });

    if (breakthroughs.length)
      embed.addFields({ name: '🌟 BREAKTHROUGH!', value: breakthroughs.map(b => `🎉 **${b}**`).join('\n') });

    if (tribulations?.length)
      embed.addFields({ name: '⚡ TRIBULATION PENDING!', value: `You reached **Pinnacle**! Use \`/tribulation\` to advance!` });

    if (newTitles.length)
      embed.addFields({ name: '🏅 New Title!', value: newTitles.join(', ') });

    const nextCd = cooldown / 60000;
    const cdStr  = nextCd >= 60 ? `${nextCd/60}h` : `${nextCd}m`;
    embed.setFooter({ text: `Next mission available in ${cdStr}` });
    await interaction.reply({ embeds: [embed] });
  },
};
