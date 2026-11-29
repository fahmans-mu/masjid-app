"use server";

import { revalidatePath } from "next/cache";
import { requireSuper } from "@/lib/auth";
import { getMosqueById, getPlatformSettings } from "@/lib/queries";
import { formInt, formOptional, formString, type ActionState } from "@/lib/action-utils";
import {
  applyMayarSettings,
  applyPlatformMayarSettings,
  checkMayarConnection,
  checkPlatformMayarConnection,
  clearMayarSettings,
  clearPlatformMayarSettings,
} from "@/lib/mayar-settings";

function revalidateMosque(slug: string) {
  revalidatePath("/superadmin/mayar");
  revalidatePath("/admin/pengaturan");
  revalidatePath(`/m/${slug}`, "layout");
}

// ---------- Akun Mayar platform (langganan / infaq aplikasi) ----------

function revalidatePlatform() {
  revalidatePath("/superadmin/mayar");
  revalidatePath("/superadmin/infaq");
  revalidatePath("/admin/infaq");
  revalidatePath("/infaq");
}

export async function savePlatformMayarAction(
  _prev: ActionState,
  fd: FormData
): Promise<ActionState> {
  await requireSuper();
  const result = await applyPlatformMayarSettings(
    getPlatformSettings(),
    formOptional(fd, "mayarApiKey")?.trim() ?? null,
    fd.get("mayarEnabled") === "on"
  );
  if (result?.success) revalidatePlatform();
  return result;
}

export async function testPlatformMayarAction(): Promise<ActionState> {
  await requireSuper();
  const result = await checkPlatformMayarConnection(getPlatformSettings());
  if (result?.success) revalidatePlatform();
  return result;
}

export async function disconnectPlatformMayarAction(fd: FormData) {
  await requireSuper();
  if (formString(fd, "confirm") !== "1") return;
  clearPlatformMayarSettings();
  revalidatePlatform();
}

// ---------- Akun Mayar per masjid (donasi campaign) ----------

export async function saveMosqueMayarAction(
  _prev: ActionState,
  fd: FormData
): Promise<ActionState> {
  await requireSuper();
  const mosqueId = formInt(fd, "mosqueId");
  if (!mosqueId) return { error: "Masjid tidak valid." };
  const mosque = getMosqueById(mosqueId);
  if (!mosque) return { error: "Masjid tidak ditemukan." };

  const result = await applyMayarSettings(
    mosque,
    formOptional(fd, "mayarApiKey")?.trim() ?? null,
    fd.get("mayarEnabled") === "on"
  );
  if (result?.success) revalidateMosque(mosque.slug);
  return result;
}

export async function testMosqueMayarAction(
  _prev: ActionState,
  fd: FormData
): Promise<ActionState> {
  await requireSuper();
  const mosqueId = formInt(fd, "mosqueId");
  if (!mosqueId) return { error: "Masjid tidak valid." };
  const mosque = getMosqueById(mosqueId);
  if (!mosque) return { error: "Masjid tidak ditemukan." };

  const result = await checkMayarConnection(mosque);
  if (result?.success) revalidatePath("/superadmin/mayar");
  return result;
}

export async function disconnectMosqueMayarAction(fd: FormData) {
  await requireSuper();
  if (formString(fd, "confirm") !== "1") return;
  const mosqueId = formInt(fd, "mosqueId");
  if (!mosqueId) return;
  const mosque = getMosqueById(mosqueId);
  if (!mosque) return;

  clearMayarSettings(mosque);
  revalidateMosque(mosque.slug);
}