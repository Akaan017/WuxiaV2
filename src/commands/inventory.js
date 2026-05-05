const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer, savePlayer } = require('../utils/db');
const { getItem, applyEquipment } = require('../utils/items');
const { addExp, getRealmLabel } = require('../utils/cultivation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('inventory')
    .setDescription('View your inventory or use a consumable')
    .addSubcommand(sub => sub.setName('view').setDescription('View your inventory'))
    .addSubcommand(sub =>
      sub.setName('use')
        .setDescription('Use a consumable item')
        .addStringOption(opt =>
          opt.setName('item').setDescription('Item ID to use').setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub.setName('equip')
        .setDescription('Equip a weapon/armor/accessory from inventory')
        .addStringOption(opt =>
          opt.setName('item').setDescription('Item ID to equip').setRequired(true)
        )
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    if (sub === 'view') {
      const counts = {};
      player.inventory.forEach(id => { counts[id] = (counts[id] || 0) + 1; });

      const lines = Object.entries(counts).map(([id, qty]) => {
        const item = getItem(id);
        return item ? `• **${item.name}** ×${qty} — *${item.description}*` : `• Unknown item ×${qty}`;
      });

      const equipped = ['weapon', 'armor', 'accessory'].map(slot => {
        const id = player.equipment[slot];
        const item = id ? getItem(id) : null;
        return `${slot.charAt(0).toUpperCase() + slot.slice(1)}: ${item ? item.name : '*None*'}`;
      });

      const embed = new EmbedBuilder()
        .setColor(0x8B4513)
        .setTitle(`🎒 ${player.username}'s Storage Ring`)
        .addFields(
          { name: '📦 Consumables', value: lines.length ? lines.join('\n') : '*Empty*', inline: false },
          { name: '🏹 Equipped', value: equipped.join('\n'), inline: false },
          { name: '💎 Spirit Stones', value: player.spiritStones.toLocaleString(), inline: true },
        );

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (sub === 'use') {
      const itemId = interaction.options.getString('item');
      const idx = player.inventory.indexOf(itemId);
      if (idx === -1) return interaction.reply({ content: `⚠️ You don't have **${itemId}** in your inventory.`, ephemeral: true });

      const item = getItem(itemId);
      if (!item || item.type !== 'consumable') return interaction.reply({ content: '⚠️ That item cannot be used this way.', ephemeral: true });

      player.inventory.splice(idx, 1);

      const embed = new EmbedBuilder().setColor(0x9400D3).setTitle(`✅ Used ${item.name}`);

      if (item.effect?.exp) {
        const { gained, breakthroughs } = addExp(player, item.effect.exp);
        embed.setDescription(`*Spiritual energy surged through your meridians!*`);
        embed.addFields({ name: '✨ EXP Gained', value: `+${gained}` }, { name: '🌟 Realm', value: getRealmLabel(player) });
        if (breakthroughs.length) embed.addFields({ name: '🌟 BREAKTHROUGH!', value: breakthroughs.join('\n') });
      } else if (item.effect?.exp_boost) {
        // Store boost flag
        player.expBoost = { multiplier: item.effect.exp_boost, expires: Date.now() + 3600000 };
        embed.setDescription('A golden aura surrounds you. Your next training yields double EXP!');
      }

      savePlayer(player.userId, player);
      return interaction.reply({ embeds: [embed] });
    }

    if (sub === 'equip') {
      const itemId = interaction.options.getString('item');
      const item = getItem(itemId);
      if (!item) return interaction.reply({ content: '⚠️ Unknown item.', ephemeral: true });
      if (!['weapon', 'armor', 'accessory'].includes(item.type)) return interaction.reply({ content: '⚠️ That item is not equippable.', ephemeral: true });

      const idx = player.inventory.indexOf(itemId);
      if (idx === -1) return interaction.reply({ content: `⚠️ You don't have **${item.name}** in your inventory.`, ephemeral: true });

      // Swap: move old equipped to inventory
      if (player.equipment[item.type]) {
        player.inventory.push(player.equipment[item.type]);
      }
      player.inventory.splice(idx, 1);
      player.equipment[item.type] = itemId;
      applyEquipment(player);
      savePlayer(player.userId, player);

      return interaction.reply({
        embeds: [new EmbedBuilder()
          .setColor(0xDAA520)
          .setTitle(`⚔️ Equipped ${item.name}`)
          .setDescription(`Your ${item.type} slot is now: **${item.name}**`)
        ]
      });
    }
  },
};
