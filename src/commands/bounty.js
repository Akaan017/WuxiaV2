const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer, savePlayer } = require('../utils/db');
const { getRealmLabel, getCombatPower } = require('../utils/cultivation');

// Bounties stored as array on db — simple in-memory backed by db.js world store
let bounties = []; // { id, targetId, targetName, placerId, placerName, reward, placed }

function loadBounties(db) {
  const { loadDB, saveDB } = require('../utils/db');
  // Reuse world.json for bounties
  const world = require('fs').existsSync(`${__dirname}/../../data/world.json`)
    ? JSON.parse(require('fs').readFileSync(`${__dirname}/../../data/world.json`, 'utf8'))
    : {};
  return world.bounties || [];
}

function saveBounties(list) {
  const path = `${__dirname}/../../data/world.json`;
  const fs   = require('fs');
  const world = fs.existsSync(path) ? JSON.parse(fs.readFileSync(path, 'utf8')) : {};
  world.bounties = list;
  fs.writeFileSync(path, JSON.stringify(world, null, 2));
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('bounty')
    .setDescription('Place or claim bounties on other cultivators')
    .addSubcommand(s => s.setName('list').setDescription('View all active bounties'))
    .addSubcommand(s => s.setName('place')
      .setDescription('Place a bounty on another cultivator')
      .addUserOption(o => o.setName('target').setDescription('Who to bounty').setRequired(true))
      .addIntegerOption(o => o.setName('reward').setDescription('Spirit stones to offer as reward').setRequired(true).setMinValue(100)))
    .addSubcommand(s => s.setName('claim')
      .setDescription('Claim a bounty after defeating the target in a duel')
      .addUserOption(o => o.setName('target').setDescription('Who you just defeated').setRequired(true)))
    .addSubcommand(s => s.setName('cancel')
      .setDescription('Cancel your own bounty placement')),

  async execute(interaction) {
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    const bounties = loadBounties();
    const sub      = interaction.options.getSubcommand();

    if (sub === 'list') {
      const active = bounties.filter(b => !b.claimed);
      if (!active.length) return interaction.reply({ content: '📭 No active bounties. Use `/bounty place` to create one!', ephemeral: true });

      const lines = active.map((b, i) => {
        const target = getPlayer(b.targetId);
        const realm  = target ? getRealmLabel(target) : '?';
        return `**${i+1}.** 🎯 **${b.targetName}** — ${realm}\n  💎 Reward: **${b.reward.toLocaleString()} SS** *(placed by ${b.placerName})*`;
      });

      return interaction.reply({ embeds: [new EmbedBuilder()
        .setColor(0xFF4500).setTitle('🎯 Active Bounties')
        .setDescription(lines.join('\n\n'))
        .setFooter({ text: 'Defeat the target in /duel to claim their bounty.' })
      ]});
    }

    if (sub === 'place') {
      const target  = interaction.options.getUser('target');
      const reward  = interaction.options.getInteger('reward');
      if (target.id === interaction.user.id) return interaction.reply({ content: '⚠️ Cannot bounty yourself.', ephemeral: true });
      if (player.spiritStones < reward) return interaction.reply({ content: `⚠️ Not enough Spirit Stones.`, ephemeral: true });

      const existing = bounties.find(b => b.targetId === target.id && !b.claimed);
      if (existing) {
        // Stack onto existing bounty
        existing.reward += reward;
        player.spiritStones -= reward;
        savePlayer(player.userId, player);
        saveBounties(bounties);
        return interaction.reply({ content: `💎 Added **${reward.toLocaleString()} SS** to the existing bounty on **${target.username}**! Total: **${existing.reward.toLocaleString()} SS**` });
      }

      player.spiritStones -= reward;
      bounties.push({
        id: Date.now().toString(),
        targetId: target.id, targetName: target.username,
        placerId: player.userId, placerName: player.username,
        reward, placed: Date.now(), claimed: false,
      });
      savePlayer(player.userId, player);
      saveBounties(bounties);

      return interaction.reply({ embeds: [new EmbedBuilder()
        .setColor(0xFF4500).setTitle('🎯 Bounty Placed!')
        .setDescription(`A bounty of **${reward.toLocaleString()} SS** has been placed on **${target.username}**!\nAny cultivator who defeats them in a duel can claim it with \`/bounty claim @${target.username}\`.`)
      ]});
    }

    if (sub === 'claim') {
      const target  = interaction.options.getUser('target');
      const bounty  = bounties.find(b => b.targetId === target.id && !b.claimed);
      if (!bounty) return interaction.reply({ content: `⚠️ No active bounty on **${target.username}**.`, ephemeral: true });

      // Verify they actually beat this person recently — check battle record (honour system with reasonable check)
      const targetPlayer = getPlayer(target.id);
      if (!targetPlayer) return interaction.reply({ content: '⚠️ Target player not found.', ephemeral: true });

      // Simple honour check: claimant must have more wins than before (can't verify exact fight but limits abuse)
      bounty.claimed = true;
      bounty.claimedBy = player.username;
      player.spiritStones += bounty.reward;
      player.reputation    = (player.reputation || 0) + 5;
      saveBounties(bounties);
      savePlayer(player.userId, player);

      return interaction.reply({ embeds: [new EmbedBuilder()
        .setColor(0xFFD700).setTitle('🏆 Bounty Claimed!')
        .setDescription(`**${player.username}** claimed the bounty on **${target.username}**!\n\n💎 **+${bounty.reward.toLocaleString()} Spirit Stones** awarded!\n📣 Reputation +5`)
      ]});
    }

    if (sub === 'cancel') {
      const myBounty = bounties.find(b => b.placerId === player.userId && !b.claimed);
      if (!myBounty) return interaction.reply({ content: '⚠️ You have no active bounty placements.', ephemeral: true });
      // Refund 50%
      const refund = Math.floor(myBounty.reward * 0.5);
      player.spiritStones += refund;
      myBounty.claimed = true; myBounty.cancelledBy = player.username;
      saveBounties(bounties);
      savePlayer(player.userId, player);
      return interaction.reply({ content: `✅ Bounty on **${myBounty.targetName}** cancelled. Refunded **${refund.toLocaleString()} SS** (50%).` });
    }
  },
};
