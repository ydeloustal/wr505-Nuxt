import type { ComputedRef, Ref } from 'vue'
import { type CompareToggleResult, parseCompareIds, toggleCompare } from '~~/utils/compare'

export const COMPARE_FULL_MESSAGE = 'Comparateur plein : retirez un produit pour en ajouter un autre'

const COMPARE_COOKIE_MAX_AGE = 60 * 60 * 24 * 30

interface UseCompare {
  ids: ComputedRef<number[]>
  message: Ref<string>
  isSelected: (id: number) => boolean
  toggle: (id: number) => Promise<CompareToggleResult>
  replace: (next: number[]) => void
  clear: () => void
}

export const useCompare = (): UseCompare => {
  const cookie = useCookie<string | number | null>('compare', {
    default: () => null,
    maxAge: COMPARE_COOKIE_MAX_AGE,
    sameSite: 'lax',
  })

  // Message lu par la région `aria-live` de la barre de comparaison (partagé entre tous les boutons).
  const message = useState<string>('compare-message', () => '')

  // Cookie corrompu ou modifié à la main : ignoré et réinitialisé.
  if (cookie.value !== null && parseCompareIds(cookie.value).length === 0) cookie.value = null

  const ids = computed(() => parseCompareIds(cookie.value))
  const isSelected = (id: number) => ids.value.includes(id)

  const save = (next: number[]) => {
    cookie.value = next.length ? next.join(',') : null
  }

  const toggle = async (id: number) => {
    const result = toggleCompare(ids.value, id)

    // Vider puis réécrire après un tick : sans cela, un même texte annoncé deux fois de suite ne
    // changerait pas dans le DOM et le lecteur d'écran resterait muet la seconde fois.
    message.value = ''

    if (result.rejected) {
      await nextTick()
      message.value = COMPARE_FULL_MESSAGE
    }
    else {
      save(result.ids)
    }

    return result
  }

  /** Remplace toute la sélection (ex. par celle d'un lien partagé ouvert sur /comparer). */
  const replace = (next: number[]) => {
    save(parseCompareIds(next))
    message.value = ''
  }

  const clear = () => {
    save([])
    message.value = ''
  }

  return { ids, message, isSelected, toggle, replace, clear }
}
