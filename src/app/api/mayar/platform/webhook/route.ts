import { timingSafeEqual } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { appInfaqPayments, appInfaqs, mosques } from "@/lib/schema";
import { getPlatformSettings } from "@/lib/queries";
import { getMayarPayment, isPaidStatus } from "@/lib/mayar";
import { addCalendarMonths } from "@/lib/format";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function tokenMatches(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

type WebhookPayload = {
  event?: string;
  data?: {
    id?: string;
    transactionId?: string;
    productId?: string;
    status?: unknown;
    amount?: number;
  };
};

// Webhook akun Mayar platform: pembayaran infaq aplikasi / perpanjangan masa aktif.
export async function POST(req: NextRequest) {
  const platform = getPlatformSettings();
  if (!platform) {
    return NextResponse.json({ ok: false, error: "unconfigured" }, { status: 503 });
  }

  const token = req.nextUrl.searchParams.get("token") ?? "";
  if (!platform.mayarWebhookToken || !tokenMatches(token, platform.mayarWebhookToken)) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const payload = (await req.json().catch(() => null)) as WebhookPayload | null;
  if (!payload || payload.event !== "payment.received") {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const data = payload.data ?? {};
  if (!isPaidStatus(data.status)) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const transactionId =
    typeof data.transactionId === "string" ? data.transactionId : null;
  const invoiceId =
    typeof data.productId === "string"
      ? data.productId
      : typeof data.id === "string"
        ? data.id
        : null;

  let payment = transactionId
    ? db
        .select()
        .from(appInfaqPayments)
        .where(eq(appInfaqPayments.transactionId, transactionId))
        .get()
    : undefined;

  if (!payment && invoiceId) {
    payment = db
      .select()
      .from(appInfaqPayments)
      .where(eq(appInfaqPayments.invoiceId, invoiceId))
      .get();
  }

  if (!payment) {
    return NextResponse.json({ ok: true, ignored: true });
  }
  if (payment.status === "paid") {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  // Mayar tidak menandatangani webhook: verifikasi ulang ke API sebelum
  // memperpanjang masa aktif, agar request palsu tidak bisa mengklaim bayar.
  if (platform.mayarApiKey) {
    try {
      const detail = await getMayarPayment(platform.mayarApiKey, payment.invoiceId);
      if (!isPaidStatus(detail?.status)) {
        return NextResponse.json({ ok: true, ignored: true });
      }
    } catch {
      // Biarkan Mayar mencoba lagi nanti.
      return NextResponse.json({ ok: false, error: "verify-failed" }, { status: 502 });
    }
  }

  const now = new Date();

  const applied = db.transaction((tx) => {
    const updated = tx
      .update(appInfaqPayments)
      .set({
        status: "paid",
        paidAt: now,
        transactionId: transactionId ?? payment!.transactionId,
      })
      .where(
        and(eq(appInfaqPayments.id, payment!.id), eq(appInfaqPayments.status, "pending"))
      )
      .run();
    if (updated.changes === 0) return false;

    const mosque = tx
      .select()
      .from(mosques)
      .where(eq(mosques.id, payment!.mosqueId))
      .get();
    if (!mosque) return false;

    // Sama seperti verifikasi manual: perpanjang dari sisa masa aktif berjalan.
    const base =
      mosque.activeUntil && mosque.activeUntil.getTime() > now.getTime()
        ? mosque.activeUntil
        : now;
    const periodEnd = addCalendarMonths(base, payment!.months);

    const inserted = tx
      .insert(appInfaqs)
      .values({
        mosqueId: mosque.id,
        months: payment!.months,
        monthlyAmount: payment!.monthlyAmount,
        amount: payment!.amount,
        senderName: payment!.payerName,
        method: "online",
        note: `Pembayaran online Mayar · ${payment!.invoiceId}`,
        status: "verified",
        verifiedBy: "Mayar (otomatis)",
        verifiedAt: now,
        periodStart: base,
        periodEnd,
      })
      .run();

    // activeUntil null = tanpa batas; tetap catat infaq tanpa menurunkan status.
    if (mosque.activeUntil !== null) {
      tx.update(mosques)
        .set({ activeUntil: periodEnd, updatedAt: now })
        .where(eq(mosques.id, mosque.id))
        .run();
    }

    tx.update(appInfaqPayments)
      .set({ appInfaqId: Number(inserted.lastInsertRowid) })
      .where(eq(appInfaqPayments.id, payment!.id))
      .run();

    return { slug: mosque.slug };
  });

  if (applied) {
    revalidatePath("/superadmin", "layout");
    revalidatePath("/superadmin/infaq");
    revalidatePath("/admin/infaq");
    revalidatePath(`/m/${applied.slug}`, "layout");
  }

  return NextResponse.json({ ok: true, applied: Boolean(applied) });
}