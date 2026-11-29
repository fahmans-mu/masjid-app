import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown, ExternalLink, Search, Wallet } from "lucide-react";
import { ActionForm } from "@/components/ActionForm";
import { Badge } from "@/components/Badge";
import { CopyButton } from "@/components/CopyButton";
import { DeleteButton } from "@/components/DeleteButton";
import { SubmitButton } from "@/components/SubmitButton";
import { getAppBaseUrl } from "@/lib/app-url";
import { formatDateTimeID } from "@/lib/format";
import { getPlatformSettings, listMosquesForAdmin } from "@/lib/queries";
import {
  maskApiKey,
  mayarPlatformWebhookUrl,
  mayarWebhookUrl,
} from "@/lib/mayar-settings";
import {
  disconnectMosqueMayarAction,
  disconnectPlatformMayarAction,
  saveMosqueMayarAction,
  savePlatformMayarAction,
  testMosqueMayarAction,
  testPlatformMayarAction,
} from "./actions";

export const metadata: Metadata = { title: "Pembayaran Online (Mayar)" };

const inputCls =
  "w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
const labelCls = "mb-1.5 block text-sm font-medium text-slate-700";

function statusOf(m: { mayarEnabled: boolean; mayarApiKey: string | null }) {
  if (m.mayarEnabled && m.mayarApiKey) return { kind: "aktif", label: "Aktif" };
  if (m.mayarApiKey) return { kind: "pending", label: "Tersimpan, belum aktif" };
  return { kind: "selesai", label: "Belum terhubung" };
}

