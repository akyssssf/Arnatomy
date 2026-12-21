/* Mode tanpa backend (showcase di Vercel): akun demo, urutan chat, dan tugas. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { gabungPercakapan, urutkanPercakapan } from "@/lib/percakapan";
import { type AiConversation, AiConversationSchema, UserIdSchema } from "@/lib/schemas";
import { dekodeSesi, enkodeSesi, NAMA_COOKIE } from "@/lib/sesi-codec";
import { TUGAS_AWAL } from "@/lib/tugas-data";

const cookie = vi.hoisted(() => ({ nilai: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (nama: string) => (nama === NAMA_COOKIE && cookie.nilai ? { value: cookie.nilai } : undefined),
  }),
}));

const chat = (id: number, waktu: string): AiConversation =>
  AiConversationSchema.parse({
    id_percakapan: id,
    id_user: 1,
    id_bagian: null,
    pertanyaan: `t${id}`,
    jawaban: `j${id}`,
    waktu,
  });
const masuk = (role: string) =>
  new Request("http://localhost/api/masuk-demo", { method: "POST", body: JSON.stringify({ role }) });

beforeEach(() => {
  vi.stubEnv("BACKEND_URL", "");
  cookie.nilai = undefined;
  for (const kunci of ["arnatomy.db", "arnatomy.percobaan"]) {
    delete (globalThis as Record<symbol, unknown>)[Symbol.for(kunci)];
  }
});

describe("urutan percakapan", () => {
  const lama = chat(1, "2026-12-22T01:00:00.000Z");
  const tengah = chat(2, "2026-12-22T01:01:00.000Z");
  const baru = chat(3, "2026-12-22T01:02:00.000Z");

  it("menaruh pesan terbaru paling bawah walau backend mengirim terbaru lebih dulu", () => {
    expect(urutkanPercakapan([baru, tengah, lama]).map((p) => p.id_percakapan)).toEqual([1, 2, 3]);
  });
  it("tidak menghilangkan pesan yang belum dikenal server dan tidak menggandakan", () => {
    expect(gabungPercakapan([lama, tengah, baru], [tengah, lama]).map((p) => p.id_percakapan)).toEqual([1, 2, 3]);
  });
});

describe("POST /api/masuk-demo", () => {
  it("memberi sesi siswa/admin dengan id berbeda per pengunjung; peran lain ditolak", async () => {
    const { POST } = await import("@/app/api/masuk-demo/route");
    const a = await POST(masuk("siswa"));
    const b = await POST(masuk("siswa"));
    const admin = await POST(masuk("admin"));
    const [ua, ub, uad] = [(await a.json()).user, (await b.json()).user, (await admin.json()).user];
    expect(a.headers.get("set-cookie")).toMatch(/HttpOnly/i);
    expect(ua.role).toBe("siswa");
    expect(uad.role).toBe("admin");
    expect(ua.id_user).not.toBe(ub.id_user);
    expect(ua).not.toHaveProperty("password");
    expect((await POST(masuk("guru"))).status).toBe(400);
  });

  it("404 bila backend sungguhan aktif", async () => {
    vi.stubEnv("BACKEND_URL", "http://localhost:4000");
    const { POST } = await import("@/app/api/masuk-demo/route");
    expect((await POST(masuk("admin"))).status).toBe(404);
  });

  it("sesi tetap diterima instance yang tidak mengenal akunnya, kecuali akun dihapus admin", async () => {
    const { POST } = await import("@/app/api/masuk-demo/route");
    const { periksaSesi } = await import("@/lib/auth");
    const db = await import("@/lib/db");
    const nilai = /arnatomy_sesi=([^;]+)/.exec((await POST(masuk("siswa"))).headers.get("set-cookie") ?? "")?.[1];
    cookie.nilai = decodeURIComponent(nilai ?? "");
    expect(await dekodeSesi(cookie.nilai)).not.toBeNull();
    expect((await periksaSesi()).status).toBe("ok");

    const akun = await db.daftarkanAkun({
      nama: "Pengunjung",
      email: "pengunjung@contoh.id",
      role: "siswa",
      asal_sekolah: "SMPN 1",
      password: "rahasia123",
      konfirmasi: "rahasia123",
    });
    if (!akun) throw new Error("akun gagal dibuat");
    cookie.nilai = await enkodeSesi(akun);
    await db.hapusAkun(akun.id_user);
    expect((await periksaSesi()).status).toBe("nonaktif");
  });
});

describe("tugas tanpa backend", () => {
  const siswa = UserIdSchema.parse(11);
  const lain = UserIdSchema.parse(12);
  const kunciKuis = (TUGAS_AWAL[0]?.soal ?? []).map((s) => s.jawaban_benar);

  it("menyediakan 6 tugas dan tidak membocorkan kunci jawaban", async () => {
    const t = await import("@/lib/tugas-tiruan");
    expect(t.daftarTugas(siswa)).toHaveLength(6);
    expect(JSON.stringify(t.isiTugas(siswa, 1))).not.toMatch(/jawaban_benar|penjelasan/);
    expect(t.isiTugas(siswa, 99)).toBeNull();
  });

  it("kuis: skor penuh, progres per pengguna, lalu bersih saat keluar", async () => {
    const t = await import("@/lib/tugas-tiruan");
    expect(t.kirimPercobaan(siswa, 1, kunciKuis)).toMatchObject({ status: "ok", hasil: { skor: 100, selesai: true } });
    expect(
      t.kirimPercobaan(
        siswa,
        1,
        kunciKuis.map(() => -1),
      ),
    ).toMatchObject({ hasil: { skor: 0, selesai: false } });
    expect(t.progresTugas(siswa)).toMatchObject({ tugas_selesai: 1, tugas_total: 6, rata_skor_terbaik: 100 });
    expect(t.progresTugas(lain)).toMatchObject({ tugas_selesai: 0, rata_skor_terbaik: null });
    t.bersihkanPercobaan(siswa);
    expect(t.progresTugas(siswa).percobaan_terbaru).toEqual([]);
  });

  it("simulasi dan rakit dinilai; jawaban tidak sah ditolak", async () => {
    const t = await import("@/lib/tugas-tiruan");
    const urut = (t.isiTugas(siswa, 3)?.langkah ?? []).map((l) => l.id_langkah);
    expect(t.kirimPercobaan(siswa, 3, urut)).toMatchObject({ hasil: { skor: 100 } });
    expect(
      t.kirimPercobaan(
        siswa,
        3,
        urut.map(() => urut[0] ?? 0),
      ),
    ).toMatchObject({ status: "tidak-valid" });
    const rakit = (t.isiTugas(siswa, 5)?.langkah ?? []).map((_, i) => (i === 0 ? 3 : 1));
    expect(t.kirimPercobaan(siswa, 5, rakit)).toMatchObject({ hasil: { skor: 96 } });
    expect(
      t.kirimPercobaan(
        siswa,
        5,
        rakit.map(() => 99),
      ),
    ).toMatchObject({ status: "tidak-valid" });
    expect(t.kirimPercobaan(siswa, 1, [0])).toMatchObject({ status: "tidak-valid" });
    expect(
      t.kirimPercobaan(
        siswa,
        1,
        kunciKuis.map(() => 9),
      ),
    ).toMatchObject({ status: "tidak-valid" });
    expect(t.kirimPercobaan(siswa, 99, [0])).toEqual({ status: "tidak-ada" });
  });
});
