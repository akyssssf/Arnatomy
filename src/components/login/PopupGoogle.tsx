"use client";

/* Client leaf: tombol Google pada mode tanpa backend. Login Google belum
   aktif, jadi tombol membuka pop-up keterangan dengan pilihan masuk sebagai
   siswa atau admin (akun demo), atau mendaftar akun baru. */
import Link from "next/link";
import { useState } from "react";
import { Modal } from "@/components/ui/dialog";
import { Ikon, type NamaIkon } from "@/components/ui/Ikon";
import { Spinner } from "@/components/ui/Spinner";
import { GalatApi, masukDemo } from "@/lib/mock-api";
import type { PeranDemo, SesiUser } from "@/lib/schemas";
import { alert, tombol } from "@/lib/variants";

const PILIHAN: { peran: PeranDemo; judul: string; isi: string; ikon: NamaIkon }[] = [
  { peran: "siswa", judul: "Masuk sebagai Siswa", isi: "Model 3D, tugas, dan asisten AI", ikon: "profil" },
  { peran: "admin", judul: "Masuk sebagai Admin", isi: "Kelola konten, laporan, dan pengguna", ikon: "perisai" },
];

function LogoGoogle() {
  return (
    <svg viewBox="0 0 48 48" className="h-[18px] w-[18px]" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export function PopupGoogle({ onMasuk }: { onMasuk: (user: SesiUser) => void }) {
  const [terbuka, setTerbuka] = useState(false);
  const [proses, setProses] = useState<PeranDemo | null>(null);
  const [galat, setGalat] = useState<string | null>(null);

  async function pilih(peran: PeranDemo) {
    setGalat(null);
    setProses(peran);
    try {
      onMasuk(await masukDemo(peran));
    } catch (kesalahan) {
      setGalat(kesalahan instanceof GalatApi ? kesalahan.message : "Tidak dapat menghubungi server.");
      setProses(null);
    }
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setTerbuka(true)}
        className={`${tombol({ variant: "garis", lebar: "penuh" })} border border-black/10`}
      >
        <LogoGoogle />
        Masuk dengan Google
      </button>
      {terbuka && (
        <Modal judul="Login Google" lebar="max-w-md" onTutup={() => setTerbuka(false)}>
          <p className="text-sm leading-relaxed text-neutral-600">
            Login Google akan tersedia setelah ARnatomy dirilis resmi. Sementara itu, pilih cara masuk di bawah.
          </p>
          {galat && (
            <div role="alert" className={`${alert({ tipe: "error" })} mt-3`}>
              {galat}
            </div>
          )}
          <ul className="mt-4 space-y-2">
            {PILIHAN.map((p) => (
              <li key={p.peran}>
                <button
                  type="button"
                  disabled={proses !== null}
                  onClick={() => pilih(p.peran)}
                  className="flex w-full items-center gap-3 rounded-2xl bg-abu px-4 py-3 text-left transition hover:bg-black/5 disabled:opacity-60"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-biru text-white">
                    {proses === p.peran ? <Spinner /> : <Ikon nama={p.ikon} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{p.judul}</span>
                    <span className="block text-xs text-neutral-500">{p.isi}</span>
                  </span>
                  <Ikon nama="panah" />
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-center text-sm text-neutral-500">
            Ingin akun sendiri?{" "}
            <Link href="/daftar" className="font-semibold text-neutral-900 underline underline-offset-2">
              Daftar akun baru
            </Link>
          </p>
        </Modal>
      )}
    </>
  );
}
