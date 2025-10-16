import dayjs from 'dayjs';
import { store } from './dataStore.js';

export function setupDMRelay(client, io, adminUserId) {
    client.on('messageCreate', async (message) => {
        if (message.guild) return; // Only DMs
        const fromId = message.author.id;

        // Log appeal
        await store.addAppeal({
            userId: fromId,
            messageId: message.id,
            content: message.content || '[attachment]',
            timestamp: Date.now()
        });

        // Notify control panel via Socket.io
        io.emit('appeal', {
            userId: fromId,
            content: message.content || '[attachment]',
            at: dayjs().toISOString()
        });
    });

    // Panel can send messages as bot
    io.on('connection', (socket) => {
        socket.on('dm:send', async ({ userId, content }) => {
            const user = await client.users.fetch(userId).catch(() => null);
            if (!user) return;
            await user.send({ content }).catch(() => {});
        });
    });
}