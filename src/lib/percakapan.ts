/* ==========================================================================
   percakapan.ts — Urutan dan penggabungan percakapan Asisten AI (FR-08).
   Tampilan chat: pesan lama di atas, pesan terbaru paling bawah. Backend
   mengirim riwayat terbaru lebih dulu, jadi urutannya ditetapkan di sini.
   ========================================================================== */
import type { AiConversation } from "./schemas";

/** Lama -> baru menurut waktu; id sebagai penentu bila waktunya sama. */
export function urutkanPercakapan(daftar: readonly AiConversation[]): AiConversation[] {
  return [...daftar].sort(
    (a, b) => new Date(a.waktu).getTime() - new Date(b.waktu).getTime() || a.id_percakapan - b.id_percakapan,
  );
}

/** Gabungan per id: pesan yang sudah tampil tidak hilang walau jawaban server
    datang dari instance serverless lain yang belum mengenalnya. */
export function gabungPercakapan(
  lokal: readonly AiConversation[],
  server: readonly AiConversation[],
): AiConversation[] {
  return urutkanPercakapan([...new Map([...lokal, ...server].map((p) => [p.id_percakapan, p])).values()]);
}
