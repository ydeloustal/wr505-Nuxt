<script setup lang="ts">
import type { Review } from '~~/types/dummyjson'
import { formatDate, formatRating } from '~~/utils/format'
import { REVIEW_SORT_OPTIONS } from '~~/utils/reviewQuery'
import { computeAverageRating, computeRatingDistribution, filterReviews, RATING_VALUES, sortReviews } from '~~/utils/reviews'

const props = defineProps<{
  reviews: Review[]
}>()

const { filters, setSort, toggle, reset } = useReviewFilters()

const average = computed(() => computeAverageRating(props.reviews))
const distribution = computed(() => computeRatingDistribution(props.reviews))
const visibleReviews = computed(() =>
  sortReviews(filterReviews(props.reviews, filters.value.ratings), filters.value.sort),
)

const plural = (count: number) => (count > 1 ? 's' : '')

const onSortChange = (event: Event) => {
  const { value } = event.target as HTMLSelectElement
  const option = REVIEW_SORT_OPTIONS.find(candidate => candidate.value === value)
  if (option) setSort(option.value)
}
</script>

<template>
  <section class="reviews" aria-labelledby="reviews-title">
    <h2 id="reviews-title">Avis clients</h2>

    <p v-if="average === null" class="empty">Ce produit n’a pas encore reçu d’avis.</p>

    <template v-else>
      <p class="summary">
        <span class="sr-only">Note moyenne : </span>
        <strong>{{ formatRating(average) }}</strong>
        <span class="count">{{ reviews.length }} avis</span>
      </p>

      <div class="layout">
        <div class="controls">
          <fieldset class="ratings">
            <legend>Filtrer par note</legend>
            <label v-for="rating in RATING_VALUES" :key="rating" class="rating-option">
              <input type="checkbox" :checked="filters.ratings.includes(rating)" @change="toggle(rating)">
              {{ rating }} étoile{{ plural(rating) }} ({{ distribution[rating].count }})
            </label>
          </fieldset>
          <button type="button" class="link-button" @click="reset">Réinitialiser<span class="sr-only"> le filtre par note</span></button>
        </div>

        <div class="results">
          <div class="toolbar">
            <!-- Région toujours présente : le nouveau nombre d'avis est annoncé à chaque filtre. -->
            <p role="status" class="shown">{{ visibleReviews.length }} avis affiché{{ plural(visibleReviews.length) }} sur {{ reviews.length }}</p>
            <label class="sort">
              <span>Trier par</span>
              <select :value="filters.sort" @change="onSortChange">
                <option v-for="option in REVIEW_SORT_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
              </select>
            </label>
          </div>

          <p v-if="!visibleReviews.length" class="empty">
            Aucun avis ne correspond à ce filtre. Choisissez une autre note ou réinitialisez le filtre.
          </p>
          <ul v-else class="list">
            <li v-for="(review, index) in visibleReviews" :key="index" class="review">
              <p class="review-rating"><span class="sr-only">Note : </span>{{ review.rating }} sur 5</p>
              <p class="comment">{{ review.comment }}</p>
              <p class="author">{{ review.reviewerName }} · <time :datetime="review.date">{{ formatDate(review.date) }}</time></p>
            </li>
          </ul>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.reviews {
  padding-top: 2rem;
  border-top: 1px solid var(--color-text);
}

h2 {
  margin: 0;
  font-size: 1.25rem;
}

.summary {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.25rem 0.75rem;
  margin: 0.5rem 0 1.5rem;
}

.summary strong {
  font-size: 1.6rem;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.count,
.shown,
.author {
  color: var(--color-muted);
}

.layout {
  display: grid;
  grid-template-columns: minmax(0, 20rem) minmax(0, 1fr);
  gap: 3rem;
  align-items: start;
}

.ratings {
  margin: 0;
  padding: 0;
  border: 0;
}

.ratings legend {
  padding: 0;
  font-weight: 500;
}

.rating-option {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 44px;
  cursor: pointer;
}

.rating-option input {
  width: 18px;
  height: 18px;
  accent-color: var(--color-text);
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 1rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid var(--color-border);
}

.shown {
  margin: 0;
  font-size: 0.9rem;
}

.sort {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 0.9rem;
}

.sort select {
  min-height: 44px;
  padding: 0 0.75rem;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  font: inherit;
  color: var(--color-text);
}

.list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.review {
  padding: 1.1rem 0;
  border-bottom: 1px solid var(--color-border);
}

.review p {
  margin: 0;
}

.review-rating {
  font-size: 0.9rem;
  font-weight: 600;
}

.review .comment {
  margin: 0.3rem 0 0.4rem;
  max-width: 42rem;
  overflow-wrap: anywhere;
}

.author {
  font-size: 0.85rem;
}

.empty {
  margin: 1.25rem 0 0;
  color: var(--color-muted);
}

@media (max-width: 900px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
    gap: 1.25rem;
  }
}
</style>
