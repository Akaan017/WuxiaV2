const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer, savePlayer } = require('../utils/db');
const { TITLES } = require('../utils/titles');

const FORTUNES = [
  { text: 'The sword that does not bend in the storm shall cleave the heavens.', buff: 'Your next training yields +50% EXP.', buffKey: 'fortuneExpBoost' },
  { text: 'The shadow hides the blade, but the blade must strike true.', buff: '+20% Spirit Stone reward from your next mission.', buffKey: 'fortuneStoneBoost' },
  { text: 'A tribulation approaches. Those who endure emerge reborn.', buff: 'Take 10% less damage in your next battle.', buffKey: 'fortuneDefBoost' },
  { text: 'The flame that burns lowest burns longest. Patience, cultivator.', buff: null },
  { text: 'Heaven\'s will is inscrutable. Your Dao resonates with the cosmos today.', buff: '+25% EXP on all activities for 2 hours.', buffKey: 'fortuneExpBoost' },
  { text: 'An auspicious wind blows. The spirit stones of others shall find their way to you.', buff: '+30% Spirit Stone drops today.', buffKey: 'fortuneStoneBoost' },
  { text: 'The void is not empty — it is pregnant with possibility.', buff: null },
  { text: 'Your bloodline stirs. A latent power waits to be awakened.', buff: '+10% combat power in your next battle.', buffKey: 'fortuneCombatBoost' },
  { text: 'Three stars align in the East. Your breakthrough is near — seize it.', buff: 'EXP gained this hour counts double.', buffKey: 'fortuneExpBoost' },
  { text: 'Beware the cultivator who smiles and bows — their blade is drawn behind their back.', buff: null },
  { text: 'The dragon does not fight the shrimp. Rise above petty conflicts.', buff: null },
  { text: 'What was lost shall return. What was hidden shall be revealed.', buff: 'Recover 1 Skill Point today.', buffKey: 'fortuneSkillPoint' },
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('fortune')
    .setDescription('Consult the Elder for your daily fortune and buff')
    .addSubcommand(sub => sub.setName('read').setDescription('Receive today\'s fortune'))
    .addSubcommand(sub => sub.setName('bloodline').setDescription('View your bloodline and its passive effect'))
    .addSubcommand(sub => sub.setName('reputation').setDescription('Check your reputation and standing'))
    .addSubcommand(sub => sub.setName('titles').setDescription('View all titles and which you\'ve earned')),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    if (sub === 'read') {
      const today = new Date().toDateString();
      if (player.lastFortune === today) {
        return interaction.reply({
          content: `🔮 You have already consulted the Elder today.\n*"${player.dailyFortune}"*`,
          ephemeral: true,
        });
      }

      const fortune = FORTUNES[Math.floor(Math.random() * FORTUNES.length)];
      player.dailyFortune = fortune.text;
      player.lastFortune = today;

      if (fortune.buffKey === 'fortuneExpBoost') {
        player.expBoost = { multiplier: 2, expires: Date.now() + 2 * 60 * 60 * 1000 };
      } else if (fortune.buffKey === 'fortuneStoneBoost') {
        player.stoneBoost = { multiplier: 1.3, expires: Date.now() + 24 * 60 * 60 * 1000 };
      } else if (fortune.buffKey === 'fortuneSkillPoint') {
        player.skillPoints = (player.skillPoints || 0) + 1;
      }

      savePlayer(player.userId, player);

      const embed = new EmbedBuilder()
        .setColor(0x9400D3)
        .setTitle('🔮 The Grand Elder Speaks...')
        .setDescription(`*"${fortune.text}"*`)
        .addFields({ name: fortune.buff ? '✨ Today\'s Blessing' : '📿 No special blessing today', value: fortune.buff || '*Some days the stars simply watch.*' })
        .setFooter({ text: 'Fortune refreshes daily at midnight.' });

      return interaction.reply({ embeds: [embed] });
    }

    if (sub === 'bloodline') {
      const bl = player.bloodline || { name: 'Mortal', emoji: '👤', passive: 'none', desc: 'No special bloodline.' };
      const BLOODLINE_DETAILS = {
        dragon:    '🐲 **True Dragon** — +20% to all stats in combat. Immune to fear effects.',
        phoenix:   '🐦 **Phoenix** — Once per battle, revive at 30% HP when KO\'d.',
        demon:     '😈 **Demon God** — +25% ATK. Skills may proc fear on enemies.',
        celestial: '👼 **Celestial** — +15% Special ATK. Special moves bypass DEF (Holy damage).',
        beast:     '🦁 **Ancient Beast** — +15% HP and DEF.',
        vein:      '💎 **Spirit Vein** — +10% EXP and Spirit Stone drops from all sources.',
        none:      '👤 **Mortal** — No bloodline power. Your Dao must be enough.',
      };

      const embed = new EmbedBuilder()
        .setColor(0x8B0000)
        .setTitle(`${bl.emoji} ${player.username}'s Bloodline`)
        .setDescription(BLOODLINE_DETAILS[bl.passive] || bl.desc)
        .addFields(
          { name: '🩸 Bloodline Name', value: bl.name, inline: true },
          { name: '⚡ Passive', value: bl.passive === 'none' ? '*None*' : `Active in all battles`, inline: true },
        )
        .setFooter({ text: 'Bloodline is determined at birth and cannot be changed.' });

      return interaction.reply({ embeds: [embed] });
    }

    if (sub === 'reputation') {
      const rep = player.reputation || 0;
      let standing, color;
      if (rep >= 100) { standing = '🌟 Revered Saint'; color = 0xFFD700; }
      else if (rep >= 50)  { standing = '🙏 Venerated Elder'; color = 0x00CED1; }
      else if (rep >= 20)  { standing = '👍 Respected Cultivator'; color = 0x32CD32; }
      else if (rep >= 0)   { standing = '😐 Unknown Wanderer'; color = 0xAAAAAA; }
      else if (rep >= -20) { standing = '😠 Troublemaker'; color = 0xFF8C00; }
      else if (rep >= -50) { standing = '😈 Notorious Demon'; color = 0xFF4500; }
      else                 { standing = '☠️ Heaven-Defying Devil'; color = 0x8B0000; }

      const embed = new EmbedBuilder()
        .setColor(color)
        .setTitle(`📣 ${player.username}'s Reputation`)
        .addFields(
          { name: '⚖️ Reputation Score', value: `**${rep}** points`, inline: true },
          { name: '🏷️ Standing', value: standing, inline: true },
          { name: '📈 How to gain', value: 'Defeat higher-realm cultivators (+10)\nHelp sect members\nComplete hard missions', inline: false },
          { name: '📉 How to lose', value: 'Defeat lower-realm cultivators (-5)\nForfeit battles (-2)', inline: false },
        );

      return interaction.reply({ embeds: [embed] });
    }

    if (sub === 'titles') {
      const earned = player.titles || [];
      const lines = TITLES.map(t => {
        const has = earned.includes(t.name);
        return `${has ? '✅' : '❌'} ${t.name}`;
      });

      const half = Math.ceil(lines.length / 2);
      const embed = new EmbedBuilder()
        .setColor(0xDAA520)
        .setTitle(`🏅 ${player.username}'s Title Compendium`)
        .setDescription(`*Earned: ${earned.length}/${TITLES.length}*`)
        .addFields(
          { name: 'Titles I', value: lines.slice(0, half).join('\n'), inline: true },
          { name: 'Titles II', value: lines.slice(half).join('\n'), inline: true },
        );

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
  },
};
