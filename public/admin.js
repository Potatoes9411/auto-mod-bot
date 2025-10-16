const socket = io();
const feed = document.getElementById('feed');
const appealsList = document.getElementById('appeals-list');
const sidebar = document.getElementById('user-sidebar');
const detail = document.getElementById('user-detail');

function addFeed(item) {
    const li = document.createElement('li');
    li.textContent = item;
    feed.prepend(li);
}

socket.on('connect', () => addFeed('Connected to control panel'));

socket.on('appeal', (payload) => {
    const li = document.createElement('li');
    li.textContent = `Appeal from ${payload.userId}: ${payload.content}`;
    appealsList.prepend(li);
    // Optionally trigger browser Notification API
});

async function loadUsers() {
    const users = await (await fetch('/api/users')).json();
    sidebar.innerHTML = '';
    Object.keys(users).forEach(uid => {
        const div = document.createElement('div');
        div.textContent = `${uid} (warnings: ${users[uid].warnings})`;
        div.onclick = () => showUser(uid, users[uid]);
        sidebar.appendChild(div);
    });
}

function showUser(uid, data) {
    [...sidebar.children].forEach(c => c.classList.remove('active'));
    const clicked = [...sidebar.children].find(d => d.textContent.startsWith(uid));
    if (clicked) clicked.classList.add('active');
    detail.innerHTML = `
        <h3>User: ${uid}</h3>
        <p><strong>Warnings:</strong> ${data.warnings || 0}</p>
        <h4>History</h4>
        <ul>${(data.history || []).map(h =>
        `<li>[${new Date(h.timestamp).toLocaleString()}] in #${h.channelId}, msg ${h.messageId}, files: ${h.attachments.map(a => a.name).join(', ')} (${h.actionPlanned})</li>`
    ).join('')}</ul>
    <h4>Bans</h4>
    <ul>${(data.bans || []).map(b =>
        `<li>Ban at ${new Date(b.timestamp).toLocaleString()} until ${new Date(b.expiresAt).toLocaleString()}</li>`
    ).join('')}</ul>
        <button onclick="untimeout('${uid}')">Lift Timeout</button>
        <button onclick="unban('${uid}')">Unban</button>
    `;
}

async function untimeout(uid) {
    await fetch(`/api/user/${uid}/untimeout`, { method: 'POST' });
    addFeed(`Lifted timeout for ${uid}`);
    await loadUsers();
}
async function unban(uid) {
    await fetch(`/api/user/${uid}/unban`, { method: 'POST' });
    addFeed(`Unbanned ${uid}`);
    await loadUsers();
}

document.getElementById('dm-send').onclick = async () => {
    const userId = document.getElementById('dm-user-id').value.trim();
    const content = document.getElementById('dm-content').value.trim();
    if (!userId || !content) return;
    socket.emit('dm:send', { userId, content });
    addFeed(`DM sent to ${userId}: "${content}"`);
};

loadUsers();
setInterval(loadUsers, 5000);