"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eraseMyData } from "@/lib/api";

export type EraseState = { error?: string };

export async function eraseData(): Promise<EraseState> {
  try {
    await eraseMyData();
  } catch {
    return { error: "Não foi possível apagar os dados. Tenta novamente." };
  }
  revalidatePath("/", "layout");
  redirect("/os-meus-dados?feito=apagados");
}
