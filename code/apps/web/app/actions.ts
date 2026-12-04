"use server";

import { redirect } from "next/navigation";
import { createLostItem } from "@/lib/api";
import { readLostForm } from "./lost-form";

export type ReportFormState = { error?: string };

export async function reportLostItem(
  _prev: ReportFormState,
  formData: FormData,
): Promise<ReportFormState> {
  const form = readLostForm(formData);
  if (!form.ok) {
    return { error: form.error };
  }

  let id: string;
  try {
    ({ id } = await createLostItem(form.value));
  } catch {
    return { error: "Não foi possível guardar o registo. Tenta novamente." };
  }
  redirect(`/lost-items/${id}`);
}
