import { redirect } from "next/navigation";
import { auth } from "@repo/auth";
import { Nav } from "@/components/nav";
import { TimeZoneCookie } from "@/components/time-zone";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  return (
    <>
      <TimeZoneCookie />
      <Nav />
      <main className="mx-auto w-full max-w-md px-5 pt-[calc(env(safe-area-inset-top)+1.25rem)] pb-[calc(env(safe-area-inset-bottom)+6rem)] lg:max-w-5xl lg:px-8 lg:pt-10 lg:pb-16">
        {children}
      </main>
    </>
  );
}
