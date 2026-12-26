import { z } from 'zod'

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Indiquez votre identifiant.'),
  password: z.string().min(1, 'Indiquez votre mot de passe.'),
})

export type LoginForm = z.infer<typeof loginSchema>
