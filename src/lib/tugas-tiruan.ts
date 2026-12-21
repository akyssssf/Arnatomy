/* ==========================================================================
   tugas-tiruan.ts — Tugas belajar untuk mode tanpa backend (mis. showcase di
   Vercel). Isi soal dan aturan nilai sama dengan modul tugas di repo
   arnatomy-backend; percobaan disimpan di memori proses per pengguna.
   ========================================================================== */
import "server-only";
import { organs } from "./data";
import type { UserId } from "./schemas";
import type { HasilPercobaan, IsiTugas, ProgresTugas, TugasRingkas } from "./tugas";
import { TUGAS_AWAL } from "./tugas-data";

const AMBANG = 70;
type Percobaan = ProgresTugas["percobaan_terbaru"][number] & { id_user: number };

const kunciGlobal = Symbol.for("arnatomy.percobaan");
type GlobalDenganPercobaan = typeof globalThis & { [kunciGlobal]?: Percobaan[] };
function semuaPercobaan(): Percobaan[] {
  const g = globalThis as GlobalDenganPercobaan;
  g[kunciGlobal] ??= [];
  return g[kunciGlobal];
}

const TUGAS = TUGAS_AWAL.map((t, i) => {
  const id_tugas = i + 1;
  return {
    id_tugas,
    jenis: t.jenis,
    id_organ: t.id_organ,
    judul: t.judul,
    deskripsi: t.deskripsi,
    soal: (t.soal ?? []).map((s, j) => ({ ...s, id_soal: id_tugas * 100 + j + 1, urutan: j + 1 })),
    langkah: (t.langkah ?? []).map((l, j) => ({ ...l, id_langkah: id_tugas * 100 + j + 1, urutan: j + 1 })),
  };
});
type Tugas = (typeof TUGAS)[number];

function ringkas(t: Tugas, idUser: UserId): TugasRingkas {
  const milik = semuaPercobaan().filter((p) => p.id_user === idUser && p.id_tugas === t.id_tugas);
  const terbaik = milik.length ? Math.max(...milik.map((p) => p.skor)) : null;
  return {
    id_tugas: t.id_tugas,
    jenis: t.jenis,
    id_organ: t.id_organ,
    nama_organ: organs.find((o) => o.id_organ === t.id_organ)?.nama_organ ?? null,
    judul: t.judul,
    deskripsi: t.deskripsi,
    ambang: AMBANG,
    jumlah_item: t.soal.length || t.langkah.length,
    percobaan: milik.length,
    skor_terbaik: terbaik,
    selesai: terbaik !== null && terbaik >= AMBANG,
  };
}

export function daftarTugas(idUser: UserId): TugasRingkas[] {
  return TUGAS.map((t) => ringkas(t, idUser));
}

export function progresTugas(idUser: UserId): ProgresTugas {
  const daftar = daftarTugas(idUser);
  const selesai = daftar.filter((t) => t.selesai).length;
  const skor = daftar.flatMap((t) => (t.skor_terbaik === null ? [] : [t.skor_terbaik]));
  return {
    tugas_total: daftar.length,
    tugas_selesai: selesai,
    persen_selesai: Math.round((selesai / daftar.length) * 100),
    rata_skor_terbaik: skor.length ? Math.round(skor.reduce((a, b) => a + b, 0) / skor.length) : null,
    percobaan_terbaru: semuaPercobaan()
      .filter((p) => p.id_user === idUser)
      .slice(-10)
      .reverse()
      .map(({ id_user: _idUser, ...p }) => p),
  };
}

/** Isi satu tugas; soal kuis dikirim TANPA kunci jawaban dan penjelasan. */
export function isiTugas(idUser: UserId, idTugas: number): IsiTugas | null {
  const t = TUGAS.find((x) => x.id_tugas === idTugas);
  if (!t) return null;
  const dasar = ringkas(t, idUser);
  if (t.jenis !== "kuis") return { ...dasar, langkah: t.langkah };
  return {
    ...dasar,
    soal: t.soal.map(({ id_soal, urutan, pertanyaan, pilihan }) => ({ id_soal, urutan, pertanyaan, pilihan })),
  };
}

