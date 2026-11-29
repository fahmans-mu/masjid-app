import { randomBytes } from "crypto";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { mosques, platformSettings, type Mosque, type PlatformSettings } from "./schema";
import { getMayarBalance, MayarError } from "./mayar";
import { formatRupiah } from "./format";
import type { ActionState } from "./action-utils";

export function maskApiKey(key: string | null): string | null {
  if (!key) return null;
  const tail = key.length <= 4 ? key : key.slice(-4);
  return `••••${tail}`;
}

export function mayarWebhookUrl(
  appUrl: string,
  slug: string,
  token: string | null
): string | null {
  if (!token) return null;
  return `${appUrl}/api/mayar/webhook/${slug}?token=${token}`;
}

// Simpan API Key + status aktif. Key baru diverifikasi ke Mayar lebih dulu.
export async function applyMayarSettings(
  mosque: Mosque,
  newKey: string | null,
  enabled: boolean
): Promise<ActionState> {
  let apiKey = mosque.mayarApiKey;

  if (newKey) {
    if (newKey.length < 10) {
      return { error: "API Key Mayar terlalu pendek. Salin ulang dari dashboard Mayar." };
    }
    try {
      await getMayarBalance(newKey);
    } catch (e) {
      return { error: e instanceof Error ? e.message : "Gagal memverifikasi API Key Mayar." };
    }
    apiKey = newKey;
  }

  if (enabled && !apiKey) {
    return {
      error: "Masukkan API Key Mayar terlebih dahulu untuk mengaktifkan pembayaran online.",
    };
  }

  const webhookToken = mosque.mayarWebhookToken ?? randomBytes(24).toString("hex");

  db.update(mosques)
    .set({
      mayarApiKey: apiKey,
      mayarEnabled: enabled && Boolean(apiKey),
      mayarWebhookToken: webhookToken,
      mayarConnectedAt: newKey ? new Date() : mosque.mayarConnectedAt,
      updatedAt: new Date(),
    })
    .where(eq(mosques.id, mosque.id))
    .run();

  return {
    success: newKey
      ? "API Key Mayar terverifikasi dan tersimpan."
      : "Pengaturan Mayar tersimpan.",
  };
}

export async function checkMayarConnection(mosque: Mosque): Promise<ActionState> {
  if (!mosque.mayarApiKey) {
    return { error: "API Key Mayar belum diisi. Simpan API Key terlebih dahulu." };
  }

  try {
    const balance = await getMayarBalance(mosque.mayarApiKey);
    db.update(mosques)
      .set({ mayarConnectedAt: new Date() })
      .where(eq(mosques.id, mosque.id))
      .run();
    return {
      success: `Terhubung ke Mayar. Saldo tersedia: ${formatRupiah(
        balance?.balanceActive ?? balance?.balance ?? 0
      )}.`,
    };
  } catch (e) {
    if (e instanceof MayarError && (e.status === 401 || e.status === 403)) {
      return { error: e.message };
    }
    return { error: e instanceof Error ? e.message : "Gagal menghubungi Mayar." };
  }
}

export function clearMayarSettings(mosque: Mosque) {
  db.update(mosques)
    .set({
      mayarApiKey: null,
      mayarEnabled: false,
      mayarWebhookToken: null,
      mayarConnectedAt: null,
      updatedAt: new Date(),
    })
    .where(eq(mosques.id, mosque.id))
    .run();
}

// ---------- Akun Mayar platform (langganan / infaq aplikasi) ----------

export function mayarPlatformWebhookUrl(
  appUrl: string,
  token: string | null
): string | null {
  if (!token) return null;
  return `${appUrl}/api/mayar/platform/webhook?token=${token}`;
}

export async function applyPlatformMayarSettings(
  settings: PlatformSettings | null,
  newKey: string | null,
  enabled: boolean
): Promise<ActionState> {
  if (!settings) return { error: "Pengaturan platform belum tersedia." };
  let apiKey = settings.mayarApiKey;

  if (newKey) {
    if (newKey.length < 10) {
      return { error: "API Key Mayar terlalu pendek. Salin ulang dari dashboard Mayar." };
    }
    try {
      await getMayarBalance(newKey);
    } catch (e) {
      return { error: e instanceof Error ? e.message : "Gagal memverifikasi API Key Mayar." };
    }
    apiKey = newKey;
  }

  if (enabled && !apiKey) {
    return {
      error: "Masukkan API Key Mayar terlebih dahulu untuk mengaktifkan pembayaran langganan.",
    };
  }

  const webhookToken = settings.mayarWebhookToken ?? randomBytes(24).toString("hex");

  db.update(platformSettings)
    .set({
      mayarApiKey: apiKey,
      mayarEnabled: enabled && Boolean(apiKey),
      mayarWebhookToken: webhookToken,
      mayarConnectedAt: newKey ? new Date() : settings.mayarConnectedAt,
      updatedAt: new Date(),
    })
    .where(eq(platformSettings.id, 1))
    .run();

  return {
    success: newKey
      ? "API Key Mayar platform terverifikasi dan tersimpan."
      : "Pengaturan Mayar platform tersimpan.",
  };
}

export async function checkPlatformMayarConnection(
  settings: PlatformSettings | null
): Promise<ActionState> {
  if (!settings?.mayarApiKey) {
    return { error: "API Key Mayar platform belum diisi. Simpan API Key terlebih dahulu." };
  }

  try {
    const balance = await getMayarBalance(settings.mayarApiKey);
    db.update(platformSettings)
      .set({ mayarConnectedAt: new Date() })
      .where(eq(platformSettings.id, 1))
      .run();
    return {
      success: `Terhubung ke Mayar. Saldo tersedia: ${formatRupiah(
        balance?.balanceActive ?? balance?.balance ?? 0
      )}.`,
    };
  } catch (e) {
    if (e instanceof MayarError && (e.status === 401 || e.status === 403)) {
      return { error: e.message };
    }
    return { error: e instanceof Error ? e.message : "Gagal menghubungi Mayar." };
  }
}

export function clearPlatformMayarSettings() {
  db.update(platformSettings)
    .set({
      mayarApiKey: null,
      mayarEnabled: false,
      mayarWebhookToken: null,
      mayarConnectedAt: null,
      updatedAt: new Date(),
    })
    .where(eq(platformSettings.id, 1))
    .run();
}