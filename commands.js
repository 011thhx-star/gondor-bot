const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const database = require('./database');
const config = require('./config');

const COLOR = 0xc9a227;

const definitions = [
new SlashCommandBuilder()
.setName('nivel')
.setDescription('Consulta o nível de um guerreiro')
.addUserOption(option =>
option.setName('usuario')
.setDescription('Guerreiro que deseja consultar')
.setRequired(false)
),
new SlashCommandBuilder()
.setName('ranking')
.setDescription('Mostra os maiores níveis do reino'),
new SlashCommandBuilder()
.setName('ajuda')
.setDescription('Mostra os comandos do Gondor')
].map(command => command.toJSON());

async function run(interaction) {
const { commandName, guildId } = interaction;
const embed = new EmbedBuilder().setColor(COLOR);

if (commandName === 'nivel') {
const user = interaction.options.getUser('usuario') || interaction.user;

if (user.bot) {  
  return interaction.reply({  
    content: '🤖 Bots não participam da jornada do reino.',  
    flags: MessageFlags.Ephemeral  
  });  
}  

const { xp, level } = database.getUser(guildId, user.id);  
const missing = config.xpPerLevel - (xp % config.xpPerLevel);  

embed  
  .setTitle('🛡️ Pergaminho do Guerreiro')  
  .setDescription(  
    `<@${user.id}>\n\n` +  
    `**Nível:** ${level}\n` +  
    `**XP:** ${xp}\n` +  
    `**Próximo nível:** ${missing} XP restantes`  
  );

} else if (commandName === 'ranking') {
const lines = database.getTop(guildId).map((row, index) =>
**${index + 1}.** <@${row.user_id}> — Nível ${row.level} (${row.xp} XP)
);

embed  
  .setTitle('🏆 Salão dos Heróis')  
  .setDescription(lines.join('\n') || 'Ainda não existem guerreiros no ranking.');

} else if (commandName === 'ajuda') {
embed
.setTitle('📜 Pergaminho de Comandos')
.setDescription(
'/nivel — Consulta seu nível.\n' +
'/nivel usuario — Consulta outro guerreiro.\n' +
'/ranking — Mostra os 10 maiores níveis.\n' +
'/ajuda — Mostra esta mensagem.'
);
} else {
return;
}

await interaction.reply({
embeds: [embed],
allowedMentions: { parse: [] }
});
}

module.exports = { definitions, run };
