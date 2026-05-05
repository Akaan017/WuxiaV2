const { EmbedBuilder } = require('discord.js');
const { getWorldEvent, setWorldEvent, clearWorldEvent, getPlayer, savePlayer, getAllPlayers } = require('./db');
const { addExp } = require('./cultivation');

const WORLD_EVENTS = [
  {
    id: 'treasure_appear',
    title: '🏺 Heavenly Treasure Manifests!',
    desc: 'A glowing treasure chest has appeared in the Ruins of Antiquity. The first cultivator to `/claim` it wins!',
    color: 0xFFD700,
    type: 'first_claim',
    reward: () => ({ stones: 200 + Math.floor(Math.random() * 300), exp: 500, item: 'spirit_talisman', label: 'a Spirit Talisman, 200–500 Spirit Stones, and 500 EXP' }),
    duration: 15,
  },
  {
    id: 'spirit_rain',
    title: '🌧️ Spirit Qi Rain!',
    desc: 'Spiritual energy rains from the heavens! All cultivators who `/meditate` in the next 15 minutes gain bonus EXP.',
    color: 0x87CEEB,
    type: 'all_claim',
    reward: () => ({ exp: 300 + Math.floor(Math.random() * 200), label: '300–500 bonus EXP' }),
    duration: 15,
  },
  {
    id: 'merchant',
    title: '🛒 Wandering Spirit Merchant Arrives!',
    desc: 'A mysterious merchant has set up shop. Use `/claim` to browse exclusive deals (50% off one item!) for 20 minutes.',
    color: 0xDA70D6,
    type: 'discount',
    reward: () => ({ discount: 0.5, label: '50% off your next shop purchase' }),
    duration: 20,
  },
  {
    id: 'beast_tide',
    title: '👹 Demonic Beast Tide!',
    desc: 'A horde of demonic beasts surges toward the sect! All cultivators who `/claim` help repel them and earn rewards.',
    color: 0xFF4500,
    type: 'all_claim',
    reward: () => ({ stones: 80 + Math.floor(Math.random() * 120), exp: 200, label: '80–200 Spirit Stones and 200 EXP' }),
    duration: 20,
  },
  {
    id: 'elder_lecture',
    title: '📜 Grand Elder Gives a Public Lecture!',
    desc: 'A Grand Elder opens their wisdom to all. Use `/claim` to attend and gain deep insight.',
    color: 0x9400D3,
    type: 'all_claim',
    reward: () => ({ exp: 600, skillPoint: true, label: '600 EXP and 1 Skill Point' }),
    duration: 25,
  },
  {
    id: 'spirit_stone_vein',
    title: '💎 Spirit Stone Vein Discovered!',
    desc: 'Workers found a vein of spirit stones beneath the sect grounds! First `/claim` takes the lion\'s share.',
    color: 0x00CED1,
    type: 'first_claim',
    reward: () => ({ stones: 400 + Math.floor(Math.random() * 400), label: '400–800 Spirit Stones' }),
    duration: 10,
  },
  {
    id: 'tribulation_storm',
    title: '⚡ Heavenly Tribulation Storm!',
    desc: 'A tribulation storm sweeps the realm! Brave cultivators who endure (`/claim`) may achieve sudden breakthroughs.',
    color: 0xFFFF00,
    type: 'all_claim',
    reward: () => ({ exp: 800, label: '800 EXP (may trigger a breakthrough!)' }),
    duration: 15,
  },
  {
    id: 'ancient_ruin',
    title: '🏛️ Ancient Ruin Unsealed!',
    desc: 'The seal on an ancient ruin has broken open. Explorers who `/claim` may find rare crafting materials.',
    color: 0x8B4513,
    type: 'all_claim',
    reward: () => ({ material: true, label: 'rare crafting materials' }),
    duration: 20,
  },
];

const RANDOM_MATERIALS = [
  'void_crystal', 'phoenix_feather', 'dragon_scale', 'spirit_ore',
  'thunder_essence', 'moon_petal', 'ancient_bone', 'shadow_silk',
];

// Called from index.js on a timer
async function scheduleWorldEvents(client, channelId) {
  // Fire roughly every 90 minutes ± 30
  const delay = (60 + Math.floor(Math.random() * 60)) * 60 * 1000;
  setTimeout(async () => {
    await triggerRandomEvent(client, channelId);
    scheduleWorldEvents(client, channelId);
  }, delay);
}

