const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer, savePlayer } = require('../utils/db');
const { getRealmLabel, REALMS } = require('../utils/cultivation');
const { checkTitles } = require('../utils/titles');

// Passive income per hour based on realm tier (spirit stones)
const TIER_INCOME_PER_HOUR = { 1:5, 2:15, 3:50, 4:200, 5:800, 6:3000 };
const MAX_ACCUM_HOURS = 8; // cap at 8 hours

module.exports = {
  data: new SlashCommandBuilder()
    .setName('collect')
    .setDescription('Collect your passive spirit stone income and claim your daily login streak bonus'),

  async execute(interaction) {
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    const now      = Date.now();
    const tier     = REALMS[player.realmIndex]?.tier || 1;
    const lastCollect = player.lastCollect || player.createdAt || now;

    // ── Passive income ────────────────────────────────────────────────────────
    const hoursElapsed  = Math.min((now - lastCollect) / 3600000, MAX_ACCUM_HOURS);
    const incomePerHour = TIER_INCOME_PER_HOUR[tier] || 5;
    const incomeEarned  = Math.floor(hoursElapsed * incomePerHour);

    // ── Daily streak ──────────────────────────────────────────────────────────
    const lastStreakDate = player.lastStreakDate || null;
    const todayStr       = new Date().toDateString();
    const yesterdayStr   = new Date(Date.now() - 86400000).toDateString();

    let streak      = player.loginStreak || 0;
    let streakBonus = 0;
    let streakMsg   = '';
    let newStreak   = false;

    if (lastStreakDate === todayStr) {
      // Already collected today
      streakMsg = `✅ Already claimed today's streak bonus. Streak: **${streak} days**.`;
    } else if (lastStreakDate === yesterdayStr || !lastStreakDate) {
      // Consecutive day or first time
      streak++;
      newStreak = true;
      player.loginStreak   = streak;
      player.lastStreakDate = todayStr;

      // Streak bonus: 5 SS × streak day, caps at day 30
      streakBonus = Math.min(streak, 30) * 5 * tier;
      streakMsg   = `🔥 Day **${streak}** streak! Bonus: **+${streakBonus} SS**`;

      // Milestone bonuses
      if (streak === 7)  streakMsg += `\n🎉 **7-day milestone!** +1 Skill Point!`;
      if (streak === 30) streakMsg += `\n🎊 **30-day milestone!** +3 Skill Points!`;
      if (streak === 100)streakMsg += `\n👑 **100-day milestone!** +5 Skill Points + Legendary title!`;
      if (streak === 7)  player.skillPoints = (player.skillPoints || 0) + 1;
      if (streak === 30) player.skillPoints = (player.skillPoints || 0) + 3;
      if (streak === 100){ player.skillPoints = (player.skillPoints || 0) + 5; if (!player.titles?.includes('👑 Eternal Disciple')) player.titles?.push('👑 Eternal Disciple'); }
    } else {
      // Streak broken
      streak = 1;
      player.loginStreak   = streak;
      player.lastStreakDate = todayStr;
      streakBonus = 5 * tier;
      streakMsg   = `💔 Streak reset (missed a day). New streak: **1 day**. Bonus: **+${streakBonus} SS**`;
      newStreak   = true;
    }

    const totalStones = incomeEarned + streakBonus;
    player.spiritStones += totalStones;
    player.lastCollect   = now;

    const newTitles = checkTitles(player);
    savePlayer(player.userId, player);

    const timeStr = hoursElapsed >= 1
      ? `${hoursElapsed.toFixed(1)}h`
      : `${Math.floor(hoursElapsed * 60)}m`;

    const embed = new EmbedBuilder()
      .setColor(0xDAA520)
      .setTitle('💎 Collection Complete')
      .addFields(
        { name: '⏰ Passive Income',  value: `+${incomeEarned.toLocaleString()} SS *(${timeStr} × ${incomePerHour}/hr)*`, inline: false },
        { name: '🔥 Daily Streak',    value: streakMsg,                                                                    inline: false },
        { name: '💎 Total Collected', value: `+${totalStones.toLocaleString()} SS`,                                       inline: true },
        { name: '💰 Balance',         value: `${player.spiritStones.toLocaleString()} SS`,                                inline: true },
        { name: '📈 Income Rate',     value: `${incomePerHour.toLocaleString()} SS/hour (Tier ${tier})`,                  inline: true },
        { name: '⏰ Cap',             value: `${MAX_ACCUM_HOURS}h max accumulation`,                                      inline: true },
      )
      .setFooter({ text: 'Come back every day to maintain your streak!' });

    if (newTitles.length) embed.addFields({ name: '🏅 New Title!', value: newTitles.join(', ') });

    await interaction.reply({ embeds: [embed] });
  },
};
