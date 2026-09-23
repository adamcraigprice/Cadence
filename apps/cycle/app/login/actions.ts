"use server";

import { signIn, signOut, AuthError } from "@repo/auth";
import { redirect } from "next/navigation";

export async function login(formData: FormData) {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      redirect("/login?error=1");
    }
    // Success surfaces as a NEXT_REDIRECT throw — let it propagate.
    throw error;
  }
}

export async function logout() {
  await signOut({ redirectTo: "/login" });
}