async function triggerRandomEvent(client, channelId) {
  if (getWorldEvent()) return; // one at a time

  const event = WORLD_EVENTS[Math.floor(Math.random() * WORLD_EVENTS.length)];
  const reward = event.reward();
  const expiresAt = Date.now() + event.duration * 60 * 1000;

  setWorldEvent({ ...event, reward, expiresAt, claimed: [] });

  try {
    const channel = await client.channels.fetch(channelId);
    if (!channel) return;

    const embed = new EmbedBuilder()
      .setColor(event.color)
      .setTitle(`🌍 WORLD EVENT: ${event.title}`)
      .setDescription(`${event.desc}\n\n**Reward:** ${reward.label}\n**Expires in:** ${event.duration} minutes`)
      .setFooter({ text: 'Use /claim to participate!' });

    await channel.send({ content: '@everyone', embeds: [embed] });

    // Auto-expire
    setTimeout(async () => {
      const active = getWorldEvent();
      if (active && active.id === event.id) {
        clearWorldEvent();
        const expEmbed = new EmbedBuilder()
          .setColor(0x808080)
          .setDescription(`⌛ The **${event.title}** world event has ended.`);
        await channel.send({ embeds: [expEmbed] }).catch(() => {});
      }
    }, event.duration * 60 * 1000);

  } catch (e) {
    console.error('World event error:', e);
  }
}

async function handleClaim(interaction) {
  const event = getWorldEvent();
  if (!event) {
    return interaction.reply({ content: '⚠️ There is no active world event right now.', ephemeral: true });
  }
  if (Date.now() > event.expiresAt) {
    clearWorldEvent();
    return interaction.reply({ content: '⚠️ That event has already expired.', ephemeral: true });
  }

  const player = getPlayer(interaction.user.id);
  if (!player) return interaction.reply({ content: '⚠️ Use `/begin` first!', ephemeral: true });

  if (event.type === 'first_claim' && event.claimed.length > 0) {
    return interaction.reply({ content: `⚠️ Too late! **${event.claimed[0]}** already claimed this event.`, ephemeral: true });
  }
  if (event.claimed.includes(interaction.user.id)) {
    return interaction.reply({ content: '⚠️ You have already claimed this event.', ephemeral: true });
  }

  event.claimed.push(interaction.user.id);
  setWorldEvent(event);

  const lines = [`✅ **${player.username}** participated in the event!`];
  const r = event.reward;

  if (r.exp) {
    const { gained, breakthroughs } = addExp(player, r.exp);
    lines.push(`✨ Gained **${gained} EXP**`);
    if (breakthroughs.length) lines.push(`🌟 **BREAKTHROUGH!** ${breakthroughs.join(', ')}`);
  }
  if (r.stones) {
    player.spiritStones += r.stones;
    lines.push(`💎 Gained **${r.stones} Spirit Stones**`);
  }
  if (r.item) {
    player.inventory.push(r.item);
    lines.push(`🎁 Received **${r.item}**`);
  }
  if (r.skillPoint) {
    player.skillPoints = (player.skillPoints || 0) + 1;
    lines.push(`📈 Gained **1 Skill Point**`);
  }
  if (r.discount) {
    player.shopDiscount = { pct: r.discount, expires: Date.now() + 60 * 60 * 1000 };
    lines.push(`🏷️ **50% shop discount** applied for 1 hour!`);
  }
  if (r.material) {
    const mat = RANDOM_MATERIALS[Math.floor(Math.random() * RANDOM_MATERIALS.length)];
    player.inventory.push(`mat_${mat}`);
    lines.push(`🪨 Found rare material: **${mat.replace(/_/g, ' ')}**`);
  }

  savePlayer(player.userId, player);

  if (event.type === 'first_claim') clearWorldEvent();

  const embed = new EmbedBuilder()
    .setColor(0xFFD700)
    .setTitle(`🎉 Event Reward Claimed!`)
    .setDescription(lines.join('\n'));

  await interaction.reply({ embeds: [embed] });
}

module.exports = { scheduleWorldEvents, triggerRandomEvent, handleClaim };
