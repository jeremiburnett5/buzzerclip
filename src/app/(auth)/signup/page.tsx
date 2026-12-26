import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { currentUser } from "@/lib/auth";
import { wanted } from "@/lib/wanted";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create your account" };

export default async function Page({ searchParams }: PageProps<"/signup">) {
  const want = wanted(await searchParams);
  if (await currentUser()) redirect(want.plan ? "/billing" : want.next ?? "/dashboard");
  return <AuthForm mode="signup" want={want} />;
}
