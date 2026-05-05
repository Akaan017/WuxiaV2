const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getAllPlayers } = require('../utils/db');
const { getRealmLabel, getCombatPower } = require('../utils/cultivation');
const { applyEquipment } = require('../utils/items');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('leaderboard')
    .setDescription('View the cultivation rankings')
    .addStringOption(opt =>
      opt.setName('type').setDescription('Ranking type')
        .addChoices(
          { name: '⚡ Combat Power',  value: 'cp' },
          { name: '💎 Spirit Stones', value: 'stones' },
          { name: '⚔️ PvP Wins',      value: 'wins' },
          { name: '🐉 Dungeon Wins',  value: 'pve' },
          { name: '📣 Reputation',    value: 'rep' },
        )
    ),

  async execute(interaction) {
    const type = interaction.options.getString('type') || 'cp';
    const all  = Object.values(getAllPlayers());
    all.forEach(p => applyEquipment(p));

    let sorted, title, getValue;
    if (type === 'cp') {
      sorted   = all.sort((a,b) => getCombatPower(b) - getCombatPower(a));
      title    = '⚡ Combat Power Rankings';
      getValue = p => `CP: **${getCombatPower(p).toLocaleString()}** — ${getRealmLabel(p)}`;
    } else if (type === 'stones') {
      sorted   = all.sort((a,b) => b.spiritStones - a.spiritStones);
      title    = '💎 Spirit Stone Rankings';
      getValue = p => `💎 **${p.spiritStones.toLocaleString()}**`;
    } else if (type === 'wins') {
      sorted   = all.sort((a,b) => b.battleRecord.wins - a.battleRecord.wins);
      title    = '⚔️ PvP Win Rankings';
      getValue = p => `**${p.battleRecord.wins}W** / ${p.battleRecord.losses}L`;
    } else if (type === 'pve') {
      sorted   = all.sort((a,b) => (b.battleRecord.pveWins||0) - (a.battleRecord.pveWins||0));
      title    = '🐉 Dungeon Victory Rankings';
      getValue = p => `**${p.battleRecord.pveWins||0}** dungeon wins`;
    } else {
      sorted   = all.sort((a,b) => (b.reputation||0) - (a.reputation||0));
      title    = '📣 Reputation Rankings';
      getValue = p => `**${p.reputation||0}** reputation pts`;
    }

    const medals = ['🥇','🥈','🥉'];
    const lines = sorted.slice(0,10).map((p,i) =>
      `${medals[i]||`**${i+1}.**`} **${p.username}** — ${getValue(p)}`
    );

    await interaction.reply({ embeds: [new EmbedBuilder()
      .setColor(0xFFD700).setTitle(`🏆 ${title}`)
      .setDescription(lines.join('\n') || '*No cultivators yet.*')
      .setFooter({ text: `${all.length} total cultivators` })
    ]});
  },
};
