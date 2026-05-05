const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer } = require('../utils/db');
const { getMoveset } = require('../utils/moves');

const TYPE_EMOJI = { attack: '🗡️', special: '💥', defense: '🛡️', utility: '🔧' };
const EFFECT_LABELS = {
  burn: '🔥 Burn', bleed: '🩸 Bleed', stun: '⚡ Stun',
  heal: '💚 Heal self', boost_atk: '📈 +ATK', boost_def: '🛡️ +DEF',
  boost_spd: '💨 +SPD', drain: '🩸 Lifesteal', pierce: '🔓 Ignores DEF',
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('techniques')
    .setDescription('View your combat techniques and their PP'),

  async execute(interaction) {
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    const moves = getMoveset(player.daoPath);

    const embed = new EmbedBuilder()
      .setColor(0x8B0000)
      .setTitle(`📜 ${player.username}'s Techniques — ${player.daoPath} Dao`)
      .setDescription('*These are the arts inscribed in your jade slip.*');

    for (const move of moves) {
      const type = TYPE_EMOJI[move.type] || '❓';
      const effect = move.effect ? ` │ ${EFFECT_LABELS[move.effect] || move.effect}` : '';
      const power = move.power > 0 ? ` │ Power: **${move.power}**` : '';
      embed.addFields({
        name: `${type} ${move.name} — ${move.pp}pp`,
        value: `${move.description}\nType: **${move.type}**${power} │ Acc: **${move.accuracy}%**${effect}`,
        inline: false,
      });
    }

    embed.setFooter({ text: 'PP restores fully between battles.' });
    await interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
