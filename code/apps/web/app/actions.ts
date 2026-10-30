"use server";

import { redirect } from "next/navigation";
import { createLostItem } from "@/lib/api";

export type ReportFormState = { error?: string };

export async function reportLostItem(
  _prev: ReportFormState,
  formData: FormData,
): Promise<ReportFormState> {
  const description = String(formData.get("description") ?? "").trim();
  if (!description) {
    return { error: "Descreve o objeto que perdeste." };
  }

  let id: string;
  try {
    ({ id } = await createLostItem(description));
  } catch {
    return { error: "Não foi possível guardar o registo. Tenta novamente." };
  }
  redirect(`/lost-items/${id}`);
}
