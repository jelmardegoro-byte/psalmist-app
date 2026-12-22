<template>
  <q-layout view="lHh Lpr lFf" class="pending-layout">
    <q-page-container>
      <q-page class="flex flex-center pending-page">
        <div class="ambient-glow ambient-glow--blue" aria-hidden="true" />
        <div class="ambient-glow ambient-glow--gold" aria-hidden="true" />

        <section class="pending-card" aria-labelledby="pending-heading">
          <div class="status-icon-wrap" :class="stateClass">
            <q-icon :name="stateIcon" size="32px" />
          </div>

          <div class="eyebrow-pill">
            <span class="eyebrow-dot" :class="stateClass" aria-hidden="true" />
            <span>{{ stateEyebrow }}</span>
          </div>

          <h1 id="pending-heading">{{ stateHeading }}</h1>

          <p class="subtitle">{{ stateMessage }}</p>

          <div v-if="store.user" class="account-box">
            <div class="account-row">
              <span class="account-label">Account</span>
              <span class="account-value">{{ store.user.email }}</span>
            </div>
            <div class="account-row">
              <span class="account-label">Status</span>
              <q-badge
                :color="stateBadgeColor"
                text-color="dark"
                class="text-weight-bold text-uppercase"
              >
                {{ store.user.status }}
              </q-badge>
            </div>
            <div class="account-row">
              <span class="account-label">Plan</span>
              <span class="account-value text-uppercase">
                {{ store.user.subscriptionPlan }} ({{ store.user.subscriptionStatus }})
              </span>
            </div>
          </div>

          <q-btn
            outline
            no-caps
            color="grey-4"
            icon="logout"
            label="Sign out"
            class="full-width signout-btn"
            @click="handleLogout"
          />
        </section>
        <AppFooter />
      </q-page>
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import AppFooter from '@/components/AppFooter.vue';
import { useWorshipStore } from '@/stores/worship';

const router = useRouter();
const store = useWorshipStore();

const isSuspended = computed(() => store.user?.status === 'suspended');
const isExpired = computed(() => Boolean(store.user) && store.subscriptionLapsed);

const stateClass = computed(() => {
  if (isSuspended.value) return 'is-suspended';
  if (isExpired.value) return 'is-expired';
  return 'is-pending';
});
const stateIcon = computed(() => {
  if (isSuspended.value) return 'block';
  if (isExpired.value) return 'event_busy';
  return 'hourglass_top';
});
const stateEyebrow = computed(() => {
  if (isSuspended.value) return 'ACCESS SUSPENDED';
  if (isExpired.value) return 'SUBSCRIPTION EXPIRED';
  return 'PENDING APPROVAL';
});
const stateHeading = computed(() => {
  if (isSuspended.value) return 'Account Suspended';
  if (isExpired.value) return 'Subscription Expired';
  return 'Waiting for Approval';
});
const stateMessage = computed(() => {
  if (isSuspended.value) {
    return 'Your account access or subscription is currently suspended. Please contact the Super User administrator to restore access.';
  }
  if (isExpired.value) {
    return 'Your subscription has expired, so workspace access is paused. Please contact the Super User administrator to renew your plan.';
  }
  return 'Your Google account is signed in, but a Super User needs to approve your access and subscription plan before you can enter the workspace.';
});
const stateBadgeColor = computed(() => {
  if (isSuspended.value) return 'negative';
  if (isExpired.value) return 'deep-orange';
  return 'warning';
});

watch(
  () => store.hasActiveAccess,
  (active) => {
    if (active) {
      void router.replace('/dashboard');
    }
  },
  { immediate: true },
);

async function handleLogout(): Promise<void> {
  await store.logout();
  await router.replace('/login');
}
</script>

<style scoped>
.pending-layout,
.pending-page {
  min-height: 100dvh;
}

.pending-page {
  position: relative;
  overflow: hidden;
  flex-direction: column;
  gap: 16px;
  padding: 32px 16px 24px;
  background:
    radial-gradient(circle at 18% 15%, rgba(25, 118, 210, 0.24), transparent 44%),
    radial-gradient(circle at 84% 18%, rgba(212, 160, 23, 0.16), transparent 36%),
    linear-gradient(155deg, #07111e 0%, #0d1b2a 55%, #122337 100%);
}

.ambient-glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(70px);
  pointer-events: none;
  opacity: 0.45;
}

.ambient-glow--blue {
  width: 340px;
  height: 340px;
  top: -90px;
  left: -80px;
  background: #1976d2;
}

.ambient-glow--gold {
  width: 280px;
  height: 280px;
  right: -70px;
  bottom: 40px;
  background: #d4a017;
}

.pending-card {
  position: relative;
  z-index: 1;
  width: min(440px, 100%);
  padding: 34px 28px 28px;
  border-radius: 22px;
  text-align: center;
  color: #f4f7fb;
  background: rgba(13, 27, 42, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow:
    0 24px 60px rgba(3, 8, 15, 0.55),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(18px);
}

.status-icon-wrap {
  width: 68px;
  height: 68px;
  margin: 0 auto 16px;
  border-radius: 50%;
  display: grid;
  place-items: center;
}

.status-icon-wrap.is-pending {
  background: rgba(242, 192, 55, 0.15);
  color: #f6c945;
  border: 1px solid rgba(246, 201, 69, 0.35);
}

.status-icon-wrap.is-suspended {
  background: rgba(244, 67, 54, 0.15);
  color: #ef9a9a;
  border: 1px solid rgba(244, 67, 54, 0.35);
}

.status-icon-wrap.is-expired {
  background: rgba(255, 152, 0, 0.16);
  color: #ffb74d;
  border: 1px solid rgba(255, 152, 0, 0.4);
}

.eyebrow-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.09em;
  color: #dbe8f5;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.eyebrow-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #f6c945;
}

.eyebrow-dot.suspended,
.eyebrow-dot.is-suspended {
  background: #ef5350;
}

.eyebrow-dot.is-expired {
  background: #ffa726;
}

h1 {
  margin: 14px 0 8px;
  font-size: 1.6rem;
  font-weight: 700;
  line-height: 1.2;
}

.subtitle {
  margin: 0 0 22px;
  color: #b5c6d6;
  font-size: 0.92rem;
  line-height: 1.55;
}

.account-box {
  margin-bottom: 20px;
  padding: 14px 16px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 10px;
  text-align: left;
}

.account-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 0.85rem;
}

.account-label {
  color: #8ea5bc;
}

.account-value {
  color: #eef4fa;
  font-weight: 600;
  word-break: break-all;
  text-align: right;
}

.signout-btn {
  border-radius: 12px;
  min-height: 44px;
}
</style>
