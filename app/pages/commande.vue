<script setup lang="ts">
import type { AddCartResponse } from '~~/types/dummyjson'
import type { FormErrorLink } from '~~/types/form'
import type { CheckoutStep, PaymentMethod, ShippingErrors, ShippingField } from '~~/types/checkout'
import { useAuthStore } from '~~/stores/auth'
import { useCartStore } from '~~/stores/cart'
import {
  buildOrderNumber,
  buildOrderPayload,
  CHECKOUT_STEPS,
  parseStep,
  prefillShipping,
  resolveStep,
  stepLabel,
  stepTitle,
  validateShipping,
} from '~~/utils/checkout'

// Un invité est envoyé sur /connexion?redirect=/commande, puis ramené ici après connexion.
definePageMeta({ middleware: 'auth' })

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const cart = useCartStore()
const { draft, save, reset, claim } = useCheckout()
const { public: { apiBase } } = useRuntimeConfig()

const formatCurrency = (cents: number) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(cents / 100)

const progress = computed(() => ({
  hasItems: cart.items.length > 0,
  isAuthenticated: auth.isAuthenticated,
  shippingConfirmed: draft.value.shippingConfirmed,
  payment: draft.value.payment,
  orderNumber: draft.value.orderNumber,
}))

const requestedStep = computed(() => parseStep(route.query.etape))
// L'URL dit où l'utilisateur veut aller ; on n'affiche jamais une étape dont les précédentes sont incomplètes.
const step = computed<CheckoutStep>(() => resolveStep(requestedStep.value, progress.value))

// Vrai pendant un changement d'étape voulu (goTo) : la normalisation de l'URL ne doit pas le doubler.
let stepping = false

const syncUrl = () => {
  if (stepping) return
  if (route.query.etape !== undefined && requestedStep.value === step.value) return
  if (route.query.etape === undefined && step.value === 1) return
  return navigateTo({ query: { ...route.query, etape: String(step.value) } }, { replace: true })
}

// Le même navigateur peut servir à plusieurs comptes : on ne montre jamais l'adresse du précédent.
if (auth.user) claim(auth.user.id)

// Commande déjà passée puis nouveaux articles ajoutés : c'est une nouvelle commande.
if (draft.value.orderNumber && cart.items.length) reset()

await syncUrl()
watch(step, () => syncUrl())

/** Passe à une autre étape : une entrée d'historique par étape, pour que « précédent » fonctionne. */
const goTo = async (target: CheckoutStep) => {
  stepping = true
  try {
    await router.push({ query: { ...route.query, etape: String(target) } })
  }
  finally {
    stepping = false
  }
}

useHead({ title: () => stepTitle(step.value) })

// À chaque changement d'étape, le focus va sur le titre : le lecteur d'écran annonce la nouvelle étape.
const heading = ref<HTMLHeadingElement | null>(null)
watch(step, async () => {
  await nextTick()
  heading.value?.focus()
})

/* Étape 1 : panier */
const continueFromCart = () => goTo(3)

/* Étape 3 : coordonnées */
const errors = ref<ShippingErrors>({})
const summary = ref<{ focus: () => Promise<void> } | null>(null)

const shippingFieldId = (name: ShippingField) => `shipping-${name}`

const shippingErrorLinks = computed<FormErrorLink[]>(() =>
  FIELDS.flatMap(({ name }) => {
    const message = errors.value[name]
    return message ? [{ fieldId: shippingFieldId(name), message }] : []
  }),
)

const FIELDS: ReadonlyArray<{ name: ShippingField, label: string, autocomplete: string, type: string, inputmode?: 'numeric' | 'tel' }> = [
  { name: 'fullName', label: 'Nom complet', autocomplete: 'name', type: 'text' },
  { name: 'address', label: 'Adresse', autocomplete: 'street-address', type: 'text' },
  { name: 'postalCode', label: 'Code postal', autocomplete: 'postal-code', type: 'text', inputmode: 'numeric' },
  { name: 'city', label: 'Ville', autocomplete: 'address-level2', type: 'text' },
  { name: 'phone', label: 'Téléphone', autocomplete: 'tel', type: 'tel', inputmode: 'tel' },
]

