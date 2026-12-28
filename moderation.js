const history = new Map();

const linkPattern =
/(?:https?://|www.)[^\s<>()\(\)|"'*]+|(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}(?:\/[^\s<>()\[\]|"'])?/giu;

function domainToHost(text) {
const value = text.trim();
if (!value) return null;

try {
const url = new URL(
/^https?:///i.test(value) ? value : http://${value}
);

const host = url.hostname  
  .replace(/^www\./, '')  
  .replace(/\.+$/, '');  

return host.includes('.') ? host : null;

} catch {
return null;
}
}

function findScamDomain(content, domains) {
const clean = content.replace(/[\u200B-\u200D\u2060\uFEFF]/g, '');

for (const link of clean.match(linkPattern) || []) {
const host = domainToHost(link);
if (!host) continue;

const found = domains.find(domain =>  
  host === domain || host.endsWith(`.${domain}`)  
);  

if (found) return found;

}

return null;
}

function isSpam(key, signature, now, limit, windowMs) {
if (!signature) return false;

const recent = (history.get(key) || []).filter(
message => now - message.time <= windowMs
);

recent.push({ signature, time: now });
history.set(key, recent);

return recent.filter(message => message.signature === signature).length >= limit;
}

setInterval(() => {
const now = Date.now();

for (const [key, list] of history) {
if (!list.length || now - list[list.length - 1].time > 60_000) {
history.delete(key);
}
}
}, 60_000).unref();

module.exports = { domainToHost, findScamDomain, isSpam };
