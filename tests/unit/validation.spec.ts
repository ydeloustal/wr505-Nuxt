import { describe, expect, it } from 'vitest'
import { loginSchema } from '../../utils/login'
import { fieldErrors } from '../../utils/validation'

describe('fieldErrors', () => {
  it('renvoie un objet vide quand tout est valide', () => {
    expect(fieldErrors(loginSchema, { username: 'emilys', password: 'secret' })).toEqual({})
  })

  it('renvoie un message en français par champ en erreur', () => {
    expect(fieldErrors(loginSchema, { username: '   ', password: '' })).toEqual({
      username: 'Indiquez votre identifiant.',
      password: 'Indiquez votre mot de passe.',
    })
  })

  it('n’indique que les champs en erreur', () => {
    expect(fieldErrors(loginSchema, { username: 'emilys', password: '' })).toEqual({ password: 'Indiquez votre mot de passe.' })
  })
})
