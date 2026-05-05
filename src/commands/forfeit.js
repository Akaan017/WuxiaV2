const { SlashCommandBuilder } = require('discord.js');
const { forfeitBattle } = require('../utils/battleManager');
const { getPlayer, savePlayer } = require('../utils/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('forfeit')
    .setDescription('Forfeit the current battle in this channel'),

  async execute(interaction) {
    const result = forfeitBattle(interaction.channelId, interaction.user.id);
    if (!result) {
      return interaction.reply({ content: '⚠️ You are not in an active battle here.', ephemeral: true });
    }

    // Record the loss
    const player = getPlayer(interaction.user.id);
    if (player) {
      player.battleRecord.losses++;
      savePlayer(interaction.user.id, player);
    }

    await interaction.reply({ content: `🏃 **${interaction.user.username}** has forfeited the battle! The duel is over.` });
  },
};
