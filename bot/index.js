require("dotenv").config();
const { Client, GatewayIntentBits, EmbedBuilder, ActivityType, ActionRowBuilder, ButtonBuilder, ButtonStyle, REST, Routes, PermissionFlagsBits, ChannelType, ModalBuilder, TextInputBuilder, TextInputStyle } = require("discord.js");
const http = require("node:http");
const fs = require("fs");
const path = require("path");

const token = process.env.DISCORD_BOT_TOKEN;
if (!token) { console.error("DISCORD_BOT_TOKEN manquant"); process.exit(1); }

const CONFIG_FILE = path.join(__dirname, "botconfig.json");
function loadConfig() { try { return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8")); } catch (_) { return {}; } }
function saveConfig(cfg) { try { fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2)); } catch (_) {} }

const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent] });
const captchaChallenges = new Map();
let NOTIFY_CHANNEL = loadConfig().notifyChannel || process.env.NOTIFY_CHANNEL_ID || "1333125256445038773";
const SITE_URL = (process.env.SITE_URL || "https://raykowebsite.site").replace(/\/$/, "");
const BOT_SECRET = process.env.BOT_SECRET || "";

function getMoney() { return loadConfig().money || 0; }
function setMoney(v) { const c = loadConfig(); c.money = v; saveConfig(c); }

