const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer } = require('../utils/db');
const { getRealmLabel, getCombatPower, getExpProgress, getTierLabel } = require('../utils/cultivation');
const { applyEquipment, getItem } = require('../utils/items');
const { checkTitles } = require('../utils/titles');

const DAO_COLORS = {
  Sword: 0x87CEEB, Flame: 0xFF4500, Shadow: 0x4B0082,
  Nature: 0x228B22, Lightning: 0xFFD700,
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('profile')
    .setDescription('View your cultivation profile')
    .addUserOption(opt => opt.setName('user').setDescription("View another cultivator's profile")),

  async execute(interaction) {
    const target = interaction.options.getUser('user') || interaction.user;
    const player = getPlayer(target.id);

    if (!player) {
      const msg = target.id === interaction.user.id
        ? "⚠️ You haven't begun your journey yet. Use `/begin` to start!"
        : '⚠️ That cultivator has not yet started their journey.';
      return interaction.reply({ content: msg, ephemeral: true });
    }

    // Check for any new titles
    checkTitles(player);
    applyEquipment(player);
    const cp = getCombatPower(player);

    const equipped = slot => player.equipment[slot]
      ? getItem(player.equipment[slot])?.name || 'Unknown'
      : '*None*';

    const bl = player.bloodline || { name: 'Mortal', emoji: '👤' };
    const titles = (player.titles || []).length
      ? player.titles.slice(0, 6).join(', ') + (player.titles.length > 6 ? ` +${player.titles.length - 6} more` : '')
      : '*None yet*';

    const rep = player.reputation || 0;
    const repLabel = rep >= 50 ? '🙏 Venerated' : rep >= 20 ? '👍 Respected'
      : rep >= 0 ? '😐 Unknown' : rep >= -20 ? '😠 Troublemaker' : '😈 Notorious';

    const expBoostActive = player.expBoost && Date.now() < player.expBoost.expires;

    // Pet info
    const activePet = (player.pets || []).find(p => p.id === player.activePet);
    const { getSpecies } = require('../utils/pets');
    const petStr = activePet
      ? `${getSpecies(activePet.speciesId)?.emoji || '🐾'} ${activePet.name} Lv.${activePet.level} — *${activePet.passive.desc}*`
      : '*No active familiar*';

    // Prestige info
    const { getPrestigeBonus } = require('../utils/reincarnation');
    const prestige = getPrestigeBonus(player.reincarnations);
    const prestigeStr = prestige
      ? `${prestige.title} (×${player.reincarnations}) — +${Math.round(prestige.expBonus*100)}% EXP`
      : '*First life*';

    const embed = new EmbedBuilder()
      .setColor(DAO_COLORS[player.daoPath] || 0xB8860B)
      .setTitle(`📜 ${player.username}'s Cultivation Record`)
      .setThumbnail(target.displayAvatarURL())
      .addFields(
        { name: '🧘 Realm',        value: getRealmLabel(player),                         inline: true },
        { name: '🎖️ Tier',         value: getTierLabel(player.realmIndex),               inline: true },
        { name: '🌟 Dao Path',     value: player.daoPath,                                inline: true },
        { name: `${bl.emoji} Bloodline`, value: bl.name,                                inline: true },
        { name: '🔮 Spirit Root',  value: `${player.spiritRoot.grade} (×${player.spiritRoot.multiplier})`, inline: true },
        { name: '⚡ Combat Power', value: cp.toLocaleString(),                            inline: true },
        { name: '📊 Stage Progress', value: getExpProgress(player),                      inline: false },
        { name: '💎 Spirit Stones',value: player.spiritStones.toLocaleString(),           inline: true },
        { name: '⚔️ PvP Record',   value: `${player.battleRecord.wins}W / ${player.battleRecord.losses}L`, inline: true },
        { name: '🐉 PvE Record',   value: `${player.battleRecord.pveWins || 0} dungeon wins`, inline: true },
        { name: '📣 Reputation',   value: `${rep} pts — ${repLabel}`,                   inline: true },
        {
          name: '📊 Stats',
          value: `❤️ **${player.stats.hp}** │ ⚔️ **${player.stats.attack}** │ 🛡️ **${player.stats.defense}** │ 💨 **${player.stats.speed}** │ ✨ **${player.stats.special}**`,
          inline: false,
        },
        {
          name: '🏹 Equipment',
          value: `⚔️ ${equipped('weapon')} │ 🛡️ ${equipped('armor')} │ 💍 ${equipped('accessory')}`,
          inline: false,
        },
        { name: '🏯 Sect',         value: player.sect ? `${player.sect}${player.sectRank ? ` — ${player.sectRank}` : ''}` : '*None*', inline: true },
        { name: '📈 Skill Points', value: `${player.skillPoints || 0} pts`,              inline: true },
        { name: expBoostActive ? '✨ Active Boost' : '\u200B', value: expBoostActive ? 'EXP ×2 active!' : '\u200B', inline: true },
        { name: '🐾 Active Familiar', value: petStr,                                     inline: false },
        { name: '♻️ Reincarnation',   value: prestigeStr,                               inline: false },
        { name: '🏅 Titles',          value: titles,                                     inline: false },
      )
      .setFooter({ text: `Cultivating since ${new Date(player.createdAt).toLocaleDateString()}` });

    await interaction.reply({ embeds: [embed] });
  },
};
