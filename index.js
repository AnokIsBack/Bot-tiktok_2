const { Client, GatewayIntentBits, EmbedBuilder } = require('discord.js');
const { TikTokLiveConnection } = require('tiktok-live-connector');

const discordToken = process.env.DISCORD_TOKEN?.trim();
const channelId = process.env.DISCORD_CHANNEL_ID?.trim();

const tiktokUsernames = (
  process.env.TIKTOK_USERNAMES || process.env.TIKTOK_USERNAME || ''
)
  .split(',')
  .map(u => u.trim())
  .filter(Boolean);

if (!discordToken || !channelId || tiktokUsernames.length === 0) {
  console.log("Variables d'environnement manquantes");
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const liveStates = {};

async function sendLiveMessage(username) {
  try {
    const channel = await client.channels.fetch(channelId);

    if (!channel) {
      console.log("Salon introuvable");
      return;
    }

    const liveUrl = `https://www.tiktok.com/@${username}/live`;

    const embed = new EmbedBuilder()
      .setColor('#ff0050') // couleur TikTok
      .setTitle(`🔴 ${username} est en live !`)
      .setURL(liveUrl)
      .setDescription(
        `🚀 **Le live vient de commencer !**\n\n` +
        `👤 **Créateur :** @${username}\n` +
        `🎥 **Plateforme :** TikTok \n\n` +
        `👉 [Clique ici pour rejoindre le live](${liveUrl})`
      )
      .setThumbnail('https://static.cdnlogo.com/logos/t/96/tiktok-icon.png')
      .setImage('https://cdn.discordapp.com/attachments/1329116990786375760/1483352314831044699/logo_avec_fond.png?ex=69c035bf&is=69bee43f&hm=748c5fe323993079c231d727161ce4c948692580dc35b7e61057996575dbfa51&') // bannière stylée (tu peux changer)
      .setFooter({
        text: '🔔 Notification automatique',
      })
      .setTimestamp();

  await channel.send({
  content: `@everyone`,
  embeds: [embed]
});
    
    console.log(`Notif envoyée pour ${username}`);
  } catch (err) {
    console.error("Erreur Discord :", err);
  }
}

async function checkTikTokLive(username) {
  if (!liveStates[username]) {
    liveStates[username] = {
      checking: false,
      isLive: false,
      currentRoomId: null,
      lastNotifiedRoomId: null
    };
  }

  const state = liveStates[username];

  if (state.checking) return;
  state.checking = true;

  let currentlyLive = false;
  let roomId = null;

  try {
    const connection = new TikTokLiveConnection(username, {
      processInitialData: false,
      requestPollingIntervalMs: 2000
    });

    const info = await connection.connect();
    currentlyLive = true;

    roomId =
      info?.roomId?.toString() ||
      info?.roomInfo?.roomId?.toString() ||
      null;

    state.currentRoomId = roomId;
  } catch {
    currentlyLive = false;
    state.currentRoomId = null;
  }

  if (currentlyLive) {
    const liveIdentifier = state.currentRoomId || `live-${username}`;

    if (state.lastNotifiedRoomId !== liveIdentifier) {
      await sendLiveMessage(username);
      state.lastNotifiedRoomId = liveIdentifier;
    }
  }

  if (!currentlyLive && state.isLive) {
    console.log(`${username} a arrêté son live`);
    state.currentRoomId = null;
  }

  state.isLive = currentlyLive;
  state.checking = false;
}

client.once('ready', () => {
  console.log(`Connecté à Discord en tant que ${client.user.tag}`);

  tiktokUsernames.forEach(username => {
    checkTikTokLive(username);
  });

  setInterval(() => {
    tiktokUsernames.forEach(username => {
      checkTikTokLive(username);
    });
  }, 10000);
});

client.login(discordToken);
