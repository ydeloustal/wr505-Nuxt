<script setup lang="ts">
import type { CompareProduct } from '~~/types/dummyjson'
import { isSameSelection, parseCompareIds, toCompareParam } from '~~/utils/compare'

const route = useRoute()
const { ids: selectedIds, replace: replaceSelection } = useCompare()

// `?ids=1,2` ou `?ids=1&ids=2` : les deux formes sont acceptées puis réécrites sous la première.
const rawIds = computed(() => {
  const raw = route.query.ids
  return Array.isArray(raw) ? raw.join(',') : (raw ?? undefined)
})

// L'URL fait foi : c'est elle qui décide des produits affichés, pas le cookie.
const ids = computed(() => parseCompareIds(rawIds.value))

/**
 * Réécrit l'URL sous sa forme canonique (`?ids=1,2,3`, identifiants valides, sans doublon, 3 au
 * plus) sans ajouter d'entrée d'historique. Sans paramètre `ids`, la page part de la sélection
 * en cours (cookie) ; `?ids=` vide est en revanche un choix explicite (dernier produit retiré) et
 * affiche l'état vide.
 */
const normalizeUrl = () => {
  const { ids: _ignored, ...rest } = route.query

  if (rawIds.value === undefined) {
    if (!selectedIds.value.length) return
    return navigateTo({ query: { ...rest, ids: toCompareParam(selectedIds.value) } }, { replace: true })
  }

  const canonical = toCompareParam(ids.value)
  if (rawIds.value === canonical) return

  return navigateTo({ query: { ...rest, ids: canonical } }, { replace: true })
}

await normalizeUrl()
watch(rawIds, () => normalizeUrl())

const { data: results, status, refresh } = await useCompareProducts(() => ids.value)

const products = computed(() =>
  results.value.map(result => result.product).filter((product): product is CompareProduct => product !== null),
)
// Identifiants inexistants (404) : ignorés et retirés de l'URL, comme les identifiants invalides.
const missingIds = computed(() => results.value.filter(result => result.notFound).map(result => result.id))

const dropMissingFromUrl = () => {
  if (!missingIds.value.length) return
  const { ids: _ignored, ...rest } = route.query
  const kept = ids.value.filter(id => !missingIds.value.includes(id))
  return navigateTo({ query: { ...rest, ids: toCompareParam(kept) } }, { replace: true })
}

await dropMissingFromUrl()
watch(missingIds, () => dropMissingFromUrl())

// Échecs temporaires (réseau, 5xx) : signalés avec « Réessayer » sans masquer les autres produits.
const failedIds = computed(() =>
  results.value.filter(result => result.product === null && !result.notFound).map(result => result.id),
)
const isLoading = computed(() => status.value === 'pending')

// Région `aria-live` toujours présente : elle annonce la copie du lien et le remplacement de la sélection.
const announcement = ref('')

const announce = async (text: string) => {
  announcement.value = ''
  await nextTick()
  announcement.value = text
}

// Lien partagé ouvert par quelqu'un qui a déjà sa propre sélection : on ne l'écrase jamais sans le lui demander.
const differsFromSelection = computed(() => ids.value.length > 0 && !isSameSelection(ids.value, selectedIds.value))

const adoptSelection = () => {
  replaceSelection(ids.value)
  announce('Votre sélection a été remplacée par les produits de cette page.')
}

const fallbackUrl = ref('')
const fallbackInput = ref<HTMLInputElement | null>(null)

const copyLink = async () => {
  const url = window.location.href

  try {
    if (!navigator.clipboard?.writeText) throw new Error('Presse-papiers indisponible')
    await navigator.clipboard.writeText(url)
    fallbackUrl.value = ''
    await announce('Lien copié dans le presse-papiers.')
  }
  catch {
    // Repli (contexte non sécurisé, permission refusée) : le lien est affiché, sélectionné, prêt à copier.
    fallbackUrl.value = url
    await announce('Copie automatique impossible : le lien est sélectionné ci-dessous, copiez-le avec Ctrl+C.')
    fallbackInput.value?.focus()
    fallbackInput.value?.select()
  }
}

// Retirer un produit ne touche qu'à l'URL : la sélection du cookie n'est modifiée que sur demande.
const removeProduct = (id: number) => {
  const next = ids.value.filter(current => current !== id)
  const { ids: _ignored, ...rest } = route.query
  return navigateTo({ query: { ...rest, ids: toCompareParam(next) } })
}

useSeoMeta({
  title: 'Comparer des produits | ChampaShop',
  description: 'Comparez jusqu’à trois produits ChampaShop : prix, note, stock et conditions de livraison.',
  robots: 'noindex',
})
</script>

