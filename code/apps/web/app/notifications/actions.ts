"use server";

import { revalidatePath } from "next/cache";
import { setNotificationPreferences } from "@/lib/api";

export type PreferencesFormState = { error?: string; saved?: boolean };

export async function savePreferences(
  _prev: PreferencesFormState,
  formData: FormData,
): Promise<PreferencesFormState> {
  const channel = formData.get("channel");
  if (channel !== "email" && channel !== "app") {
    return { error: "Escolhe como queres ser avisado." };
  }

  try {
    await setNotificationPreferences({ email: channel === "email" });
  } catch {
    return { error: "Não foi possível guardar a preferência. Tenta novamente." };
  }
  revalidatePath("/notifications");
  return { saved: true };
}