// /auth/login ne renvoie ni adresse ni téléphone : on relit /auth/me si besoin avant de pré-remplir.
const prefill = async () => {
  if (auth.user && !auth.user.address) await auth.fetchMe()
  draft.value.shipping = prefillShipping(draft.value.shipping, auth.user)
  save()
}

watch(step, (current) => {
  if (current === 3) prefill()
}, { immediate: import.meta.client })

const submitShipping = () => {
  errors.value = validateShipping(draft.value.shipping)
  if (shippingErrorLinks.value.length) {
    summary.value?.focus()
    return
  }

  draft.value.shippingConfirmed = true
  save()
  goTo(4)
}

// Modifier une coordonnée déjà validée oblige à la revalider avant de payer.
const onShippingInput = () => {
  draft.value.shippingConfirmed = false
  save()
}

/* Étape 4 : livraison et paiement */
const submitting = ref(false)
// Erreur du choix de paiement (récapitulatif) et erreur réseau (région annoncée) : deux cas distincts.
const paymentError = ref('')
const orderError = ref('')

const PAYMENT_OPTIONS: ReadonlyArray<{ value: PaymentMethod, label: string }> = [
  { value: 'card', label: 'Carte' },
  { value: 'transfer', label: 'Virement' },
]
const paymentErrorLinks = computed<FormErrorLink[]>(() =>
  paymentError.value ? [{ fieldId: 'payment-card', message: paymentError.value }] : [],
)

const onPaymentChange = () => {
  paymentError.value = ''
  save()
}

const placeOrder = async () => {
  if (!draft.value.payment) {
    paymentError.value = 'Choisissez un mode de paiement.'
    summary.value?.focus()
    return
  }
  if (!auth.user) return

  submitting.value = true
  orderError.value = ''

  try {
    const response = await $fetch<AddCartResponse>('/carts/add', {
      baseURL: apiBase,
      method: 'POST',
      body: buildOrderPayload(auth.user.id, cart.items),
    })
    stepping = true
    draft.value = { ...draft.value, orderNumber: buildOrderNumber(response.id, new Date()) }
    save()
    cart.clearCart()
    await goTo(5)
  }
  catch {
    orderError.value = 'La commande n’a pas pu être envoyée. Vérifiez votre connexion puis réessayez.'
  }
  finally {
    submitting.value = false
  }
}

/* Étape 5 : confirmation */
const finish = () => reset()
</script>