async function createRaykoServer(interaction) {
  const guild = interaction.guild;
  const roles = [
    { name: "👑・Owner", color: 0xf1c40f, permissions: [PermissionFlagsBits.Administrator] },
    { name: "🛡️・Admin", color: 0xe74c3c, permissions: [PermissionFlagsBits.ManageGuild, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageRoles, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.KickMembers, PermissionFlagsBits.BanMembers, PermissionFlagsBits.ModerateMembers, PermissionFlagsBits.ViewAuditLog] },
    { name: "🔨・Modérateur", color: 0x3498db, permissions: [PermissionFlagsBits.ManageMessages, PermissionFlagsBits.KickMembers, PermissionFlagsBits.ModerateMembers, PermissionFlagsBits.ViewAuditLog] },
    { name: "💜・VIP", color: 0x9b59b6, permissions: [] },
    { name: "👤・Membre", color: 0x95a5a6, permissions: [] },
    { name: "✅・Membre vérifié", color: 0x2ecc71, permissions: [] },
    { name: "🔒・Non vérifié", color: 0x7f8c8d, permissions: [] }
  ];
  const roleMap = {};
  for (const roleData of roles) {
    let role = guild.roles.cache.find(r => r.name === roleData.name);
    if (!role) role = await guild.roles.create({
      name: roleData.name,
      color: roleData.color,
      permissions: roleData.permissions,
      reason: "Configuration automatique du serveur RaykoStream"
    });
    roleMap[roleData.name] = role;
  }

  const everyone = guild.roles.everyone;
  const owner = roleMap["👑・Owner"];
  const admin = roleMap["🛡️・Admin"];
  const mod = roleMap["🔨・Modérateur"];
  const vip = roleMap["💜・VIP"];
  const member = roleMap["👤・Membre"];
  const verified = roleMap["✅・Membre vérifié"];
  const unverified = roleMap["🔒・Non vérifié"];
  const supportStaff = [everyone.id, owner.id, admin.id, mod.id];
  const memberAccess = [owner.id, admin.id, mod.id, vip.id, verified.id];

  async function category(name, overwrites = []) {
    let ch = guild.channels.cache.find(c => c.type === ChannelType.GuildCategory && c.name === name);
    if (!ch) ch = await guild.channels.create({ name, type: ChannelType.GuildCategory, permissionOverwrites: overwrites, reason: "Configuration RaykoStream" });
    else if (overwrites.length) await ch.permissionOverwrites.set(overwrites, "Mise à jour des accès RaykoStream");
    return ch;
  }
  async function textChannel(name, parent, overwrites = []) {
    let ch = guild.channels.cache.find(c => c.type === ChannelType.GuildText && c.name === name);
    if (!ch) ch = await guild.channels.create({ name, type: ChannelType.GuildText, parent: parent.id, permissionOverwrites: overwrites, reason: "Configuration RaykoStream" });
    else { if (ch.parentId !== parent.id) await ch.setParent(parent.id); await ch.permissionOverwrites.set(overwrites, "Mise à jour des accès RaykoStream"); }
    return ch;
  }
  async function voiceChannel(name, parent, overwrites = []) {
    let ch = guild.channels.cache.find(c => c.type === ChannelType.GuildVoice && c.name === name);
    if (!ch) ch = await guild.channels.create({ name, type: ChannelType.GuildVoice, parent: parent.id, permissionOverwrites: overwrites, reason: "Configuration RaykoStream" });
    else { if (ch.parentId !== parent.id) await ch.setParent(parent.id); await ch.permissionOverwrites.set(overwrites, "Mise à jour des accès RaykoStream"); }
    return ch;
  }

  const publicRead = [
    { id: everyone.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory], deny: [PermissionFlagsBits.SendMessages] },
    { id: unverified.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: owner.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
    { id: admin.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
    { id: mod.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] }
  ];
  const publicChat = [
    { id: everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: unverified.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: verified.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.SendMessages] },
    { id: owner.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
    { id: admin.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
    { id: mod.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] }
  ];
  const staffOnly = [
    { id: everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: owner.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak] },
    { id: admin.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak] },
    { id: mod.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak] }
  ];

  const info = await category("🌐・RAYKOSTREAM");
  const community = await category("💬・COMMUNAUTÉ");
  const voice = await category("🔊・VOCAL");
  const vipCat = await category("💎・ESPACE VIP", [
    { id: everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: owner.id, allow: [PermissionFlagsBits.ViewChannel] },
    { id: admin.id, allow: [PermissionFlagsBits.ViewChannel] },
    { id: vip.id, allow: [PermissionFlagsBits.ViewChannel] }
  ]);
  const staffCat = await category("🔒・STAFF", staffOnly);

  await textChannel("👋・bienvenue", info, publicRead);
  await textChannel("📥・arrivées", info, publicRead);
  await textChannel("📤・départs", info, publicRead);
  await textChannel("🔐・vérification", info, [
    { id: everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: unverified.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory] },
    { id: client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.CreatePrivateThreads, PermissionFlagsBits.SendMessagesInThreads, PermissionFlagsBits.ManageThreads] },
    { id: owner.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
    { id: admin.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
    { id: mod.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] }
  ]);
  const verifyChannel = guild.channels.cache.find(ch => ch.type === ChannelType.GuildText && ch.name === "🔐・vérification");
  if (verifyChannel) {
    const verifyRecent = await verifyChannel.messages.fetch({ limit: 30 }).catch(() => null);
    for (const msg of verifyRecent?.values() || []) {
      if (msg.author.id === client.user.id && msg.embeds.some(e => e.title === "🔐 Vérification RaykoStream")) {
        await msg.delete().catch(() => {});
      }
    }
  }

  const rules = await textChannel("📜・règlement", info, publicRead);
  await textChannel("📢・annonces", info, publicRead);
  await textChannel("🔗・liens-raykostream", info, publicRead);
  await textChannel("🔗・url", info, publicRead);
  const honeypotChannel = await textChannel("🍯・honeypot", info, [
    { id: everyone.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
    { id: unverified.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
    { id: owner.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory] },
    { id: admin.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory] },
    { id: mod.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory] }
  ]);
  const honeyCfg = loadConfig();
  honeyCfg.honeypotCounts = honeyCfg.honeypotCounts || {};
  const honeyCount = honeyCfg.honeypotCounts[guild.id] || 0;
  const honeyNotice = new EmbedBuilder()
    .setColor(0xe74c3c)
    .setTitle("🍯・HONEYPOT — PIÈGE ANTI-BOT")
    .setDescription("⛔ **NE RIEN ÉCRIRE ICI !**\n\nCe salon est un piège de sécurité. Aucun membre légitime n’a besoin d’y envoyer un message.\n\n⚠️ **Tout message envoyé ici sera automatiquement supprimé et son auteur sera banni définitivement du serveur.**")
    .addFields({ name: "🤖 Bots/piégeurs bannis", value: String(honeyCount), inline: true })
    .setFooter({ text: "RaykoStream Security • Ne pas écrire dans ce salon" });
  const honeyRecent = await honeypotChannel.messages.fetch({ limit: 30 }).catch(() => null);
  const existingHoneyNotice = honeyRecent?.find(m => m.author.id === client.user.id && m.embeds[0]?.footer?.text === "RaykoStream Security • Ne pas écrire dans ce salon");
  if (existingHoneyNotice) await existingHoneyNotice.edit({ embeds: [honeyNotice] });
  else {
    const postedHoneyNotice = await honeypotChannel.send({ embeds: [honeyNotice] });
    await postedHoneyNotice.pin().catch(() => {});
  }
  await textChannel("💬・général", community, publicChat);
  await textChannel("🎬・clips-et-partages", community, publicChat);
  await textChannel("🆘・aide-et-support", community, publicChat);
  await textChannel("💎・salon-vip", vipCat, [
    { id: everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: owner.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
    { id: admin.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
    { id: vip.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] }
  ]);
  await textChannel("🛡️・staff-chat", staffCat, staffOnly);
  await textChannel("📋・logs-staff", staffCat, staffOnly);
  const voiceAccess = [
    { id: everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: unverified.id, deny: [PermissionFlagsBits.ViewChannel] },
    ...memberAccess.map(id => ({ id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak] }))
  ];
  await voiceChannel("🎙️・Général", voice, voiceAccess);
  await voiceChannel("🎮・Gaming", voice, voiceAccess);
  await voiceChannel("☕・Chill", voice, voiceAccess);
  await voiceChannel("🔐・Vocal staff", staffCat, staffOnly);

  const rulesEmbed = new EmbedBuilder()
    .setColor(0x8b5cf6)
    .setTitle("📜 Règlement officiel • RaykoStream")
    .setDescription("Bienvenue dans la communauté RaykoStream ! En restant sur ce serveur, tu acceptes les règles suivantes.")
    .addFields(
      { name: "1・Respect", value: "Respecte chaque membre. Les insultes ciblées, le harcèlement, les menaces et les propos discriminatoires sont interdits." },
      { name: "2・Pas de spam", value: "Évite le flood, les messages répétitifs, les mentions abusives et les majuscules excessives." },
      { name: "3・Aucune publicité sauvage", value: "Ne publie pas de publicité, d'invitation ou de lien promotionnel sans l'accord du staff." },
      { name: "4・Contenu autorisé", value: "Pas de contenu illégal, choquant, NSFW, dangereux ou destiné à nuire aux autres." },
      { name: "5・Vie privée et sécurité", value: "Ne partage jamais tes mots de passe, tokens, données personnelles ou celles d'un autre membre." },
      { name: "6・Utilise les bons salons", value: "Choisis le salon adapté à ton message et respecte les consignes affichées dans chaque espace." },
      { name: "7・Vocal", value: "Respecte les personnes en vocal : pas de cris volontaires, de soundboard abusif ni d'enregistrement sans consentement." },
      { name: "8・Staff et modération", value: "Respecte les décisions du staff. En cas de problème, contacte calmement un modérateur ou utilise le salon support." },
      { name: "9・VIP", value: "Les avantages VIP ne donnent aucun droit de déranger les autres ni de contourner le règlement." },
      { name: "10・Sanctions", value: "Selon la gravité : avertissement, mute, expulsion ou bannissement. Le staff peut intervenir pour préserver le serveur." }
    )
    .setFooter({ text: "RaykoStream • En rejoignant le serveur, tu acceptes ce règlement." });
  const rulesRecent = await rules.messages.fetch({ limit: 10 }).catch(() => null);
  if (!rulesRecent?.some(m => m.author.id === client.user.id && m.embeds.some(e => e.title === "📜 Règlement officiel • RaykoStream"))) {
    await rules.send({ embeds: [rulesEmbed] });
  }

  if (rules && !rules.topic) {
    await rules.setTopic("Respecte les autres, pas de spam ni de publicité. Amuse-toi sur RaykoStream !");
  }
  const linkChannel = guild.channels.cache.find(c => c.type === ChannelType.GuildText && c.name === "🔗・liens-raykostream");
  if (linkChannel && linkChannel.topic !== "Site officiel : " + SITE_URL) await linkChannel.setTopic("Site officiel : " + SITE_URL);
  const welcomeChannel = guild.channels.cache.find(c => c.type === ChannelType.GuildText && c.name === "👋・bienvenue");
  const welcomeEmbed = new EmbedBuilder().setColor(0x8b5cf6).setTitle("💜 Enjoooy !").setDescription("Bienvenue dans la communauté RaykoStream ! Installe-toi, passe la vérification et profite du serveur ✨").setFooter({ text: "RaykoStream • Amuse-toi bien !" });
  const siteEmbed = new EmbedBuilder()
    .setColor(0x8b5cf6)
    .setTitle("💜 RaykoStream • Le site officiel")
    .setDescription("Retrouve toute l'expérience RaykoStream au même endroit ! Ouvre le site pour découvrir la plateforme, suivre les nouveautés et profiter de la communauté.")
    .addFields(
      { name: "🌐 Adresse officielle", value: SITE_URL },
      { name: "✨ À découvrir", value: "La plateforme RaykoStream, ses nouveautés et ses fonctionnalités." }
    )
    .setThumbnail(client.user.displayAvatarURL())
    .setFooter({ text: "RaykoStream • L'aventure continue en ligne" })
    .setTimestamp();
  const siteRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setLabel("🌐 Ouvrir RaykoStream").setStyle(ButtonStyle.Link).setURL(SITE_URL)
  );
  if (welcomeChannel) {
    const recent = await welcomeChannel.messages.fetch({ limit: 50 }).catch(() => null);
    for (const message of recent?.values() || []) if (message.author.id === client.user.id) await message.delete().catch(() => {});
    await welcomeChannel.send({ embeds: [welcomeEmbed] });
  }
  for (const name of ["🔗・url", "🔗・liens-raykostream"]) {
    const ch = guild.channels.cache.find(c => c.type === ChannelType.GuildText && c.name === name);
    if (!ch) continue;
    const recent = await ch.messages.fetch({ limit: 50 }).catch(() => null);
    for (const message of recent?.values() || []) if (message.author.id === client.user.id) await message.delete().catch(() => {});
    await ch.send({ embeds: [siteEmbed], components: [siteRow] });
  }

  return { roles: Object.keys(roleMap).length, channels: 19 };
}


