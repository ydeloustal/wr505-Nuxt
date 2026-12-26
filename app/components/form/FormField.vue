<script setup lang="ts">
/**
 * Libellé, champ et message d'erreur reliés entre eux. Le champ est fourni par le slot, qui reçoit
 * les attributs à poser avec `v-bind` : `id`, `required`, `aria-invalid` et `aria-describedby`.
 */
const props = defineProps<{
  id: string
  label: string
  error?: string
}>()

const errorId = computed(() => `${props.id}-error`)

const attrs = computed(() => ({
  id: props.id,
  required: true,
  'aria-invalid': props.error ? ('true' as const) : undefined,
  'aria-describedby': props.error ? errorId.value : undefined,
}))
</script>

<template>
  <div class="form-field">
    <label :for="id">{{ label }} <span class="required">(obligatoire)</span></label>
    <slot :attrs="attrs" />
    <p v-if="error" :id="errorId" class="error">{{ error }}</p>
  </div>
</template>

<style scoped>
.form-field {
  display: grid;
  gap: 0.35rem;
}

label {
  font-size: 0.9rem;
  font-weight: 500;
}

.required {
  font-weight: 400;
  color: var(--color-muted);
}

.form-field :slotted(input) {
  width: 100%;
  min-height: 48px;
  padding: 0 0.9rem;
  /* Bordure à plus de 3:1 sur fond blanc : le contour du champ doit rester perceptible. */
  border: 1px solid var(--color-muted);
  border-radius: var(--radius-sm);
  background: #fff;
  font: inherit;
  color: var(--color-text);
}

.form-field :slotted(input[aria-invalid='true']) {
  border-color: var(--color-danger);
}

.error {
  margin: 0;
  color: var(--color-danger);
  font-size: 0.88rem;
}
</style>
