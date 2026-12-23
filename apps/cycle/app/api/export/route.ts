import { auth } from "@repo/auth";
import { loadUserData } from "@/lib/store";

export const dynamic = "force-dynamic";

/** The signed-in person's own data as a JSON download. */
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return new Response("Not signed in", { status: 401 });
  const { cycles } = await loadUserData(userId);
  const body = {
    app: "Cadence",
    exportedAt: new Date().toISOString(),
    cycles: cycles.map((c) => ({
      start: c.start,
      end: c.end,
      days: c.logs.map((l) => ({
        date: l.date,
        flow: l.flow,
        symptoms: l.symptoms,
        mood: l.mood,
        notes: l.notes || undefined,
      })),
    })),
  };
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="cadence-export-${stamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
