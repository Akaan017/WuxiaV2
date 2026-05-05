const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer, savePlayer } = require('../utils/db');
const { getRealmLabel, addExp, getExpProgress, REALMS, getExpNeeded } = require('../utils/cultivation');
const { checkTitles } = require('../utils/titles');
const { applyPrestigeExpBonus } = require('../utils/reincarnation');

// Qi accumulates passively at a rate per minute based on tier
// Caps at 4 hours of accumulation
const TIER_QI_PER_MIN = {
  1: 1.5,   // 90 per hour
  2: 3.0,   // 180 per hour
  3: 6.0,   // 360 per hour
  4: 12.0,  // 720 per hour
  5: 24.0,  // 1440 per hour
  6: 48.0,  // 2880 per hour
};
const MAX_ACCUM_MINS = 240; // 4 hours cap

// How much of the cap is expressed as % of stage requirement
// (ensures it stays meaningful across all tiers)
function getQiCap(player) {
  const realm = REALMS[player.realmIndex];
  if (!realm || realm.expPerStage === Infinity) return 0;
  // Cap = 15% of current stage requirement
  return Math.floor(realm.expPerStage * 0.15);
}

function accumulateQi(player) {
  const now  = Date.now();
  const last = player.lastMeditate || player.createdAt || now;
  const tier = REALMS[player.realmIndex]?.tier || 1;

  const minutesElapsed = Math.min((now - last) / 60000, MAX_ACCUM_MINS);
  const qiPerMin       = TIER_QI_PER_MIN[tier] || 1.5;
  // Scale qi per minute to be % of stage requirement for consistent feel
  const stageReq       = getExpNeeded(player);
  const scaledPerMin   = stageReq === Infinity ? qiPerMin
    : Math.max(qiPerMin, stageReq * 0.0003); // at least 0.03% per minute

  const newQi = Math.floor(minutesElapsed * scaledPerMin);
  const cap   = getQiCap(player);

  player.meditationQi = Math.min(cap, (player.meditationQi || 0) + newQi);
  player.lastMeditate = now;

  return { newQi, cap, minutesElapsed: Math.floor(minutesElapsed) };
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('meditate')
    .setDescription('Collect passively accumulated qi — the longer you were away, the more you stored (caps at 4 hours)'),

  async execute(interaction) {
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    const realm = REALMS[player.realmIndex];
    const tier  = realm?.tier || 1;

    // Calculate how much qi accumulated since last collect
    const { newQi, cap, minutesElapsed } = accumulateQi(player);

    if (newQi <= 0 && (player.meditationQi || 0) <= 0) {
      player.lastMeditate = Date.now();
      savePlayer(player.userId, player);
      return interaction.reply({
        content: `🧘 Your qi pool is empty and you just began accumulating. Come back later — qi builds passively while you're away.\n\n${getExpProgress(player)}`,
        ephemeral: true,
      });
    }

    const stored = player.meditationQi || 0;

    // Convert all stored qi to EXP
    let totalExp = stored;
    totalExp = applyPrestigeExpBonus(player, totalExp);

    const { gained, breakthroughs, tribulations } = addExp(player, totalExp);
    player.meditationQi = 0; // drain the pool
    player.lastMeditate = Date.now();

    const newTitles = checkTitles(player);
    savePlayer(player.userId, player);

    const timeStr = minutesElapsed >= 60
      ? `${Math.floor(minutesElapsed / 60)}h ${minutesElapsed % 60}m`
      : `${minutesElapsed}m`;

    const tierColors = { 1:0x4169E1, 2:0x9400D3, 3:0x00CED1, 4:0xFFD700, 5:0xFF8C00, 6:0xFF0000 };

    const embed = new EmbedBuilder()
      .setColor(breakthroughs.length ? 0xFFD700 : (tierColors[tier] || 0x4169E1))
      .setTitle('🧘 Meditation — Qi Collected')
      .setDescription(`*You settle into stillness and draw the accumulated qi into your cultivation base...*`)
      .addFields(
        { name: '⏰ Accumulated Over', value: timeStr,                    inline: true },
        { name: '✨ EXP Gained',       value: `+${gained.toLocaleString()}`, inline: true },
        { name: '📊 Progress',         value: getExpProgress(player),    inline: false },
        { name: '🌟 Realm',            value: getRealmLabel(player),     inline: true },
        { name: '🔋 Pool Cap',         value: `${cap.toLocaleString()} qi (15% of stage req)`, inline: true },
      )
      .setFooter({ text: 'Qi accumulates passively — the longer you wait, the more you store. Caps at 4 hours.' });

    if (breakthroughs.length) {
      embed.addFields({ name: '🌟 BREAKTHROUGH!', value: breakthroughs.map(b => `🎉 Advanced to **${b}**!`).join('\n') });
    }
    if (tribulations?.length) {
      embed.addFields({ name: '⚡ TRIBULATION PENDING!', value: `You reached **Pinnacle**! Use \`/tribulation\` to advance!` });
      embed.setColor(0xFFFF00);
    }

    if (newTitles.length)
      embed.addFields({ name: '🏅 New Title!', value: newTitles.join(', ') });

    await interaction.reply({ embeds: [embed] });
  },

  // Export so train.js and other commands can call it to update the qi clock
  accumulateQi,
};
