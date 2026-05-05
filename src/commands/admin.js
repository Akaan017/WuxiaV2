const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { triggerRandomEvent } = require('../utils/worldEvents');
const { getPlayer, savePlayer } = require('../utils/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('admin')
    .setDescription('Admin commands (bot owner only)')
    .addSubcommand(sub => sub.setName('event').setDescription('Trigger a random world event'))
    .addSubcommand(sub =>
      sub.setName('reset')
        .setDescription('Reset a player\'s cooldowns')
        .addUserOption(opt => opt.setName('user').setDescription('User to reset').setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName('givestone')
        .setDescription('Give spirit stones to a player')
        .addUserOption(opt => opt.setName('user').setDescription('Target user').setRequired(true))
        .addIntegerOption(opt => opt.setName('amount').setDescription('Amount').setRequired(true))
    ),

  async execute(interaction, client) {
    // Only bot owner
    const ownerId = process.env.OWNER_ID;
    if (ownerId && interaction.user.id !== ownerId) {
      return interaction.reply({ content: '⚠️ Admin only.', ephemeral: true });
    }

    const sub = interaction.options.getSubcommand();

    if (sub === 'event') {
      const channelId = process.env.EVENT_CHANNEL_ID || interaction.channelId;
      await triggerRandomEvent(client, channelId);
      return interaction.reply({ content: '✅ World event triggered!', ephemeral: true });
    }

    if (sub === 'reset') {
      const target = interaction.options.getUser('user');
      const player = getPlayer(target.id);
      if (!player) return interaction.reply({ content: '⚠️ Player not found.', ephemeral: true });
      player.lastTrain = null;
      player.lastMission = null;
      player.lastDungeon = null;
      player.lastGamble = null;
      player.lastExplore = null;
      player.lastMeditate = null;
      player.lastCultivate = null;
      savePlayer(target.id, player);
      return interaction.reply({ content: `✅ Cooldowns reset for **${player.username}**.`, ephemeral: true });
    }

    if (sub === 'givestone') {
      const target = interaction.options.getUser('user');
      const amount = interaction.options.getInteger('amount');
      const player = getPlayer(target.id);
      if (!player) return interaction.reply({ content: '⚠️ Player not found.', ephemeral: true });
      player.spiritStones += amount;
      savePlayer(target.id, player);
      return interaction.reply({ content: `✅ Gave **${amount} 💎** to **${player.username}**.`, ephemeral: true });
    }
  },
};
