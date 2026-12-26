import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { currentUser } from "@/lib/auth";
import { wanted } from "@/lib/wanted";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in" };

export default async function Page({ searchParams }: PageProps<"/login">) {
  const want = wanted(await searchParams);
  if (await currentUser()) redirect(want.plan ? "/billing" : want.next ?? "/dashboard");
  return <AuthForm mode="login" want={want} />;
}
