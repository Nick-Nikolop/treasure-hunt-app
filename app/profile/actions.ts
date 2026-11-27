"use server"

import { headers } from "next/headers"
import { revalidatePath } from "next/cache"
import { auth } from "@/lib/auth"
import { BIRTH_YEAR_MIN, NAME_MAX, PROFILE_PATH, birthYearMax } from "@/lib/profile"

export type ProfileResult = { ok: true } | { ok: false; error: string }

const cleanName = (value: unknown) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "")

/** Saves the signed-in user's own name and birth year. Email and role are never editable here. */
export async function updateProfile(input: { firstName: unknown; lastName: unknown; yearOfBirth: unknown }): Promise<ProfileResult> {
  const requestHeaders = await headers()
  const session = await auth.api.getSession({ headers: requestHeaders })
  if (!session?.user) return { ok: false, error: "Η σύνδεση έληξε. Συνδέσου ξανά." }

  const firstName = cleanName(input.firstName)
  const lastName = cleanName(input.lastName)
  if (!firstName || !lastName) return { ok: false, error: "Συμπλήρωσε όνομα και επώνυμο." }
  if (firstName.length > NAME_MAX || lastName.length > NAME_MAX) return { ok: false, error: `Έως ${NAME_MAX} χαρακτήρες σε κάθε πεδίο.` }
  if (/[<>{}\\]/.test(firstName + lastName)) return { ok: false, error: "Το όνομα έχει χαρακτήρες που δεν επιτρέπονται." }

  let yearOfBirth: number | undefined
  if (input.yearOfBirth !== "" && input.yearOfBirth != null) {
    const year = Number(input.yearOfBirth)
    if (!Number.isInteger(year) || year < BIRTH_YEAR_MIN || year > birthYearMax()) {
      return { ok: false, error: `Γράψε έτος γέννησης από ${BIRTH_YEAR_MIN} έως ${birthYearMax()}.` }
    }
    yearOfBirth = year
  }

  try {
    await auth.api.updateUser({
      headers: requestHeaders,
      body: { name: `${firstName} ${lastName}`, firstName, lastName, ...(yearOfBirth !== undefined && { yearOfBirth }) },
    })
  } catch {
    return { ok: false, error: "Δεν αποθηκεύτηκε. Δοκίμασε ξανά." }
  }
  revalidatePath(PROFILE_PATH)
  return { ok: true }
}
