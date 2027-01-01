"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import {
  cancelLostItem,
  createLostItem,
  LimitError,
  updateLostItem,
} from "@/lib/api";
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
  } catch (error) {
    if (error instanceof LimitError) {
      return { error: error.message };
    }
    return { error: "Não foi possível guardar o registo. Tenta novamente." };
  }
  redirect(`/lost-items/${id}?feito=registada`);
}

/** Guardar as correções de uma perda (US-07). */
export async function editLostItem(
  id: string,
  _prev: ReportFormState,
  formData: FormData,
): Promise<ReportFormState> {
  const form = readLostForm(formData);
  if (!form.ok) {
    return { error: form.error };
  }

  try {
    if (!(await updateLostItem(id, form.value))) {
      return { error: "Esta perda já não se pode editar." };
    }
  } catch (error) {
    unstable_rethrow(error);
    return {
      error: "Não foi possível guardar as alterações. Tenta novamente.",
    };
  }
  revalidatePath(`/lost-items/${id}`);
  redirect(`/lost-items/${id}?feito=editada`);
}

/** Cancelar uma perda (US-07), depois de a pessoa confirmar. */
export async function cancelLostReport(id: string): Promise<ReportFormState> {
  try {
    const { refused } = await cancelLostItem(id);
    if (refused) return { error: refused };
  } catch (error) {
    unstable_rethrow(error);
    return { error: "Não foi possível cancelar. Tenta novamente." };
  }
  revalidatePath(`/lost-items/${id}`);
  redirect(`/lost-items/${id}?feito=cancelada`);
}