export default async function SuperadminMayarPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const q = sp.q?.trim() || undefined;
  const mosques = listMosquesForAdmin(q);
  const platform = getPlatformSettings();
  const appUrl = await getAppBaseUrl();
  const connected = mosques.filter((m) => m.mayarEnabled && m.mayarApiKey).length;

  const platformOn = Boolean(platform?.mayarEnabled && platform.mayarApiKey);
  const platformMasked = maskApiKey(platform?.mayarApiKey ?? null);
  const platformWebhook = mayarPlatformWebhookUrl(
    appUrl,
    platform?.mayarWebhookToken ?? null
  );

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-900">Pembayaran Online (Mayar)</h1>
        <p className="mt-1 text-sm text-slate-500">
          Satu akun Mayar milik platform untuk pembayaran infaq aplikasi
          (langganan), plus akun Mayar per masjid untuk donasi campaign.
        </p>
      </div>

      {/* Akun Mayar platform */}
      <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-bold text-slate-900">
              <Wallet className="h-5 w-5 text-emerald-600" />
              Mayar Platform — Infaq Aplikasi
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Dipakai pengurus untuk membayar langganan masjid-app lewat QRIS/VA di
              menu <span className="font-semibold">Infaq Aplikasi</span>. Setelah
              pembayaran terkonfirmasi, masa aktif masjid otomatis diperpanjang.
            </p>
          </div>
          <Badge kind={platformOn ? "aktif" : "selesai"}>
            {platformOn ? "Aktif" : "Belum aktif"}
          </Badge>
        </div>

        <ActionForm action={savePlatformMayarAction} className="mt-5 space-y-4">
          <div>
            <label htmlFor="pm-key" className={labelCls}>
              API Key Mayar platform
            </label>
            <input
              id="pm-key"
              name="mayarApiKey"
              type="password"
              autoComplete="off"
              placeholder={
                platform?.mayarApiKey
                  ? "Kosongkan bila tidak ingin mengganti API Key"
                  : "Tempel API Key dari web.mayar.id/api-keys"
              }
              className={inputCls}
            />
            <p className="mt-2 text-xs text-slate-400">
              {platformMasked ? (
                <>
                  Tersimpan: <span className="font-mono">{platformMasked}</span> —{" "}
                </>
              ) : null}
              Buat API Key dengan akses{" "}
              <span className="font-semibold">Read &amp; Write</span> di dashboard
              Mayar. Key diverifikasi sebelum disimpan dan tidak ditampilkan utuh
              lagi.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex cursor-pointer items-start gap-3 rounded-xl border border-slate-300 px-4 py-3">
              <input
                type="checkbox"
                name="mayarEnabled"
                defaultChecked={platform?.mayarEnabled ?? false}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span className="text-sm">
                <span className="font-medium text-slate-700">
                  Aktifkan pembayaran langganan online
                </span>
                <span className="mt-0.5 block text-xs text-slate-400">
                  Tombol bayar online muncul di menu Infaq Aplikasi pengurus.
                </span>
              </span>
            </label>
            <SubmitButton pendingText="Memverifikasi...">
              Simpan &amp; Hubungkan
            </SubmitButton>
          </div>
        </ActionForm>

        {platformWebhook && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              URL Webhook Platform
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <code className="break-all rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700">
                {platformWebhook}
              </code>
              <CopyButton text={platformWebhook} />
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Daftarkan URL ini di dashboard Mayar platform → Integrasi → Webhook,
              lalu klik <span className="font-semibold">Test URL</span>. Token di
              URL bersifat rahasia.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <ActionForm action={testPlatformMayarAction}>
                <SubmitButton variant="secondary" pendingText="Menguji koneksi...">
                  Tes Koneksi Mayar
                </SubmitButton>
              </ActionForm>
              <DeleteButton
                action={disconnectPlatformMayarAction}
                fields={{ confirm: 1 }}
                label="Putuskan Koneksi"
                confirmText="Putuskan koneksi Mayar platform? API Key dan URL webhook akan dihapus, sehingga pembayaran langganan online berhenti."
              />
              {platform?.mayarConnectedAt && (
                <span className="text-xs text-slate-400">
                  Terakhir terhubung {formatDateTimeID(platform.mayarConnectedAt)}
                </span>
              )}
            </div>
          </div>
        )}
      </section>

      <div className="mb-5">
        <h2 className="font-bold text-slate-900">Akun Mayar per Masjid</h2>
        <p className="mt-1 text-sm text-slate-500">
          Untuk donasi campaign masing-masing masjid. Pengurus juga bisa mengubah
          pengaturan ini sendiri dari panel mereka.
        </p>
        <p className="mt-2 text-xs font-medium text-slate-500">
          {connected} dari {mosques.length} masjid aktif menerima donasi online.
        </p>
      </div>

      <form
        method="get"
        className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4"
      >
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            name="q"
            defaultValue={q ?? ""}
            placeholder="Cari nama masjid..."
            className={`${inputCls} pl-9`}
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Cari
        </button>
        {q && (
          <Link href="/superadmin/mayar" className="text-sm font-medium text-slate-500 hover:text-slate-700">
            Reset
          </Link>
        )}
      </form>

      {mosques.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <p className="font-semibold text-slate-700">
            {q ? `Tidak ada masjid dengan nama "${q}"` : "Belum ada masjid terdaftar"}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {mosques.map((m) => {
            const st = statusOf(m);
            const webhookUrl = mayarWebhookUrl(appUrl, m.slug, m.mayarWebhookToken);
            const masked = maskApiKey(m.mayarApiKey);

            return (
              <details
                key={m.id}
                className="group rounded-2xl border border-slate-200 bg-white"
              >
                <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 p-5 [&::-webkit-details-marker]:hidden">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-slate-900">{m.name}</p>
                      {m.isDemo && <Badge kind="campaign">Demo</Badge>}
                      <Badge kind={st.kind}>{st.label}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-slate-500">
                      <Link
                        href={`/m/${m.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:text-indigo-700"
                      >
                        /m/{m.slug} <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                      {masked && <span className="ml-2 font-mono text-xs text-slate-400">{masked}</span>}
                    </p>
                  </div>
                  <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition group-open:rotate-180" />
                </summary>

                <div className="border-t border-slate-100 px-5 pb-5 pt-4">
                  <ActionForm action={saveMosqueMayarAction} className="space-y-4">
                    <input type="hidden" name="mosqueId" value={m.id} />
                    <div>
                      <label htmlFor={`my-key-${m.id}`} className={labelCls}>
                        API Key Mayar
                      </label>
                      <input
                        id={`my-key-${m.id}`}
                        name="mayarApiKey"
                        type="password"
                        autoComplete="off"
                        placeholder={
                          m.mayarApiKey
                            ? "Kosongkan bila tidak ingin mengganti API Key"
                            : "Tempel API Key dari web.mayar.id/api-keys"
                        }
                        className={inputCls}
                      />
                      <p className="mt-2 text-xs text-slate-400">
                        Buat API Key dengan akses <span className="font-semibold">Read &amp; Write</span>{" "}
                        di dashboard Mayar. Key diverifikasi sebelum disimpan dan tidak
                        ditampilkan utuh lagi.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="inline-flex cursor-pointer items-start gap-3 rounded-xl border border-slate-300 px-4 py-3">
                        <input
                          type="checkbox"
                          name="mayarEnabled"
                          defaultChecked={m.mayarEnabled}
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="text-sm">
                          <span className="font-medium text-slate-700">
                            Aktifkan donasi online
                          </span>
                          <span className="mt-0.5 block text-xs text-slate-400">
                            Tombol bayar tampil di halaman campaign masjid ini.
                          </span>
                        </span>
                      </label>
                      <SubmitButton pendingText="Memverifikasi...">
                        Simpan &amp; Hubungkan
                      </SubmitButton>
                    </div>
                  </ActionForm>

                  {webhookUrl && (
                    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        URL Webhook
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <code className="break-all rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700">
                          {webhookUrl}
                        </code>
                        <CopyButton text={webhookUrl} />
                      </div>
                      <p className="mt-2 text-xs text-slate-500">
                        Daftarkan URL ini di dashboard Mayar → Integrasi → Webhook, lalu
                        klik <span className="font-semibold">Test URL</span>. Token di URL
                        bersifat rahasia — jangan dibagikan.
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <ActionForm action={testMosqueMayarAction}>
                          <input type="hidden" name="mosqueId" value={m.id} />
                          <SubmitButton variant="secondary" pendingText="Menguji koneksi...">
                            Tes Koneksi Mayar
                          </SubmitButton>
                        </ActionForm>
                        <DeleteButton
                          action={disconnectMosqueMayarAction}
                          fields={{ mosqueId: m.id, confirm: 1 }}
                          label="Putuskan Koneksi"
                          confirmText={`Putuskan koneksi Mayar untuk "${m.name}"? API Key dan URL webhook akan dihapus.`}
                        />
                        {m.mayarConnectedAt && (
                          <span className="text-xs text-slate-400">
                            Terakhir terhubung {formatDateTimeID(m.mayarConnectedAt)}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </details>
            );
          })}
        </div>
      )}
    </div>
  );
}