import express from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import { createBot } from './bot.js';
import { store } from './dataStore.js';
import { setupDMRelay } from './dmRelay.js';

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = new SocketIOServer(server, { cors: { origin: '*' } });
globalThis.ioServer = io; // expose for emitPanel()

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

app.get('/api/users', (req, res) => {
    res.json(store.state.users);
});

app.get('/api/user/:id', (req, res) => {
    const user = store.state.users[req.params.id];
    res.json(user || {});
});

app.post('/api/user/:id/untimeout', async (req, res) => {
    const { id } = req.params;
    const guildId = process.env.GUILD_ID;
    const client = globalThis.botClient;
    const guild = await client.guilds.fetch(guildId);
    const member = await guild.members.fetch(id).catch(() => null);
    if (!member) return res.status(404).json({ error: 'Member not found' });
    await member.timeout(null).catch(() => {});
    res.json({ ok: true });
});

app.post('/api/user/:id/unban', async (req, res) => {
    const { id } = req.params;
    const guildId = process.env.GUILD_ID;
    const client = globalThis.botClient;
    const guild = await client.guilds.fetch(guildId);
    await guild.members.unban(id).catch(() => {});
    res.json({ ok: true });
});

(async () => {
    const client = await createBot();
    globalThis.botClient = client;
    setupDMRelay(client, io, process.env.ADMIN_USER_ID);

    const port = process.env.CONTROL_PANEL_PORT || 3000;
    server.listen(port, () => {
        console.log(`Control panel running at http://localhost:${port}`);
    });
})();