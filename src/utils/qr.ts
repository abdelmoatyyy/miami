import crypto from "crypto";
import QRCode from "qrcode";
import { config } from "../config/index.js";

export interface QRPayload {
  tid: string; // ticket ID
  eid: string; // event ID
  ts: number; // timestamp
}

export const generateQRPayload = (
  ticketId: string,
  eventId: string
): string => {
  const payload: QRPayload = {
    tid: ticketId,
    eid: eventId,
    ts: Date.now(),
  };

  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", config.qr.signSecret)
    .update(data)
    .digest("base64url");

  return `${data}.${signature}`;
};

export const verifyQRPayload = (qrPayload: string): QRPayload | null => {
  try {
    const [data, signature] = qrPayload.split(".");

    if (!data || !signature) {
      return null;
    }

    // Verify signature
    const expectedSignature = crypto
      .createHmac("sha256", config.qr.signSecret)
      .update(data)
      .digest("base64url");

    if (signature !== expectedSignature) {
      return null;
    }

    // Decode payload
    const payload: QRPayload = JSON.parse(
      Buffer.from(data, "base64url").toString()
    );

    // Validate payload structure
    if (!payload.tid || !payload.eid || !payload.ts) {
      return null;
    }

    return payload;
  } catch (error) {
    return null;
  }
};

export const generateQRCode = async (payload: string): Promise<string> => {
  try {
    const dataUrl = await QRCode.toDataURL(payload, {
      width: 256,
      margin: 2,
      color: {
        dark: "#000000",
        light: "#FFFFFF",
      },
    });
    return dataUrl;
  } catch (error) {
    throw new Error("Failed to generate QR code");
  }
};
