const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer } = require('../utils/db');
const { REALMS } = require('../utils/cultivation');

const COOLDOWNS = [
  { key: 'lastTrain',    label: '🧘 Train',      tiers: { 1:20,2:30,3:45,4:60,5:90,6:120 } },
  { key: 'lastMission',  label: '📜 Mission',    tiers: { 1:45,2:60,3:90,4:120,5:180,6:240 } },
  { key: 'lastExplore',  label: '🗺️ Explore',    tiers: null, fixed: 15 },
  { key: 'lastMeditate', label: '💧 Meditate',   tiers: null, fixed: 0 },
  { key: 'lastDungeon',  label: '🏚️ Dungeon',    tiers: null, fixed: 120 },
  { key: 'lastGamble',   label: '🎲 Gamble',     tiers: null, fixed: 10 },
  { key: 'lastCultivate',label: '🔥 Cultivate',  tiers: null, fixed: 240 },
];

function formatRemaining(ms) {
  if (ms <= 0) return '✅ Ready';
  const m = Math.ceil(ms / 60000);
  if (m < 60) return `⏳ ${m}m`;
  const h = Math.floor(m / 60), rem = m % 60;
  return `⏳ ${h}h ${rem}m`;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('cooldowns')
    .setDescription('View all your current activity cooldowns at a glance'),

  async execute(interaction) {
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    const now  = Date.now();
    const tier = REALMS[player.realmIndex]?.tier || 1;

    const lines = COOLDOWNS.map(cd => {
      const last       = player[cd.key] || 0;
      const cdMins     = cd.tiers ? (cd.tiers[tier] || cd.tiers[1]) : cd.fixed;
      const cdMs       = cdMins * 60000;
      const elapsed    = now - last;
      const remaining  = cdMs - elapsed;
      const status     = formatRemaining(remaining);
      const cdLabel    = cdMins === 0 ? '(no cooldown)' : `${cdMins >= 60 ? `${cdMins/60}h` : `${cdMins}m`}`;
      return `${cd.label} — ${status} ${remaining > 0 ? `*${cdLabel} cd*` : ''}`;
    });

    // Meditation pool status
    const meditatePool = player.meditationQi || 0;
    const meditateMax  = Math.floor((REALMS[player.realmIndex]?.expPerStage || 100) * 0.15);
    const poolPct      = meditateMax > 0 ? Math.min(100, Math.floor(meditatePool / meditateMax * 100)) : 0;
    const poolBar      = '█'.repeat(Math.round(poolPct/10)) + '░'.repeat(10 - Math.round(poolPct/10));
    lines.push(`\n💧 **Meditation Pool:** \`${poolBar}\` ${meditatePool.toLocaleString()}/${meditateMax.toLocaleString()} qi (${poolPct}%)`);

    // Tribulation
    if (player.pendingTribulation) {
      lines.push(`\n⚡ **Tribulation:** PENDING — use \`/tribulation\` to face it!`);
    }

    // Pet train cooldowns
    if (player.pets?.length) {
      const petCd = 10 * 60000;
      const petLines = player.pets.map(p => {
        const rem = petCd - (now - (p.lastTrain || 0));
        return `${p.name} Lv.${p.level} — ${formatRemaining(rem)}`;
      });
      lines.push(`\n🐾 **Pet Training:**\n${petLines.join('\n')}`);
    }

    const embed = new EmbedBuilder()
      .setColor(0x4169E1)
      .setTitle(`⏰ ${player.username}'s Cooldowns`)
      .setDescription(lines.join('\n'))
      .setFooter({ text: `Cooldowns scale with your tier (Tier ${tier})` });

    await interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
