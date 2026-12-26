<script setup lang="ts">
import type { RatingDistribution, RatingValue } from '~~/types/review'
import { RATING_VALUES } from '~~/utils/reviews'

/**
 * Répartition des notes, sans librairie de graphique. Chaque ligne est un vrai `<button>` qui
 * contient sa barre SVG : focus clavier, touches Entrée et Espace, et `aria-pressed` sont natifs.
 *
 * Équivalent textuel : le graphique est une liste dont chaque bouton se lit « 5 étoiles, 21 avis,
 * 38 % ». Les barres n'ajoutent aucune information, elles sont donc masquées aux lecteurs d'écran.
 */
defineProps<{
  distribution: RatingDistribution
  /** Notes actuellement choisies dans le filtre. */
  selected: RatingValue[]
}>()

const emit = defineEmits<{
  toggle: [rating: RatingValue]
}>()
</script>

<template>
  <ul class="histogram" aria-label="Répartition des notes">
    <li v-for="rating in RATING_VALUES" :key="rating">
      <button type="button" class="row" :aria-pressed="selected.includes(rating)" @click="emit('toggle', rating)">
        <span class="mark" aria-hidden="true">{{ selected.includes(rating) ? '✓' : '' }}</span>
        <span class="label">{{ rating }}<span aria-hidden="true">★</span><span class="sr-only"> étoile{{ rating > 1 ? 's' : '' }}, </span></span>
        <!-- viewBox de 100 unités de large : 1 unité = 1 %. La largeur réelle vient de la mise en page. -->
        <svg class="bar" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <rect class="track" width="100" height="10" />
          <rect class="value" :width="distribution[rating].percent" height="10" />
        </svg>
        <span class="numbers">{{ distribution[rating].count }} avis <span class="percent">{{ distribution[rating].percent }} %</span></span>
      </button>
    </li>
  </ul>
</template>

<style scoped>
/* Toutes les couleurs dérivent de `currentColor` : lisible sur fond clair comme sur fond sombre. */
.histogram {
  display: grid;
  gap: 0.25rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.row {
  display: grid;
  grid-template-columns: 1rem 2rem minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  min-height: 44px;
  padding: 0 0.5rem;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  font: inherit;
  font-size: 0.9rem;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.row:hover {
  border-color: color-mix(in srgb, currentColor 45%, transparent);
}

.row:focus-visible {
  outline-color: currentColor;
}

.row[aria-pressed='true'] {
  border-color: currentColor;
  font-weight: 600;
}

.label {
  white-space: nowrap;
}

.bar {
  display: block;
  width: 100%;
  height: 10px;
}

.track,
.value {
  fill: currentColor;
}

.track {
  opacity: 0.14;
}

.numbers {
  min-width: 7rem;
  text-align: right;
  white-space: nowrap;
}

.percent {
  display: inline-block;
  min-width: 3rem;
}
</style>
