const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { getPlayer, savePlayer, getSect, saveSect, getAllPlayers } = require('../utils/db');
const { getCombatPower, getRealmLabel } = require('../utils/cultivation');
const { applyEquipment } = require('../utils/items');
const { startBattle, activeBattles } = require('../utils/battleManager');

// Active war state: Map<channelId, warState>
const activeWars    = new Map();
// Pending challenges: Map<targetSectName, challenge>
const pendingWars   = new Map();

const SECT_UPGRADES = [
  { id: 'exp_aura',    name: '🧘 EXP Aura',        desc: '+10% EXP for all members',          cost: 2000 },
  { id: 'stone_boost', name: '💎 Stone Conduit',    desc: '+10% Spirit Stone gains',           cost: 3000 },
  { id: 'healing',     name: '💚 Healing Pavilion', desc: 'Members start battles at full HP',  cost: 5000 },
  { id: 'war_bonus',   name: '⚔️ War Banner',        desc: '+200 bonus SS reward per war win',  cost: 4000 },
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('sectwar')
    .setDescription('Sect war system')
    .addSubcommand(s => s.setName('challenge')
      .setDescription('Challenge another sect to war (Sect Master only)')
      .addStringOption(o => o.setName('sect').setDescription('Sect name to challenge').setRequired(true)))
    .addSubcommand(s => s.setName('accept')
      .setDescription('Accept a pending war challenge (Sect Master only)'))
    .addSubcommand(s => s.setName('status')
      .setDescription('View your sect\'s war record and active wars'))
    .addSubcommand(s => s.setName('treasury')
      .setDescription('View sect treasury and upgrades'))
    .addSubcommand(s => s.setName('upgrade')
      .setDescription('Unlock a sect upgrade (Sect Master only)')
      .addStringOption(o => o.setName('upgrade').setDescription('Upgrade to unlock').setRequired(true)
        .addChoices(...SECT_UPGRADES.map(u => ({ name: `${u.name} — ${u.cost} SS`, value: u.id })))))
    .addSubcommand(s => s.setName('promote')
      .setDescription('Set a member\'s rank (Sect Master only)')
      .addUserOption(o => o.setName('member').setDescription('Member to promote').setRequired(true))
      .addStringOption(o => o.setName('rank').setDescription('Rank').setRequired(true)
        .addChoices(
          { name: '🌱 Outer Disciple', value: 'Outer Disciple' },
          { name: '⭐ Inner Disciple', value: 'Inner Disciple' },
          { name: '💠 Core Disciple',  value: 'Core Disciple' },
          { name: '👁️ Elder',          value: 'Elder' },
        ))),

  async execute(interaction, client) {
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });
    const sub = interaction.options.getSubcommand();

    // ── Challenge ─────────────────────────────────────────────────────────────
    if (sub === 'challenge') {
      if (!player.sect) return interaction.reply({ content: '⚠️ You are not in a sect.', ephemeral: true });
      const mySect = getSect(player.sect);
      if (mySect.founder !== player.userId) return interaction.reply({ content: '⚠️ Only the Sect Master can declare war.', ephemeral: true });

      const targetName = interaction.options.getString('sect').trim();
      if (targetName === player.sect) return interaction.reply({ content: '⚠️ Cannot war your own sect.', ephemeral: true });
      const targetSect = getSect(targetName);
      if (!targetSect) return interaction.reply({ content: `⚠️ Sect **${targetName}** not found.`, ephemeral: true });
      if (pendingWars.has(targetName)) return interaction.reply({ content: `⚠️ A war challenge to **${targetName}** is already pending.`, ephemeral: true });

      // Store challenge
      pendingWars.set(targetName, {
        challengerSect: player.sect, challengerId: player.userId,
        challengerName: player.username, timestamp: Date.now(),
        channelId: interaction.channelId,
      });

      const embed = new EmbedBuilder()
        .setColor(0xFF0000)
        .setTitle('⚔️ Sect War Declaration!')
        .setDescription(`**${player.sect}** has declared war on **${targetName}**!\n\n*The challenged Sect Master must use \`/sectwar accept\` within 10 minutes to begin the war, or the challenge expires.*`)
        .addFields(
          { name: '⚔️ Challenger', value: player.sect,  inline: true },
          { name: '🎯 Challenged', value: targetName,    inline: true },
          { name: '⏰ Expires',    value: '10 minutes',  inline: true },
        );

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`war_accept:${targetName}:${player.sect}`).setLabel('⚔️ Accept War').setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId(`war_decline:${targetName}`).setLabel('🏃 Decline').setStyle(ButtonStyle.Secondary),
      );

      await interaction.reply({ content: `<@${targetSect.founder}>`, embeds: [embed], components: [row] });

      // Button collector — only the challenged sect master can respond
      const filter = i => (i.customId.startsWith(`war_accept:${targetName}`) || i.customId === `war_decline:${targetName}`) && i.user.id === targetSect.founder;
      const coll   = interaction.channel.createMessageComponentCollector({ filter, time: 600_000, max: 1 });

      coll.on('collect', async i => {
        pendingWars.delete(targetName);
        if (i.customId.startsWith('war_decline')) {
          return i.update({ content: `🏃 **${targetName}** declined the war declaration.`, embeds: [], components: [] });
        }

        // Accept — start the war, pick highest-CP members from each sect as champions
        const allPlayers = getAllPlayers();
        const getChampion = (sect) => {
          return sect.members
            .map(id => allPlayers[id])
            .filter(Boolean)
            .map(p => { applyEquipment(p); return p; })
            .sort((a, b) => getCombatPower(b) - getCombatPower(a))[0];
        };

        const challengerChampion = getChampion(mySect);
        const defenderChampion   = getChampion(targetSect);

        if (!challengerChampion || !defenderChampion) {
          return i.update({ content: '⚠️ One sect has no eligible members. War cancelled.', embeds: [], components: [] });
        }

        if (activeBattles.has(interaction.channelId)) {
          return i.update({ content: '⚠️ A battle is already active in this channel. Try again later.', embeds: [], components: [] });
        }

        const warEmbed = new EmbedBuilder()
          .setColor(0xFF4500)
          .setTitle(`⚔️ SECT WAR — ${player.sect} vs ${targetName}`)
          .setDescription(`*The champions step forward. The fate of their sects rests on this battle.*`)
          .addFields(
            { name: `${player.sect}'s Champion`,  value: `**${challengerChampion.username}**\n${getRealmLabel(challengerChampion)}\nCP: ${getCombatPower(challengerChampion).toLocaleString()}`, inline: true },
            { name: 'VS', value: '\u200B', inline: true },
            { name: `${targetName}'s Champion`,    value: `**${defenderChampion.username}**\n${getRealmLabel(defenderChampion)}\nCP: ${getCombatPower(defenderChampion).toLocaleString()}`, inline: true },
          );

        await i.update({ embeds: [warEmbed], components: [] });

        applyEquipment(challengerChampion);
        applyEquipment(defenderChampion);

        const battle = await startBattle(i, challengerChampion, defenderChampion, false, null, client);
        if (battle) {
          battle.isSectWar      = true;
          battle.challengerSect = player.sect;
          battle.defenderSect   = targetName;
        }
      });

      coll.on('end', async (collected, reason) => {
        if (reason === 'time' && collected.size === 0) {
          pendingWars.delete(targetName);
          try { await interaction.editReply({ content: '⌛ War challenge expired — no response from the challenged sect.', embeds: [], components: [] }); } catch {}
        }
      });

      return;
    }

    // ── Accept ────────────────────────────────────────────────────────────────
    if (sub === 'accept') {
      if (!player.sect) return interaction.reply({ content: '⚠️ You are not in a sect.', ephemeral: true });
      const mySect = getSect(player.sect);
      if (mySect.founder !== player.userId) return interaction.reply({ content: '⚠️ Only the Sect Master can accept wars.', ephemeral: true });

      const pending = pendingWars.get(player.sect);
      if (!pending) return interaction.reply({ content: '⚠️ No pending war challenge for your sect.', ephemeral: true });

      return interaction.reply({ content: `💡 Use the **Accept War** button in the original war declaration message, or ask the challenging sect to re-declare in this channel.`, ephemeral: true });
    }

    // ── Status ────────────────────────────────────────────────────────────────
    if (sub === 'status') {
      if (!player.sect) return interaction.reply({ content: '⚠️ You are not in a sect.', ephemeral: true });
      const sect = getSect(player.sect);
      const wars = sect.warRecord || { wins: 0, losses: 0, total: 0 };

      const embed = new EmbedBuilder()
        .setColor(0xFF4500)
        .setTitle(`⚔️ ${player.sect} — War Record`)
        .addFields(
          { name: '🏆 Wars Won',   value: `${wars.wins}`,   inline: true },
          { name: '💀 Wars Lost',  value: `${wars.losses}`, inline: true },
          { name: '📊 Total Wars', value: `${wars.total}`,  inline: true },
          { name: '💎 War Reward', value: sect.upgrades?.war_bonus ? '500 SS per win (War Banner active)' : '300 SS per win', inline: false },
        );

      return interaction.reply({ embeds: [embed] });
    }

    // ── Treasury ──────────────────────────────────────────────────────────────
    if (sub === 'treasury') {
      if (!player.sect) return interaction.reply({ content: '⚠️ You are not in a sect.', ephemeral: true });
      const sect = getSect(player.sect);
      const upgradeLines = SECT_UPGRADES.map(u =>
        `${sect.upgrades?.[u.id] ? '✅' : '❌'} **${u.name}** — ${u.desc} *(${u.cost.toLocaleString()} SS)*`
      );
      const embed = new EmbedBuilder()
        .setColor(0xB8860B)
        .setTitle(`🏯 ${player.sect} — Treasury`)
        .addFields(
          { name: '💎 Treasury',       value: `${(sect.treasury||0).toLocaleString()} SS`, inline: true },
          { name: '📦 Total Donated',  value: `${(sect.totalDonated||0).toLocaleString()} SS`, inline: true },
          { name: '🔧 Upgrades',       value: upgradeLines.join('\n'), inline: false },
        );
      return interaction.reply({ embeds: [embed] });
    }

    // ── Upgrade ───────────────────────────────────────────────────────────────
    if (sub === 'upgrade') {
      if (!player.sect) return interaction.reply({ content: '⚠️ You are not in a sect.', ephemeral: true });
      const sect = getSect(player.sect);
      if (sect.founder !== player.userId) return interaction.reply({ content: '⚠️ Sect Master only.', ephemeral: true });
      const upgradeId = interaction.options.getString('upgrade');
      const upgrade   = SECT_UPGRADES.find(u => u.id === upgradeId);
      if (!upgrade) return interaction.reply({ content: '⚠️ Unknown upgrade.', ephemeral: true });
      if (sect.upgrades?.[upgradeId]) return interaction.reply({ content: `⚠️ Already unlocked.`, ephemeral: true });
      if ((sect.treasury||0) < upgrade.cost) return interaction.reply({ content: `⚠️ Need **${upgrade.cost.toLocaleString()} SS** in treasury.`, ephemeral: true });
      sect.treasury -= upgrade.cost;
      if (!sect.upgrades) sect.upgrades = {};
      sect.upgrades[upgradeId] = true;
      saveSect(player.sect, sect);
      return interaction.reply({ embeds: [new EmbedBuilder().setColor(0xFFD700).setTitle('🔧 Upgrade Unlocked!').setDescription(`**${upgrade.name}** is now active!\n*${upgrade.desc}*`)] });
    }

    // ── Promote ───────────────────────────────────────────────────────────────
    if (sub === 'promote') {
      if (!player.sect) return interaction.reply({ content: '⚠️ You are not in a sect.', ephemeral: true });
      const sect = getSect(player.sect);
      if (sect.founder !== player.userId) return interaction.reply({ content: '⚠️ Sect Master only.', ephemeral: true });
      const target = interaction.options.getUser('member');
      const rank   = interaction.options.getString('rank');
      const tp     = getPlayer(target.id);
      if (!tp || tp.sect !== player.sect) return interaction.reply({ content: '⚠️ Not in your sect.', ephemeral: true });
      tp.sectRank = rank;
      savePlayer(tp.userId, tp);
      return interaction.reply({ embeds: [new EmbedBuilder().setColor(0xFFD700).setTitle('📜 Rank Bestowed').setDescription(`**${tp.username}** is now **${rank}** of **${player.sect}**!`)] });
    }
  },
};
