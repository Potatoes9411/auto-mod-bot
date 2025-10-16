import config from './config.js';
import { store } from './dataStore.js';
import { formatTimestamp, emitPanel } from './utils.js';

export async function applyPenalty(client, message, scamFiles) {
    const guild = message.guild;
    const member = await guild.members.fetch(message.author.id).catch(() => null);
    if (!member) return { action: 'skip', reason: 'Member not found' };

    const now = Date.now();
    const userState = store.getUser(member.id);

  // --- NEW: 10‑minute suppression ---
    const TEN_MIN = 10 * 60 * 1000;
        if (now - (userState.lastOffense || 0) < TEN_MIN) {
            await message.delete().catch(() => {});
            await store.addHistory(member.id, {
                messageId: message.id,
                channelId: message.channel.id,
                timestamp: now,
                attachments: scamFiles.map(f => ({ name: f.name, url: f.url })),
                actionPlanned: 'same-incident'
            });
            return { action: 'skip', reason: 'Within 10min window, not escalating' };
        }
        userState.lastOffense = now;
        await store.save();

        // Delete the message
        await message.delete().catch(() => {});

        const warningsBefore = userState.warnings;

    if (warningsBefore >= 2) {
        // Ban for 1 year
        const expiresAt = now + config.penalties.banDurationMs;
        await member.ban({ reason: 'Crypto scam image pattern detected (third strike)' }).catch(() => {});
        await store.addBan(member.id, { timestamp: now, expiresAt });
        await message.channel.send({
            content: `<@${member.id}>, you have been banned for repeated crypto scam images. Appeal via DM.`
    }).catch(() => {});
    await safeDM(member, `**Notice:** <@${member.id}>, you have been banned for 1 year due to repeated crypto scam images in <#${message.channel.id}>.
Ban expires: ${formatTimestamp(expiresAt)}
This is strike 3/3. ${config.dm.appealInstructions}`);
    await store.setWarnings(member.id, 3);

    emitPanel('moderation', { type: 'ban', userId: member.id, until: expiresAt, at: now });
    return { action: 'ban', until: expiresAt };
    } else {
        // Timeout
    const durationMs = config.penalties.timeoutDurationsMs[warningsBefore] || config.penalties.timeoutDurationsMs[0];
    const expiresAt = now + durationMs;
    await member.timeout(durationMs, 'Crypto scam image pattern detected').catch(() => {});
    await message.channel.send({
        content: `<@${member.id}>, you have been timed out due to sending crypto scam images. Please check your DMs for more information.`
    }).catch(() => {});
    const warnNum = warningsBefore + 1;
    await safeDM(member, `**Moderation Notice:** <@${member.id}>, you have been timed out due to sending crypto scam images in <#${message.channel.id}>.
Timeout expires: ${formatTimestamp(expiresAt)}
Warning ${warnNum}/3. Continued violations will lead to a 1-year ban. ${config.dm.appealInstructions}`);
    await store.setWarnings(member.id, warnNum);

    emitPanel('moderation', { type: 'timeout', userId: member.id, until: expiresAt, warning: warnNum, at: now });
    return { action: 'timeout', until: expiresAt, warning: warnNum };
    }
}

async function safeDM(member, content) {
    try { await member.send({ content }); } catch {}
}