const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer, savePlayer } = require('../utils/db');

const COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes

const GAMES = ['dice', 'flip', 'beast_race'];

const BEAST_RACERS = [
  { name: '🐉 Crimson Dragon', odds: 4.0 },
  { name: '🦅 Sky Hawk',       odds: 2.5 },
  { name: '🐯 Iron Tiger',     odds: 2.0 },
  { name: '🐢 Jade Tortoise',  odds: 8.0 },
  { name: '🦊 Spirit Fox',     odds: 3.0 },
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('gamble')
    .setDescription('Test your luck at the Spirit Stone Exchange')
    .addSubcommand(sub =>
      sub.setName('dice')
        .setDescription('Roll dice — guess higher or lower (10-min cooldown)')
        .addIntegerOption(opt => opt.setName('bet').setDescription('Spirit Stones to wager').setRequired(true).setMinValue(10))
        .addStringOption(opt =>
          opt.setName('guess').setDescription('Guess higher or lower than 7').setRequired(true)
            .addChoices({ name: 'Higher (>7)', value: 'high' }, { name: 'Lower (<7)', value: 'low' }, { name: 'Exactly 7 (3× payout)', value: 'seven' })
        )
    )
    .addSubcommand(sub =>
      sub.setName('flip')
        .setDescription('Flip a spirit coin — heads or tails (10-min cooldown)')
        .addIntegerOption(opt => opt.setName('bet').setDescription('Spirit Stones to wager').setRequired(true).setMinValue(10))
        .addStringOption(opt =>
          opt.setName('call').setDescription('Heads or tails?').setRequired(true)
            .addChoices({ name: '🌕 Heads', value: 'heads' }, { name: '🌑 Tails', value: 'tails' })
        )
    )
    .addSubcommand(sub =>
      sub.setName('beast_race')
        .setDescription('Bet on a spirit beast race (10-min cooldown)')
        .addIntegerOption(opt => opt.setName('bet').setDescription('Spirit Stones to wager').setRequired(true).setMinValue(20))
        .addStringOption(opt =>
          opt.setName('beast').setDescription('Which beast to bet on?').setRequired(true)
            .addChoices(...BEAST_RACERS.map(b => ({ name: `${b.name} (${b.odds}×)`, value: b.name })))
        )
    ),

  async execute(interaction) {
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    const now = Date.now();
    if (player.lastGamble && now - player.lastGamble < COOLDOWN_MS) {
      const remaining = Math.ceil((COOLDOWN_MS - (now - player.lastGamble)) / 60000);
      return interaction.reply({ content: `⏳ The Exchange is cooling down. Come back in **${remaining} min**.`, ephemeral: true });
    }

    const sub = interaction.options.getSubcommand();
    const bet = interaction.options.getInteger('bet');

    if (player.spiritStones < bet) {
      return interaction.reply({ content: `⚠️ Not enough Spirit Stones! You have **${player.spiritStones}**.`, ephemeral: true });
    }

    let embed;

    if (sub === 'dice') {
      const guess = interaction.options.getString('guess');
      const d1 = Math.floor(Math.random() * 6) + 1;
      const d2 = Math.floor(Math.random() * 6) + 1;
      const total = d1 + d2;
      const isHigh   = total > 7;
      const isLow    = total < 7;
      const isSeven  = total === 7;
      let win = false, payout = 0;
      if (guess === 'high'  && isHigh)  { win = true; payout = bet; }
      if (guess === 'low'   && isLow)   { win = true; payout = bet; }
      if (guess === 'seven' && isSeven) { win = true; payout = bet * 3; }
      player.spiritStones += win ? payout : -bet;

      embed = new EmbedBuilder()
        .setColor(win ? 0x00FF00 : 0xFF0000)
        .setTitle(`🎲 Dice Roll — ${win ? 'YOU WIN!' : 'YOU LOSE'}`)
        .setDescription(`Dice: **${d1}** + **${d2}** = **${total}**`)
        .addFields(
          { name: 'Your Guess', value: guess === 'high' ? 'Higher' : guess === 'low' ? 'Lower' : 'Exactly 7', inline: true },
          { name: 'Result', value: win ? `+${payout} 💎` : `-${bet} 💎`, inline: true },
          { name: '💎 Balance', value: player.spiritStones.toLocaleString(), inline: true },
        );
    }

    if (sub === 'flip') {
      const call = interaction.options.getString('call');
      const result = Math.random() < 0.5 ? 'heads' : 'tails';
      const win = call === result;
      player.spiritStones += win ? bet : -bet;

      embed = new EmbedBuilder()
        .setColor(win ? 0x00FF00 : 0xFF0000)
        .setTitle(`🪙 Spirit Coin — ${win ? 'YOU WIN!' : 'YOU LOSE'}`)
        .setDescription(`The coin landed: **${result === 'heads' ? '🌕 Heads' : '🌑 Tails'}**`)
        .addFields(
          { name: 'Your Call', value: call === 'heads' ? '🌕 Heads' : '🌑 Tails', inline: true },
          { name: 'Result', value: win ? `+${bet} 💎` : `-${bet} 💎`, inline: true },
          { name: '💎 Balance', value: player.spiritStones.toLocaleString(), inline: true },
        );
    }

    if (sub === 'beast_race') {
      const beastName = interaction.options.getString('beast');
      const racer = BEAST_RACERS.find(b => b.name === beastName);
      const winner = BEAST_RACERS[Math.floor(Math.random() * BEAST_RACERS.length)];
      const win = winner.name === beastName;
      const payout = win ? Math.floor(bet * racer.odds) : 0;
      player.spiritStones += win ? payout - bet : -bet;

      const raceLines = BEAST_RACERS.map(b =>
        `${b.name === winner.name ? '🥇' : '  '} ${b.name}`
      ).join('\n');

      embed = new EmbedBuilder()
        .setColor(win ? 0xFFD700 : 0xFF0000)
        .setTitle(`🏁 Spirit Beast Race — ${win ? 'YOUR BEAST WINS!' : 'YOUR BEAST LOST'}`)
        .addFields(
          { name: '🏆 Race Results', value: raceLines },
          { name: 'Your Bet', value: `${beastName} @ ${racer.odds}×`, inline: true },
          { name: 'Result', value: win ? `+${payout - bet} 💎 (net)` : `-${bet} 💎`, inline: true },
          { name: '💎 Balance', value: player.spiritStones.toLocaleString(), inline: true },
        );
    }

    player.lastGamble = now;
    if (player.spiritStones < 0) player.spiritStones = 0;
    savePlayer(player.userId, player);

    await interaction.reply({ embeds: [embed] });
  },
};
