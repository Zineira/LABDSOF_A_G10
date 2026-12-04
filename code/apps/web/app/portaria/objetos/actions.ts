"use server";

import { redirect } from "next/navigation";
import { registerFoundItem } from "@/lib/api";

export type FoundItemFormState = { error?: string };

const optional = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "").trim() || undefined;

export async function registerItem(
  _prev: FoundItemFormState,
  formData: FormData,
): Promise<FoundItemFormState> {
  const description = String(formData.get("description") ?? "").trim();
  const foundAt = String(formData.get("foundAt") ?? "");
  if (!description) {
    return { error: "Descreve o objeto." };
  }
  if (!foundAt) {
    return { error: "Indica quando foi encontrado." };
  }

  const privateDetails = {
    marks: optional(formData, "marks"),
    contents: optional(formData, "contents"),
    serialNumber: optional(formData, "serialNumber"),
  };
  const hasPrivateDetails = Object.values(privateDetails).some(Boolean);

  let id: string;
  try {
    const result = await registerFoundItem({
      category: String(formData.get("category") ?? ""),
      description,
      location: optional(formData, "location"),
      // Já vem em ISO 8601 com o fuso do browser (ver found-item-form.tsx).
      foundAt,
      dropOffPointId: String(formData.get("dropOffPointId") ?? ""),
      privateDetails: hasPrivateDetails ? privateDetails : undefined,
      handedInByEmail: optional(formData, "handedInByEmail"),
    });
    if ("error" in result) {
      return { error: result.error };
    }
    id = result.id;
  } catch {
    return { error: "Não foi possível registar o objeto. Tenta novamente." };
  }
  redirect(`/portaria/objetos/${id}`);
}
