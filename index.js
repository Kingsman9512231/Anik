import makeWASocket, { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } from "@whiskeysockets/baileys";
import express from "express";
import pino from "pino";

let latestQR = "";
const app = express();
app.get("/", (req, res) => {
  if (!latestQR) return res.send("<h2>Bot cholche. QR ekhono ashe nai, 10 second por refresh dao.</h2><script>setTimeout(()=>location.reload(),5000)</script>");
  const img = "https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=" + encodeURIComponent(latestQR);
  res.send(`<h2>Ei QR ta screenshot nao</h2><img src="${img}" width="350"><script>setTimeout(()=>location.reload(),15000)</script>`);
});
app.listen(process.env.PORT || 3000);

const OWNER_NUMBER = (process.env.OWNER_NUMBER || "").replace(/[^0-9]/g, "");

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState("auth");
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: "silent" }),
    browser: ["Ubuntu", "Chrome", "20.0.04"],
    printQRInTerminal: false,
    markOnlineOnConnect: false,
    syncFullHistory: false,
  });

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) { latestQR = qr; console.log("QR ASHCHE, website e dekho"); }
    if (connection === "open") { latestQR = ""; console.log("BOT LOGIN HOISE"); }
    if (connection === "close") {
      const shouldReconnect =
        lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      console.log("CONNECTION BONDHO, abar chalu hobe:", shouldReconnect);
      if (shouldReconnect) setTimeout(startBot, 3000);
    }
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("messages.upsert", async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message) return;
    const from = msg.key.remoteJid;
    const text = msg.message.conversation || msg.message.extendedTextMessage?.text || "";
    if (text.startsWith("🤖")) return;
    if (OWNER_NUMBER && from !== OWNER_NUMBER + "@s.whatsapp.net" && !msg.key.fromMe) return;
    if (text.toLowerCase().startsWith("video:")) {
      await sock.sendMessage(from, { text: "🤖 Paisi bhai! Video banano shuru kortesi: " + text.slice(6).trim() });
    }
  });
}

startBot();