client.on("guildMemberAdd", async (member) => {
  try {
    const guild = member.guild;
    let unverified = guild.roles.cache.find(role => role.name === "🔒・Non vérifié");
    if (!unverified) unverified = await guild.roles.create({ name: "🔒・Non vérifié", color: 0x7f8c8d, permissions: [] });
    const verified = guild.roles.cache.find(role => role.name === "✅・Membre vérifié");
    if (verified) await member.roles.remove(verified).catch(() => {});
    await member.roles.add(unverified, "Nouveau membre en attente du captcha");
    const welcomeDm = new EmbedBuilder()
      .setColor(0x8b5cf6)
      .setTitle("💜 Bienvenue sur RaykoStream !")
      .setDescription("Nous sommes ravis de t’accueillir dans notre communauté ! ✨\n\nPour accéder au serveur, rends-toi dans le salon **🔐・vérification** et passe le captcha.\n\nÀ très vite sur RaykoStream !")
      .setThumbnail(guild.iconURL() || client.user.displayAvatarURL())
      .setFooter({ text: "RaykoStream • Amuse-toi bien !" })
      .setTimestamp();
    const welcomeRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setLabel("🌐 Accéder à RaykoStream").setStyle(ButtonStyle.Link).setURL(SITE_URL)
    );
    await member.send({ embeds: [welcomeDm], components: [welcomeRow] }).catch(error => {
      console.log("Message privé de bienvenue impossible pour " + member.user.tag + " : " + error.message);
    });
    const verify = guild.channels.cache.find(ch => ch.type === ChannelType.GuildText && ch.name === "🔐・vérification");
    if (verify) {
      const thread = await verify.threads.create({
        name: "🔐・captcha-" + member.user.username.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 70),
        type: ChannelType.PrivateThread,
        invitable: false,
        autoArchiveDuration: 1440,
        reason: "Vérification privée de " + member.user.tag
      });
      await thread.members.add(member.id);
      const embed = new EmbedBuilder()
        .setColor(0x8b5cf6)
        .setTitle("🔐 Vérifie que tu es humain")
        .setDescription("Bienvenue ! Clique sur le bouton ci-dessous puis réponds au calcul généré spécialement pour toi.\\n\\n• 3 essais maximum\\n• Expiration après 5 minutes\\n• Aucune donnée personnelle demandée")
        .setFooter({ text: "RaykoStream • Vérification privée" });
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("rayko_verify_start").setLabel("🔐 Vérifier mon compte").setStyle(ButtonStyle.Primary)
      );
      await thread.send({ embeds: [embed], components: [row] });
    }
  } catch (error) { console.error("Erreur arrivée membre:", error.message); }
});

