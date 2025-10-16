import fs from 'fs-extra';
import config from './config.js';

const defaultState = {
    users: {},    // userId -> { warnings: number, history: [...], bans: [...] }
    appeals: []   // { userId, messageId, content, timestamp }
};

class DataStore {
    constructor(path) {
        this.path = path;
        this.state = defaultState;
    }
    async init() {
        await fs.ensureFile(this.path);
        try {
            const raw = await fs.readFile(this.path, 'utf8');
            this.state = raw ? JSON.parse(raw) : defaultState;
        } catch {
            this.state = defaultState;
        }
    }
    async save() {
        await fs.writeFile(this.path, JSON.stringify(this.state, null, 2));
    }
    getUser(userId) {
        if (!this.state.users[userId]) {
            this.state.users[userId] = { warnings: 0, history: [], bans: [] };
        }
        return this.state.users[userId];
    }
    addHistory(userId, entry) {
        const u = this.getUser(userId);
        u.history.push(entry);
        return this.save();
    }
    setWarnings(userId, count) {
        const u = this.getUser(userId);
        u.warnings = count;
        return this.save();
    }
    addBan(userId, ban) {
        const u = this.getUser(userId);
        u.bans.push(ban);
        return this.save();
    }
    addAppeal(appeal) {
        this.state.appeals.push(appeal);
        return this.save();
    }
}

export const store = new DataStore(config.storagePath);