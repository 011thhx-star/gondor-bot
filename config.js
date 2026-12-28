const { domainToHost } = require('./moderation');

module.exports = {
token: process.env.DISCORD_TOKEN?.trim(),
logChannelId: process.env.LOG_CHANNEL_ID?.trim(),
scamDomains: (process.env.SCAM_DOMAINS || '')
.split(/[,\s]+/)
.map(domainToHost)
.filter(Boolean),
xpPerMessage: 10,
xpPerLevel: 100,
spamLimit: 10,
spamWindowMs: 10_000,
deleteMessageSeconds: 600
};
