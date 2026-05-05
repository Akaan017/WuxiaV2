const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { getPlayer } = require('../utils/db');
const { applyEquipment } = require('../utils/items');
const { startBattle, activeBattles } = require('../utils/battleManager');
const { getRealmLabel } = require('../utils/cultivation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('spar')
    .setDescription('Friendly practice duel — no cooldown, no record change, no stakes')
    .addUserOption(o => o.setName('opponent').setDescription('Who to spar with').setRequired(true)),

  async execute(interaction, client) {
    const opponent = interaction.options.getUser('opponent');
    if (opponent.id === interaction.user.id) return interaction.reply({ content: '⚠️ Cannot spar yourself.', ephemeral: true });
    if (opponent.bot) return interaction.reply({ content: '⚠️ Cannot spar a bot.', ephemeral: true });

    const cPlayer = getPlayer(interaction.user.id);
    const dPlayer = getPlayer(opponent.id);
    if (!cPlayer) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });
    if (!dPlayer) return interaction.reply({ content: `⚠️ **${opponent.username}** hasn't started their journey.`, ephemeral: true });

    if (activeBattles.has(interaction.channelId))
      return interaction.reply({ content: '⚠️ A battle is already active here!', ephemeral: true });

    const embed = new EmbedBuilder()
      .setColor(0x32CD32)
      .setTitle('🥋 Spar Challenge!')
      .setDescription(`**${interaction.user.username}** invites **${opponent.username}** to a friendly spar!\n\n*No record changes. No cooldown. Just practice.*`)
      .addFields(
        { name: `${cPlayer.daoPath} Dao`, value: getRealmLabel(cPlayer), inline: true },
        { name: 'VS', value: '\u200B', inline: true },
        { name: `${dPlayer.daoPath} Dao`, value: getRealmLabel(dPlayer), inline: true },
      )
      .setFooter({ text: 'Expires in 60 seconds' });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`spar_accept:${interaction.user.id}`).setLabel('🥋 Accept Spar').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`spar_decline:${interaction.user.id}`).setLabel('❌ Decline').setStyle(ButtonStyle.Secondary),
    );

    await interaction.reply({ content: `<@${opponent.id}>`, embeds: [embed], components: [row] });

    const filter = i => (i.customId === `spar_accept:${interaction.user.id}` || i.customId === `spar_decline:${interaction.user.id}`) && i.user.id === opponent.id;
    const coll   = interaction.channel.createMessageComponentCollector({ filter, time: 60_000, max: 1 });

    coll.on('collect', async i => {
      if (i.customId.startsWith('spar_decline')) {
        return i.update({ content: `❌ **${opponent.username}** declined the spar.`, embeds: [], components: [] });
      }

      applyEquipment(cPlayer); applyEquipment(dPlayer);
      await i.update({ content: `🥋 Spar begins!`, embeds: [], components: [] });

      const battle = await startBattle(i, cPlayer, dPlayer, false, null, client);
      if (battle) battle.isSpar = true; // flag so endBattle skips record changes
    });

    coll.on('end', async (collected, reason) => {
      if (reason === 'time' && collected.size === 0) {
        try { await interaction.editReply({ content: '⌛ Spar challenge expired.', embeds: [], components: [] }); } catch {}
      }
    });
  },
};
