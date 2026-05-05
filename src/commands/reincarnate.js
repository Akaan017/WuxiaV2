const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { getPlayer, savePlayer } = require('../utils/db');
const { getRealmLabel, REALMS, FINAL_REALM_INDEX } = require('../utils/cultivation');
const { performReincarnation, PRESTIGE_BONUSES, getPrestigeBonus } = require('../utils/reincarnation');
const { checkTitles } = require('../utils/titles');

const FINAL_REALM = REALMS[FINAL_REALM_INDEX]; // Dao Ancestor

module.exports = {
  data: new SlashCommandBuilder()
    .setName('reincarnate')
    .setDescription(`${FINAL_REALM?.emoji || '🌌'} ${FINAL_REALM?.name || 'Dao Ancestor'} cultivators only — sacrifice all to be reborn stronger`)
    .addSubcommand(s => s.setName('info')
      .setDescription('Learn about reincarnation and see what you would carry over'))
    .addSubcommand(s => s.setName('begin')
      .setDescription(`Begin the reincarnation process (${FINAL_REALM?.name || 'Dao Ancestor'} realm required)`)
      .addStringOption(o => o.setName('dao').setDescription('Choose your new Dao Path for next life').setRequired(true)
        .addChoices(
          { name: '⚔️ Sword', value: 'Sword' },
          { name: '🔥 Flame', value: 'Flame' },
          { name: '🌑 Shadow', value: 'Shadow' },
          { name: '🌿 Nature', value: 'Nature' },
          { name: '⚡ Lightning', value: 'Lightning' },
        )))
    .addSubcommand(s => s.setName('legacy')
      .setDescription('View your past lives and reincarnation history')),

  async execute(interaction, client) {
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    const sub           = interaction.options.getSubcommand();
    const isAtMax       = player.realmIndex >= FINAL_REALM_INDEX;
    const finalName     = `${FINAL_REALM.emoji} ${FINAL_REALM.name}`;

    // ── Info ──────────────────────────────────────────────────────────────────
    if (sub === 'info') {
      const reincCount = player.reincarnations || 0;
      const nextBonus  = PRESTIGE_BONUSES[Math.min(reincCount, PRESTIGE_BONUSES.length - 1)];

      const tierLines = PRESTIGE_BONUSES.slice(0, 5).map((b, i) => {
        const icon = i < reincCount ? '✅' : i === reincCount ? '👉' : '⬜';
        return `${icon} **${i + 1}${['st','nd','rd'][i]||'th'} life** — ${b.title}\n  +${Math.round(b.expBonus*100)}% EXP, +${Math.round(b.stoneBonus*100)}% Stones, +${Math.round(b.statBonus*100)}% base stats, ${b.startStones.toLocaleString()} start SS`;
      });

      const carriedOver = [
        '🐾 All spirit beast familiars and their levels',
        '🐲 Your bloodline (permanent)',
        `💎 10% of current Spirit Stones + ${(nextBonus?.startStones||0).toLocaleString()} bonus start stones`,
        '🏅 All titles become legacy titles',
        '📈 1 free Skill Point to start',
        `✨ New life starts with +${Math.round((nextBonus?.statBonus||0)*100)}% base stats (permanent)`,
        '🎲 Spirit Root rerolled — may get better!',
        '♾️ Prestige bonuses stack every life',
      ];

      const lost = [
        `❌ All cultivation progress (back to ${REALMS[0].emoji} Mortal)`,
        '❌ All equipment and inventory items',
        '❌ Sect membership and rank',
        '❌ Skill tree (full reset)',
        '❌ 90% of Spirit Stones',
        '❌ Battle record resets to 0',
      ];

      const embed = new EmbedBuilder()
        .setColor(isAtMax ? 0xFFD700 : 0x808080)
        .setTitle('♻️ The Cycle of Reincarnation')
        .setDescription(isAtMax
          ? `${FINAL_REALM.emoji} *You have touched the peak of existence. The heavens offer you a new beginning — stronger than before.*`
          : `🔒 *Reincarnation requires **${finalName}** realm (realm ${FINAL_REALM_INDEX + 1}/30). You are at **${getRealmLabel(player)}**.*`)
        .addFields(
          { name: '✅ What you KEEP',  value: carriedOver.join('\n'), inline: false },
          { name: '❌ What you LOSE',  value: lost.join('\n'),        inline: false },
          { name: `🌟 Prestige Tiers (Your lives: ${reincCount})`, value: tierLines.join('\n'), inline: false },
        )
        .setFooter({ text: 'Use /reincarnate begin <dao> when you are ready.' });

      return interaction.reply({ embeds: [embed] });
    }

    // ── Begin ─────────────────────────────────────────────────────────────────
    if (sub === 'begin') {
      if (!isAtMax) {
        return interaction.reply({
          content: `🔒 Reincarnation requires **${finalName}** realm (${FINAL_REALM_INDEX + 1}/30).\nYou are currently at **${getRealmLabel(player)}** (${player.realmIndex + 1}/30).`,
          ephemeral: true,
        });
      }

      const newDao     = interaction.options.getString('dao');
      const reincCount = (player.reincarnations || 0) + 1;
      const bonus      = PRESTIGE_BONUSES[Math.min(reincCount - 1, PRESTIGE_BONUSES.length - 1)];
      const startStones= bonus.startStones + Math.floor(player.spiritStones * 0.10);
      const petCount   = (player.pets || []).length;

      const embed = new EmbedBuilder()
        .setColor(0xFF4500)
        .setTitle('⚠️ Confirm Reincarnation')
        .setDescription(`*The heavens open. You stand at the edge of everything. One step forward and your current life dissolves into the river of souls...*\n\nAre you certain you wish to be reborn?`)
        .addFields(
          { name: '🔄 Reincarnation #',    value: `${reincCount}`,                   inline: true },
          { name: '🌟 New Title',           value: bonus.title,                       inline: true },
          { name: '🗡️ New Dao Path',        value: newDao,                            inline: true },
          { name: '💎 Starting Stones',     value: `${startStones.toLocaleString()} SS`, inline: true },
          { name: '🐾 Pets Carried Over',   value: `${petCount} familiar(s)`,         inline: true },
          { name: '📈 Stat Bonus',          value: `+${Math.round(bonus.statBonus*100)}% base stats`, inline: true },
          { name: '✨ EXP Bonus (lifetime)', value: `+${Math.round(bonus.expBonus*100)}%`, inline: true },
          { name: '💰 Stone Bonus (lifetime)',value: `+${Math.round(bonus.stoneBonus*100)}%`, inline: true },
          { name: '⚠️ Warning',             value: `You will return to **${REALMS[0].emoji} Mortal** realm. All 30 realms must be climbed again.`, inline: false },
        )
        .setFooter({ text: 'This cannot be undone. You will lose ALL cultivation progress.' });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`reincarnate_confirm:${newDao}`)
          .setLabel('🌌 Cross the Threshold')
          .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
          .setCustomId('reincarnate_cancel')
          .setLabel('🏃 Step Back')
          .setStyle(ButtonStyle.Secondary),
      );

      await interaction.reply({ embeds: [embed], components: [row] });

      const filter = i => i.user.id === interaction.user.id &&
        (i.customId.startsWith('reincarnate_confirm:') || i.customId === 'reincarnate_cancel');
      const coll = interaction.channel.createMessageComponentCollector({ filter, time: 60_000, max: 1 });

      coll.on('collect', async i => {
        if (i.customId === 'reincarnate_cancel')
          return i.update({ content: '🌿 You step back from the precipice. Your current life continues.', embeds: [], components: [] });

        const dao         = i.customId.split(':')[1];
        const freshPlayer = getPlayer(interaction.user.id);
        if (freshPlayer.realmIndex < FINAL_REALM_INDEX)
          return i.update({ content: '⚠️ You are no longer at the required realm.', embeds: [], components: [] });

        const { newPlayer, bonus: nb, legacy, reincCount: rc, startStones: ss } = performReincarnation(freshPlayer, dao);
        const newTitles = checkTitles(newPlayer);
        if (newTitles.length) newPlayer.titles.push(...newTitles);
        savePlayer(newPlayer.userId, newPlayer);

        const resultEmbed = new EmbedBuilder()
          .setColor(0xFFD700)
          .setTitle('🌅 Reincarnation Complete — A New Life Begins')
          .setDescription(`*The river of souls carries you forward. When you open your eyes, the world is new — but the lessons of your ${rc === 1 ? 'first' : 'past'} life are etched into your soul.*`)
          .addFields(
            { name: '🌅 Past Life Summary', value: [
              `Peak Realm: ${legacy.peakRealm}`,
              `PvP Wins: ${legacy.pvpWins} | PvE Wins: ${legacy.pveWins}`,
              `Spirit Root: ${legacy.spiritRoot} | Bloodline: ${legacy.bloodline}`,
            ].join('\n'), inline: true },
            { name: '🌱 New Life', value: [
              `Dao: ${dao}`,
              `Starting: ${ss.toLocaleString()} 💎`,
              `Prestige: ${nb.title}`,
              `Bonuses: +${Math.round(nb.expBonus*100)}% EXP, +${Math.round(nb.statBonus*100)}% stats`,
            ].join('\n'), inline: true },
            { name: '🏅 Legacy Title Earned', value: nb.title, inline: false },
          )
          .setFooter({ text: `Life #${rc} begins • ${REALMS[0].emoji} Mortal realm awaits` });

        await i.update({ embeds: [resultEmbed], components: [] });

        try {
          const ordinal = rc === 1 ? '1st' : rc === 2 ? '2nd' : rc === 3 ? '3rd' : `${rc}th`;
          await i.channel.send(`🌌 **${freshPlayer.username}** has reached the peak of existence and reincarnated for the **${ordinal}** time! They return as a ${dao} cultivator bearing the title **${nb.title}**. Their journey of 30 realms begins anew.`);
        } catch {}
      });

      coll.on('end', async (collected, reason) => {
        if (reason === 'time' && collected.size === 0) {
          try { await interaction.editReply({ content: '⌛ The moment passed. Your current life continues.', embeds: [], components: [] }); } catch {}
        }
      });

      return;
    }

    // ── Legacy ────────────────────────────────────────────────────────────────
    if (sub === 'legacy') {
      const history      = player.reincarnationHistory || [];
      const prestige     = getPrestigeBonus(player.reincarnations);
      const legacyTitles = player.legacyTitles || [];

      if (!history.length) {
        return interaction.reply({
          content: `📖 You have not yet reincarnated. Reach **${finalName}** (realm ${FINAL_REALM_INDEX + 1}/30) to begin your second life.`,
          ephemeral: true,
        });
      }

      const embed = new EmbedBuilder()
        .setColor(0x9400D3)
        .setTitle(`📜 ${player.username}'s Reincarnation Chronicle`)
        .setDescription(`*${player.reincarnations || 0} past life/lives recorded in the Akashic Record.*`)
        .addFields(
          { name: '🌟 Current Prestige', value: prestige
              ? `${prestige.title}\n+${Math.round(prestige.expBonus*100)}% EXP · +${Math.round(prestige.stoneBonus*100)}% Stones · +${Math.round(prestige.statBonus*100)}% Stats`
              : '*First life — no prestige yet*', inline: false },
          { name: '🏅 Legacy Titles', value: legacyTitles.length ? legacyTitles.join(', ') : '*None yet*', inline: false },
        );

      history.forEach((life, i) => {
        embed.addFields({
          name: `Life #${i + 1} — ${life.daoPath} Dao`,
          value: [
            `Peak: ${life.peakRealm}`,
            `PvP: ${life.pvpWins}W | PvE: ${life.pveWins}W`,
            `Root: ${life.spiritRoot} | Bloodline: ${life.bloodline}`,
            `Ended: ${new Date(life.reincarnatedAt).toLocaleDateString()}`,
          ].join('\n'),
          inline: true,
        });
      });

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
  },
};
