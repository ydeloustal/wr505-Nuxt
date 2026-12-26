import type { ComputedRef } from 'vue'
import { parseRecentlyViewedCookie, pushRecentlyViewed } from '~~/utils/recentlyViewed'

const RECENTLY_VIEWED_COOKIE_MAX_AGE = 60 * 60 * 24 * 30

interface UseRecentlyViewed {
  ids: ComputedRef<number[]>
  record: (id: number) => void
  clear: () => void
}

export const useRecentlyViewed = (): UseRecentlyViewed => {
  const cookie = useCookie<string | number | null>('recently_viewed', {
    default: () => null,
    maxAge: RECENTLY_VIEWED_COOKIE_MAX_AGE,
    sameSite: 'lax',
  })

  // Cookie corrompu ou modifié à la main : ignoré et réinitialisé, la page ne plante jamais.
  if (cookie.value !== null && parseRecentlyViewedCookie(cookie.value).length === 0) cookie.value = null

  const ids = computed(() => parseRecentlyViewedCookie(cookie.value))

  const record = (id: number) => {
    cookie.value = pushRecentlyViewed(ids.value, id).join(',')
  }

  const clear = () => {
    cookie.value = null
  }

  return { ids, record, clear }
}
