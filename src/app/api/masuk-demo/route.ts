/* POST /api/masuk-demo — masuk sekali klik untuk showcase (tanpa backend).
   Setiap pengunjung mendapat id sendiri, sehingga chat, riwayat, dan tombol
   Keluar milik satu orang tidak memengaruhi pengunjung lain. */
import { bacaBody, galat } from "@/lib/api-util";
import { backendAktif } from "@/lib/backend";
import { sesiDemo } from "@/lib/db";
import { MasukDemoSchema } from "@/lib/schemas";
import { responsMasuk } from "@/lib/sesi-respons";

export async function POST(request: Request) {
  if (backendAktif()) return galat("Akun demo tidak tersedia di server ini.", 404);
  const body = await bacaBody(request, MasukDemoSchema);
  if (!body.ok) return body.respons;
  return responsMasuk(sesiDemo(body.data.role));
}
