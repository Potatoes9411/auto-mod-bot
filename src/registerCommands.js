// src/registerCommands.js
import { REST, Routes, SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import dotenv from 'dotenv';
dotenv.config();

const scan = new SlashCommandBuilder()
  .setName('scan')
  .setDescription('Scan messages in all channels for scam images')
  .addIntegerOption(opt =>
    opt.setName('minutes')
      .setDescription('Limit scan to the last N minutes (optional)')
      .setMinValue(1))
  .addIntegerOption(opt =>
    opt.setName('per_channel_limit')
      .setDescription('Max messages per channel to scan (default 300, max 1000)')
      .setMinValue(50)
      .setMaxValue(1000))
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator) // only admins by default
  .toJSON();

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

(async () => {
  console.log('Registering slash commands...');
  await rest.put(
    Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
    { body: [scan] }
  );
  console.log('Slash commands registered.');
})();
