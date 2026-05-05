const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { getPlayer } = require('../utils/db');
const { applyEquipment } = require('../utils/items');
const { startBattle, activeBattles } = require('../utils/battleManager');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('duel')
    .setDescription('Challenge another cultivator to a turn-based duel')
    .addUserOption(opt =>
      opt.setName('opponent').setDescription('The cultivator you wish to challenge').setRequired(true)
    ),

  async execute(interaction, client) {
    const challenger = interaction.user;
    const opponent   = interaction.options.getUser('opponent');

    if (opponent.id === challenger.id) return interaction.reply({ content: '⚠️ You cannot duel yourself.', ephemeral: true });
    if (opponent.bot)                  return interaction.reply({ content: '⚠️ You cannot duel a bot.', ephemeral: true });

    const cPlayer = getPlayer(challenger.id);
    const dPlayer = getPlayer(opponent.id);
    if (!cPlayer) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });
    if (!dPlayer) return interaction.reply({ content: `⚠️ **${opponent.username}** has not begun their cultivation journey.`, ephemeral: true });

    if (activeBattles.has(interaction.channelId))
      return interaction.reply({ content: '⚠️ A battle is already active in this channel!', ephemeral: true });

    const embed = new EmbedBuilder()
      .setColor(0xFF4500)
      .setTitle('⚔️ Duel Challenge!')
      .setDescription(`**${challenger.username}** challenges **${opponent.username}** to a duel!\n\n*Will you accept, or retreat like a coward?*`)
      .addFields(
        { name: `${cPlayer.daoPath} Dao`, value: `Realm: ${require('../utils/cultivation').getRealmLabel(cPlayer)}`, inline: true },
        { name: 'VS',                     value: '\u200B',                                                              inline: true },
        { name: `${dPlayer.daoPath} Dao`, value: `Realm: ${require('../utils/cultivation').getRealmLabel(dPlayer)}`, inline: true },
      )
      .setFooter({ text: 'Challenge expires in 60 seconds.' });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`duel_accept:${challenger.id}`).setLabel('⚔️ Accept').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId(`duel_decline:${challenger.id}`).setLabel('🏃 Decline').setStyle(ButtonStyle.Secondary),
    );

    await interaction.reply({ content: `<@${opponent.id}>`, embeds: [embed], components: [row] });

    const filter = i =>
      (i.customId === `duel_accept:${challenger.id}` || i.customId === `duel_decline:${challenger.id}`) &&
      i.user.id === opponent.id;

    const collector = interaction.channel.createMessageComponentCollector({ filter, time: 60_000, max: 1 });

    collector.on('collect', async i => {
      if (i.customId === `duel_decline:${challenger.id}`) {
        return i.update({ content: `🏃 **${opponent.username}** fled from the challenge!`, embeds: [], components: [] });
      }
      applyEquipment(cPlayer);
      applyEquipment(dPlayer);
      await i.update({ content: `⚔️ The duel begins!`, embeds: [], components: [] });
      await startBattle(i, cPlayer, dPlayer, false, null, client);
    });

    collector.on('end', async (collected, reason) => {
      if (reason === 'time' && collected.size === 0) {
        try { await interaction.editReply({ content: `⏰ **${opponent.username}** did not respond. Challenge expired.`, embeds: [], components: [] }); } catch {}
      }
    });
  },
};
