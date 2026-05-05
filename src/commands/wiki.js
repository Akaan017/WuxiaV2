const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { REALMS, STAGES, TIER_NAMES } = require('../utils/cultivation');
const { ITEMS, SHOP_CATEGORIES } = require('../utils/items');
const { PET_SPECIES, RARITY_CONFIG } = require('../utils/pets');
const { SKILL_TREES } = require('../utils/skillTree');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('wiki')
    .setDescription('In-bot reference guide')
    .addSubcommand(s => s.setName('realms').setDescription('List all 30 cultivation realms and tiers'))
    .addSubcommand(s => s.setName('items').setDescription('View all shop items and their effects'))
    .addSubcommand(s => s.setName('pets').setDescription('View all spirit beast species and rarities'))
    .addSubcommand(s => s.setName('skills')
      .setDescription('View skill tree for a Dao path')
      .addStringOption(o => o.setName('dao').setDescription('Dao path').setRequired(true)
        .addChoices(
          { name: '⚔️ Sword', value: 'Sword' }, { name: '🔥 Flame', value: 'Flame' },
          { name: '🌑 Shadow', value: 'Shadow' }, { name: '🌿 Nature', value: 'Nature' },
          { name: '⚡ Lightning', value: 'Lightning' },
        )))
    .addSubcommand(s => s.setName('commands').setDescription('Full command list with descriptions')),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    // ── Realms ────────────────────────────────────────────────────────────────
    if (sub === 'realms') {
      const tierGroups = {};
      REALMS.forEach((r, i) => {
        if (!tierGroups[r.tier]) tierGroups[r.tier] = [];
        tierGroups[r.tier].push(`${r.emoji} **${r.name}** *(${i+1}/30)* — ${r.expPerStage === Infinity ? 'MAX' : r.expPerStage.toLocaleString()} EXP/stage`);
      });

      const embed = new EmbedBuilder()
        .setColor(0x9400D3)
        .setTitle('📜 Cultivation Realms — 30 Realms × 5 Stages')
        .setDescription(`Stages: **${STAGES.join(' → ')}**\n\nAt **Pinnacle** stage, a **Heavenly Tribulation** must be faced before advancing.\nUse \`/tribulation\` when you reach Pinnacle.`);

      for (const [tier, lines] of Object.entries(tierGroups)) {
        embed.addFields({ name: TIER_NAMES[tier], value: lines.join('\n'), inline: false });
      }

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    // ── Items ─────────────────────────────────────────────────────────────────
    if (sub === 'items') {
      const catNames = { pills:'💊 Pills', consumables:'🧪 Consumables', weapons:'⚔️ Weapons', armor:'🛡️ Armor', accessories:'💍 Accessories' };
      const embed = new EmbedBuilder().setColor(0xDAA520).setTitle('🏪 Item Reference');

      for (const [cat, ids] of Object.entries(SHOP_CATEGORIES)) {
        const lines = ids.map(id => {
          const item = ITEMS[id];
          const stats = item.stats ? Object.entries(item.stats).map(([k,v])=>`+${v} ${k}`).join(', ') : '';
          return `**${item.name}** — ${item.price} SS\n*${item.description}*${stats ? `\n${stats}` : ''}`;
        }).join('\n');
        embed.addFields({ name: catNames[cat] || cat, value: lines, inline: false });
      }

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    // ── Pets ──────────────────────────────────────────────────────────────────
    if (sub === 'pets') {
      const rarityGroups = {};
      PET_SPECIES.forEach(s => {
        if (!rarityGroups[s.rarity]) rarityGroups[s.rarity] = [];
        rarityGroups[s.rarity].push(`${s.emoji} **${s.name}** *(${s.affinity})*\n*${s.passive.desc}*`);
      });

      const embed = new EmbedBuilder()
        .setColor(0x9400D3)
        .setTitle('🐾 Spirit Beast Familiar Reference')
        .setDescription('Hatch eggs with `/pet hatch` — find egg drops in dungeons or purchase directly.\n\nEgg costs: Common 200 SS · Rare 500 SS · Epic 1200 SS · Legendary 3000 SS');

      for (const [rarity, lines] of Object.entries(rarityGroups)) {
        const cfg = RARITY_CONFIG[rarity];
        embed.addFields({ name: `${cfg.label}`, value: lines.join('\n\n'), inline: false });
      }

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    // ── Skills ────────────────────────────────────────────────────────────────
    if (sub === 'skills') {
      const dao   = interaction.options.getString('dao');
      const tree  = SKILL_TREES[dao];
      if (!tree) return interaction.reply({ content: '⚠️ Unknown Dao path.', ephemeral: true });

      const embed = new EmbedBuilder()
        .setColor(0x8B0000)
        .setTitle(`📜 ${dao} Dao — Skill Tree`)
        .setDescription('Earn Skill Points from: realm tier breakthroughs, training (8%+ chance), dungeon wins, elder lecture events, and fortune.');

      tree.forEach(skill => {
        const costLine = Array.from({length: skill.maxRank}, (_,i) => `Rank ${i+1}: ${(i+1)*2} pts`).join(' · ');
        embed.addFields({
          name: `${skill.name} (max ${skill.maxRank})`,
          value: `${skill.desc}\n${skill.requires ? `*Requires: ${skill.requires}*\n` : ''}${costLine}`,
          inline: false,
        });
      });

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    // ── Commands ──────────────────────────────────────────────────────────────
    if (sub === 'commands') {
      const sections = [
        { name: '🌱 Getting Started', value: '`/begin` · `/profile` · `/stats` · `/cooldowns`' },
        { name: '🧘 Cultivation', value: '`/train` · `/meditate` · `/cultivate` · `/tribulation`' },
        { name: '📜 Activities', value: '`/mission` · `/explore` · `/dungeon list/enter` · `/collect`' },
        { name: '⚔️ Combat', value: '`/duel @user` · `/spar @user` · `/forfeit`' },
        { name: '🐾 Familiars', value: '`/pet hatch/list/activate/train/battle/info/rename/release`' },
        { name: '📈 Progression', value: '`/skills view/learn` · `/techniques` · `/reincarnate info/begin/legacy`' },
        { name: '🏪 Economy', value: '`/shop browse/buy` · `/inventory view/use/equip` · `/craft list/make/materials`' },
        { name: '🎲 Gambling', value: '`/gamble dice/flip/beast_race` · `/auction list/sell/bid/cancel/claim`' },
        { name: '🏯 Social', value: '`/sect create/join/leave/info/list/donate/upgrade/promote`' },
        { name: '⚔️ Sect War', value: '`/sectwar challenge/accept/status/treasury/upgrade/promote`' },
        { name: '🎯 Bounties', value: '`/bounty list/place/claim/cancel`' },
        { name: '🌍 World', value: '`/claim` · `/fortune read/bloodline/reputation/titles`' },
        { name: '🏆 Rankings', value: '`/leaderboard` · `/bounty list`' },
        { name: '📖 Reference', value: '`/wiki realms/items/pets/skills/commands`' },
      ];

      const embed = new EmbedBuilder()
        .setColor(0x4169E1)
        .setTitle('📖 Command Reference')
        .setDescription('All available commands:');

      sections.forEach(s => embed.addFields({ name: s.name, value: s.value, inline: false }));

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
  },
};
