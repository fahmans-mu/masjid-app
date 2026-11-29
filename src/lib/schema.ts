import { sql } from "drizzle-orm";
import {
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

// ---------- Platform ----------

// Pengaturan platform MasjidAmanah (selalu 1 baris, id = 1)
export const platformSettings = sqliteTable("platform_settings", {
  id: integer("id").primaryKey(),
  monthlyAmount: integer("monthly_amount").notNull().default(50000),
  trialDays: integer("trial_days").notNull().default(30),
  bankName: text("bank_name"),
  bankAccount: text("bank_account"),
  bankHolder: text("bank_holder"),
  contactPhone: text("contact_phone"),
  contactEmail: text("contact_email"),
  infaqNote: text("infaq_note"),
  // Akun Mayar milik platform, dipakai untuk pembayaran infaq aplikasi (langganan)
  mayarApiKey: text("mayar_api_key"),
  mayarEnabled: integer("mayar_enabled", { mode: "boolean" }).notNull().default(sql`0`),
  mayarWebhookToken: text("mayar_webhook_token"),
  mayarConnectedAt: integer("mayar_connected_at", { mode: "timestamp" }),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

// Profil masjid (multi-tenant)
export const mosques = sqliteTable("mosques", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  tagline: text("tagline"),
  address: text("address"),
  phone: text("phone"),
  email: text("email"),
  logoUrl: text("logo_url"),
  qrisUrl: text("qris_url"),
  bankName: text("bank_name"),
  bankAccount: text("bank_account"),
  bankHolder: text("bank_holder"),
  donationNote: text("donation_note"),
  showDonorNames: integer("show_donor_names", { mode: "boolean" }).notNull().default(true),
  // Jadwal sholat: null = belum diatur (widget tidak tampil)
  latitude: real("latitude"),
  longitude: real("longitude"),
  timezone: text("timezone").notNull().default("Asia/Jakarta"),
  prayerMethod: text("prayer_method", { enum: ["kemenag", "mwl"] })
    .notNull()
    .default("kemenag"),
  prayerOffsets: text("prayer_offsets"), // JSON menit per waktu: {fajr,dhuhr,asr,maghrib,isha}
  // Pembayaran online via Mayar (per masjid). API key disimpan di server.
  mayarApiKey: text("mayar_api_key"),
  mayarEnabled: integer("mayar_enabled", { mode: "boolean" }).notNull().default(sql`0`),
  mayarWebhookToken: text("mayar_webhook_token"),
  mayarConnectedAt: integer("mayar_connected_at", { mode: "timestamp" }),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  isDemo: integer("is_demo", { mode: "boolean" }).notNull().default(false),
  // Masa aktif (infaq aplikasi). null = tanpa batas (masjid pertama / demo)
  activeUntil: integer("active_until", { mode: "timestamp" }),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

// Infaq aplikasi: masjid mendukung aplikasi, memperpanjang masa aktif
export const appInfaqs = sqliteTable(
  "app_infaqs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mosqueId: integer("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    months: integer("months").notNull(), // 1, 6, atau 12
    monthlyAmount: integer("monthly_amount").notNull(), // snapshot nominal saat itu
    amount: integer("amount").notNull(), // total transfer
    senderName: text("sender_name"),
    method: text("method", { enum: ["transfer", "qris", "cash", "other", "online"] })
      .notNull()
      .default("transfer"),
    note: text("note"),
    proofUrl: text("proof_url"),
    status: text("status", { enum: ["pending", "verified", "rejected"] })
      .notNull()
      .default("pending"),
    periodStart: integer("period_start", { mode: "timestamp" }),
    periodEnd: integer("period_end", { mode: "timestamp" }),
    verifiedBy: text("verified_by"),
    verifiedAt: integer("verified_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  },
  (t) => [index("app_infaqs_mosque_idx").on(t.mosqueId)]
);

// Tagihan Mayar untuk infaq aplikasi / langganan (akun Mayar platform)
export const appInfaqPayments = sqliteTable(
  "app_infaq_payments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mosqueId: integer("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    invoiceId: text("invoice_id").notNull().unique(),
    transactionId: text("transaction_id"),
    link: text("link").notNull(),
    months: integer("months").notNull(),
    monthlyAmount: integer("monthly_amount").notNull(),
    amount: integer("amount").notNull(),
    payerName: text("payer_name"),
    payerEmail: text("payer_email"),
    payerPhone: text("payer_phone"),
    status: text("status", { enum: ["pending", "paid", "expired"] })
      .notNull()
      .default("pending"),
    appInfaqId: integer("app_infaq_id").references(() => appInfaqs.id, {
      onDelete: "set null",
    }),
    paidAt: integer("paid_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  },
  (t) => [
    index("app_infaq_payments_mosque_idx").on(t.mosqueId),
    index("app_infaq_payments_tx_idx").on(t.transactionId),
  ]
);

// ---------- Akun pengguna ----------

// Akun pengurus / bendahara (per masjid) + super-admin platform (mosqueId boleh null)
export const users = sqliteTable(
  "users",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mosqueId: integer("mosque_id").references(() => mosques.id, {
      onDelete: "cascade",
    }),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: ["super", "pengurus"] }).notNull().default("pengurus"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  },
  (t) => [index("users_mosque_idx").on(t.mosqueId)]
);

// ---------- Keuangan masjid (per masjid) ----------

// Program donasi: campaign (dengan target & tenggat) atau rutin (bulanan)
export const programs = sqliteTable(
  "programs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mosqueId: integer("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    type: text("type", { enum: ["campaign", "rutin"] }).notNull(),
    title: text("title").notNull(),
    description: text("description"),
    imageUrl: text("image_url"),
    targetAmount: integer("target_amount"),
    monthlyTarget: integer("monthly_target"),
    startDate: text("start_date"),
    endDate: text("end_date"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  },
  (t) => [uniqueIndex("programs_mosque_slug_idx").on(t.mosqueId, t.slug)]
);

// Kategori pemasukan (infaq, zakat, ...) dan pengeluaran (operasional, ...)
export const categories = sqliteTable(
  "categories",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mosqueId: integer("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    kind: text("kind", { enum: ["income", "expense"] }).notNull(),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  },
  (t) => [index("categories_mosque_idx").on(t.mosqueId)]
);

// Donasi / pemasukan (dari program atau kategori umum seperti infaq Jumat)
export const donations = sqliteTable(
  "donations",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mosqueId: integer("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    programId: integer("program_id").references(() => programs.id, { onDelete: "set null" }),
    categoryId: integer("category_id").references(() => categories.id, { onDelete: "set null" }),
    donorName: text("donor_name").notNull().default("Hamba Allah"),
    donorPhone: text("donor_phone"),
    amount: integer("amount").notNull(),
    method: text("method", { enum: ["transfer", "qris", "cash", "other", "online"] }).notNull().default("transfer"),
    donatedAt: text("donated_at").notNull(), // YYYY-MM-DD
    note: text("note"),
    proofUrl: text("proof_url"),
    status: text("status", { enum: ["pending", "verified", "rejected"] }).notNull().default("pending"),
    verifiedBy: text("verified_by"),
    verifiedAt: integer("verified_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  },
  (t) => [index("donations_mosque_idx").on(t.mosqueId)]
);

// Tagihan pembayaran online Mayar untuk donasi campaign.
// Baris dibuat saat donasi dimulai; status berubah "paid" lewat webhook.
export const mayarPayments = sqliteTable(
  "mayar_payments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mosqueId: integer("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    programId: integer("program_id").references(() => programs.id, { onDelete: "set null" }),
    invoiceId: text("invoice_id").notNull().unique(),
    transactionId: text("transaction_id"),
    link: text("link").notNull(),
    amount: integer("amount").notNull(),
    donorName: text("donor_name").notNull().default("Hamba Allah"),
    donorEmail: text("donor_email"),
    donorPhone: text("donor_phone"),
    status: text("status", { enum: ["pending", "paid", "expired"] }).notNull().default("pending"),
    donationId: integer("donation_id").references(() => donations.id, {
      onDelete: "set null",
    }),
    paidAt: integer("paid_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  },
  (t) => [
    index("mayar_payments_mosque_idx").on(t.mosqueId),
    index("mayar_payments_tx_idx").on(t.transactionId),
  ]
);

// Pengeluaran masjid
export const expenses = sqliteTable(
  "expenses",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mosqueId: integer("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id),
    programId: integer("program_id").references(() => programs.id, { onDelete: "set null" }),
    description: text("description").notNull(),
    amount: integer("amount").notNull(),
    spentAt: text("spent_at").notNull(), // YYYY-MM-DD
    receiptUrl: text("receipt_url"),
    createdBy: text("created_by"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  },
  (t) => [index("expenses_mosque_idx").on(t.mosqueId)]
);

// Laporan bulanan (pertanggungjawaban) — angka di-snapshot saat generate
export const monthlyReports = sqliteTable(
  "monthly_reports",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mosqueId: integer("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    period: text("period").notNull(), // YYYY-MM
    openingBalance: integer("opening_balance").notNull(),
    totalIncome: integer("total_income").notNull(),
    totalExpense: integer("total_expense").notNull(),
    closingBalance: integer("closing_balance").notNull(),
    breakdown: text("breakdown"), // JSON: rincian per kategori & program
    summary: text("summary"), // catatan / pesan bendahara
    status: text("status", { enum: ["draft", "published"] }).notNull().default("draft"),
    generatedAt: integer("generated_at", { mode: "timestamp" }),
    publishedAt: integer("published_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  },
  (t) => [uniqueIndex("reports_mosque_period_idx").on(t.mosqueId, t.period)]
);

// ---------- Tabungan Qurban (per masjid) ----------

// Program qurban (biasanya per tahun hijriah)
export const qurbanPrograms = sqliteTable(
  "qurban_programs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mosqueId: integer("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    goatPrice: integer("goat_price"), // harga 1 kambing
    cowSharePrice: integer("cow_share_price"), // harga 1/7 bagian sapi
    targetDate: text("target_date"), // perkiraan hari raya (YYYY-MM-DD)
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  },
  (t) => [index("qurban_programs_mosque_idx").on(t.mosqueId)]
);

// Peserta tabungan qurban
export const qurbanParticipants = sqliteTable(
  "qurban_participants",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mosqueId: integer("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    programId: integer("program_id")
      .notNull()
      .references(() => qurbanPrograms.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    phone: text("phone"),
    animalType: text("animal_type", { enum: ["kambing", "sapi"] }).notNull(),
    targetAmount: integer("target_amount").notNull(), // snapshot harga saat mendaftar
    status: text("status", { enum: ["pending", "approved", "rejected"] })
      .notNull()
      .default("pending"),
    note: text("note"),
    approvedAt: integer("approved_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  },
  (t) => [index("qurban_participants_program_idx").on(t.programId)]
);

// Setoran tabungan qurban (dicatat pengurus)
export const qurbanDeposits = sqliteTable(
  "qurban_deposits",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mosqueId: integer("mosque_id")
      .notNull()
      .references(() => mosques.id, { onDelete: "cascade" }),
    participantId: integer("participant_id")
      .notNull()
      .references(() => qurbanParticipants.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull(),
    method: text("method", { enum: ["transfer", "qris", "cash", "other"] })
      .notNull()
      .default("cash"),
    depositedAt: text("deposited_at").notNull(), // YYYY-MM-DD
    note: text("note"),
    proofUrl: text("proof_url"),
    recordedBy: text("recorded_by"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  },
  (t) => [index("qurban_deposits_participant_idx").on(t.participantId)]
);

// ---------- Tipe ----------

export type PlatformSettings = typeof platformSettings.$inferSelect;
export type Mosque = typeof mosques.$inferSelect;
export type AppInfaq = typeof appInfaqs.$inferSelect;
export type AppInfaqPayment = typeof appInfaqPayments.$inferSelect;
export type User = typeof users.$inferSelect;
export type Program = typeof programs.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Donation = typeof donations.$inferSelect;
export type MayarPayment = typeof mayarPayments.$inferSelect;
export type Expense = typeof expenses.$inferSelect;
export type MonthlyReport = typeof monthlyReports.$inferSelect;
export type QurbanProgram = typeof qurbanPrograms.$inferSelect;
export type QurbanParticipant = typeof qurbanParticipants.$inferSelect;
export type QurbanDeposit = typeof qurbanDeposits.$inferSelect;

export type ReportBreakdown = {
  incomeByCategory: { name: string; amount: number }[];
  incomeByProgram: { name: string; amount: number }[];
  expenseByCategory: { name: string; amount: number }[];
  expenseByProgram: { name: string; amount: number }[];
  donationCount: number;
  expenseCount: number;
};

// probe: menguji aturan deploy untuk perubahan schema (tanpa perubahan perilaku)
