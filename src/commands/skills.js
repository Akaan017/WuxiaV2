const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer, savePlayer } = require('../utils/db');
const { getSkillTree, getSkillLevel, canLearnSkill, learnSkill } = require('../utils/skillTree');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('skills')
    .setDescription('View or upgrade your Dao skill tree')
    .addSubcommand(sub => sub.setName('view').setDescription('View your skill tree'))
    .addSubcommand(sub =>
      sub.setName('learn')
        .setDescription('Spend skill points to learn or upgrade a skill')
        .addStringOption(opt => opt.setName('skill').setDescription('Skill ID to learn').setRequired(true))
    ),

  async execute(interaction) {
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    const sub = interaction.options.getSubcommand();

    if (sub === 'view') {
      const tree = getSkillTree(player.daoPath);
      const embed = new EmbedBuilder()
        .setColor(0x9400D3)
        .setTitle(`🌳 ${player.daoPath} Dao Skill Tree`)
        .setDescription(`**Skill Points Available:** ${player.skillPoints || 0} 📈\n*Earn skill points by: reaching Foundation Building+, winning duels (15% chance), defeating dungeon bosses, and Elder Lecture events.*`);

      for (const skill of tree) {
        const rank = getSkillLevel(player, skill.id);
        const canLearn = canLearnSkill(player, skill);
        const cost = (rank + 1) * 2;
        const stars = '⭐'.repeat(rank) + '☆'.repeat(skill.maxRank - rank);
        const status = rank >= skill.maxRank ? '✅ MAX' : canLearn ? `🔓 Cost: ${cost} pts` : `🔒 Req: ${skill.requires}`;
        embed.addFields({
          name: `${skill.name} ${stars}`,
          value: `\`${skill.id}\` — ${skill.desc}\n${status}`,
          inline: false,
        });
      }

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (sub === 'learn') {
      const skillId = interaction.options.getString('skill').trim();
      const result = learnSkill(player, skillId);
      if (!result.ok) return interaction.reply({ content: `⚠️ ${result.reason}`, ephemeral: true });

      savePlayer(player.userId, player);

      const tree = getSkillTree(player.daoPath);
      const skill = tree.find(s => s.id === skillId);
      const embed = new EmbedBuilder()
        .setColor(0x9400D3)
        .setTitle(`📈 Skill Upgraded!`)
        .setDescription(`**${skill?.name || skillId}** is now rank **${result.newRank}/${skill?.maxRank || '?'}**!\n\n*${skill?.desc || ''}*`)
        .addFields({ name: '📈 Remaining Skill Points', value: `${player.skillPoints}`, inline: true });

      return interaction.reply({ embeds: [embed] });
    }
  },
};
