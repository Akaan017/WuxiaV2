const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer, savePlayer } = require('../utils/db');
const { ITEMS, SHOP_CATEGORIES, getItem, applyEquipment } = require('../utils/items');
const { addExp, getRealmLabel } = require('../utils/cultivation');
const { checkTitles } = require('../utils/titles');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('shop')
    .setDescription('Browse or buy from the Sect Treasury')
    .addSubcommand(s => s.setName('browse').setDescription('View available items'))
    .addSubcommand(s => s.setName('buy')
      .setDescription('Purchase an item')
      .addStringOption(o => o.setName('item').setDescription('Item ID to buy').setRequired(true)
        .addChoices(...Object.values(ITEMS).map(i => ({ name: `${i.name} (${i.price} SS)`, value: i.id }))))),

  async execute(interaction) {
    const sub    = interaction.options.getSubcommand();
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    if (sub === 'browse') {
      const discount = player.shopDiscount && Date.now() < player.shopDiscount.expires;
      const pct      = discount ? player.shopDiscount.pct : 0;

      const CAT_NAMES = {
        pills:'💊 Cultivation Pills', consumables:'🧪 Consumables',
        weapons:'⚔️ Weapons', armor:'🛡️ Armor', accessories:'💍 Accessories',
      };

      const embed = new EmbedBuilder()
        .setColor(0xDAA520)
        .setTitle('🏪 Sect Treasury')
        .setDescription(`💎 Your balance: **${player.spiritStones.toLocaleString()} SS**${discount ? `\n🏷️ **${Math.round(pct*100)}% discount active!**` : ''}`);

      for (const [cat, ids] of Object.entries(SHOP_CATEGORIES)) {
        const lines = ids.map(id => {
          const item = ITEMS[id];
          const price = discount ? Math.floor(item.price * (1 - pct)) : item.price;
          return `\`${id}\` **${item.name}** — ${price} SS${discount ? ` ~~${item.price}~~` : ''}\n*${item.description}*`;
        }).join('\n');
        embed.addFields({ name: CAT_NAMES[cat], value: lines, inline: false });
      }

      embed.setFooter({ text: 'Use /shop buy <id> to purchase' });
      return interaction.reply({ embeds: [embed] });
    }

    if (sub === 'buy') {
      const itemId = interaction.options.getString('item');
      const item   = getItem(itemId);
      if (!item) return interaction.reply({ content: '⚠️ Item not found.', ephemeral: true });

      // Apply discount
      const discount = player.shopDiscount && Date.now() < player.shopDiscount.expires;
      const price    = discount ? Math.floor(item.price * (1 - player.shopDiscount.pct)) : item.price;

      if (player.spiritStones < price)
        return interaction.reply({ content: `⚠️ Need **${price} SS**, have **${player.spiritStones}**.`, ephemeral: true });

      player.spiritStones -= price;

      // Consume discount after use
      if (discount) player.shopDiscount = null;

      const embed = new EmbedBuilder().setColor(0xDAA520);

      if (item.type === 'consumable') {
        if (item.effect?.exp) {
          const { gained, breakthroughs } = addExp(player, item.effect.exp);
          embed.setTitle(`💊 Consumed ${item.name}`)
            .setDescription('*Spiritual energy surges through your meridians!*')
            .addFields({ name: '✨ EXP', value: `+${gained}` }, { name: '🌟 Realm', value: getRealmLabel(player) });
          if (breakthroughs.length) embed.addFields({ name: '🌟 BREAKTHROUGH!', value: breakthroughs.join('\n') });
        } else if (item.effect?.exp_boost) {
          player.expBoost = { multiplier: item.effect.exp_boost, expires: Date.now() + 3_600_000 };
          embed.setTitle(`✅ Purchased ${item.name}`).setDescription('Golden aura surrounds you. Next training yields double EXP!');
        } else {
          player.inventory.push(itemId);
          embed.setTitle(`✅ Purchased ${item.name}`).setDescription('Added to your inventory.');
        }
      } else {
        // Equipment — equip immediately, old gear goes to inventory
        const slot = item.type;
        if (player.equipment[slot]) player.inventory.push(player.equipment[slot]);
        player.equipment[slot] = itemId;
        applyEquipment(player);
        embed.setTitle(`✅ Purchased & Equipped ${item.name}`)
          .setDescription(`Your ${slot} slot updated.`)
          .addFields({ name: '💎 Remaining', value: `${player.spiritStones.toLocaleString()} SS`, inline: true });
      }

      const newTitles = checkTitles(player);
      if (newTitles.length) embed.addFields({ name: '🏅 New Title!', value: newTitles.join(', ') });

      savePlayer(player.userId, player);
      return interaction.reply({ embeds: [embed] });
    }
  },
};
