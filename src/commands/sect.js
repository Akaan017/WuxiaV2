const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer, savePlayer, getAllPlayers, getSect, saveSect, getAllSects, deleteSect } = require('../utils/db');
const { getCombatPower, getRealmLabel } = require('../utils/cultivation');
const { applyEquipment } = require('../utils/items');

const SECT_UPGRADES = [
  { id: 'exp_aura',    name: '🧘 EXP Aura',       desc: '+10% EXP for all members',          cost: 2000 },
  { id: 'stone_boost', name: '💎 Stone Conduit',   desc: '+10% Spirit Stone gains',           cost: 3000 },
  { id: 'healing',     name: '💚 Healing Pavilion', desc: 'Members start battles at full HP',  cost: 5000 },
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('sect')
    .setDescription('Sect management')
    .addSubcommand(s => s.setName('create').setDescription('Found a new sect (500 SS)')
      .addStringOption(o => o.setName('name').setDescription('Sect name (3-30 chars)').setRequired(true)))
    .addSubcommand(s => s.setName('join').setDescription('Join an existing sect')
      .addStringOption(o => o.setName('name').setDescription('Sect name').setRequired(true)))
    .addSubcommand(s => s.setName('leave').setDescription('Leave your current sect'))
    .addSubcommand(s => s.setName('info').setDescription('View a sect')
      .addStringOption(o => o.setName('name').setDescription('Sect name (defaults to yours)').setRequired(false)))
    .addSubcommand(s => s.setName('list').setDescription('List all sects'))
    .addSubcommand(s => s.setName('donate').setDescription('Donate spirit stones to sect treasury')
      .addIntegerOption(o => o.setName('amount').setDescription('Amount to donate').setRequired(true).setMinValue(10)))
    .addSubcommand(s => s.setName('upgrade').setDescription('Unlock a sect upgrade (Sect Master only)')
      .addStringOption(o => o.setName('upgrade').setDescription('Upgrade to unlock').setRequired(true)
        .addChoices(...SECT_UPGRADES.map(u => ({ name: `${u.name} — ${u.cost} SS`, value: u.id })))))
    .addSubcommand(s => s.setName('promote').setDescription('Set a member\'s rank (Sect Master only)')
      .addUserOption(o => o.setName('member').setDescription('Member to promote').setRequired(true))
      .addStringOption(o => o.setName('rank').setDescription('Rank to assign').setRequired(true)
        .addChoices(
          { name: '🌱 Outer Disciple',  value: 'Outer Disciple' },
          { name: '⭐ Inner Disciple',  value: 'Inner Disciple' },
          { name: '💠 Core Disciple',   value: 'Core Disciple' },
          { name: '👁️ Elder',            value: 'Elder' },
        ))),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    // ── Create ─────────────────────────────────────────────────────────────────
    if (sub === 'create') {
      const name = interaction.options.getString('name').trim();
      if (name.length < 3 || name.length > 30)
        return interaction.reply({ content: '⚠️ Sect name must be 3–30 characters.', ephemeral: true });
      if (player.sect)
        return interaction.reply({ content: `⚠️ You are already in **${player.sect}**. Leave first.`, ephemeral: true });
      if (getSect(name))
        return interaction.reply({ content: `⚠️ A sect named **${name}** already exists.`, ephemeral: true });
      if (player.spiritStones < 500)
        return interaction.reply({ content: '⚠️ Founding a sect costs **500 Spirit Stones**.', ephemeral: true });

      player.spiritStones -= 500;
      player.sect = name;
      player.sectRank = 'Sect Master';
      savePlayer(player.userId, player);
      saveSect(name, {
        name, founder: player.userId, founderName: player.username,
        members: [player.userId], createdAt: Date.now(),
        treasury: 0, totalDonated: 0, upgrades: {},
      });

      return interaction.reply({ embeds: [new EmbedBuilder()
        .setColor(0xFFD700).setTitle('🏯 Sect Founded!')
        .setDescription(`**${name}** rises under the heavens!\n**${player.username}** stands as its first Sect Master.`)
        .addFields({ name: '💎 Cost', value: '500 Spirit Stones', inline: true })
      ]});
    }

    // ── Join ───────────────────────────────────────────────────────────────────
    if (sub === 'join') {
      const name = interaction.options.getString('name').trim();
      if (player.sect)
        return interaction.reply({ content: `⚠️ You are already in **${player.sect}**. Leave first.`, ephemeral: true });
      const sect = getSect(name);
      if (!sect)
        return interaction.reply({ content: `⚠️ Sect **${name}** does not exist.`, ephemeral: true });

      if (!sect.members.includes(player.userId)) sect.members.push(player.userId);
      player.sect = name;
      player.sectRank = 'Outer Disciple';
      savePlayer(player.userId, player);
      saveSect(name, sect);

      return interaction.reply({ embeds: [new EmbedBuilder()
        .setColor(0x4169E1).setTitle('🏯 Joined Sect')
        .setDescription(`**${player.username}** has joined **${name}** as an Outer Disciple!`)
      ]});
    }

    // ── Leave ──────────────────────────────────────────────────────────────────
    if (sub === 'leave') {
      if (!player.sect)
        return interaction.reply({ content: '⚠️ You are not in any sect.', ephemeral: true });
      const sectName = player.sect;
      const sect = getSect(sectName);
      if (sect) {
        sect.members = sect.members.filter(id => id !== player.userId);
        if (sect.members.length === 0) deleteSect(sectName);
        else {
          if (sect.founder === player.userId && sect.members.length > 0) {
            sect.founder = sect.members[0];
            const newMaster = getPlayer(sect.members[0]);
            if (newMaster) { newMaster.sectRank = 'Sect Master'; savePlayer(newMaster.userId, newMaster); sect.founderName = newMaster.username; }
          }
          saveSect(sectName, sect);
        }
      }
      player.sect = null; player.sectRank = null;
      savePlayer(player.userId, player);
      return interaction.reply({ content: `🚶 **${player.username}** has left **${sectName}**.` });
    }

    // ── Info ───────────────────────────────────────────────────────────────────
    if (sub === 'info') {
      const name = interaction.options.getString('name') || player.sect;
      if (!name) return interaction.reply({ content: '⚠️ Specify a sect name or join one first.', ephemeral: true });
      const sect = getSect(name);
      if (!sect) return interaction.reply({ content: `⚠️ Sect **${name}** not found.`, ephemeral: true });

      const allPlayers = getAllPlayers();
      let totalPower = 0;
      const memberLines = sect.members.map(id => {
        const p = allPlayers[id];
        if (!p) return '*Unknown*';
        applyEquipment(p);
        const cp = getCombatPower(p);
        totalPower += cp;
        const rank = p.sectRank || 'Outer Disciple';
        return `• **${p.username}** [${rank}] — ${getRealmLabel(p)} *(CP: ${cp.toLocaleString()})*`;
      });

      const upgrades = sect.upgrades || {};
      const upgradeStr = SECT_UPGRADES.map(u => `${upgrades[u.id] ? '✅' : '❌'} ${u.name}`).join('\n');

      return interaction.reply({ embeds: [new EmbedBuilder()
        .setColor(0xB8860B).setTitle(`🏯 ${name}`)
        .addFields(
          { name: '👑 Sect Master',     value: sect.founderName,                 inline: true },
          { name: '👥 Members',         value: `${sect.members.length}`,         inline: true },
          { name: '⚡ Total Power',     value: totalPower.toLocaleString(),       inline: true },
          { name: '💎 Treasury',        value: `${(sect.treasury||0).toLocaleString()} SS`, inline: true },
          { name: '🔧 Upgrades',        value: upgradeStr,                       inline: true },
          { name: '\u200B',             value: '\u200B',                         inline: true },
          { name: '📜 Disciples',       value: memberLines.join('\n') || '*None*', inline: false },
        )
        .setFooter({ text: `Founded ${new Date(sect.createdAt).toLocaleDateString()}` })
      ]});
    }

    // ── List ───────────────────────────────────────────────────────────────────
    if (sub === 'list') {
      const sects = Object.values(getAllSects());
      if (!sects.length) return interaction.reply({ content: '📭 No sects exist yet. Use `/sect create` to found one!', ephemeral: true });
      const lines = sects
        .sort((a, b) => b.members.length - a.members.length)
        .map((s, i) => `**${i+1}.** ${s.name} — ${s.members.length} members *(${s.founderName})*`);
      return interaction.reply({ embeds: [new EmbedBuilder()
        .setColor(0xB8860B).setTitle('🏯 All Sects Under Heaven')
        .setDescription(lines.join('\n'))
      ]});
    }

    // ── Donate ─────────────────────────────────────────────────────────────────
    if (sub === 'donate') {
      if (!player.sect) return interaction.reply({ content: '⚠️ You are not in a sect.', ephemeral: true });
      const amount = interaction.options.getInteger('amount');
      if (player.spiritStones < amount) return interaction.reply({ content: `⚠️ Not enough Spirit Stones.`, ephemeral: true });
      const sect = getSect(player.sect);
      player.spiritStones -= amount;
      sect.treasury = (sect.treasury || 0) + amount;
      sect.totalDonated = (sect.totalDonated || 0) + amount;
      savePlayer(player.userId, player);
      saveSect(player.sect, sect);
      return interaction.reply({ embeds: [new EmbedBuilder()
        .setColor(0xDAA520).setTitle('💎 Donation Received')
        .setDescription(`**${player.username}** donated **${amount} SS** to **${player.sect}**!\nTreasury: **${sect.treasury.toLocaleString()} SS**`)
      ]});
    }

    // ── Upgrade ────────────────────────────────────────────────────────────────
    if (sub === 'upgrade') {
      if (!player.sect) return interaction.reply({ content: '⚠️ You are not in a sect.', ephemeral: true });
      const sect = getSect(player.sect);
      if (sect.founder !== player.userId) return interaction.reply({ content: '⚠️ Only the Sect Master can unlock upgrades.', ephemeral: true });
      const upgradeId = interaction.options.getString('upgrade');
      const upgrade = SECT_UPGRADES.find(u => u.id === upgradeId);
      if (!upgrade) return interaction.reply({ content: '⚠️ Unknown upgrade.', ephemeral: true });
      if (sect.upgrades?.[upgradeId]) return interaction.reply({ content: `⚠️ **${upgrade.name}** is already unlocked.`, ephemeral: true });
      if ((sect.treasury || 0) < upgrade.cost) return interaction.reply({ content: `⚠️ Treasury needs **${upgrade.cost} SS** (has ${sect.treasury || 0}).`, ephemeral: true });
      sect.treasury -= upgrade.cost;
      if (!sect.upgrades) sect.upgrades = {};
      sect.upgrades[upgradeId] = true;
      saveSect(player.sect, sect);
      return interaction.reply({ embeds: [new EmbedBuilder()
        .setColor(0xFFD700).setTitle('🔧 Upgrade Unlocked!')
        .setDescription(`**${upgrade.name}** is now active for all members of **${player.sect}**!\n*${upgrade.desc}*`)
      ]});
    }

    // ── Promote ────────────────────────────────────────────────────────────────
    if (sub === 'promote') {
      if (!player.sect) return interaction.reply({ content: '⚠️ You are not in a sect.', ephemeral: true });
      const sect = getSect(player.sect);
      if (sect.founder !== player.userId) return interaction.reply({ content: '⚠️ Only the Sect Master can set ranks.', ephemeral: true });
      const target = interaction.options.getUser('member');
      const rank   = interaction.options.getString('rank');
      const tp = getPlayer(target.id);
      if (!tp || tp.sect !== player.sect) return interaction.reply({ content: '⚠️ That player is not in your sect.', ephemeral: true });
      tp.sectRank = rank;
      savePlayer(tp.userId, tp);
      return interaction.reply({ embeds: [new EmbedBuilder()
        .setColor(0xFFD700).setTitle('📜 Rank Bestowed')
        .setDescription(`**${tp.username}** is now **${rank}** of **${player.sect}**!`)
      ]});
    }
  },
};
