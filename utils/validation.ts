import type { z } from 'zod'

/** Premier message de chaque champ en erreur, dans l'ordre du schéma (objet vide = tout est valide). */
export function fieldErrors<T extends object>(schema: z.ZodType<T>, value: T): Partial<Record<keyof T, string>> {
  const result = schema.safeParse(value)
  if (result.success) return {}

  const errors: Partial<Record<keyof T, string>> = {}
  for (const issue of result.error.issues) {
    const field = issue.path[0] as keyof T
    errors[field] ??= issue.message
  }
  return errors
}
