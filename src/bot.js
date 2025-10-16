import { Client, GatewayIntentBits, Partials, Events } from 'discord.js';
import dotenv from 'dotenv';
import { store } from './dataStore.js';
import { findScamAttachments } from './matcher.js';
import { applyPenalty } from './penalty.js';
import { emitPanel } from './utils.js';

dotenv.config();

async function scanChannel(channel, client, interaction, opts) {
  const { perChannelLimit, minutesWindow } = opts;
  const cutoffMs = minutesWindow ? Date.now() - minutesWindow * 60 * 1000 : null;

  let total = 0;
  let fetchedCount = 0;
  let lastId;

  while (true) {
    if (perChannelLimit && fetchedCount >= perChannelLimit) break;
    const remaining = perChannelLimit ? Math.max(0, perChannelLimit - fetchedCount) : 100;
    const limit = Math.min(remaining || 100, 100);

    const batch = await channel.messages.fetch({ limit, before: lastId }).catch(() => null);
    if (!batch || batch.size === 0) break;

    for (const msg of batch.values()) {
      fetchedCount++;
      lastId = msg.id;

      // Optional cutoff by age
      if (cutoffMs && msg.createdTimestamp && msg.createdTimestamp < cutoffMs) {
        return total;
      }

      if (msg.author?.bot) continue;

      const scamFiles = findScamAttachments(msg);
      if (scamFiles.length > 0) {
        await applyPenalty(client, msg, scamFiles);
        emitPanel('moderation', {
          type: 'scan-delete',
          userId: msg.author.id,
          channelId: msg.channel.id,
          at: Date.now()
        });
        total++;

        // update the ephemeral reply immediately
        await interaction.editReply(`Scanning... acted on ${total} scam messages so far.`);
      }
    }
  }

  return total;
}

async function scanGuild(guild, client, interaction, opts) {
  let acted = 0;
  for (const [, channel] of guild.channels.cache) {
    if (!channel.isTextBased()) continue;
    if (!channel.viewable) continue;
    if (!channel.permissionsFor(guild.members.me)?.has('ReadMessageHistory')) continue;

    try {
      const channelCount = await scanChannel(channel, client, interaction, opts);
      acted += channelCount;
      await interaction.editReply(`Scanning... acted on ${acted} scam messages so far.`);
    } catch (err) {
      console.error(`Scan error in #${channel.name}`, err);
    }
  }
  return acted;
}

export async function createBot() {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.DirectMessages,
      GatewayIntentBits.GuildMembers
    ],
    partials: [Partials.Channel]
  });

  await store.init();

  client.once(Events.ClientReady, (c) => {
    console.log(`Bot logged in as ${c.user.tag}`);
  });

  client.on(Events.MessageCreate, async (message) => {
    if (!message.guild) return;
    if (message.author.bot) return;
    const scamFiles = findScamAttachments(message);
    if (scamFiles.length === 0) return;
    await applyPenalty(client, message, scamFiles);
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    if (interaction.commandName === 'scan') {
      const minutesWindow = interaction.options.getInteger('minutes') || null;
      const perChannelLimit = interaction.options.getInteger('per_channel_limit') || 300;

      await interaction.deferReply({ ephemeral: true });
      const guild = await client.guilds.fetch(process.env.GUILD_ID);

      const acted = await scanGuild(guild, client, interaction, { minutesWindow, perChannelLimit });
      await interaction.followUp(`Scan complete: Found and acted on ${acted} scam messages.`);
    }
  });

  await client.login(process.env.DISCORD_TOKEN);
  return client;
}