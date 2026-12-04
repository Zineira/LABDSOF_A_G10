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

  const location = locationFrom(formData);

  let id: string;
  try {
    ({ id } = await createLostItem(description, location));
  } catch {
    return { error: "Não foi possível guardar o registo. Tenta novamente." };
  }
  redirect(`/lost-items/${id}`);
}

/**
 * O local escolhido no formulário (US-30). Uma sala dá um local exato; só o
 * edifício, ou mais do que uma sala, dá um local aproximado.
 *
 * Até o registo de perda ter o campo próprio (US-31), o aproximado fica marcado no
 * texto do local.
 */
function locationFrom(formData: FormData): string | undefined {
  const text = String(formData.get("locationText") ?? "").trim();
  if (text) return text;

  const building = String(formData.get("building") ?? "").trim();
  const rooms = formData
    .getAll("rooms")
    .map((room) => String(room).trim())
    .filter(Boolean);

  if (rooms.length === 1) return rooms[0];
  if (rooms.length > 1) return `${rooms.join(", ")} (aproximado)`;
  if (building) return `Bloco ${building} (aproximado)`;
  return undefined;
}
