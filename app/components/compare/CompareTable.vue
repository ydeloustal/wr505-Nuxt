<script setup lang="ts">
import type { CompareProduct } from '~~/types/dummyjson'
import { buildCompareRows, filterCompareRows } from '~~/utils/compareTable'

const props = defineProps<{
  products: CompareProduct[]
}>()

defineEmits<{
  remove: [id: number]
}>()

const PLACEHOLDER_IMAGE = 'https://placehold.co/600x600/eee/999?text=Produit'

const onlyDifferences = ref(false)

const allRows = computed(() => buildCompareRows(props.products))
const rows = computed(() => filterCompareRows(allRows.value, onlyDifferences.value))
const hiddenCount = computed(() => allRows.value.length - rows.value.length)
</script>

<template>
  <section class="compare-table">
    <div class="toolbar">
      <label class="toggle">
        <input v-model="onlyDifferences" type="checkbox">
        Afficher uniquement les différences
      </label>
      <p v-if="onlyDifferences && hiddenCount" class="hidden-count">
        {{ hiddenCount }} caractéristique{{ hiddenCount > 1 ? 's identiques masquées' : ' identique masquée' }}
      </p>
    </div>

    <!-- tabindex : la zone défile horizontalement sur mobile, elle doit pouvoir l'être au clavier. -->
    <div class="scroll" role="region" aria-labelledby="compare-caption" tabindex="0">
      <table :style="{ '--product-count': products.length }">
        <caption id="compare-caption">
          Comparaison de {{ products.length }} produit{{ products.length > 1 ? 's' : '' }}
          <template v-if="onlyDifferences"> : différences uniquement</template>
        </caption>

        <thead>
          <tr>
            <th scope="col" class="corner">Caractéristique</th>
            <th v-for="product in products" :key="product.id" scope="col" class="product-head">
              <img :src="product.thumbnail || PLACEHOLDER_IMAGE" alt="" width="96" height="96" loading="lazy">
              <NuxtLink :to="{ name: 'produits-id', params: { id: product.id } }" class="product-title">{{ product.title }}</NuxtLink>
              <button type="button" class="link-button remove" :aria-label="`Retirer ${product.title} de la comparaison`" @click="$emit('remove', product.id)">
                Retirer
              </button>
            </th>
          </tr>
        </thead>

        <tbody>
          <tr v-for="row in rows" :key="row.key">
            <th scope="row">{{ row.label }}</th>
            <td v-for="(cell, index) in row.cells" :key="products[index]!.id" :class="{ best: cell.best }">
              <span class="value">{{ cell.text }}</span>
              <span v-if="cell.best" class="best-tag">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
                {{ row.bestLabel }}
              </span>
            </td>
          </tr>
          <tr v-if="!rows.length">
            <td :colspan="products.length + 1" class="no-difference">Ces produits ont exactement les mêmes caractéristiques.</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.compare-table {
  margin-top: 1.5rem;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 1.5rem;
  margin-bottom: 1rem;
}

.toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 44px;
  font-size: 0.92rem;
  font-weight: 500;
  cursor: pointer;
}

.toggle input {
  width: 18px;
  height: 18px;
  margin: 0;
  accent-color: var(--color-text);
}

.hidden-count {
  margin: 0;
  font-size: 0.85rem;
  color: var(--color-muted);
}

.scroll {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}

caption {
  padding-bottom: 0.75rem;
  text-align: left;
  font-size: 0.85rem;
  color: var(--color-muted);
}

th,
td {
  padding: 0.85rem 1rem;
  border-bottom: 1px solid var(--color-border);
  text-align: left;
  vertical-align: top;
  font-size: 0.92rem;
}

thead th {
  border-bottom: 1px solid var(--color-text);
}

.corner {
  width: 180px;
  vertical-align: bottom;
  font-size: 0.75rem;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-muted);
}

tbody th {
  font-weight: 500;
  color: var(--color-muted);
}

.product-head {
  font-weight: 400;
}

.product-head img {
  display: block;
  width: 96px;
  height: 96px;
  object-fit: contain;
  background: var(--color-tile);
  border-radius: var(--radius-sm);
}

.product-title {
  display: block;
  margin-top: 0.6rem;
  font-weight: 600;
  line-height: 1.3;
  text-decoration: none;
}

.product-title:hover {
  text-decoration: underline;
}

.remove {
  min-height: 36px;
  font-size: 0.82rem;
}

td.best {
  background: var(--color-surface-2);
}

td.best .value {
  font-weight: 700;
}

.best-tag {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  margin-top: 0.3rem;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--color-success);
}

.no-difference {
  padding: 2rem 1rem;
  text-align: center;
  color: var(--color-muted);
}

/* Mobile : le tableau garde des colonnes lisibles et défile horizontalement ; la colonne des
   libellés reste figée à gauche pour savoir quelle ligne on lit. */
@media (max-width: 640px) {
  table {
    width: auto;
    min-width: calc(120px + var(--product-count) * 170px);
  }

  .corner,
  tbody th {
    position: sticky;
    left: 0;
    z-index: 1;
    width: 120px;
    background: var(--color-bg);
    box-shadow: inset -1px 0 0 var(--color-border);
  }

  th,
  td {
    padding: 0.75rem;
    font-size: 0.88rem;
  }

  .product-head img {
    width: 72px;
    height: 72px;
  }
}
</style>
