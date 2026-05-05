require('dotenv').config();
const { Client, GatewayIntentBits, Collection } = require('discord.js');
const fs   = require('fs');
const path = require('path');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

client.commands = new Collection();

const commandsPath = path.join(__dirname, 'commands');
for (const file of fs.readdirSync(commandsPath).filter(f => f.endsWith('.js'))) {
  const cmd = require(path.join(commandsPath, file));
  if (cmd.data && cmd.execute) client.commands.set(cmd.data.name, cmd);
}

client.once('ready', () => {
  console.log(`⚔️  ${client.user.tag} has ascended to the heavens!`);

  // Start world event scheduler if EVENT_CHANNEL_ID is set
  const channelId = process.env.EVENT_CHANNEL_ID;
  if (channelId) {
    const { scheduleWorldEvents } = require('./utils/worldEvents');
    scheduleWorldEvents(client, channelId);
    console.log(`🌍 World events scheduled in channel ${channelId}`);
  } else {
    console.log('ℹ️  No EVENT_CHANNEL_ID set — world events disabled. Add it to .env to enable.');
  }
});

client.on('interactionCreate', async (interaction) => {
  if (interaction.isCommand()) {
    const command = client.commands.get(interaction.commandName);
    if (!command) return;
    try {
      await command.execute(interaction, client);
    } catch (err) {
      console.error(err);
      const msg = { content: '❌ A demonic tribulation interfered with this command.', ephemeral: true };
      if (interaction.replied || interaction.deferred) await interaction.followUp(msg);
      else await interaction.reply(msg);
    }
  }

  if (interaction.isButton()) {
    const { handleBattleButton } = require('./utils/battleManager');
    try {
      await handleBattleButton(interaction, client);
    } catch (err) {
      console.error('Button error:', err);
    }
  }
});

client.login(process.env.DISCORD_TOKEN);
