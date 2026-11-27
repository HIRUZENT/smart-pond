import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import net from "node:net";
import tls from "node:tls";

function encryptionKey() {
  const secret = process.env.DEVICE_TOKEN_ENCRYPTION_KEY;
  if (!secret || secret.length < 32) {
    throw new Error(
      "DEVICE_TOKEN_ENCRYPTION_KEY wajib diatur dan minimal 32 karakter."
    );
  }
  return createHash("sha256").update(secret).digest();
}

export function encryptDeviceToken(token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(token, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

function decryptDeviceToken(payload: string) {
  const [ivText, tagText, encryptedText] = payload.split(":");
  if (!ivText || !tagText || !encryptedText) {
    throw new Error("Format token perangkat tidak valid.");
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    encryptionKey(),
    Buffer.from(ivText, "base64")
  );
  decipher.setAuthTag(Buffer.from(tagText, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(encryptedText, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

function encodeRemainingLength(length: number) {
  const bytes: number[] = [];
  do {
    let digit = length % 128;
    length = Math.floor(length / 128);
    if (length > 0) digit |= 0x80;
    bytes.push(digit);
  } while (length > 0);
  return Buffer.from(bytes);
}

function mqttString(value: string) {
  const content = Buffer.from(value, "utf8");
  const length = Buffer.alloc(2);
  length.writeUInt16BE(content.length, 0);
  return Buffer.concat([length, content]);
}

function buildConnectPacket(clientId: string, username: string, password: string) {
  const variableHeader = Buffer.concat([
    mqttString("MQTT"),
    Buffer.from([4, 0xc2, 0, 15]), // MQTT 3.1.1, username+password, clean session, keepalive 15s
  ]);
  const payload = Buffer.concat([
    mqttString(clientId.slice(0, 60)),
    mqttString(username),
    mqttString(password),
  ]);
  const remaining = Buffer.concat([variableHeader, payload]);
  return Buffer.concat([
    Buffer.from([0x10]),
    encodeRemainingLength(remaining.length),
    remaining,
  ]);
}

export async function testMqttConnection(args: {
  endpoint: string;
  clientId: string;
  username: string;
  token: string;
}) {
  let normalized = args.endpoint.trim();
  if (!normalized.includes("://")) {
    normalized = normalized.endsWith(":8883")
      ? `mqtts://${normalized}`
      : `mqtt://${normalized}`;
  }

  let url: URL;
  try {
    url = new URL(normalized);
  } catch {
    throw new Error("Endpoint MQTT tidak valid. Gunakan host:port atau mqtt(s)://host:port.");
  }

  const secure = url.protocol === "mqtts:" || url.protocol === "ssl:";
  if (!secure && url.protocol !== "mqtt:") {
    throw new Error("Skema endpoint harus mqtt:// atau mqtts://.");
  }

  const port = Number(url.port || (secure ? 8883 : 1883));
  if (!url.hostname || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Host atau port MQTT tidak valid.");
  }

  const packet = buildConnectPacket(
    args.clientId,
    args.username,
    args.token
  );

  return new Promise<{ success: true; message: string }>((resolve, reject) => {
    let settled = false;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      if (error) reject(error);
    };

    const socket = secure
      ? tls.connect({ host: url.hostname, port, servername: url.hostname })
      : net.connect({ host: url.hostname, port });

    const timer = setTimeout(() => {
      finish(new Error("Waktu koneksi habis (5 detik). Periksa endpoint, port, TLS, dan broker MQTT."));
    }, 5000);

    if (secure) {
      (socket as tls.TLSSocket).once("secureConnect", () => socket.write(packet));
    } else {
      (socket as net.Socket).once("connect", () => socket.write(packet));
    }
    socket.on("data", (data) => {
      if (data.length < 4 || data[0] !== 0x20) {
        clearTimeout(timer);
        finish(new Error("Broker merespons, tetapi paket MQTT CONNACK tidak valid."));
        return;
      }
      clearTimeout(timer);
      const returnCode = data[3];
      if (returnCode === 0) {
        finish();
        resolve({ success: true, message: "Koneksi MQTT berhasil (CONNACK 0)." });
      } else {
        const messages: Record<number, string> = {
          1: "Versi protokol MQTT ditolak broker.",
          2: "Client ID ditolak broker.",
          3: "Broker sedang tidak tersedia.",
          4: "Username atau Token ID tidak valid.",
          5: "Akses ditolak broker. Periksa hak akses perangkat.",
        };
        finish(new Error(messages[returnCode] ?? `Broker menolak koneksi (kode ${returnCode}).`));
      }
    });
    socket.once("error", (error) => {
      clearTimeout(timer);
      finish(new Error(`Koneksi MQTT gagal: ${error.message}`));
    });
    socket.once("close", () => {
      clearTimeout(timer);
      finish(new Error("Broker menutup koneksi sebelum mengirim CONNACK."));
    });
  });
}

export function revealDeviceToken(ciphertext: string) {
  return decryptDeviceToken(ciphertext);
}
