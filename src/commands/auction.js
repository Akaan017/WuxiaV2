const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getPlayer, savePlayer, getAuctions, saveAuction, deleteAuction } = require('../utils/db');
const { getItem } = require('../utils/items');

let auctionCounter = Date.now();
function newAuctionId() { return `auct_${auctionCounter++}`; }

module.exports = {
  data: new SlashCommandBuilder()
    .setName('auction')
    .setDescription('Player-to-player Spirit Stone auction house')
    .addSubcommand(sub =>
      sub.setName('list').setDescription('View all active auctions')
    )
    .addSubcommand(sub =>
      sub.setName('sell')
        .setDescription('List an item for auction')
        .addStringOption(opt => opt.setName('item').setDescription('Item ID from your inventory').setRequired(true))
        .addIntegerOption(opt => opt.setName('price').setDescription('Starting bid in Spirit Stones').setRequired(true).setMinValue(1))
    )
    .addSubcommand(sub =>
      sub.setName('bid')
        .setDescription('Place a bid on an auction')
        .addStringOption(opt => opt.setName('id').setDescription('Auction ID').setRequired(true))
        .addIntegerOption(opt => opt.setName('amount').setDescription('Your bid in Spirit Stones').setRequired(true).setMinValue(1))
    )
    .addSubcommand(sub =>
      sub.setName('cancel')
        .setDescription('Cancel your own auction')
        .addStringOption(opt => opt.setName('id').setDescription('Auction ID').setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName('claim')
        .setDescription('Claim an auction you won (after it expired)')
        .addStringOption(opt => opt.setName('id').setDescription('Auction ID').setRequired(true))
    ),

  async execute(interaction) {
    const player = getPlayer(interaction.user.id);
    if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

    const sub = interaction.options.getSubcommand();

    if (sub === 'list') {
      const auctions = getAuctions();
      const active = Object.values(auctions).filter(a => Date.now() < a.expiresAt);
      if (!active.length) return interaction.reply({ content: '📭 No active auctions. List one with `/auction sell`!', ephemeral: true });

      const lines = active.map(a => {
        const item = getItem(a.itemId);
        const timeLeft = Math.max(0, Math.ceil((a.expiresAt - Date.now()) / 60000));
        return `\`${a.id}\` **${item?.name || a.itemId}** — Current bid: **${a.currentBid} 💎** by ${a.topBidder || 'none'} | ⏰ ${timeLeft}min left`;
      });

      const embed = new EmbedBuilder()
        .setColor(0xDAA520)
        .setTitle('🏪 Auction House')
        .setDescription(lines.join('\n'))
        .setFooter({ text: 'Use /auction bid <id> <amount> to bid' });

      return interaction.reply({ embeds: [embed] });
    }

    if (sub === 'sell') {
      const itemId = interaction.options.getString('item');
      const price  = interaction.options.getInteger('price');
      const idx = player.inventory.indexOf(itemId);
      if (idx === -1) return interaction.reply({ content: `⚠️ You don't have **${itemId}** in your inventory.`, ephemeral: true });
      const item = getItem(itemId);
      if (!item) return interaction.reply({ content: '⚠️ Unknown item.', ephemeral: true });

      player.inventory.splice(idx, 1);
      savePlayer(player.userId, player);

      const id = newAuctionId();
      saveAuction(id, {
        id, itemId, sellerId: interaction.user.id, sellerName: player.username,
        startBid: price, currentBid: price, topBidder: null, topBidderId: null,
        expiresAt: Date.now() + 24 * 60 * 60 * 1000, // 24h
      });

      return interaction.reply({
        embeds: [new EmbedBuilder()
          .setColor(0xDAA520)
          .setTitle('✅ Auction Listed!')
          .setDescription(`**${item.name}** is now up for auction!\nAuction ID: \`${id}\`\nStarting bid: **${price} 💎**\nExpires in 24 hours.`)
        ]
      });
    }

    if (sub === 'bid') {
      const auctionId = interaction.options.getString('id');
      const amount = interaction.options.getInteger('amount');
      const auctions = getAuctions();
      const auction = auctions[auctionId];
      if (!auction) return interaction.reply({ content: '⚠️ Auction not found.', ephemeral: true });
      if (Date.now() > auction.expiresAt) return interaction.reply({ content: '⚠️ That auction has expired.', ephemeral: true });
      if (auction.sellerId === interaction.user.id) return interaction.reply({ content: '⚠️ You cannot bid on your own auction.', ephemeral: true });
      if (amount <= auction.currentBid) return interaction.reply({ content: `⚠️ Bid must be higher than current bid of **${auction.currentBid} 💎**.`, ephemeral: true });
      if (player.spiritStones < amount) return interaction.reply({ content: `⚠️ Not enough Spirit Stones.`, ephemeral: true });

      // Refund previous top bidder
      if (auction.topBidderId) {
        const prev = getPlayer(auction.topBidderId);
        if (prev) { prev.spiritStones += auction.currentBid; savePlayer(prev.userId, prev); }
      }

      player.spiritStones -= amount;
      auction.currentBid = amount;
      auction.topBidder = player.username;
      auction.topBidderId = interaction.user.id;
      savePlayer(player.userId, player);
      saveAuction(auctionId, auction);

      const item = getItem(auction.itemId);
      return interaction.reply({
        embeds: [new EmbedBuilder()
          .setColor(0x00FF00)
          .setTitle('✅ Bid Placed!')
          .setDescription(`You are now the top bidder for **${item?.name || auction.itemId}**!\nBid: **${amount} 💎** | Remaining balance: **${player.spiritStones} 💎**`)
        ]
      });
    }

    if (sub === 'cancel') {
      const auctionId = interaction.options.getString('id');
      const auctions = getAuctions();
      const auction = auctions[auctionId];
      if (!auction) return interaction.reply({ content: '⚠️ Auction not found.', ephemeral: true });
      if (auction.sellerId !== interaction.user.id) return interaction.reply({ content: '⚠️ That is not your auction.', ephemeral: true });

      // Refund top bidder
      if (auction.topBidderId) {
        const prev = getPlayer(auction.topBidderId);
        if (prev) { prev.spiritStones += auction.currentBid; savePlayer(prev.userId, prev); }
      }
      // Return item to seller
      player.inventory.push(auction.itemId);
      savePlayer(player.userId, player);
      deleteAuction(auctionId);

      return interaction.reply({ content: `✅ Auction \`${auctionId}\` cancelled. Item returned to your inventory.` });
    }

    if (sub === 'claim') {
      const auctionId = interaction.options.getString('id');
      const auctions = getAuctions();
      const auction = auctions[auctionId];
      if (!auction) return interaction.reply({ content: '⚠️ Auction not found.', ephemeral: true });
      if (Date.now() < auction.expiresAt) return interaction.reply({ content: '⚠️ Auction has not expired yet.', ephemeral: true });
      if (auction.topBidderId !== interaction.user.id) return interaction.reply({ content: '⚠️ You did not win this auction.', ephemeral: true });

      // Give item to winner
      player.inventory.push(auction.itemId);
      // Pay seller
      const seller = getPlayer(auction.sellerId);
      if (seller) { seller.spiritStones += auction.currentBid; savePlayer(seller.userId, seller); }
      savePlayer(player.userId, player);
      deleteAuction(auctionId);

      const item = getItem(auction.itemId);
      return interaction.reply({
        embeds: [new EmbedBuilder()
          .setColor(0xFFD700)
          .setTitle('🏆 Auction Won!')
          .setDescription(`You claimed **${item?.name || auction.itemId}** for **${auction.currentBid} 💎**!\nIt has been added to your inventory.`)
        ]
      });
    }
  },
};