client.on("guildMemberRemove", async (member) => {
  const departures = member.guild.channels.cache.find(ch => ch.type === ChannelType.GuildText && ch.name === "📤・départs");
  if (departures) await departures.send({ embeds: [new EmbedBuilder().setColor(0xef4444).setTitle("📤 Un membre est parti").setDescription(`**${member.user.tag}** a quitté RaykoStream.`).setThumbnail(member.user.displayAvatarURL()).setTimestamp()] }).catch(() => {});
});

client.on("messageCreate", async (message) => {
  if (!message.guild || message.author.bot || message.channel.name !== "🍯・honeypot") return;
  try {
    await message.delete().catch(() => {});
    await message.guild.members.ban(message.author.id, { reason: "Honeypot RaykoStream : message envoyé dans le salon piège — bannissement permanent" });
    const cfg = loadConfig();
    cfg.honeypotCounts = cfg.honeypotCounts || {};
    cfg.honeypotCounts[message.guild.id] = (cfg.honeypotCounts[message.guild.id] || 0) + 1;
    saveConfig(cfg);
    const recent = await message.channel.messages.fetch({ limit: 30 }).catch(() => null);
    const notice = recent?.find(m => m.author.id === client.user.id && m.embeds[0]?.footer?.text === "RaykoStream Security • Ne pas écrire dans ce salon");
    if (notice) {
      const current = notice.embeds[0];
      const updated = EmbedBuilder.from(current).setFields({ name: "🤖 Bots/piégeurs bannis", value: String(cfg.honeypotCounts[message.guild.id]), inline: true });
      await notice.edit({ embeds: [updated] }).catch(() => {});
    }
    console.log(`Honeypot: ${message.author.tag} banni de ${message.guild.name}`);
  } catch (error) { console.error("Échec ban honeypot:", error.message); }
});

