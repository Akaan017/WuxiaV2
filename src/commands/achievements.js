const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer } = require('../utils/db');
const { TITLES } = require('../utils/titles');

// Group titles by category for display
const CATEGORIES = [
  { name: '⚔️ Combat',        ids: ['first_blood','warrior','battle_hardened','warlord','undefeated'] },
  { name: '🐉 PvE',           ids: ['beast_slayer','dungeon_master'] },
  { name: '🌱 Cultivation',   ids: ['t1_complete','t2_complete','t3_complete','t4_complete','t5_complete','dao_ancestor'] },
  { name: '🔮 Spirit Root',   ids: ['heaven_root','earth_root'] },
  { name: '🐲 Bloodline',     ids: ['dragon_heir','phoenix_born'] },
  { name: '💎 Wealth',        ids: ['rich','tycoon'] },
  { name: '🏯 Sect',          ids: ['sect_founder'] },
  { name: '📜 Skills',        ids: ['dao_master'] },
  { name: '📣 Reputation',    ids: ['venerated','infamy'] },
  { name: '🐾 Familiars',     ids: ['beast_tamer','menagerie','legendary_bond','pet_master'] },
  { name: '♻️ Reincarnation', ids: ['reborn','eternal'] },
  { name: '🔥 Streak',        ids: [] }, // dynamic
];

// Progress hints for titles that have numeric thresholds
const PROGRESS_HINTS = {
  first_blood:    p => `${p.battleRecord.wins}/1 wins`,
  warrior:        p => `${p.battleRecord.wins}/10 wins`,
  battle_hardened:p => `${p.battleRecord.wins}/50 wins`,
  warlord:        p => `${p.battleRecord.wins}/100 wins`,
  beast_slayer:   p => `${p.battleRecord.pveWins||0}/10 PvE wins`,
  dungeon_master: p => `${p.dungeonStreak||0}/5 dungeon streak`,
  t1_complete:    p => `Realm ${p.realmIndex+1}/6 (need Soul Transformation)`,
  t2_complete:    p => `Realm ${p.realmIndex+1}/11 (need Earthly Immortal)`,
  t3_complete:    p => `Realm ${p.realmIndex+1}/16 (need Half-Step Divine)`,
  t4_complete:    p => `Realm ${p.realmIndex+1}/21 (need Heavenly Sovereign)`,
  t5_complete:    p => `Realm ${p.realmIndex+1}/26 (need Transcendence)`,
  dao_ancestor:   p => `Realm ${p.realmIndex+1}/30 (need Dao Ancestor)`,
  rich:           p => `${p.spiritStones.toLocaleString()}/1,000 SS`,
  tycoon:         p => `${p.spiritStones.toLocaleString()}/10,000 SS`,
  dao_master:     p => `${Object.values(p.skillTree||{}).reduce((a,b)=>a+b,0)}/10 skill ranks`,
  venerated:      p => `${p.reputation||0}/50 reputation`,
  infamy:         p => `${p.reputation||0}/-30 reputation`,
  beast_tamer:    p => `${(p.pets||[]).length}/1 familiar`,
  menagerie:      p => `${(p.pets||[]).length}/4 familiars`,
  legendary_bond: p => `${(p.pets||[]).filter(pt=>pt.rarity==='legendary').length}/1 legendary familiar`,
  pet_master:     p => `${Math.max(0,...(p.pets||[]).map(pt=>pt.level))}/50 pet level`,
  reborn:         p => `${p.reincarnations||0}/1 reincarnation`,
  eternal:        p => `${p.reincarnations||0}/3 reincarnations`,
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('achievements')
    .setDescription('View all titles and your progress toward each one'),

  async execute(interaction) {
    const player  = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    const earned  = player.titles || [];
    const total   = TITLES.length;
    const count   = earned.length;

    const titleMap = {};
    TITLES.forEach(t => { titleMap[t.id] = t; });

    const embed = new EmbedBuilder()
      .setColor(0xDAA520)
      .setTitle(`🏅 ${player.username}'s Title Compendium`)
      .setDescription(`**${count}/${total}** titles earned\n*Earn all titles to prove your mastery of the cultivation path.*`);

    for (const cat of CATEGORIES) {
      if (!cat.ids.length) continue;
      const lines = cat.ids.map(id => {
        const title = titleMap[id];
        if (!title) return null;
        const has     = earned.includes(title.name);
        const hint    = !has && PROGRESS_HINTS[id] ? ` *(${PROGRESS_HINTS[id](player)})*` : '';
        return `${has ? '✅' : '❌'} ${title.name}${hint}`;
      }).filter(Boolean);

      if (lines.length) {
        embed.addFields({ name: cat.name, value: lines.join('\n'), inline: false });
      }
    }

    // Legacy titles
    const legacy = player.legacyTitles || [];
    if (legacy.length) {
      embed.addFields({ name: '♻️ Legacy Titles (Past Lives)', value: legacy.join(', '), inline: false });
    }

    await interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
