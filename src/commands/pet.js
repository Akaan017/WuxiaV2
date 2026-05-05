const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { getPlayer, savePlayer } = require('../utils/db');
const {
  PET_SPECIES, PET_MOVES, RARITY_CONFIG,
  getSpecies, rollEggSpecies, createPet, addPetExp,
} = require('../utils/pets');

// Active pet battles: Map<channelId, petBattleState>
const activePetBattles = new Map();

module.exports = {
  data: new SlashCommandBuilder()
    .setName('pet')
    .setDescription('Spirit beast familiar system')
    .addSubcommand(s => s.setName('list').setDescription('View all your spirit beast familiars'))
    .addSubcommand(s => s.setName('hatch')
      .setDescription('Hatch a spirit beast egg from your inventory')
      .addStringOption(o => o.setName('egg').setDescription('Egg rarity to hatch').setRequired(true)
        .addChoices(
          { name: '⬜ Common Egg (200 SS)',    value: 'common'    },
          { name: '🟦 Rare Egg (500 SS)',      value: 'rare'      },
          { name: '🟪 Epic Egg (1200 SS)',     value: 'epic'      },
          { name: '🟨 Legendary Egg (3000 SS)',value: 'legendary' },
        )))
    .addSubcommand(s => s.setName('activate')
      .setDescription('Set your active familiar (provides passive in battle)')
      .addStringOption(o => o.setName('pet_id').setDescription('Pet ID from /pet list').setRequired(true)))
    .addSubcommand(s => s.setName('rename')
      .setDescription('Give your familiar a custom name')
      .addStringOption(o => o.setName('pet_id').setDescription('Pet ID').setRequired(true))
      .addStringOption(o => o.setName('name').setDescription('New name (max 20 chars)').setRequired(true)))
    .addSubcommand(s => s.setName('release')
      .setDescription('Release a familiar back to the wild (cannot be undone)')
      .addStringOption(o => o.setName('pet_id').setDescription('Pet ID').setRequired(true)))
    .addSubcommand(s => s.setName('train')
      .setDescription('Train your active familiar to gain EXP')
      .addStringOption(o => o.setName('pet_id').setDescription('Pet ID').setRequired(true)))
    .addSubcommand(s => s.setName('battle')
      .setDescription('Send your familiar to battle another cultivator\'s familiar')
      .addUserOption(o => o.setName('opponent').setDescription('Opponent cultivator').setRequired(true)))
    .addSubcommand(s => s.setName('info')
      .setDescription('View detailed info about a familiar')
      .addStringOption(o => o.setName('pet_id').setDescription('Pet ID').setRequired(true))),

  async execute(interaction, client) {
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });
    if (!player.pets) player.pets = [];

    const sub = interaction.options.getSubcommand();

    // ── List ──────────────────────────────────────────────────────────────────
    if (sub === 'list') {
      if (!player.pets.length)
        return interaction.reply({ content: '🥚 You have no familiars yet. Use `/pet hatch` to get one!', ephemeral: true });

      const embed = new EmbedBuilder()
        .setColor(0x9400D3)
        .setTitle(`🐾 ${player.username}'s Spirit Beast Familiars`);

      for (const pet of player.pets) {
        const species  = getSpecies(pet.speciesId);
        const cfg      = RARITY_CONFIG[pet.rarity];
        const isActive = player.activePet === pet.id;
        const bar      = expBar(pet.exp, pet.expToNext);
        embed.addFields({
          name: `${species?.emoji || '🐾'} ${pet.name} ${isActive ? '*(Active)*' : ''} — Lv.${pet.level}`,
          value: [
            `${cfg.label} │ ID: \`${pet.id}\``,
            `EXP: ${bar} ${pet.exp}/${pet.expToNext}`,
            `❤️ ${pet.stats.hp} │ ⚔️ ${pet.stats.attack} │ 🛡️ ${pet.stats.defense} │ 💨 ${pet.stats.speed} │ ✨ ${pet.stats.special}`,
            `Passive: *${pet.passive.desc}*`,
          ].join('\n'),
          inline: false,
        });
      }

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    // ── Hatch ─────────────────────────────────────────────────────────────────
    if (sub === 'hatch') {
      const rarity = interaction.options.getString('egg');
      const cfg    = RARITY_CONFIG[rarity];

      if (player.pets.length >= 6)
        return interaction.reply({ content: '⚠️ You can hold at most **6 familiars**. Release one first.', ephemeral: true });

      // Check if player has this egg in inventory (free) or pay spirit stones
      const eggItemId = `egg_${rarity}`;
      const eggIdx    = player.inventory.indexOf(eggItemId);
      const hasFreeEgg = eggIdx !== -1;

      if (!hasFreeEgg && player.spiritStones < cfg.hatchCost)
        return interaction.reply({ content: `⚠️ Hatching a ${cfg.label} egg costs **${cfg.hatchCost} SS**. You have **${player.spiritStones}**.\nOr find eggs as dungeon drops!`, ephemeral: true });

      if (hasFreeEgg) {
        player.inventory.splice(eggIdx, 1); // use the free egg
      } else {
        player.spiritStones -= cfg.hatchCost;
      }

      const species = rollEggSpecies(rarity);
      const pet     = createPet(species.id, player.userId);
      player.pets.push(pet);
      if (!player.activePet) player.activePet = pet.id;
      savePlayer(player.userId, player);

      const embed = new EmbedBuilder()
        .setColor(cfg.color)
        .setTitle(`🥚 ${cfg.label} Egg Hatches!`)
        .setDescription(`*${species.hatchMsg}*`)
        .addFields(
          { name: `${species.emoji} ${species.name}`, value: `Rarity: ${cfg.label}\nAffinity: ${species.affinity}`, inline: true },
          { name: '🌟 Passive Ability', value: pet.passive.desc, inline: true },
          { name: '🆔 Pet ID', value: `\`${pet.id}\``, inline: false },
          { name: hasFreeEgg ? '🎁 Used' : '💎 Cost', value: hasFreeEgg ? `Dungeon drop egg (free!)` : `${cfg.hatchCost} SS`, inline: true },
          { name: '💡 Tip', value: 'Use `/pet activate <id>` to set as active familiar.', inline: false },
        )
        .setFooter({ text: `Balance: ${player.spiritStones} SS` });

      return interaction.reply({ embeds: [embed] });
    }

    // ── Activate ──────────────────────────────────────────────────────────────
    if (sub === 'activate') {
      const petId = interaction.options.getString('pet_id');
      const pet   = player.pets.find(p => p.id === petId);
      if (!pet) return interaction.reply({ content: '⚠️ Pet not found in your collection.', ephemeral: true });

      player.activePet = petId;
      savePlayer(player.userId, player);
      const species = getSpecies(pet.speciesId);
      return interaction.reply({ content: `✅ **${pet.name}** (${species?.emoji || '🐾'}) is now your active familiar! Its passive — *${pet.passive.desc}* — is now active in all battles.` });
    }

    // ── Rename ────────────────────────────────────────────────────────────────
    if (sub === 'rename') {
      const petId   = interaction.options.getString('pet_id');
      const newName = interaction.options.getString('name').trim().slice(0, 20);
      const pet     = player.pets.find(p => p.id === petId);
      if (!pet) return interaction.reply({ content: '⚠️ Pet not found.', ephemeral: true });

      const oldName = pet.name;
      pet.name = newName;
      savePlayer(player.userId, player);
      return interaction.reply({ content: `✅ Your familiar **${oldName}** has been renamed to **${newName}**!` });
    }

    // ── Release ───────────────────────────────────────────────────────────────
    if (sub === 'release') {
      const petId = interaction.options.getString('pet_id');
      const idx   = player.pets.findIndex(p => p.id === petId);
      if (idx === -1) return interaction.reply({ content: '⚠️ Pet not found.', ephemeral: true });

      const pet = player.pets[idx];
      // Confirmation via button
      const embed = new EmbedBuilder()
        .setColor(0xFF4500)
        .setTitle('⚠️ Release Familiar?')
        .setDescription(`Are you sure you want to release **${pet.name}** (Lv.${pet.level}) back into the wild?\n\n*This cannot be undone.*`);

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`pet_release_confirm:${petId}`).setLabel('✅ Release').setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId(`pet_release_cancel`).setLabel('❌ Cancel').setStyle(ButtonStyle.Secondary),
      );

      await interaction.reply({ embeds: [embed], components: [row] });

      const filter = i => i.user.id === interaction.user.id &&
        (i.customId === `pet_release_confirm:${petId}` || i.customId === 'pet_release_cancel');
      const coll = interaction.channel.createMessageComponentCollector({ filter, time: 30_000, max: 1 });

      coll.on('collect', async i => {
        if (i.customId === 'pet_release_cancel')
          return i.update({ content: '✅ Release cancelled.', embeds: [], components: [] });

        const freshPlayer = getPlayer(interaction.user.id);
        const freshIdx = freshPlayer.pets.findIndex(p => p.id === petId);
        if (freshIdx === -1) return i.update({ content: '⚠️ Pet already gone.', embeds: [], components: [] });
        const relPet = freshPlayer.pets.splice(freshIdx, 1)[0];
        if (freshPlayer.activePet === petId) freshPlayer.activePet = freshPlayer.pets[0]?.id || null;
        savePlayer(freshPlayer.userId, freshPlayer);
        await i.update({ content: `🌿 **${relPet.name}** has been released. May it thrive in the wild.`, embeds: [], components: [] });
      });

      return;
    }

    // ── Train ─────────────────────────────────────────────────────────────────
    if (sub === 'train') {
      const petId = interaction.options.getString('pet_id');
      const pet   = player.pets.find(p => p.id === petId);
      if (!pet) return interaction.reply({ content: '⚠️ Pet not found.', ephemeral: true });

      // 10-minute per-pet cooldown stored on the pet object
      const now = Date.now();
      const petCd = 10 * 60 * 1000;
      if (pet.lastTrain && now - pet.lastTrain < petCd) {
        const mins = Math.ceil((petCd - (now - pet.lastTrain)) / 60000);
        return interaction.reply({ content: `⏳ **${pet.name}** is tired. Train again in **${mins} min**.`, ephemeral: true });
      }

      const cost = 20; // small stone cost to train
      if (player.spiritStones < cost)
        return interaction.reply({ content: `⚠️ Training costs **${cost} Spirit Stones**.`, ephemeral: true });

      player.spiritStones -= cost;
      const baseExp = 40 + Math.floor(Math.random() * 40);
      const { gained, levelUps } = addPetExp(pet, baseExp);
      pet.lastTrain = now;
      savePlayer(player.userId, player);

      const species = getSpecies(pet.speciesId);
      const embed = new EmbedBuilder()
        .setColor(RARITY_CONFIG[pet.rarity].color)
        .setTitle(`🐾 ${species?.emoji || ''} ${pet.name} Training Session`)
        .addFields(
          { name: '✨ EXP Gained', value: `+${gained}`,    inline: true },
          { name: '📊 Level',      value: `${pet.level}`,  inline: true },
          { name: '💎 Cost',       value: `${cost} SS`,    inline: true },
        );

      if (levelUps.length)
        embed.addFields({ name: '🎉 Level Up!', value: levelUps.map(l => `**${pet.name}** reached Level **${l}**! Stats increased!`).join('\n') });

      return interaction.reply({ embeds: [embed] });
    }

    // ── Info ──────────────────────────────────────────────────────────────────
    if (sub === 'info') {
      const petId = interaction.options.getString('pet_id');
      const pet   = player.pets.find(p => p.id === petId);
      if (!pet) return interaction.reply({ content: '⚠️ Pet not found.', ephemeral: true });

      const species = getSpecies(pet.speciesId);
      const cfg     = RARITY_CONFIG[pet.rarity];
      const isActive = player.activePet === pet.id;

      const moveList = pet.moves.map(m => {
        const mv = PET_MOVES[m];
        return mv ? `• **${mv.name}** — ${mv.desc}` : `• ${m}`;
      }).join('\n');

      const embed = new EmbedBuilder()
        .setColor(cfg.color)
        .setTitle(`${species?.emoji || '🐾'} ${pet.name} ${isActive ? '⭐ Active' : ''}`)
        .addFields(
          { name: '🌟 Species',  value: species?.name || pet.speciesId,  inline: true },
          { name: '💎 Rarity',   value: cfg.label,                        inline: true },
          { name: '📊 Level',    value: `${pet.level} / 100`,             inline: true },
          { name: '✨ EXP',      value: `${pet.exp} / ${pet.expToNext}`,  inline: true },
          { name: '⚔️ Battles',  value: `${pet.totalBattles} (${pet.wins}W)`, inline: true },
          { name: '🔗 Affinity', value: species?.affinity || '?',         inline: true },
          { name: '📊 Stats', value: `❤️ **${pet.stats.hp}** │ ⚔️ **${pet.stats.attack}** │ 🛡️ **${pet.stats.defense}** │ 💨 **${pet.stats.speed}** │ ✨ **${pet.stats.special}**`, inline: false },
          { name: '🌟 Passive',  value: pet.passive.desc,                 inline: false },
          { name: '⚡ Moves',    value: moveList,                         inline: false },
        )
        .setFooter({ text: `ID: ${pet.id}` });

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    // ── Battle ────────────────────────────────────────────────────────────────
    if (sub === 'battle') {
      const opponent = interaction.options.getUser('opponent');
      if (opponent.id === interaction.user.id)
        return interaction.reply({ content: '⚠️ You cannot battle your own familiar.', ephemeral: true });

      const oppPlayer = getPlayer(opponent.id);
      if (!oppPlayer?.pets?.length || !oppPlayer.activePet)
        return interaction.reply({ content: `⚠️ **${opponent.username}** has no active familiar.`, ephemeral: true });

      if (!player.pets.length || !player.activePet)
        return interaction.reply({ content: '⚠️ You have no active familiar. Use `/pet activate <id>` first.', ephemeral: true });

      if (activePetBattles.has(interaction.channelId))
        return interaction.reply({ content: '⚠️ A pet battle is already happening in this channel!', ephemeral: true });

      const myPet  = player.pets.find(p => p.id === player.activePet);
      const oppPet = oppPlayer.pets.find(p => p.id === oppPlayer.activePet);
      if (!myPet || !oppPet)
        return interaction.reply({ content: '⚠️ Could not find active familiars.', ephemeral: true });

      // Run auto-resolved pet battle (no per-turn buttons — too much overhead)
      const result = simulatePetBattle(myPet, oppPet, player, oppPlayer);

      // Give EXP to both pets
      const { gained: myGained, levelUps: myLvls } = addPetExp(myPet, result.winner === 'mine' ? 80 : 40);
      const { gained: opGained, levelUps: opLvls } = addPetExp(oppPet, result.winner === 'mine' ? 40 : 80);
      myPet.totalBattles++;
      oppPet.totalBattles++;
      if (result.winner === 'mine')  { myPet.wins++;  player.spiritStones += 30; }
      if (result.winner === 'theirs'){ oppPet.wins++; oppPlayer.spiritStones += 30; }

      savePlayer(player.userId, player);
      savePlayer(oppPlayer.userId, oppPlayer);

      const mySpecies  = getSpecies(myPet.speciesId);
      const oppSpecies = getSpecies(oppPet.speciesId);
      const winnerPet  = result.winner === 'mine' ? myPet : oppPet;
      const loserPet   = result.winner === 'mine' ? oppPet : myPet;

      const embed = new EmbedBuilder()
        .setColor(result.winner === 'mine' ? 0x00FF00 : 0xFF4500)
        .setTitle(`🐾 Familiar Battle — ${myPet.name} vs ${oppPet.name}`)
        .setDescription(result.log.join('\n'))
        .addFields(
          { name: `${mySpecies?.emoji} ${myPet.name}`,   value: `Lv.${myPet.level} │ +${myGained} EXP${myLvls.length ? ` │ **Level Up!**` : ''}`, inline: true },
          { name: 'VS', value: '\u200B', inline: true },
          { name: `${oppSpecies?.emoji} ${oppPet.name}`, value: `Lv.${oppPet.level} │ +${opGained} EXP${opLvls.length ? ` │ **Level Up!**` : ''}`, inline: true },
          { name: '🏆 Winner', value: `**${winnerPet.name}** (+30 💎 for owner)`, inline: false },
        )
        .setFooter({ text: 'Familiar battles are auto-resolved. Use /pet battle to challenge again.' });

      return interaction.reply({ embeds: [embed] });
    }
  },
};