client.once("ready", async () => {
  console.log(`Bot RaykoStream connecté en tant que ${client.user.tag}`);
  client.user.setPresence({
    activities: [{ name: "Regarde RaykoStream", type: ActivityType.Watching }],
    status: "online"
  });

  try {
    const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_BOT_TOKEN);
    await rest.put(Routes.applicationCommands(client.user.id), {
      body: [
        { name: "ping", description: "Vérifie que le bot est en ligne" },
        { name: "create", description: "Créer automatiquement le serveur officiel RaykoStream" },
        { name: "lien", description: "Publier le lien officiel RaykoStream dans le salon URL" },
        { name: "statut", description: "Affiche le statut du site" },
        { name: "setup", description: "Définir le salon de notification des paiements", options: [{ name: "salon", type: 7, description: "Salon où envoyer les notifs", required: true }] },
        { name: "chiffres", description: "Affiche le total d'argent gagné" },
        { name: "reset", description: "Remet le total d'argent à 0" },
        { name: "raykomoney", description: "Ajouter ou retirer de l'argent", options: [
          { name: "action", type: 3, description: "add ou remove", required: true, choices: [{ name: "add", value: "add" }, { name: "remove", value: "remove" }] },
          { name: "montant", type: 10, description: "Montant en euros", required: true }
        ]}
      ]
    });
    console.log("Commandes slash enregistrées.");
  } catch (e) { console.error("Erreur enregistrement commandes:", e.message); }

  setInterval(async () => {
    try {
      const r = await fetch(SITE_URL + "/api/payment/pending", { headers: { "X-Bot-Secret": BOT_SECRET } });
      const d = await r.json();
      console.log("Poll:", r.status, JSON.stringify(d));
      if (!r.ok || !Array.isArray(d.pending)) return;
      const channel = await client.channels.fetch(NOTIFY_CHANNEL);
      if (!channel) { console.log("Channel not found:", NOTIFY_CHANNEL); return; }
      for (const username of d.pending) {
        const embed = new EmbedBuilder()
          .setTitle("💰 Nouveau paiement VIP")
          .setDescription(`**${username}** a payé la VIP (2€ / mois) !\nValider 1 mois d'accès ?`)
          .setColor(0x8b5cf6)
          .setFooter({ text: "RaykoStream" });
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`vip_approve:${username}`).setLabel("✅ Oui").setStyle(ButtonStyle.Success),
          new ButtonBuilder().setCustomId(`vip_reject:${username}`).setLabel("❌ Non").setStyle(ButtonStyle.Danger)
        );
        await channel.send({ embeds: [embed], components: [row] });
        console.log("Notif envoyée pour", username);
      }
    } catch (e) { console.error("Poll error:", e.message); }
  }, 1000);
});

