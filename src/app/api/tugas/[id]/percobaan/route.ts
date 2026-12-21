/* POST /api/tugas/:id/percobaan — kirim jawaban kuis/simulasi; dinilai di server
   (backend bila BACKEND_URL diatur, selain itu lib/tugas-tiruan.ts). */
import { NextResponse } from "next/server";
import { z } from "zod";
import { bacaBody, galat, idDariParam, wajibSesi } from "@/lib/api-util";
import { backendAktif } from "@/lib/backend";
import { terus } from "@/lib/rute-backend";
import { kirimPercobaan } from "@/lib/tugas-tiruan";

const Skema = z.object({ jawaban: z.array(z.number().int().min(-1)).min(1).max(100) });

export async function POST(request: Request, ctx: RouteContext<"/api/tugas/[id]/percobaan">) {
  const auth = await wajibSesi();
  if (!auth.ok) return auth.respons;
  const id = idDariParam((await ctx.params).id, z.number().int().positive());
  if (id === null) return galat("id tugas tidak valid.", 400);
  const body = await bacaBody(request, Skema);
  if (!body.ok) return body.respons;
  if (!backendAktif()) {
    const h = kirimPercobaan(auth.sesi.id_user, id, body.data.jawaban);
    if (h.status === "tidak-ada") return galat("Tugas tidak ditemukan.", 404);
    if (h.status === "tidak-valid") return galat(h.pesan, 400);
    return NextResponse.json(h.hasil, { status: 201 });
  }
  return terus(`/v1/tugas/${id}/percobaan`, { json: body.data }, undefined, 201);
}
