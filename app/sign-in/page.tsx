import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Suspense } from "react"
import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import { AuthForm } from "@/components/auth-form"
import { isSignUpEntry } from "@/lib/registration"

export const metadata: Metadata = {
  title: "Σύνδεση",
  robots: { index: false, follow: false },
}

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ redirect?: string }> }) {
  const { redirect: target } = await searchParams
  const session = await auth.api.getSession({ headers: await headers() })
  if (session?.user) redirect(isSignUpEntry(target) ? target : "/")

  return (
    <>
      <Suspense fallback={null}>
        <AuthForm mode="sign-in" />
      </Suspense>
    </>
  )
}