<template>
  <main class="compare-page">
    <nav class="crumbs" aria-label="Fil d’Ariane">
      <NuxtLink to="/produits">← Retour au catalogue</NuxtLink>
    </nav>

    <header class="compare-header">
      <h1>Comparer des produits</h1>
      <button v-if="ids.length" type="button" class="btn ghost" @click="copyLink">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
        Copier le lien
      </button>
    </header>

    <p class="sr-only" role="status" aria-live="polite" aria-atomic="true">{{ announcement }}</p>

    <div v-if="fallbackUrl" class="fallback">
      <label for="compare-share-url">Lien de cette comparaison</label>
      <input id="compare-share-url" ref="fallbackInput" type="text" readonly :value="fallbackUrl" @focus="($event.target as HTMLInputElement).select()">
    </div>

    <section v-if="!ids.length" class="empty-state">
      <h2>Aucun produit à comparer</h2>
      <p>Ajoutez jusqu’à trois produits depuis le catalogue avec le bouton « Comparer ».</p>
      <NuxtLink to="/produits" class="btn">Parcourir le catalogue</NuxtLink>
    </section>

    <template v-else>
      <div v-if="differsFromSelection" class="notice">
        <p v-if="selectedIds.length">Ce lien ne contient pas les mêmes produits que votre sélection en cours.</p>
        <p v-else>Ces produits ne sont pas dans votre sélection.</p>
        <button type="button" class="btn ghost" @click="adoptSelection">Remplacer ma sélection par celle-ci</button>
      </div>

      <p v-if="failedIds.length" class="load-error" role="alert">
        {{ failedIds.length > 1 ? 'Les produits' : 'Le produit' }} n° {{ failedIds.join(', ') }}
        {{ failedIds.length > 1 ? 'n’ont pas pu être chargés.' : 'n’a pas pu être chargé.' }}
        <button type="button" class="link-button" @click="refresh()">Réessayer</button>
      </p>

      <p v-if="isLoading" class="loading" role="status">Chargement des produits…</p>

      <CompareTable v-else-if="products.length" :products="products" @remove="removeProduct" />
    </template>
  </main>
</template>

<style scoped>
.compare-page {
  /* Élément flex de .shell : sans min-width: 0, la largeur minimale du tableau élargirait la page
     au lieu de rester dans sa zone de défilement horizontal. */
  width: 100%;
  min-width: 0;
  max-width: 1180px;
  margin: 0 auto;
  padding: 0 1.5rem 6rem;
}

.crumbs {
  padding-block: 1rem 0.5rem;
  font-size: 0.85rem;
  color: var(--color-muted);
}

.crumbs a {
  display: inline-flex;
  align-items: center;
  min-height: 32px;
  text-decoration: none;
}

.crumbs a:hover {
  color: var(--color-text);
  text-decoration: underline;
}

.compare-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 1.25rem;
  border-bottom: 1px solid var(--color-text);
}

.compare-header h1 {
  margin: 0;
  font-size: clamp(1.6rem, 3vw, 2.1rem);
}

.fallback {
  display: grid;
  gap: 0.35rem;
  margin-top: 1rem;
  font-size: 0.85rem;
  color: var(--color-muted);
}

.fallback input {
  min-height: 44px;
  padding: 0 0.75rem;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-sm);
  font: inherit;
  font-family: var(--font-mono);
  font-size: 0.85rem;
  color: var(--color-text);
}

.notice {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1.5rem;
  margin-top: 1.25rem;
  padding: 0.9rem 1rem;
  background: var(--color-surface-2);
  border: 1px solid var(--color-border);
}

.notice p {
  margin: 0;
  font-size: 0.92rem;
}

.load-error {
  margin: 1.25rem 0 0;
  color: var(--color-danger);
  font-size: 0.9rem;
}

.loading {
  margin: 2rem 0;
  color: var(--color-muted);
}

.empty-state {
  display: grid;
  justify-items: center;
  gap: 0.5rem;
  margin-top: 2rem;
  padding: 3.5rem 1rem;
  border-top: 1px solid var(--color-border);
  border-bottom: 1px solid var(--color-border);
  text-align: center;
  color: var(--color-muted);
}

.empty-state h2 {
  margin: 0;
  color: var(--color-text);
  font-size: 1.4rem;
}

.empty-state p {
  margin: 0 0 1rem;
}

@media (max-width: 640px) {
  .compare-page {
    padding-inline: 1rem;
  }
}
</style>
