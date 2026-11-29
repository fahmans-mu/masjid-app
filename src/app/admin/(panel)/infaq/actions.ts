"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { appInfaqPayments } from "@/lib/schema";
import { requireMosqueSession } from "@/lib/auth";
import { getMosqueById, getPlatformSettings } from "@/lib/queries";
import {
  formInt,
  formOptional,
  formString,
  isEmail,
  type ActionState,
} from "@/lib/action-utils";
import { getInfaqPackage, isInfaqMonths } from "@/lib/infaq";
import { createMayarPayment } from "@/lib/mayar";
import { getAppBaseUrl } from "@/lib/app-url";

// Buat tagihan Mayar (akun platform) untuk perpanjangan masa aktif masjid.
export async function createInfaqMayarPaymentAction(
  _prev: ActionState,
  fd: FormData
): Promise<ActionState> {
  const session = await requireMosqueSession();
  const mosque = getMosqueById(session.mosqueId);
  if (!mosque) return { error: "Masjid tidak ditemukan." };
  if (mosque.isDemo) return { error: "Masjid demo tidak memerlukan infaq aplikasi." };
  if (!mosque.isActive) {
    return { error: "Masjid ini sedang nonaktif. Hubungi tim MasjidAmanah." };
  }

  const platform = getPlatformSettings();
  if (!platform?.mayarEnabled || !platform.mayarApiKey) {
    return {
      error:
        "Pembayaran online belum tersedia. Silakan gunakan konfirmasi transfer manual di bawah.",
    };
  }

  const months = formInt(fd, "months");
  if (!isInfaqMonths(months)) return { error: "Pilihan durasi tidak valid." };

  const payerName = formString(fd, "payerName").slice(0, 100);
  if (!payerName) return { error: "Nama pembayar wajib diisi." };

  const rawPhone = formString(fd, "phone").replace(/[^\d+]/g, "");
  if (rawPhone.replace(/\D/g, "").length < 9) {
    return { error: "Nomor WhatsApp tidak valid. Gunakan format 08xxxxxxxxxx." };
  }
  const payerPhone = rawPhone.slice(0, 30);

  const email = formOptional(fd, "email")?.slice(0, 120) ?? null;
  if (email && !isEmail(email)) {
    return { error: "Format email tidak valid." };
  }

  const pkg = getInfaqPackage(platform.monthlyAmount, months);
  const base = await getAppBaseUrl();

  let invoice;
  try {
    invoice = await createMayarPayment(platform.mayarApiKey, {
      name: payerName,
      email,
      mobile: payerPhone,
      amount: pkg.price,
      description: `Infaq Aplikasi ${months} bulan — ${mosque.name}`,
      redirectUrl: `${base}/admin/infaq?bayar=selesai`,
      expiredAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      extraData: { mosqueId: mosque.id, months },
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Gagal membuat tagihan Mayar." };
  }

  if (!invoice?.id || !invoice.link) {
    return { error: "Mayar tidak mengembalikan link pembayaran. Coba lagi." };
  }

  db.insert(appInfaqPayments)
    .values({
      mosqueId: mosque.id,
      invoiceId: invoice.id,
      transactionId: invoice.transactionId ?? null,
      link: invoice.link,
      months,
      monthlyAmount: pkg.monthlyRate,
      amount: pkg.price,
      payerName,
      payerEmail: email,
      payerPhone,
      status: "pending",
    })
    .run();

  redirect(invoice.link);
}