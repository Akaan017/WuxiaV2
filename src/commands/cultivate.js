const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer, savePlayer } = require('../utils/db');
const { addExp, getRealmLabel, getExpProgress, getExpNeeded, REALMS } = require('../utils/cultivation');
const { checkTitles } = require('../utils/titles');
const { applyPrestigeExpBonus } = require('../utils/reincarnation');

// Unlock tier: must be at least this realm index to use cultivate
// Tier 1 cultivators should rely on /train and /meditate
const CULTIVATE_MIN_REALM = 5; // Soul Transformation (tier 2)

// Cost per 1% of current stage requirement
// Gets more expensive per tier (stones are also easier to earn at higher tiers)
const TIER_COST_PER_PCT = {
  2: 40,
  3: 120,
  4: 400,
  5: 1500,
  6: 6000,
};

// Max % of stage you can buy per session (prevent skipping stages instantly)
const MAX_PCT_PER_SESSION = 8; // 8% of stage req max per use

// Cooldown: 4 hours regardless of tier
const COOLDOWN_MS = 4 * 60 * 60 * 1000;

const CULTIVATE_FLAVORS = [
  'You burn through a trove of spirit stones, channelling their essence directly into your cultivation base. It hurts in a way that feels productive.',
  'The stones dissolve into raw spiritual power. Your meridians strain to absorb it all at once.',
  'You sacrifice material wealth for cultivation insight — the oldest trade in the immortal world.',
  'Spirit stones crumble to dust around you as you draw their essence inward, forcing growth.',
  'The exchange rate is poor and the process is crude, but sometimes brute force is all that remains.',
  'You grind the stones to powder and inhale the dust through a breathing technique. Wasteful. Effective.',
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('cultivate')
    .setDescription('Burn spirit stones to force cultivation progress — unlocks at Soul Transformation realm')
    .addIntegerOption(o => o
      .setName('percent')
      .setDescription('How much of the current stage to purchase (1–8%)')
      .setRequired(true)
      .setMinValue(1)
      .setMaxValue(MAX_PCT_PER_SESSION)
    ),

  async execute(interaction) {
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    if (player.realmIndex < CULTIVATE_MIN_REALM) {
      return interaction.reply({
        content: `🔒 **/cultivate** unlocks at **Soul Transformation** realm (Tier 2).\nYou are at **${getRealmLabel(player)}**. Use **/train** and **/meditate** for now.`,
        ephemeral: true,
      });
    }

    const now = Date.now();
    if (player.lastCultivate && now - player.lastCultivate < COOLDOWN_MS) {
      const remaining = Math.ceil((COOLDOWN_MS - (now - player.lastCultivate)) / 60000);
      const h = Math.floor(remaining / 60), m = remaining % 60;
      return interaction.reply({
        content: `⏳ Your meridians are still recovering from the last forced cultivation. Wait **${h}h ${m}m**.\n\n${getExpProgress(player)}`,
        ephemeral: true,
      });
    }

    const realm    = REALMS[player.realmIndex];
    const tier     = realm?.tier || 2;
    const stageReq = getExpNeeded(player);
    const pct      = interaction.options.getInteger('percent');

    if (stageReq === Infinity) {
      return interaction.reply({ content: '⚠️ You are at the maximum stage. Nothing to cultivate toward.', ephemeral: true });
    }

    const costPerPct = TIER_COST_PER_PCT[tier] || TIER_COST_PER_PCT[2];
    const totalCost  = costPerPct * pct;
    const expGain    = Math.floor(stageReq * (pct / 100));

    if (player.spiritStones < totalCost) {
      return interaction.reply({
        content: `⚠️ Insufficient Spirit Stones.\nBuying **${pct}%** of your current stage costs **${totalCost.toLocaleString()} SS**.\nYou have **${player.spiritStones.toLocaleString()} SS**.`,
        ephemeral: true,
      });
    }

    player.spiritStones -= totalCost;
    let finalExp = applyPrestigeExpBonus(player, expGain);
    const { gained, breakthroughs, tribulations } = addExp(player, finalExp);
    player.lastCultivate = now;

    const newTitles = checkTitles(player);
    savePlayer(player.userId, player);

    const flavor = CULTIVATE_FLAVORS[Math.floor(Math.random() * CULTIVATE_FLAVORS.length)];
    const tierColors = { 2:0x9400D3, 3:0x00CED1, 4:0xFFD700, 5:0xFF8C00, 6:0xFF0000 };

    const embed = new EmbedBuilder()
      .setColor(breakthroughs.length ? 0xFFD700 : (tierColors[tier] || 0x9400D3))
      .setTitle('🔥 Forced Cultivation')
      .setDescription(`*${flavor}*`)
      .addFields(
        { name: '💎 Stones Spent',   value: totalCost.toLocaleString(),       inline: true },
        { name: '✨ EXP Gained',     value: `+${gained.toLocaleString()}`,     inline: true },
        { name: '📊 Stage Progress', value: getExpProgress(player),           inline: false },
        { name: '🌟 Realm',          value: getRealmLabel(player),            inline: true },
        { name: '💰 Balance',        value: `${player.spiritStones.toLocaleString()} SS`, inline: true },
      )
      .setFooter({ text: `Cost: ${costPerPct.toLocaleString()} SS per 1% • Cooldown: 4 hours` });

    if (breakthroughs.length)
      embed.addFields({ name: '🌟 BREAKTHROUGH!', value: breakthroughs.map(b => `🎉 **${b}**`).join('\n') });

    if (newTitles.length)
      embed.addFields({ name: '🏅 New Title!', value: newTitles.join(', ') });

    await interaction.reply({ embeds: [embed] });
  },
};