// ── Auto-resolved pet battle simulation ───────────────────────────────────────
function simulatePetBattle(petA, petB, playerA, playerB) {
  const log = [];
  const a   = { ...petA.stats, hp: petA.stats.hp, name: petA.name, moves: petA.moves };
  const b   = { ...petB.stats, hp: petB.stats.hp, name: petB.name, moves: petB.moves };

  log.push(`⚡ **${a.name}** (Lv.${petA.level}) vs **${b.name}** (Lv.${petB.level})!`);

  // Level advantage
  const lvlDiff = petA.level - petB.level;
  const aWinChance = 0.5 + lvlDiff * 0.01 +
    (petA.stats.attack + petA.stats.special - petB.stats.attack - petB.stats.special) * 0.002;

  // Simulate 5 rounds
  let aHp = a.hp, bHp = b.hp;
  for (let round = 1; round <= 5 && aHp > 0 && bHp > 0; round++) {
    const aMoveId = a.moves[Math.floor(Math.random() * a.moves.length)];
    const bMoveId = b.moves[Math.floor(Math.random() * b.moves.length)];
    const { PET_MOVES } = require('../utils/pets');
    const aMove = PET_MOVES[aMoveId];
    const bMove = PET_MOVES[bMoveId];

    if (aMove?.power > 0) {
      const dmg = Math.max(1, Math.floor((a.attack + a.special) / 2 * (aMove.power / 50) * (0.85 + Math.random() * 0.3)));
      bHp -= dmg;
      log.push(`Round ${round}: **${a.name}** uses ${aMove.name} — **${dmg}** dmg!`);
    }
    if (bHp > 0 && bMove?.power > 0) {
      const dmg = Math.max(1, Math.floor((b.attack + b.special) / 2 * (bMove.power / 50) * (0.85 + Math.random() * 0.3)));
      aHp -= dmg;
      log.push(`Round ${round}: **${b.name}** uses ${bMove.name} — **${dmg}** dmg!`);
    }
  }

  const winner = aHp > bHp ? 'mine' : 'theirs';
  log.push(winner === 'mine'
    ? `🏆 **${a.name}** wins the battle!`
    : `🏆 **${b.name}** wins the battle!`);

  return { winner, log };
}

// ── Exp bar helper ─────────────────────────────────────────────────────────────
function expBar(exp, max) {
  const filled = Math.round((exp / max) * 8);
  return `\`${'█'.repeat(filled)}${'░'.repeat(8 - filled)}\``;
}
