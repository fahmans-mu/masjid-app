"use client";

import { useState } from "react";
import { ActionForm } from "./ActionForm";
import { SubmitButton } from "./SubmitButton";
import { createInfaqMayarPaymentAction } from "@/app/admin/(panel)/infaq/actions";
import { formatRupiah } from "@/lib/format";
import {
  getInfaqPackage,
  listInfaqPackages,
  type InfaqMonths,
} from "@/lib/infaq";

const fieldCls =
  "w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

export function InfaqMayarPayForm({ monthlyAmount }: { monthlyAmount: number }) {
  const [months, setMonths] = useState<InfaqMonths>(1);
  const selected = getInfaqPackage(monthlyAmount, months);

  return (
    <ActionForm action={createInfaqMayarPaymentAction} className="space-y-4">
      <div>
        <span className="mb-1.5 block text-sm font-medium text-slate-700">
          Durasi perpanjangan
        </span>
        <div className="grid gap-2 sm:grid-cols-3">
          {listInfaqPackages(monthlyAmount).map((pkg) => (
            <label
              key={pkg.months}
              className={`cursor-pointer rounded-xl border-2 p-3 transition ${
                months === pkg.months
                  ? "border-emerald-500 bg-emerald-50"
                  : "border-slate-200 bg-white hover:border-emerald-300"
              }`}
            >
              <span className="flex items-center gap-2">
                <input
                  type="radio"
                  name="months"
                  value={pkg.months}
                  checked={months === pkg.months}
                  onChange={() => setMonths(pkg.months)}
                  className="h-4 w-4 accent-emerald-600"
                />
                <span>
                  <span className="block text-sm font-semibold text-slate-900">
                    {pkg.months} bulan
                  </span>
                  <span className="block text-xs text-slate-500">
                    {formatRupiah(pkg.price)}
                  </span>
                </span>
              </span>
            </label>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="ip-name" className="mb-1.5 block text-sm font-medium text-slate-700">
            Nama pembayar <span className="text-red-500">*</span>
          </label>
          <input
            id="ip-name"
            name="payerName"
            type="text"
            required
            maxLength={100}
            placeholder="cth: Bendahara Masjid Al-Ikhlas"
            className={fieldCls}
          />
        </div>
        <div>
          <label htmlFor="ip-phone" className="mb-1.5 block text-sm font-medium text-slate-700">
            WhatsApp <span className="text-red-500">*</span>
          </label>
          <input
            id="ip-phone"
            name="phone"
            type="tel"
            required
            inputMode="tel"
            placeholder="08xxxxxxxxxx"
            className={fieldCls}
          />
        </div>
      </div>

      <div>
        <label htmlFor="ip-email" className="mb-1.5 block text-sm font-medium text-slate-700">
          Email <span className="font-normal text-slate-400">(opsional)</span>
        </label>
        <input
          id="ip-email"
          name="email"
          type="email"
          placeholder="bukti pembayaran dikirim ke email ini"
          className={fieldCls}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50 px-4 py-3">
        <p className="text-sm text-emerald-800">
          Total bayar{" "}
          <span className="text-base font-bold">{formatRupiah(selected.price)}</span>{" "}
          untuk {months} bulan
        </p>
        <SubmitButton pendingText="Membuat tagihan...">
          Bayar Online (QRIS / VA)
        </SubmitButton>
      </div>
    </ActionForm>
  );
}