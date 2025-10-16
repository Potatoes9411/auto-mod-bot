import dayjs from 'dayjs';

/** Format a timestamp (ms) into a readable string with timezone. */
export function formatTimestamp(ms) {
    return dayjs(ms).format('YYYY-MM-DD HH:mm:ss ZZ');
}

/** Human-readable duration from milliseconds (e.g., "1d 2h 30m"). */
export function formatDuration(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return '0m';
    const sec = Math.floor(ms / 1000);
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;

    const parts = [];
    if (d) parts.push(`${d}d`);
    if (h) parts.push(`${h}h`);
    if (m) parts.push(`${m}m`);
    if (!d && !h && !m && s) parts.push(`${s}s`);
    return parts.join(' ');
}

/** Safe mention string for a userId. */
export function mention(userId) {
    return `<@${userId}>`;
}

/** Emit a live event to the control panel if socket.io is available. */
export function emitPanel(eventName, payload) {
    try {
        const io = globalThis.ioServer;
        if (io) io.emit(eventName, payload);
    } catch {
        // no-op
    }
}

/** Try/catch wrapper for async ops. */
export async function tryAsync(fn) {
    try { return await fn(); } catch { return null; }
}