<script setup lang="ts">
import type { FormErrorLink } from '~~/types/form'

/**
 * Récapitulatif placé en haut d'un formulaire. Après une soumission invalide, le parent appelle
 * `focus()` : le lecteur d'écran lit le titre, puis chaque erreur est un lien vers son champ.
 */
defineProps<{
  errors: FormErrorLink[]
}>()

const root = ref<HTMLElement | null>(null)

const focus = async (): Promise<void> => {
  // Le récapitulatif n'est dans le DOM qu'une fois les erreurs affichées.
  await nextTick()
  root.value?.focus()
}

const goToField = (fieldId: string) => document.getElementById(fieldId)?.focus()

defineExpose({ focus })
</script>

<template>
  <div v-if="errors.length" ref="root" class="error-summary" role="group" aria-labelledby="error-summary-title" tabindex="-1">
    <h2 id="error-summary-title">{{ errors.length > 1 ? `${errors.length} erreurs à corriger` : '1 erreur à corriger' }}</h2>
    <ul>
      <li v-for="error in errors" :key="error.fieldId">
        <!-- `prevent` : le focus va au champ sans ajouter d'ancre à l'URL ni d'entrée d'historique. -->
        <a :href="`#${error.fieldId}`" @click.prevent="goToField(error.fieldId)">{{ error.message }}</a>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.error-summary {
  padding: 0.9rem 1rem;
  border: 2px solid var(--color-danger);
  border-radius: var(--radius-sm);
  color: var(--color-danger);
}

h2 {
  margin: 0 0 0.4rem;
  font-size: 1rem;
}

ul {
  margin: 0;
  padding-left: 1.1rem;
}

a {
  display: inline-block;
  padding: 0.15rem 0;
}
</style>
