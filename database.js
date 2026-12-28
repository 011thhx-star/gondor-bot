const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const folder = path.join(__dirname, 'data');
fs.mkdirSync(folder, { recursive: true });

const db = new DatabaseSync(path.join(folder, 'gondor.db'));

db.exec(`
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS users (
guild_id TEXT NOT NULL,
user_id TEXT NOT NULL,
xp INTEGER NOT NULL DEFAULT 0,
level INTEGER NOT NULL DEFAULT 0,
PRIMARY KEY (guild_id, user_id)
);

CREATE TABLE IF NOT EXISTS bans (
id INTEGER PRIMARY KEY AUTOINCREMENT,
guild_id TEXT NOT NULL,
user_id TEXT NOT NULL,
reason TEXT NOT NULL,
created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_ranking
ON users (guild_id, xp DESC);
`);

const addXpQuery = db.prepare(  INSERT INTO users (guild_id, user_id, xp, level)   VALUES (?, ?, ?, CAST(? / ? AS INTEGER))   ON CONFLICT (guild_id, user_id)   DO UPDATE SET   xp = users.xp + excluded.xp,   level = CAST((users.xp + excluded.xp) / ? AS INTEGER)   RETURNING xp, level  );

const getQuery = db.prepare(
'SELECT xp, level FROM users WHERE guild_id = ? AND user_id = ?'
);

const topQuery = db.prepare(  SELECT user_id, xp, level   FROM users   WHERE guild_id = ?   ORDER BY xp DESC, user_id ASC   LIMIT 10  );

const banQuery = db.prepare(  INSERT INTO bans (guild_id, user_id, reason, created_at)   VALUES (?, ?, ?, ?)  );

module.exports = {
close() {
db.close();
},

addXp(guildId, userId, amount, perLevel) {
if (
!Number.isInteger(amount) || amount <= 0 ||
!Number.isInteger(perLevel) || perLevel <= 0
) {
throw new Error('Quantidade de XP inválida.');
}

const row = addXpQuery.get(  
  guildId, userId, amount, amount, perLevel, perLevel  
);  

const levelBefore = Math.floor((row.xp - amount) / perLevel);  

return { ...row, leveledUp: row.level > levelBefore };

},

getUser(guildId, userId) {
return getQuery.get(guildId, userId) || { xp: 0, level: 0 };
},

getTop(guildId) {
return topQuery.all(guildId);
},

saveBan(guildId, userId, reason) {
return banQuery.run(
guildId, userId, reason, new Date().toISOString()
);
}
};
