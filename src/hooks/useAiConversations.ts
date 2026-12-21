/* ==========================================================================
   useAiConversations — server state percakapan Asisten AI (FR-08).
   staleTime 0: percakapan berubah setiap kali pengguna bertanya, jadi
   selalu dianggap basi dan di-refetch saat dipasang ulang / fokus jendela.
   ========================================================================== */
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ambilPercakapan, kirimPertanyaan } from "@/lib/mock-api";
import { gabungPercakapan } from "@/lib/percakapan";
import type { AiConversation, PertanyaanForm } from "@/lib/schemas";
import { KUNCI } from "./kunci-query";

export function useAiConversations() {
  const queryClient = useQueryClient();

  const daftar = useQuery({
    queryKey: KUNCI.percakapan,
    queryFn: async () => {
      const server = await ambilPercakapan();
      return gabungPercakapan(queryClient.getQueryData<AiConversation[]>(KUNCI.percakapan) ?? [], server);
    },
    staleTime: 0,
    gcTime: 1000 * 60 * 5,
  });

  const kirim = useMutation({
    mutationFn: (input: PertanyaanForm & { simulasiGagal: boolean }) => kirimPertanyaan(input),
    onSuccess: async (baru) => {
      /* Jawaban langsung ditaruh di urutan terbawah tanpa menunggu pengambilan ulang */
      await queryClient.cancelQueries({ queryKey: KUNCI.percakapan });
      queryClient.setQueryData<AiConversation[]>(KUNCI.percakapan, (lama) => gabungPercakapan(lama ?? [], [baru]));
    },
  });

  return { daftar, kirim };
}