type Penilaian = Pick<HasilPercobaan, "benar" | "rincian"> & { penalti: number };

function nilaiKuis(t: Tugas, jawaban: number[]): Penilaian | string {
  if (jawaban.some((j, i) => j >= (t.soal[i]?.pilihan.length ?? 0))) return "Ada pilihan jawaban di luar jangkauan.";
  const rincian = t.soal.map((s, i) => {
    const pilih = jawaban[i] ?? -1;
    return {
      id_soal: s.id_soal,
      benar: pilih === s.jawaban_benar,
      jawaban_anda: pilih === -1 ? null : pilih,
      jawaban_benar: s.jawaban_benar,
      penjelasan: s.penjelasan,
    };
  });
  return { rincian, benar: rincian.filter((r) => r.benar).length, penalti: 0 };
}

function nilaiSimulasi(t: Tugas, jawaban: number[]): Penilaian | string {
  const dijawab = new Set(jawaban);
  if (!t.langkah.every((l) => dijawab.has(l.id_langkah))) return "Jawaban harus memuat setiap langkah tepat satu kali.";
  const rincian = t.langkah.map((l, i) => ({
    posisi: i + 1,
    id_langkah_anda: jawaban[i] ?? -1,
    id_langkah_benar: l.id_langkah,
    benar: jawaban[i] === l.id_langkah,
    judul_benar: l.judul,
  }));
  return { rincian, benar: rincian.filter((r) => r.benar).length, penalti: 0 };
}

/* jawaban[i] = berapa kali bagian ke-i dilepas sampai terpasang benar (0 = belum terpasang) */
function nilaiRakit(t: Tugas, jawaban: number[]): Penilaian | string {
  if (jawaban.some((j) => j < 0 || j > 50)) return "Jumlah percobaan per bagian harus 0 sampai 50.";
  const rincian = t.langkah.map((l, i) => ({
    id_langkah: l.id_langkah,
    judul: l.judul,
    terpasang: (jawaban[i] ?? 0) > 0,
    percobaan: jawaban[i] ?? 0,
  }));
  const salah = jawaban.reduce((s, j) => s + Math.max(0, j - 1), 0);
  return { rincian, benar: rincian.filter((r) => r.terpasang).length, penalti: Math.min(30, salah * 2) };
}

const PENILAI = { kuis: nilaiKuis, simulasi: nilaiSimulasi, rakit: nilaiRakit };

export type HasilKirim =
  | { status: "ok"; hasil: HasilPercobaan }
  | { status: "tidak-ada" }
  | { status: "tidak-valid"; pesan: string };

/** Menilai satu percobaan di server lalu mencatatnya ke progres pengguna. */
export function kirimPercobaan(idUser: UserId, idTugas: number, jawaban: number[]): HasilKirim {
  const t = TUGAS.find((x) => x.id_tugas === idTugas);
  if (!t) return { status: "tidak-ada" };
  const total = t.soal.length || t.langkah.length;
  if (jawaban.length !== total) return { status: "tidak-valid", pesan: `Jawaban harus ${total} butir.` };
  const nilai = PENILAI[t.jenis](t, jawaban);
  if (typeof nilai === "string") return { status: "tidak-valid", pesan: nilai };
  const { benar, rincian, penalti } = nilai;
  const skor = Math.max(0, Math.round((benar / total) * 100) - penalti);
  const semua = semuaPercobaan();
  const id_percobaan = (semua.at(-1)?.id_percobaan ?? 0) + 1;
  semua.push({
    id_percobaan,
    id_user: idUser,
    id_tugas: t.id_tugas,
    judul: t.judul,
    jenis: t.jenis,
    skor,
    benar,
    total,
    waktu: new Date().toISOString(),
  });
  return {
    status: "ok",
    hasil: { id_percobaan, skor, benar, total, ambang: AMBANG, selesai: skor >= AMBANG, rincian },
  };
}

/** Dipanggil saat keluar, seperti data belajar lainnya. */
export function bersihkanPercobaan(idUser: UserId): void {
  const g = globalThis as GlobalDenganPercobaan;
  g[kunciGlobal] = semuaPercobaan().filter((p) => p.id_user !== idUser);
}
