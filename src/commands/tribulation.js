const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer, savePlayer, getBaseStats } = require('../utils/db');
const { applyEquipment } = require('../utils/items');
const { startBattle } = require('../utils/battleManager');
const { getRealmLabel, REALMS, completeTribulation } = require('../utils/cultivation');

// Tribulation difficulty scales with realm tier
const TRIBULATION_NAMES = [
  'Minor Heaven Thunder', 'Heaven Cleansing Fire', 'Nine Heaven Lightning',
  'Void Tribulation', 'Divine Law Tribulation', 'Sovereign Tribulation',
  'Eternal Tribulation', 'Heaven Defying Tribulation', 'Dao Ancestor Tribulation',
];

function buildTribulationBoss(player) {
  const realm     = REALMS[player.realmIndex];
  const tier      = realm?.tier || 1;
  const daoPath   = ['Sword','Flame','Lightning','Shadow','Nature'][player.realmIndex % 5];
  const baseStats = getBaseStats(daoPath);
  const realmBonus= (player.realmIndex * 4 + 4) * 5; // Pinnacle level
  // Boss is ~20% stronger than player's Pinnacle stats
  const statMod   = 1.0 + tier * 0.05;
  const stats     = {};
  for (const [k, v] of Object.entries(baseStats)) {
    stats[k] = Math.floor((v + realmBonus) * statMod);
  }

  const tribName = TRIBULATION_NAMES[Math.min(tier - 1, TRIBULATION_NAMES.length - 1)];

  return {
    userId:       'tribulation_' + Date.now(),
    username:     tribName,
    daoPath,
    realmIndex:   player.realmIndex,
    stageIndex:   4, // Pinnacle
    spiritRoot:   { grade: 'Heavenly', multiplier: 2.0 },
    bloodline:    { name: 'Heaven\'s Will', emoji: '⚡', passive: 'none' },
    stats,
    equipment:    { weapon: null, armor: null, accessory: null },
    skillTree:    {},
    pets:         [],
    activePet:    null,
    battleRecord: { wins: 0, losses: 0 },
    titles:       [],
    isTribulation: true,
  };
}

// Store pending tribulation battles so endBattle can complete them
const pendingTribulations = new Map(); // channelId -> playerId

module.exports = {
  data: new SlashCommandBuilder()
    .setName('tribulation')
    .setDescription('Face the Heavenly Tribulation at Pinnacle stage to break through to the next realm'),

  async execute(interaction, client) {
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    if (!player.pendingTribulation) {
      return interaction.reply({
        content: `⚠️ You do not have a pending tribulation.\nReach **Pinnacle** stage of any realm to trigger one.\nCurrent: **${getRealmLabel(player)}**`,
        ephemeral: true,
      });
    }

    const trib    = player.pendingTribulation;
    const realm   = REALMS[trib.realmIndex];
    const boss    = buildTribulationBoss(player);
    const attempts= trib.attempts || 0;

    applyEquipment(player);

    const embed = new EmbedBuilder()
      .setColor(0xFFFF00)
      .setTitle(`⚡ Heavenly Tribulation — ${realm.emoji} ${realm.name} Pinnacle`)
      .setDescription(
        `*The heavens grow dark. Lightning gathers above you. This is the trial that stands between ${realm.name} and the next realm.*\n\n` +
        `*Countless cultivators have fallen here. To fail is to remain — but to pass is to ascend.*`
      )
      .addFields(
        { name: '👹 Tribulation',    value: boss.username,           inline: true },
        { name: '🔄 Previous Attempts', value: `${attempts}`,        inline: true },
        { name: '⚠️ Warning',        value: 'Losing resets you to Early stage of the current realm!', inline: false },
        { name: '💡 Tip',            value: attempts > 0
            ? `You have failed ${attempts} time(s). Use pills and train your pet before trying again.`
            : 'Prepare carefully — this is your first attempt.', inline: false },
      )
      .setFooter({ text: 'Battle begins in 2 seconds...' });

    await interaction.reply({ embeds: [embed] });

    // Mark this channel as having a tribulation battle
    pendingTribulations.set(interaction.channelId, player.userId);

    // Update attempt count
    player.pendingTribulation.attempts++;
    savePlayer(player.userId, player);

    setTimeout(async () => {
      const freshPlayer = getPlayer(player.userId);
      applyEquipment(freshPlayer);
      const tribBoss = buildTribulationBoss(freshPlayer);

      const battle = await startBattle(
        interaction, freshPlayer, tribBoss, true,
        `⚡ Tribulation: ${tribBoss.username}`, client
      );

      if (battle) {
        battle.isTribulation  = true;
        battle.tribPlayerId   = player.userId;
        battle.tribRealmIndex = trib.realmIndex;
      }
    }, 2000);
  },

  pendingTribulations,
  buildTribulationBoss,
};
