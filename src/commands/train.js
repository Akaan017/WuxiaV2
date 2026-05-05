const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer, savePlayer, getSect } = require('../utils/db');
const { getRealmLabel, addExp, getTrainExp, getExpProgress, REALMS } = require('../utils/cultivation');
const { checkTitles } = require('../utils/titles');
const { applyPrestigeExpBonus } = require('../utils/reincarnation');

// Cooldown scales with tier — higher tiers train less frequently but gain proportionally more
const TIER_COOLDOWNS = {
  1: 20  * 60 * 1000, // Tier 1 — 20 min
  2: 30  * 60 * 1000, // Tier 2 — 30 min
  3: 45  * 60 * 1000, // Tier 3 — 45 min
  4: 60  * 60 * 1000, // Tier 4 — 1 hour
  5: 90  * 60 * 1000, // Tier 5 — 1.5 hours
  6: 120 * 60 * 1000, // Tier 6 — 2 hours
};

// Tier-flavoured training events
const TRAINING_EVENTS = {
  1: [
    'You meditated beneath a spirit-enriched waterfall, qi flowing through your meridians...',
    'You sparred with a fellow sect disciple until the moon rose high...',
    'You refined your qi while studying an ancient cultivation manual...',
    'You hunted low-level demonic beasts in the outer fields, honing your instincts...',
    'You endured a grueling body tempering session in the sect furnace room...',
    'You practiced sword forms until your hands bled, then kept going...',
    'A passing elder noticed your practice and corrected a critical flaw in your technique...',
    'You climbed Spirit Peak to absorb the pure dawn qi...',
  ],
  2: [
    'You entered a meditative trance lasting three days — servants brought food you barely touched...',
    'You refined your spirit core through a harrowing inner-world journey...',
    'You battled your own Dao heart, confronting fears you had buried for years...',
    'You spent a week in a sealed spirit vein cave, absorbing its last dregs of energy...',
    'A wandering immortal passed through. Watching their technique for one hour taught you more than a year of practice...',
    'You broke and reformed your foundation three times before it finally solidified correctly...',
    'You cultivated deep in a demonic beast territory, using the pressure to force rapid growth...',
  ],
  3: [
    'You refined your immortal foundation in the Heavenly Flame Pools, skin blistering and regenerating over and over...',
    'You spent a month in a pocket realm of concentrated time — living a year in thirty days...',
    'Your Dao manifested as a physical domain around you for the first time. You spent days just learning to contain it...',
    'You battled a projection of your own peak-level self. Lost seven times before understanding the lesson...',
    'An ancient immortal\'s cave manual revealed a flaw in your cultivation path. Correcting it was agonising...',
    'You forged your spirit inside the core of a dying star, holding your form against forces that unmade lesser cultivators...',
  ],
  4: [
    'You refined your divine essence at the threshold between existence and void...',
    'You tore open your own divine sea and rebuilt it twice as vast, screaming the entire time...',
    'The laws of heaven pressed down on you as you pushed past a barrier no mortal was meant to cross...',
    'You spent three years in subjective time inside a divine insight pearl...',
    'You deconstructed your entire Dao and reassembled it at a higher conceptual level...',
    'Fighting alongside a Divine Emperor for one clash taught you what decades of solo cultivation could not...',
  ],
  5: [
    'You sat at the edge of creation and watched the cosmos breathe for what felt like an eternity...',
    'You refined your sovereign aura against the resistance of heavenly law itself...',
    'The void between realms became your training ground — reality bent around your presence...',
    'You dissolved your physical form entirely and rebuilt it from pure concept...',
    'Ancient sovereigns\' echoes gathered around your meditation — drawn by your dao\'s resonance...',
  ],
  6: [
    'You comprehended the fundamental nature of causality — and bent it slightly...',
    'Time lost meaning. You may have trained for a century or a moment. Both felt true...',
    'You touched the boundary of the Dao Ancestor\'s domain and retreated, scarred but infinitely wiser...',
    'The heavens sent three tribulations simultaneously. You stood in the eye of all three...',
    'You wrote a single character of your Dao onto the fabric of existence. It cost everything you had...',
  ],
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('train')
    .setDescription('Cultivate and gain EXP — cooldown and gains scale with your current tier'),

  async execute(interaction) {
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    const realm     = REALMS[player.realmIndex];
    const tier      = realm?.tier || 1;
    const cooldown  = TIER_COOLDOWNS[tier] || TIER_COOLDOWNS[1];
    const now       = Date.now();

    if (player.lastTrain && now - player.lastTrain < cooldown) {
      const remaining = Math.ceil((cooldown - (now - player.lastTrain)) / 60000);
      return interaction.reply({
        content: `⏳ Your qi is still settling from the last session. Train again in **${remaining} min**.\n\n${getExpProgress(player)}`,
        ephemeral: true,
      });
    }

    // ── EXP calculation ───────────────────────────────────────────────────────
    // Base: 0.4–0.7% of current stage requirement
    let baseExp = getTrainExp(player);

    // Spirit root multiplier (built into addExp, but boost here for display)
    // Fortune / event boost
    if (player.expBoost && now < player.expBoost.expires) {
      baseExp = Math.floor(baseExp * player.expBoost.multiplier);
    }

    // Prestige bonus
    baseExp = applyPrestigeExpBonus(player, baseExp);

    // Sect EXP aura
    if (player.sect) {
      const sect = getSect(player.sect);
      if (sect?.upgrades?.exp_aura) baseExp = Math.floor(baseExp * 1.10);
    }

    // Crane pet passive (handled in battle but also add a tiny bonus here)
    if (player.activePet) {
      const activePet = (player.pets || []).find(p => p.id === player.activePet);
      if (activePet?.passive?.id === 'crane_blessing') {
        baseExp = Math.floor(baseExp * 1.15);
      }
    }

    // Meditation accumulation — if they have stored qi, drain some of it
    let meditationBonus = 0;
    if (player.meditationQi && player.meditationQi > 0) {
      // Use up to 50% of stored qi on a train
      meditationBonus = Math.min(player.meditationQi, Math.floor(baseExp * 0.5));
      player.meditationQi -= meditationBonus;
    }

    const totalExp = baseExp + meditationBonus;

    // ── Apply EXP ─────────────────────────────────────────────────────────────
    const { gained, breakthroughs, tribulations } = addExp(player, totalExp);
    player.lastTrain = now;

    // Skill point chance scales with tier (harder realms → more insight)
    const spChance = [0, 0.05, 0.08, 0.12, 0.15, 0.20][tier] || 0.05;
    let spGain = false;
    if (player.realmIndex >= 2 && Math.random() < spChance) {
      player.skillPoints = (player.skillPoints || 0) + 1;
      spGain = true;
    }

    const events = TRAINING_EVENTS[tier] || TRAINING_EVENTS[1];
    const event  = events[Math.floor(Math.random() * events.length)];

    const newTitles = checkTitles(player);
    savePlayer(player.userId, player);

    // ── Embed ─────────────────────────────────────────────────────────────────
    const tierColors = { 1:0x4169E1, 2:0x9400D3, 3:0x00CED1, 4:0xFFD700, 5:0xFF8C00, 6:0xFF0000 };
    const embed = new EmbedBuilder()
      .setColor(breakthroughs.length ? 0xFFD700 : (tierColors[tier] || 0x4169E1))
      .setTitle('🧘 Cultivation Session Complete')
      .setDescription(`*${event}*`)
      .addFields(
        { name: '✨ EXP Gained',    value: meditationBonus > 0
            ? `+${gained} *(includes ${meditationBonus.toLocaleString()} stored qi)*`
            : `+${gained}`,        inline: false },
        { name: '📊 Stage Progress', value: getExpProgress(player), inline: false },
        { name: '🌟 Realm',         value: getRealmLabel(player),  inline: true },
        { name: '⏰ Next Train',     value: `${cooldown / 60000} min`, inline: true },
      );

    if (spGain)
      embed.addFields({ name: '📈 Insight!', value: 'Gained **1 Skill Point** from the session!', inline: false });

    if (breakthroughs.length) {
      embed.addFields({
        name: '🌟 BREAKTHROUGH!',
        value: breakthroughs.map(b => `🎉 Advanced to **${b}**!`).join('\n'),
      });
    }

    if (tribulations.length) {
      embed.addFields({
        name: '⚡ TRIBULATION PENDING!',
        value: tribulations.map(r => `You have reached **Pinnacle ${r}**! Face the Heavenly Tribulation with \`/tribulation\` to advance!`).join('\n'),
      });
      embed.setColor(0xFFFF00);
    }

    if (newTitles.length)
      embed.addFields({ name: '🏅 New Title!', value: newTitles.join(', ') });

    await interaction.reply({ embeds: [embed] });
  },
};
