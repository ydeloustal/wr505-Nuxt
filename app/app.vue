<script setup lang="ts">
import { useCartStore } from '~~/stores/cart'

const cart = useCartStore()

const content = ref<HTMLElement | null>(null)

// Avec JavaScript, on place le focus sans ajouter `#contenu` à l'URL (elle porte les filtres et
// l'étape de commande) ; sans JavaScript, l'ancre fonctionne seule.
// On vise le `<main>` de la page : sur le catalogue, les filtres sont placés avant lui.
const skipToContent = () => {
  const target = content.value?.querySelector('main') ?? content.value
  if (!target) return
  target.tabIndex = -1
  target.focus()
}
</script>

<template>
  <div class="shell">
    <!-- Premier élément focusable du site : évite de reparcourir l'en-tête au clavier à chaque page. -->
    <a href="#contenu" class="skip-link" @click.prevent="skipToContent">Aller au contenu</a>
    <AppHeader />
    <!-- Région toujours présente : un message ajouté en même temps que sa région n'est pas annoncé. -->
    <div class="merge-status" role="status" aria-live="polite" aria-atomic="true">
      <p v-if="cart.mergeMessage" class="merge-message">{{ cart.mergeMessage }}</p>
    </div>
    <div id="contenu" ref="content" class="content" tabindex="-1">
      <NuxtPage />
    </div>
    <CompareBar />
  </div>
</template>

<style scoped>
.skip-link {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 60;
  padding: 0.75rem 1.25rem;
  background: var(--color-text);
  color: #fff;
  transform: translateY(-110%);
}

.skip-link:focus {
  transform: none;
}

.content {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

/* Cible du lien d'évitement, jamais atteinte avec Tab : pas de contour autour de toute la page. */
.content:focus,
.content :deep(main:focus) {
  outline: none;
}

.merge-message {
  margin: 12px 0 0;
  padding: 10px 14px;
  border: 1px solid var(--color-success);
  border-radius: var(--radius-sm);
  color: var(--color-success);
  background: var(--color-surface);
}
</style>
