const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer, savePlayer } = require('../utils/db');
const { applyEquipment } = require('../utils/items');

// Recipes: { id, name, desc, ingredients: [{id, qty}], result: itemId, resultQty }
const RECIPES = [
  {
    id: 'spirit_saber_craft',
    name: '⚔️ Craft Spirit Saber',
    desc: 'Forge a Spirit Saber from raw materials.',
    ingredients: [{ id: 'mat_spirit_ore', qty: 3 }, { id: 'mat_ancient_bone', qty: 1 }],
    result: 'spirit_saber', resultQty: 1,
  },
  {
    id: 'spirit_armor_craft',
    name: '🛡️ Craft Spirit Armor',
    desc: 'Forge protective Spirit Armor.',
    ingredients: [{ id: 'mat_spirit_ore', qty: 4 }, { id: 'mat_shadow_silk', qty: 2 }],
    result: 'spirit_armor', resultQty: 1,
  },
  {
    id: 'core_pill_craft',
    name: '💊 Brew Core Formation Pill',
    desc: 'Brew a powerful cultivation pill.',
    ingredients: [{ id: 'mat_moon_petal', qty: 3 }, { id: 'mat_thunder_essence', qty: 2 }, { id: 'mat_phoenix_feather', qty: 1 }],
    result: 'core_pill', resultQty: 1,
  },
  {
    id: 'heaven_sword_craft',
    name: '🌟 Forge Heaven-Splitting Sword',
    desc: 'The pinnacle of weapon crafting.',
    ingredients: [{ id: 'mat_void_crystal', qty: 2 }, { id: 'mat_dragon_scale', qty: 3 }, { id: 'mat_thunder_essence', qty: 3 }],
    result: 'heaven_sword', resultQty: 1,
  },
  {
    id: 'jade_robe_craft',
    name: '💚 Weave Jade Celestial Robe',
    desc: 'The finest robe a cultivator can wear.',
    ingredients: [{ id: 'mat_moon_petal', qty: 4 }, { id: 'mat_shadow_silk', qty: 4 }, { id: 'mat_phoenix_feather', qty: 2 }],
    result: 'jade_robe', resultQty: 1,
  },
];

const MAT_NAMES = {
  mat_void_crystal:   '🔷 Void Crystal',
  mat_phoenix_feather:'🐦 Phoenix Feather',
  mat_dragon_scale:   '🐉 Dragon Scale',
  mat_spirit_ore:     '⛏️ Spirit Ore',
  mat_thunder_essence:'⚡ Thunder Essence',
  mat_moon_petal:     '🌸 Moon Petal',
  mat_ancient_bone:   '🦴 Ancient Bone',
  mat_shadow_silk:    '🕷️ Shadow Silk',
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('craft')
    .setDescription('Craft items using materials gathered from dungeons and events')
    .addSubcommand(sub => sub.setName('list').setDescription('View all crafting recipes'))
    .addSubcommand(sub =>
      sub.setName('make')
        .setDescription('Craft an item')
        .addStringOption(opt =>
          opt.setName('recipe').setDescription('Recipe to craft').setRequired(true)
            .addChoices(...RECIPES.map(r => ({ name: r.name, value: r.id })))
        )
    )
    .addSubcommand(sub => sub.setName('materials').setDescription('View your crafting materials')),

  async execute(interaction) {
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    const sub = interaction.options.getSubcommand();

    if (sub === 'materials') {
      const mats = player.inventory.filter(id => id.startsWith('mat_'));
      const counts = {};
      mats.forEach(id => { counts[id] = (counts[id] || 0) + 1; });

      if (!Object.keys(counts).length) {
        return interaction.reply({ content: '🪨 You have no crafting materials. Explore dungeons and world events to find them!', ephemeral: true });
      }

      const lines = Object.entries(counts).map(([id, qty]) =>
        `${MAT_NAMES[id] || id} ×${qty}`
      );

      const embed = new EmbedBuilder()
        .setColor(0x8B4513)
        .setTitle('🧰 Crafting Materials')
        .setDescription(lines.join('\n'))
        .setFooter({ text: 'Gather more from dungeons, world events, and the Ancient Ruin event.' });

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (sub === 'list') {
      const embed = new EmbedBuilder()
        .setColor(0x8B4513)
        .setTitle('📜 Crafting Recipes')
        .setDescription('Materials are gathered from dungeons, world events, and the Ancient Ruin event.');

      for (const r of RECIPES) {
        const ingStr = r.ingredients.map(i => `${MAT_NAMES[i.id] || i.id} ×${i.qty}`).join(', ');
        embed.addFields({ name: r.name, value: `${r.desc}\n**Needs:** ${ingStr}\n**Result:** ${r.result}`, inline: false });
      }

      return interaction.reply({ embeds: [embed] });
    }

    if (sub === 'make') {
      const recipeId = interaction.options.getString('recipe');
      const recipe = RECIPES.find(r => r.id === recipeId);
      if (!recipe) return interaction.reply({ content: '⚠️ Recipe not found.', ephemeral: true });

      // Check materials
      const inventory = [...player.inventory];
      for (const ing of recipe.ingredients) {
        let needed = ing.qty;
        for (let i = 0; i < inventory.length && needed > 0; i++) {
          if (inventory[i] === ing.id) { inventory[i] = null; needed--; }
        }
        if (needed > 0) {
          return interaction.reply({ content: `⚠️ Missing materials! Need: ${MAT_NAMES[ing.id] || ing.id} ×${ing.qty}`, ephemeral: true });
        }
      }

      player.inventory = inventory.filter(Boolean);
      for (let i = 0; i < recipe.resultQty; i++) player.inventory.push(recipe.result);
      applyEquipment(player);
      savePlayer(player.userId, player);

      const { getItem } = require('../utils/items');
      const result = getItem(recipe.result);

      return interaction.reply({
        embeds: [new EmbedBuilder()
          .setColor(0xFFD700)
          .setTitle('⚒️ Crafting Successful!')
          .setDescription(`*The forge blazes as you hammer the final form...*\n\nYou created **${result?.name || recipe.result}**!\nAdded to your inventory.`)
        ]
      });
    }
  },
};
