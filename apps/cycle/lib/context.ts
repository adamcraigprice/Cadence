import { redirect } from "next/navigation";
import { auth } from "@repo/auth";
import { loadUserData, type UserData } from "./store";
import { getTodayKey } from "./today";

export interface PageContext extends UserData {
  userId: string;
  name: string;
  today: string;
}

/** Signed-in user, their data and their local "today", for server pages. */
export async function getContext(): Promise<PageContext> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/login");
  const [data, today] = await Promise.all([loadUserData(userId), getTodayKey()]);
  return { userId, name: session?.user?.name ?? "", today, ...data };
}
