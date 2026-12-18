import makeWASocket, { useMultiFileAuthState, DisconnectReason } from "@whiskeysockets/baileys";
import express from "express";
import pino from "pino";

const app = express();
app.get("/", (req, res) => res.send("Bot cholche"));
app.listen(process.env.PORT || 3000);

const BOT_NUMBER = process.env.BOT_NUMBER;
const OWNER_NUMBER = process.env.OWNER_NUMBER;

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState("auth");
  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: "silent" }),
    printQRInTerminal: false,
  });

  if (!sock.authState.creds.registered && BOT_NUMBER) {
    setTimeout(async () => {
      const code = await sock.requestPairingCode(BOT_NUMBER);
      console.log("PAIRING CODE:", code);
    }, 3000);
  }

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect } = update;
    if (connection === "open") console.log("BOT LOGIN HOISE");
    if (connection === "close") {
      const shouldReconnect =
        lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      if (shouldReconnect) startBot();
    }
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message) return;

    const from = msg.key.remoteJid;
    const text =
      msg.message.conversation ||
      msg.message.extendedTextMessage?.text ||
      "";

    if (text.startsWith("🤖")) return;
    if (OWNER_NUMBER && from !== OWNER_NUMBER + "@s.whatsapp.net" && !msg.key.fromMe) return;

    if (text.toLowerCase().startsWith("video:")) {
      await sock.sendMessage(from, {
        text: "🤖 Paisi bhai! Video banano shuru kortesi: " + text.slice(6).trim(),
      });
    }
  });
}

startBot();
