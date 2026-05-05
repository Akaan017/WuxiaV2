const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getCurrentWeather } = require('../utils/weather');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('weather')
    .setDescription('Check the current weather conditions affecting all battles'),

  async execute(interaction) {
    const weather    = getCurrentWeather();
    const timeLeft   = Math.max(0, Math.ceil((weather.expiresAt - Date.now()) / 60000));
    const h = Math.floor(timeLeft / 60), m = timeLeft % 60;
    const timeStr = h > 0 ? `${h}h ${m}m` : `${m}m`;

    const embed = new EmbedBuilder()
      .setColor(weather.color || 0x87CEEB)
      .setTitle(`🌤️ Current Weather: ${weather.name}`)
      .setDescription(`*${weather.desc}*`)
      .addFields(
        { name: '⏰ Duration Remaining', value: timeStr, inline: true },
        { name: '⚔️ Battle Effect', value: weather.daoBonus ? `Boosts **${weather.daoBonus} Dao** cultivators` : 'Affects all cultivators equally', inline: true },
      )
      .setFooter({ text: 'Weather changes every 3 hours automatically.' });

    await interaction.reply({ embeds: [embed] });
  },
};
