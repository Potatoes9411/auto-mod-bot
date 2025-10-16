export default {
    patterns: {
        filenameRegexes: [
            /^sc[1-9]\.jpg$/i,         // sc1.jpg ... sc9.jpg
            /^sc[1-9]\.jpeg$/i,
            /^sc[1-9]\.png$/i          // optional: catch png variants
        ],
        // Optional: host sanity checks for cdn.discordapp.com
        allowedHosts: ['cdn.discordapp.com', 'media.discordapp.net']
    },
    penalties: {
        timeoutDurationsMs: [ // index 0 => warning 1, 1 => warning 2
        24 * 60 * 60 * 1000,       // 1 day
        14 * 24 * 60 * 60 * 1000   // 2 weeks
        ],
        banDurationMs: 365 * 24 * 60 * 60 * 1000 // 1 year
    },
    storagePath: './data/state.json',
    dm: {
        appealInstructions: 'You may appeal this action by replying to this DM. A moderator will review your message.'
    },
    rateLimits: {
        perUserWindowMs: 5 * 1000 // avoid double-triggering within 5s
    }
};