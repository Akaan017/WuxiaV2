const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer } = require('../utils/db');
const { getRealmLabel, getCombatPower, REALMS } = require('../utils/cultivation');
const { applyEquipment } = require('../utils/items');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('stats')
    .setDescription('View detailed personal statistics and lifetime records'),

  async execute(interaction) {
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    applyEquipment(player);
    const cp     = getCombatPower(player);
    const realm  = REALMS[player.realmIndex];
    const tier   = realm?.tier || 1;
    const days   = Math.floor((Date.now() - player.createdAt) / 86400000);

    // Inventory stats
    const mats   = (player.inventory || []).filter(i => i.startsWith('mat_')).length;
    const eggs   = (player.inventory || []).filter(i => i.startsWith('egg_')).length;
    const items  = (player.inventory || []).filter(i => !i.startsWith('mat_') && !i.startsWith('egg_')).length;

    // Pet stats
    const pets      = player.pets || [];
    const activePet = pets.find(p => p.id === player.activePet);
    const topPet    = pets.sort((a,b) => b.level - a.level)[0];

    const embed = new EmbedBuilder()
      .setColor(0x4169E1)
      .setTitle(`📊 ${player.username}'s Lifetime Statistics`)
      .addFields(
        // Cultivation
        { name: '🧘 Cultivation', value: [
          `Realm: **${getRealmLabel(player)}** (${player.realmIndex + 1}/30)`,
          `Tier: **${tier}/6**`,
          `Combat Power: **${cp.toLocaleString()}**`,
          `Days cultivating: **${days}**`,
          `Reincarnations: **${player.reincarnations || 0}**`,
        ].join('\n'), inline: true },

        // Combat
        { name: '⚔️ Combat', value: [
          `PvP: **${player.battleRecord.wins}W / ${player.battleRecord.losses}L**`,
          `PvE Wins: **${player.battleRecord.pveWins || 0}**`,
          `Dungeon Streak: **${player.dungeonStreak || 0}**`,
          `Reputation: **${player.reputation || 0}**`,
        ].join('\n'), inline: true },

        // Economy
        { name: '💎 Economy', value: [
          `Spirit Stones: **${player.spiritStones.toLocaleString()}**`,
          `Login Streak: **${player.loginStreak || 0} days**`,
          `Skill Points: **${player.skillPoints || 0}**`,
          `Skills learned: **${Object.values(player.skillTree || {}).reduce((a,b)=>a+b,0)}**`,
        ].join('\n'), inline: true },

        // Inventory
        { name: '🎒 Storage Ring', value: [
          `Consumables/gear: **${items}**`,
          `Crafting materials: **${mats}**`,
          `Unhatched eggs: **${eggs}**`,
          `Familiars: **${pets.length}/6**`,
        ].join('\n'), inline: true },

        // Familiars
        { name: '🐾 Familiars', value: pets.length ? [
          `Active: **${activePet ? `${activePet.name} Lv.${activePet.level}` : 'None'}**`,
          `Highest level: **${topPet ? `${topPet.name} Lv.${topPet.level}` : 'None'}**`,
          `Total pet battles: **${pets.reduce((a,p)=>a+(p.totalBattles||0),0)}**`,
          `Total pet wins: **${pets.reduce((a,p)=>a+(p.wins||0),0)}**`,
        ].join('\n') : '*No familiars yet*', inline: true },

        // Titles
        { name: '🏅 Achievements', value: [
          `Titles earned: **${(player.titles||[]).length}**`,
          `Legacy titles: **${(player.legacyTitles||[]).length}**`,
          `Spirit Root: **${player.spiritRoot?.grade}**`,
          `Bloodline: **${player.bloodline?.name || 'Mortal'}**`,
        ].join('\n'), inline: true },
      )
      .setFooter({ text: `Cultivating since ${new Date(player.createdAt).toLocaleDateString()}` });

    await interaction.reply({ embeds: [embed] });
  },
};
