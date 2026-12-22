import { Client, GatewayIntentBits } from 'discord.js';
import fetch from 'node-fetch';

// 🔐 NÄMÄ MUUTAT
const DISCORD_BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;
const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL;

// Luo Discord-client
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

// Kun botti on valmis
client.once('ready', () => {
  console.log(`✅ Botti käynnissä: ${client.user.tag}`);
});

// Kun viesti tulee
client.on('messageCreate', async (message) => {
  // Ohita botit
  if (message.author.bot) return;

  console.log(`📩 Viesti: ${message.content}`);

  // Lähetä n8n:ään
  await fetch(N8N_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      user: message.author.username,
      userId: message.author.id,
      content: message.content,
      channel: message.channel.name,
      channelId: message.channel.id,
      guild: message.guild?.name,
      timestamp: message.createdAt
    })
  });
});

// Kirjaudu Discordiin
client.login(DISCORD_BOT_TOKEN);
