const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { getPlayer, createPlayer } = require('../utils/db');

const DAO_PATHS = ['Sword', 'Flame', 'Shadow', 'Nature', 'Lightning'];
const DAO_DESC = {
  Sword:     '⚔️ **Sword Dao** — High ATK & SPD. Precise, deadly strikes.',
  Flame:     '🔥 **Flame Dao** — Highest Special ATK. Burns enemies over time.',
  Shadow:    '🌑 **Shadow Dao** — Fastest, evasive. Poison and soul drain.',
  Nature:    '🌿 **Nature Dao** — Tankiest, best healing. Roots and barriers.',
  Lightning: '⚡ **Lightning Dao** — Extreme SPD. Stuns and chain lightning.',
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('begin')
    .setDescription('Begin your cultivation journey and choose your Dao Path')
    .addStringOption(opt =>
      opt.setName('dao')
        .setDescription('Your Dao Path')
        .setRequired(true)
        .addChoices(
          { name: '⚔️ Sword', value: 'Sword' },
          { name: '🔥 Flame', value: 'Flame' },
          { name: '🌑 Shadow', value: 'Shadow' },
          { name: '🌿 Nature', value: 'Nature' },
          { name: '⚡ Lightning', value: 'Lightning' },
        )
    ),

  async execute(interaction) {
    const userId = interaction.user.id;
    if (getPlayer(userId)) {
      return interaction.reply({ content: '⚠️ You have already begun your cultivation journey! Use `/profile` to check your progress.', ephemeral: true });
    }

    const dao = interaction.options.getString('dao');
    const player = createPlayer(userId, interaction.user.username, dao);

    const embed = new EmbedBuilder()
      .setColor(0xB8860B)
      .setTitle('🌅 A New Cultivator Awakens!')
      .setDescription(`*The heavens tremble as a new soul steps upon the Dao...*\n\nWelcome, **${player.username}**! Your journey has begun.`)
      .addFields(
        { name: '🧭 Chosen Path', value: DAO_DESC[dao], inline: false },
        { name: '🌱 Starting Realm', value: '🌱 Mortal (Early Stage)', inline: true },
        { name: '🔮 Spirit Root', value: `**${player.spiritRoot.grade}** *(×${player.spiritRoot.multiplier} EXP)*`, inline: true },
        { name: '💎 Spirit Stones', value: '100', inline: true },
        { name: '📖 Getting Started', value: '• `/train` — Cultivate to gain EXP\n• `/profile` — View your cultivation status\n• `/duel @user` — Challenge another cultivator\n• `/shop` — Browse the Sect Treasury', inline: false },
      )
      .setFooter({ text: 'May the heavens smile upon your Dao.' });

    await interaction.reply({ embeds: [embed] });
  },
};
