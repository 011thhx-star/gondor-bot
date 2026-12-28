const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const {
Client,
Events,
GatewayIntentBits,
MessageFlags,
Partials,
PermissionFlagsBits
} = require('discord.js');

const config = require('./config');
const database = require('./database');
const { findScamDomain, isSpam } = require('./moderation');
const commands = require('./commands');

if (!config.token) {
console.error('ERRO: Falta a variável DISCORD_TOKEN.');
process.exit(1);
}

const client = new Client({
intents: [
GatewayIntentBits.Guilds,
GatewayIntentBits.GuildMessages,
GatewayIntentBits.MessageContent
],
partials: [Partials.Message]
});

const banning = new Set();

const moderatorPermissions = [
PermissionFlagsBits.Administrator,
PermissionFlagsBits.BanMembers,
PermissionFlagsBits.KickMembers,
PermissionFlagsBits.ModerateMembers,
PermissionFlagsBits.ManageMessages
];

const isModerator = member =>
member.id === member.guild.ownerId ||
moderatorPermissions.some(permission => member.permissions.has(permission));

async function sendLog(guild, text) {
console.log([${guild.name}] ${text});

if (!config.logChannelId) return;

let channel = guild.channels.cache.get(config.logChannelId);

if (!channel) {
channel = await guild.channels.fetch(config.logChannelId).catch(() => null);
}

if (!channel?.isTextBased() || !channel.send) return;

await channel.send({
content: text,
allowedMentions: { parse: [] }
}).catch(console.error);
}

async function ban(message, member, reason) {
const key = ${message.guildId}:${member.id};
if (banning.has(key)) return;

banning.add(key);

try {
if (!member.bannable) {
await sendLog(
message.guild,
⚠️ Não consegui banir <@${member.id}>. Motivo: ${reason}.  +
'Verifique as permissões e a posição do cargo Gondor.'
);
return;
}

await member.ban({  
  reason: `Gondor: ${reason}`,  
  deleteMessageSeconds: config.deleteMessageSeconds  
});  

database.saveBan(message.guildId, member.id, reason);  

await sendLog(  
  message.guild,  
  `⚔️ <@${member.id}> (ID ${member.id}) foi banido. Motivo: ${reason}`  
);

} finally {
setTimeout(() => banning.delete(key), config.spamWindowMs);
}
}

async function moderate(message, checkSpam) {
const member = message.member ||
await message.guild.members.fetch(message.author.id).catch(() => null);

if (!member || isModerator(member)) return false;

const domain = findScamDomain(message.content, config.scamDomains);

if (domain) {
await message.delete().catch(() => {});
await ban(message, member, link de golpe (${domain}));
return true;
}

if (!checkSpam) return false;

const signature = [
message.content.trim().toLowerCase(),
...message.stickers.map(sticker => sticker.id),
...message.attachments.map(
attachment => ${attachment.name}:${attachment.size}
)
].filter(Boolean).join('|');

const key = ${message.guildId}:${member.id};

if (isSpam(
key,
signature,
message.createdTimestamp,
config.spamLimit,
config.spamWindowMs
)) {
await ban(
message,
member,
spam: mesma mensagem ${config.spamLimit} vezes em  +
${config.spamWindowMs / 1000} segundos
);
return true;
}

return false;
}

const isHumanMessage = message =>
message.inGuild() &&
message.author &&
!message.author.bot &&
!message.webhookId &&
!message.system;

client.on(Events.MessageCreate, async message => {
try {
if (!isHumanMessage(message)) return;
if (await moderate(message, true)) return;

const result = database.addXp(  
  message.guildId,  
  message.author.id,  
  config.xpPerMessage,  
  config.xpPerLevel  
);  

if (result.leveledUp) {  
  await message.channel.send({  
    content: `⚔️ Salve, <@${message.author.id}>! Você alcançou o **nível ${result.level}** no reino!`,  
    allowedMentions: { users: [message.author.id] }  
  });  
}

} catch (error) {
console.error('Erro ao processar mensagem:', error);
}
});

client.on(Events.MessageUpdate, async (_oldMessage, newMessage) => {
try {
let message = newMessage;

if (message.partial) {  
  message = await message.fetch().catch(() => null);  
}  

if (message && isHumanMessage(message)) {  
  await moderate(message, false);  
}

} catch (error) {
console.error('Erro ao verificar mensagem editada:', error);
}
});

client.on(Events.InteractionCreate, async interaction => {
if (!interaction.isChatInputCommand() || !interaction.inGuild()) return;

try {
await commands.run(interaction);
} catch (error) {
console.error('Erro no comando:', error);

const response = {  
  content: '⚠️ Ocorreu um erro ao executar o comando.',  
  flags: MessageFlags.Ephemeral  
};  

if (interaction.replied || interaction.deferred) {  
  await interaction.followUp(response).catch(console.error);  
} else {  
  await interaction.reply(response).catch(console.error);  
}

}
});

const register = guildId =>
client.application.commands.set(commands.definitions, guildId)
.catch(error => console.error('Erro ao registrar comandos:', error.message));

client.once(Events.ClientReady, async readyClient => {
await Promise.all(readyClient.guilds.cache.map(guild => register(guild.id)));
console.log(Gondor está online como ${readyClient.user.tag}.);
console.log(Domínios de golpe monitorados: ${config.scamDomains.length});
});

client.on(Events.GuildCreate, guild => register(guild.id));
client.on(Events.Error, error => console.error('Erro do cliente:', error));
process.on('unhandledRejection', error => console.error('Erro não tratado:', error));

function shutdown() {
client.destroy();
database.close();
process.exit(0);
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

client.login(config.token).catch(error => {
console.error('Falha ao entrar:', error.message);
process.exit(1);
});
