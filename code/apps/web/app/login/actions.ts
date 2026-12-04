"use server";

import { redirect } from "next/navigation";
import { mockLogin } from "@/lib/api";
import { clearSession, saveSession } from "@/lib/session";

export async function login(formData: FormData) {
  const userId = String(formData.get("userId") ?? "");
  const { token, expiresAt } = await mockLogin(userId);
  await saveSession(token, expiresAt);
  redirect("/");
}

export async function logout() {
  await clearSession();
  redirect("/login");
}
