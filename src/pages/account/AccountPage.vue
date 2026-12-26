<template>
  <q-page>
    <div class="screen-container account-container">
      <div class="screen-header">
        <div>
          <h1 class="screen-title">My Account</h1>
          <p class="screen-subtitle">Your profile, plan, and workspace preferences.</p>
        </div>
      </div>

      <section v-if="user" class="account-card dark-panel q-mt-md">
        <div class="profile-row">
          <q-avatar size="64px" class="profile-avatar">
            <img
              v-if="user.photoURL && !avatarFailed"
              :src="user.photoURL"
              alt=""
              referrerpolicy="no-referrer"
              @error="avatarFailed = true"
            />
            <span v-else class="profile-initials">{{ initials }}</span>
          </q-avatar>
          <div class="profile-copy">
            <h2 class="profile-name">{{ user.name }}</h2>
            <p class="profile-email">{{ user.email }}</p>
            <div class="profile-badges">
              <q-badge color="primary" class="text-uppercase">{{ user.role }}</q-badge>
              <q-badge :color="statusColor" :text-color="statusTextColor" class="text-uppercase">
                {{ user.status }}
              </q-badge>
            </div>
          </div>
        </div>

        <q-separator dark class="q-my-md" />

        <div class="plan-grid">
          <div class="plan-tile">
            <span class="tile-label">Plan</span>
            <span class="tile-value text-uppercase">{{ user.subscriptionPlan }}</span>
          </div>
          <div class="plan-tile">
            <span class="tile-label">Subscription</span>
            <span class="tile-value text-uppercase">{{ user.subscriptionStatus }}</span>
          </div>
          <div class="plan-tile">
            <span class="tile-label">Expires</span>
            <span class="tile-value">
              {{ user.subscriptionExpiresAt ? formatDate(user.subscriptionExpiresAt) : '—' }}
            </span>
          </div>
          <div class="plan-tile">
            <span class="tile-label">Days Left</span>
            <span class="tile-value" :class="{ 'text-warning': isExpiringSoon }">
              {{ daysLeftLabel }}
            </span>
          </div>
        </div>

        <div v-if="isExpiringSoon" class="expiry-note q-mt-md">
          <q-icon name="event_busy" size="18px" />
          <span>
            Your subscription {{ daysLeftText }}. Contact your Super User administrator to renew.
          </span>
        </div>
      </section>

      <section v-else class="dark-panel empty-panel q-mt-md">
        <q-icon name="person_off" size="36px" color="secondary" />
        <p class="q-ma-none">No account information available.</p>
      </section>

      <div class="account-actions q-mt-lg">
        <q-btn
          outline
          no-caps
          color="secondary"
          icon="library_music"
          label="Song Library"
          @click="router.push('/songs')"
        />
        <q-btn
          outline
          no-caps
          color="secondary"
          icon="history"
          label="Set List History"
          @click="router.push('/history')"
        />
        <q-btn
          flat
          no-caps
          color="negative"
          icon="logout"
          label="Sign Out"
          class="signout-action"
          @click="handleLogout"
        />
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useWorshipStore } from '@/stores/worship';

const router = useRouter();
const store = useWorshipStore();

const avatarFailed = ref(false);
const user = computed(() => store.user);

const initials = computed(() => {
  const name = user.value?.name?.trim();
  if (!name) return '';
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part: string) => part[0]?.toUpperCase() ?? '')
    .join('');
});

const statusColor = computed(() => {
  const status = user.value?.status;
  if (status === 'active') return 'positive';
  if (status === 'pending') return 'warning';
  return 'negative';
});
const statusTextColor = computed(() => (user.value?.status === 'pending' ? 'dark' : 'white'));

const daysLeft = computed(() => store.subscriptionDaysLeft);
const isExpiringSoon = computed(() => daysLeft.value !== null && daysLeft.value <= 14);

const daysLeftLabel = computed(() => {
  if (daysLeft.value === null) return '—';
  if (daysLeft.value < 0) return 'Expired';
  if (daysLeft.value === 0) return 'Today';
  return `${daysLeft.value} day${daysLeft.value === 1 ? '' : 's'}`;
});

const daysLeftText = computed(() => {
  if (daysLeft.value === null) return '';
  if (daysLeft.value <= 0) return 'expires today';
  return `expires in ${daysLeft.value} day${daysLeft.value === 1 ? '' : 's'}`;
});

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

async function handleLogout(): Promise<void> {
  await store.logout();
  await router.replace('/login');
}
</script>

<style scoped>
.account-container {
  max-width: 720px;
}

.account-card {
  padding: 22px 24px;
}

.profile-row {
  display: flex;
  align-items: center;
  gap: 18px;
}

.profile-avatar {
  flex: none;
  background: rgba(195, 163, 91, 0.22);
  color: #f0d995;
  border: 1px solid rgba(195, 163, 91, 0.35);
}

.profile-initials {
  font-size: 1.2rem;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.profile-copy {
  min-width: 0;
}

.profile-name {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
}

.profile-email {
  margin: 3px 0 8px;
  color: #9fb4c3;
  font-size: 0.9rem;
  word-break: break-all;
}

.profile-badges {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.plan-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 10px;
}

.plan-tile {
  background: rgba(7, 29, 48, 0.55);
  border: 1px solid #214561;
  border-radius: 10px;
  padding: 10px 12px;
  display: grid;
  gap: 3px;
}

.tile-label {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: #9fb4c3;
}

.tile-value {
  font-size: 0.95rem;
  font-weight: 700;
  color: #f4f8fb;
}

.expiry-note {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 10px;
  background: rgba(255, 152, 0, 0.12);
  border: 1px solid rgba(255, 183, 77, 0.38);
  color: #ffd28a;
  font-size: 0.86rem;
}

.account-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  align-items: center;
}

.signout-action {
  margin-left: auto;
}

@media (max-width: 600px) {
  .account-card {
    padding: 16px;
  }

  .signout-action {
    margin-left: 0;
  }
}
</style>