<template>
  <main class="checkout-page">
    <nav class="checkout-steps" aria-label="Étapes de la commande">
      <ol>
        <li
          v-for="item in CHECKOUT_STEPS"
          :key="item.step"
          :class="{ done: item.step < step, current: item.step === step }"
          :aria-current="item.step === step ? 'step' : undefined"
        >
          <span class="number" aria-hidden="true">{{ item.step }}</span>
          {{ item.label }}<span v-if="item.step < step" class="sr-only"> (terminée)</span>
        </li>
      </ol>
    </nav>

    <h1 ref="heading" tabindex="-1">{{ stepLabel(step) }}</h1>

    <!-- Étape 1 : panier -->
    <section v-if="step === 1" class="step">
      <div v-if="!cart.items.length" class="empty-state">
        <p>Votre panier est vide.</p>
        <NuxtLink to="/produits" class="btn">Découvrir le catalogue</NuxtLink>
      </div>

      <form v-else class="cart-step" @submit.prevent="continueFromCart">
        <p v-if="cart.stockMessage" class="notice" role="alert">{{ cart.stockMessage }}</p>

        <ul class="lines">
          <li v-for="item in cart.items" :key="item.productId" class="line">
            <img :src="item.thumbnail || 'https://placehold.co/160x160/eee/999?text=Produit'" alt="" width="64" height="64">
            <div class="line-info">
              <p class="line-title">{{ item.title }}</p>
              <p class="line-price">{{ formatCurrency(item.unitPriceCents) }} / unité</p>
            </div>
            <label class="qty">
              <span>Quantité <span class="sr-only">pour {{ item.title }}</span></span>
              <input
                type="number"
                min="1"
                :max="item.stock"
                step="1"
                :value="item.quantity"
                @change="cart.setQuantity(item.productId, Number(($event.target as HTMLInputElement).value))"
              >
            </label>
            <p class="line-total">{{ formatCurrency(item.unitPriceCents * item.quantity) }}</p>
          </li>
        </ul>

        <dl class="totals">
          <div><dt>Sous-total</dt><dd>{{ formatCurrency(cart.summary.grossCents) }}</dd></div>
          <div v-for="discount in cart.summary.discounts" :key="discount.id" class="discount">
            <dt>{{ discount.label }}</dt><dd>−{{ formatCurrency(discount.amountCents) }}</dd>
          </div>
          <div><dt>Livraison</dt><dd>{{ cart.summary.shippingCents ? formatCurrency(cart.summary.shippingCents) : 'Offerte' }}</dd></div>
          <div class="total"><dt>Total</dt><dd>{{ formatCurrency(cart.summary.totalCents) }}</dd></div>
        </dl>

        <div class="actions">
          <NuxtLink to="/panier" class="btn ghost">Modifier le panier</NuxtLink>
          <button type="submit" class="btn">Continuer</button>
        </div>
      </form>
    </section>

    <!-- Étape 2 : seulement si la session expire pendant la commande (sinon le middleware s'en charge) -->
    <section v-else-if="step === 2" class="step">
      <p>Votre session a expiré. Reconnectez-vous pour continuer votre commande.</p>
      <NuxtLink :to="{ path: '/connexion', query: { redirect: '/commande' } }" class="btn">Se connecter</NuxtLink>
    </section>

    <!-- Étape 3 : coordonnées -->
    <section v-else-if="step === 3" class="step">
      <p class="connected">Connecté en tant que {{ auth.user?.firstName }} {{ auth.user?.lastName }}.</p>

      <form class="form" novalidate @submit.prevent="submitShipping">
        <FormErrorSummary ref="summary" :errors="shippingErrorLinks" />

        <FormField
          v-for="field in FIELDS"
          :id="shippingFieldId(field.name)"
          :key="field.name"
          v-slot="{ attrs }"
          :label="field.label"
          :error="errors[field.name]"
        >
          <input
            v-model="draft.shipping[field.name]"
            v-bind="attrs"
            :name="field.name"
            :type="field.type"
            :autocomplete="field.autocomplete"
            :inputmode="field.inputmode"
            @input="onShippingInput"
          >
        </FormField>

        <div class="actions">
          <button type="button" class="btn ghost" @click="goTo(1)">Retour</button>
          <button type="submit" class="btn">Continuer</button>
        </div>
      </form>
    </section>

    <!-- Étape 4 : livraison et paiement -->
    <section v-else-if="step === 4" class="step">
      <form class="form" novalidate @submit.prevent="placeOrder">
        <FormErrorSummary ref="summary" :errors="paymentErrorLinks" />

        <div class="delivery">
          <h2>Livraison standard</h2>
          <p>
            {{ cart.summary.shippingCents ? formatCurrency(cart.summary.shippingCents) : 'Offerte' }},
            à {{ draft.shipping.fullName }}, {{ draft.shipping.address }}, {{ draft.shipping.postalCode }} {{ draft.shipping.city }}.
          </p>
          <p class="total-line">Total à payer : <strong>{{ formatCurrency(cart.summary.totalCents) }}</strong></p>
        </div>

        <!-- `radiogroup` : `aria-invalid` et `aria-required` ne sont pas permis sur un simple groupe. -->
        <fieldset
          class="payment"
          role="radiogroup"
          aria-required="true"
          :aria-invalid="paymentError ? 'true' : undefined"
          :aria-describedby="paymentError ? 'payment-error' : undefined"
        >
          <legend>Mode de paiement (obligatoire)</legend>
          <p class="payment-note">Paiement fictif : aucune donnée bancaire n’est demandée.</p>
          <label v-for="option in PAYMENT_OPTIONS" :key="option.value" class="choice">
            <input :id="`payment-${option.value}`" v-model="draft.payment" type="radio" name="payment" :value="option.value" @change="onPaymentChange">
            {{ option.label }}
          </label>
          <p v-if="paymentError" id="payment-error" class="order-error">{{ paymentError }}</p>
        </fieldset>

        <p class="order-error" role="alert">{{ orderError }}</p>

        <div class="actions">
          <button type="button" class="btn ghost" @click="goTo(3)">Retour</button>
          <button type="submit" class="btn" :disabled="submitting">
            {{ submitting ? 'Envoi de la commande…' : 'Confirmer la commande' }}
          </button>
        </div>
      </form>
    </section>

    <!-- Étape 5 : confirmation -->
    <section v-else-if="step === 5" class="step confirmation">
      <p>Merci, votre commande est enregistrée.</p>
      <p class="order-number">Numéro de commande : <strong>{{ draft.orderNumber }}</strong></p>
      <p>Votre panier a été vidé.</p>
      <NuxtLink to="/produits" class="btn" @click="finish">Continuer mes achats</NuxtLink>
    </section>
  </main>
</template>

<style scoped>
.checkout-page {
  max-width: 820px;
  margin: 0 auto;
  padding: 1.5rem 1.5rem 4rem;
}

.checkout-steps ol {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.25rem;
  margin: 0 0 1.5rem;
  padding: 0;
  list-style: none;
  font-size: 0.9rem;
  color: var(--color-muted);
}

.checkout-steps li {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.checkout-steps .number {
  display: inline-grid;
  place-items: center;
  width: 1.5rem;
  height: 1.5rem;
  border: 1px solid var(--color-border-strong);
  border-radius: 50%;
  font-size: 0.78rem;
}

.checkout-steps .done {
  color: var(--color-text);
}

.checkout-steps .current {
  color: var(--color-text);
  font-weight: 600;
}

.checkout-steps .current .number {
  border-color: var(--color-text);
  background: var(--color-text);
  color: var(--color-bg);
}

h1 {
  margin: 0 0 1.25rem;
  font-size: 1.9rem;
  letter-spacing: -0.02em;
}

h2 {
  margin: 0 0 0.4rem;
  font-size: 1.1rem;
}

.step {
  border-top: 1px solid var(--color-text);
  padding-top: 1.25rem;
}

.lines {
  margin: 0;
  padding: 0;
  list-style: none;
}

.line {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr) auto auto;
  gap: 1rem;
  align-items: center;
  padding: 0.85rem 0;
  border-bottom: 1px solid var(--color-border);
}

.line img {
  width: 64px;
  height: 64px;
  object-fit: cover;
  background: var(--color-tile);
  border-radius: var(--radius-sm);
}

.line p {
  margin: 0;
}

.line-title {
  font-weight: 500;
}

.line-price {
  font-size: 0.85rem;
  color: var(--color-muted);
}

.qty {
  display: grid;
  gap: 0.2rem;
  font-size: 0.8rem;
  color: var(--color-muted);
}

.qty input {
  width: 5rem;
  min-height: 44px;
  padding: 0 0.6rem;
  border: 1px solid var(--color-muted);
  border-radius: var(--radius-sm);
  background: #fff;
  font: inherit;
  color: var(--color-text);
}

.line-total {
  min-width: 5.5rem;
  text-align: right;
  font-weight: 600;
}

.totals {
  display: grid;
  gap: 0.35rem;
  max-width: 340px;
  margin: 1.25rem 0 0 auto;
}

.totals div {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
}

.totals dt,
.totals dd {
  margin: 0;
}

.totals .discount {
  color: var(--color-success);
}

.totals .total {
  padding-top: 0.5rem;
  border-top: 1px solid var(--color-border);
  font-weight: 700;
}

.form {
  display: grid;
  gap: 1rem;
  max-width: 520px;
}

.order-error {
  margin: 0;
  color: var(--color-danger);
  font-size: 0.88rem;
}

.order-error:empty {
  display: none;
}

.connected {
  margin: 0 0 1rem;
  color: var(--color-muted);
}

.delivery p {
  margin: 0 0 0.35rem;
}

.payment {
  display: grid;
  gap: 0.5rem;
  margin: 0;
  padding: 1rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
}

.payment legend {
  padding: 0 0.35rem;
  font-weight: 500;
}

.payment-note {
  margin: 0;
  font-size: 0.88rem;
  color: var(--color-muted);
}

.choice {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 32px;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.75rem;
  margin-top: 1.25rem;
}

.empty-state,
.confirmation {
  display: grid;
  justify-items: start;
  gap: 0.6rem;
}

.empty-state p,
.confirmation p {
  margin: 0;
}

.order-number {
  font-size: 1.15rem;
}

.notice {
  margin: 0 0 1rem;
  color: var(--color-danger);
}

@media (max-width: 640px) {
  .line {
    grid-template-columns: 64px minmax(0, 1fr);
  }

  .qty,
  .line-total {
    grid-column: 2;
    text-align: left;
  }
}
</style>
