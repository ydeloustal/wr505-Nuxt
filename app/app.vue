<script setup lang="ts">
import { useCartStore } from '~~/stores/cart'

const cart = useCartStore()
</script>

<template>
  <div class="shell">
    <AppHeader />
    <!-- Région toujours présente : un message ajouté en même temps que sa région n'est pas annoncé. -->
    <div class="merge-status" role="status" aria-live="polite" aria-atomic="true">
      <p v-if="cart.mergeMessage" class="merge-message">{{ cart.mergeMessage }}</p>
    </div>
    <NuxtPage />
    <CompareBar />
  </div>
</template>

<style scoped>
.merge-message {
  margin: 12px 0 0;
  padding: 10px 14px;
  border: 1px solid var(--color-success);
  border-radius: var(--radius-sm);
  color: var(--color-success);
  background: var(--color-surface);
}
</style>
