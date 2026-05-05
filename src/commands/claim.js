const { SlashCommandBuilder } = require('discord.js');
const { handleClaim, triggerRandomEvent } = require('../utils/worldEvents');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('claim')
    .setDescription('Claim the current world event reward'),

  async execute(interaction, client) {
    await handleClaim(interaction, client);
  },
};
