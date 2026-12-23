import Link from "next/link";
import { ChevronLeft } from "@/components/icons";
import { getTodayKey } from "@/lib/today";
import { ImportFlow } from "./import-flow";

export const metadata = { title: "Import from Flo" };

export default async function ImportPage() {
  const today = await getTodayKey();
  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/settings" className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-full pr-3 text-sm text-(--color-ink-muted)">
        <ChevronLeft className="h-5 w-5" /> Settings
      </Link>
      <h1 className="font-display animate-rise mt-2 text-4xl">Import from Flo</h1>
      <ImportFlow today={today} />
    </div>
  );
}