client.on("interactionCreate", async (interaction) => {
  if (interaction.isChatInputCommand()) {
    if (interaction.commandName === "ping") await interaction.reply("Pong ! RaykoStream en ligne.");
    if (interaction.commandName === "create") {
      if (!interaction.inGuild()) { await interaction.reply({ content: "Cette commande doit être utilisée dans un serveur.", ephemeral: true }); return; }
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
        await interaction.reply({ content: "⛔ Seuls les administrateurs du serveur peuvent utiliser /create.", ephemeral: true });
        return;
      }
      await interaction.deferReply({ ephemeral: true });
      try {
        const result = await createRaykoServer(interaction);
        const embed = new EmbedBuilder()
          .setColor(0x8b5cf6)
          .setTitle("💜 Serveur RaykoStream configuré !")
          .setDescription("Les rôles, catégories, salons écrits et vocaux ont été créés (les éléments déjà présents ont été conservés).")
          .addFields(
            { name: "Rôles", value: String(result.roles), inline: true },
            { name: "Salons créés / vérifiés", value: String(result.channels), inline: true },
            { name: "Site officiel", value: SITE_URL }
          )
          .setFooter({ text: "RaykoStream • Configuration automatique" });
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setLabel("🌐 Regarder RaykoStream").setStyle(ButtonStyle.Link).setURL(SITE_URL)
        );
        await interaction.editReply({ embeds: [embed], components: [row] });
      } catch (error) {
        console.error("Erreur /create:", error);
        await interaction.editReply({ content: "❌ Impossible de terminer la création. Vérifie que le bot possède les permissions Gérer les salons et Gérer les rôles, et que son rôle est assez haut dans la hiérarchie. Erreur : " + String(error.message || error).slice(0, 500) });
      }
    }
    if (interaction.commandName === "lien") {
      if (!interaction.inGuild()) {
        await interaction.reply({ content: "Cette commande doit être utilisée dans un serveur.", ephemeral: true });
        return;
      }
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels)) {
        await interaction.reply({ content: "⛔ Il faut la permission Gérer les salons pour utiliser /lien.", ephemeral: true });
        return;
      }
      await interaction.deferReply({ ephemeral: true });
      try {
        const guild = interaction.guild;
        const infoCategory = guild.channels.cache.find(c => c.type === ChannelType.GuildCategory && c.name === "🌐・RAYKOSTREAM")
          || await guild.channels.create({ name: "🌐・RAYKOSTREAM", type: ChannelType.GuildCategory, reason: "Salon URL RaykoStream" });
        let urlChannel = guild.channels.cache.find(c => c.type === ChannelType.GuildText && c.name === "🔗・url");
        if (!urlChannel) {
          urlChannel = await guild.channels.create({
            name: "🔗・url",
            type: ChannelType.GuildText,
            parent: infoCategory.id,
            topic: "Lien officiel RaykoStream : " + SITE_URL,
            reason: "Création du salon URL RaykoStream"
          });
        }
        const embed = new EmbedBuilder()
          .setColor(0x8b5cf6)
          .setTitle("💜 RaykoStream • Le site officiel")
          .setDescription("Retrouve toute l'expérience RaykoStream au même endroit ! Ouvre le site pour découvrir la plateforme, suivre les nouveautés et profiter de la communauté.")
          .addFields(
            { name: "🌐 Adresse officielle", value: SITE_URL },
            { name: "✨ À découvrir", value: "La plateforme RaykoStream, ses nouveautés et ses fonctionnalités." }
          )
          .setThumbnail(client.user.displayAvatarURL())
          .setFooter({ text: "RaykoStream • L'aventure continue en ligne" })
          .setTimestamp();
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setLabel("🌐 Ouvrir RaykoStream").setStyle(ButtonStyle.Link).setURL(SITE_URL)
        );
        for (const targetName of ["🔗・url", "🔗・liens-raykostream"]) {
          const target = guild.channels.cache.find(c => c.type === ChannelType.GuildText && c.name === targetName);
          if (target) await target.send({ embeds: [embed], components: [row] });
        }
        await interaction.editReply({ content: "✅ Le salon <#" + urlChannel.id + "> est prêt et le lien officiel a été publié avec un embed et un bouton." });
      } catch (error) {
        console.error("Erreur /lien:", error);
        await interaction.editReply({ content: "❌ Impossible de publier le lien. Vérifie que le bot peut gérer les salons et envoyer des messages. " + String(error.message || error).slice(0, 400) });
      }
      return;
    }
    if (interaction.commandName === "statut") {
      const embed = new EmbedBuilder().setTitle("RaykoStream").setDescription("Site : https://raykowebsite.site").setColor(0x8b5cf6);
      await interaction.reply({ embeds: [embed] });
    }
    if (interaction.commandName === "setup") {
      const ch = interaction.options.getChannel("salon");
      if (!ch) { await interaction.reply("Salon invalide."); return; }
      NOTIFY_CHANNEL = ch.id;
      saveConfig({ ...loadConfig(), notifyChannel: ch.id });
      await interaction.reply(`✅ Salon de notification défini : <#${ch.id}>`);
    }
    if (interaction.commandName === "chiffres") {
      await interaction.reply(`💰 Total gagné : **${getMoney().toFixed(2)}€**`);
    }
    if (interaction.commandName === "reset") {
      setMoney(0);
      await interaction.reply("🔄 Total remis à 0.");
    }
    if (interaction.commandName === "raykomoney") {
      const action = interaction.options.getString("action");
      const montant = interaction.options.getNumber("montant");
      let m = getMoney();
      if (action === "add") { m += montant; setMoney(m); await interaction.reply(`➕ ${montant}€ ajouté. Total : **${m.toFixed(2)}€**`); }
      else { m -= montant; setMoney(m); await interaction.reply(`➖ ${montant}€ retiré. Total : **${m.toFixed(2)}€**`); }
    }
    return;
  }


  if (interaction.isButton() && interaction.customId === "rayko_verify_start") {
    const unverifiedRole = interaction.guild?.roles.cache.find(role => role.name === "🔒・Non vérifié");
    if (!interaction.guild || interaction.channel?.type !== ChannelType.PrivateThread || !interaction.member?.roles?.cache?.has(unverifiedRole?.id)) {
      await interaction.reply({ content: "Cette vérification ne t'est pas destinée.", ephemeral: true });
      return;
    }
    const a = Math.floor(Math.random() * 8) + 2;
    const b = Math.floor(Math.random() * 8) + 2;
    const op = Math.random() < 0.5 ? "+" : "×";
    const answer = String(op === "+" ? a + b : a * b);
    captchaChallenges.set(interaction.user.id + ":" + interaction.guildId, { answer, expires: Date.now() + 5 * 60 * 1000, attempts: 0 });
    const modal = new ModalBuilder().setCustomId("rayko_verify_modal").setTitle("Vérification RaykoStream");
    const field = new TextInputBuilder().setCustomId("captcha_answer").setLabel(`Combien font ${a} ${op} ${b} ?`).setStyle(TextInputStyle.Short).setPlaceholder("Ta réponse").setRequired(true).setMaxLength(4);
    modal.addComponents(new ActionRowBuilder().addComponents(field));
    await interaction.showModal(modal);
    return;
  }

  if (interaction.isModalSubmit() && interaction.customId === "rayko_verify_modal") {
    const key = interaction.user.id + ":" + interaction.guildId;
    const challenge = captchaChallenges.get(key);
    if (!challenge || challenge.expires < Date.now()) {
      captchaChallenges.delete(key);
      await interaction.reply({ content: "⌛ Captcha expiré. Clique à nouveau sur Vérifier.", ephemeral: true });
      return;
    }
    if (interaction.fields.getTextInputValue("captcha_answer").trim() !== challenge.answer) {
      challenge.attempts++;
      if (challenge.attempts >= 3) captchaChallenges.delete(key);
      await interaction.reply({ content: challenge.attempts >= 3 ? "❌ 3 erreurs. Relance le captcha avec le bouton." : `❌ Mauvaise réponse. Il reste ${3 - challenge.attempts} essai(s). Relance le captcha avec le bouton.`, ephemeral: true });
      return;
    }
    captchaChallenges.delete(key);
    const verified = interaction.guild.roles.cache.find(role => role.name === "✅・Membre vérifié");
    const unverified = interaction.guild.roles.cache.find(role => role.name === "🔒・Non vérifié");
    try {
      if (verified) await interaction.member.roles.add(verified, "Captcha RaykoStream réussi");
      if (unverified) await interaction.member.roles.remove(unverified, "Captcha RaykoStream réussi");
      const arrival = interaction.guild.channels.cache.find(ch => ch.type === ChannelType.GuildText && ch.name === "📥・arrivées");
      if (arrival) {
        await arrival.send({
          embeds: [new EmbedBuilder()
            .setColor(0x8b5cf6)
            .setTitle("💜 Nouveau membre vérifié !")
            .setDescription(`Bienvenue ${interaction.member} ! N’hésite pas à consulter le **📜・règlement**, à découvrir les salons et à profiter de RaykoStream ! ✨`)
            .setThumbnail(interaction.user.displayAvatarURL())
            .setFooter({ text: "RaykoStream • Heureux de t'accueillir !" })
            .setTimestamp()]
        });
      }
      await interaction.reply({ content: "✅ Captcha validé ! Bienvenue dans RaykoStream 💜", ephemeral: true });
    } catch (error) {
      await interaction.reply({ content: "Je n’ai pas pu attribuer le rôle. Vérifie la permission Gérer les rôles et la hiérarchie du bot.", ephemeral: true });
    }
    return;
  }

  if (interaction.isButton()) {
    const [action, username] = interaction.customId.split(":");
    if (action === "vip_approve") {
      await interaction.deferUpdate();
      try {
        const r = await fetch(SITE_URL + "/api/payment/approve", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Bot-Secret": BOT_SECRET },
          body: JSON.stringify({ username })
        });
        const d = await r.json();
        if (r.ok && d.ok) {
          setMoney(getMoney() + 2);
          await interaction.editReply({ content: `✅ **${username}** a reçu le VIP pour **1 mois**.`, embeds: [], components: [] });
        } else {
          await interaction.editReply({ content: `❌ Erreur pour **${username}** : ${d.error || "inconnue"}`, embeds: [], components: [] });
        }
      } catch (e) {
        await interaction.editReply({ content: `❌ Erreur réseau.`, embeds: [], components: [] });
      }
    }
    if (action === "vip_reject") {
      await interaction.deferUpdate();
      await interaction.editReply({ content: `⛔ **${username}** : demande rejetée.`, embeds: [], components: [] });
    }
  }
});

/* Serveur HTTP keep-alive pour Railway : empêche la mise en veille
   du service par inactivité (pas de heartbeat sur le port PORT). */
const KEEPALIVE_PORT = Number(process.env.PORT || 3000);
const keepaliveServer = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain", "Cache-Control": "no-store" });
  res.end("OK");
});
keepaliveServer.listen(KEEPALIVE_PORT, "0.0.0.0", () => {
  console.log(`Keep-alive HTTP sur le port ${KEEPALIVE_PORT}`);
});

client.login(token);
