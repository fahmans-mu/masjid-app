"use server";

import { revalidatePath } from "next/cache";
import { requireSuper } from "@/lib/auth";
import { getMosqueById } from "@/lib/queries";
import { formInt, formOptional, formString, type ActionState } from "@/lib/action-utils";
import {
  applyMayarSettings,
  checkMayarConnection,
  clearMayarSettings,
} from "@/lib/mayar-settings";

function revalidateMosque(slug: string) {
  revalidatePath("/superadmin/mayar");
  revalidatePath("/admin/pengaturan");
  revalidatePath(`/m/${slug}`, "layout");
}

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