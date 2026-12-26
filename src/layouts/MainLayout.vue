<template>
  <q-layout view="lHh Lpr lFf">
    <q-header class="app-header">
      <q-toolbar class="header-toolbar">
        <div class="header-left">
          <q-btn
            v-if="route.path !== '/dashboard'"
            flat
            round
            dense
            icon="arrow_back"
            class="mobile-only-nav"
            aria-label="Back to dashboard"
            @click="router.push('/dashboard')"
          />
          <button
            type="button"
            class="brand-link"
            aria-label="Go to dashboard"
            @click="router.push('/dashboard')"
          >
            <img class="header-logo" src="~@/assets/church-logo.png" alt="" />
            <span class="header-title">Psalmist App</span>
          </button>
        </div>

        <nav class="desktop-nav" aria-label="Main navigation">
          <router-link
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="nav-link"
            :class="{ active: route.path === item.to }"
          >
            <q-icon :name="item.icon" size="18px" />
            <span>{{ item.label }}</span>
          </router-link>
        </nav>

        <div class="header-right">
          <div
            v-if="!isOnline"
            class="offline-pill"
            role="status"
            aria-label="Offline mode"
          >
            <q-icon name="cloud_off" size="15px" />
            <span class="offline-label">Offline</span>
            <q-tooltip>Offline mode — cached songs and projector remain available</q-tooltip>
          </div>
          <q-btn flat no-caps dense class="account-pill" aria-label="Account menu">
            <q-avatar size="26px" class="account-avatar">
              <img
                v-if="store.user?.photoURL && !avatarFailed"
                :src="store.user.photoURL"
                alt=""
                referrerpolicy="no-referrer"
                @error="avatarFailed = true"
              />
              <span v-else-if="userInitials" class="account-initials">{{ userInitials }}</span>
              <q-icon v-else name="person" size="16px" />
            </q-avatar>
            <span v-if="store.user?.name" class="user-name">{{ store.user.name }}</span>
            <q-icon name="expand_more" size="16px" class="text-grey-4" />

            <q-menu dark class="account-menu">
              <q-list style="min-width: 210px">
                <q-item v-if="store.user">
                  <q-item-section>
                    <q-item-label class="text-weight-medium">{{ store.user.name }}</q-item-label>
                    <q-item-label caption class="text-grey-4">{{ store.user.email }}</q-item-label>
                    <q-item-label caption class="q-mt-xs">
                      <q-badge color="primary" class="text-uppercase q-mr-xs">
                        {{ store.user.role }}
                      </q-badge>
                      <q-badge color="blue-grey-7" class="text-uppercase">
                        {{ store.user.subscriptionPlan }}
                      </q-badge>
                    </q-item-label>
                  </q-item-section>
                </q-item>
                <q-separator dark />
                <q-item clickable v-close-popup @click="shortcutsOpen = true">
                  <q-item-section avatar>
                    <q-icon name="keyboard" />
                  </q-item-section>
                  <q-item-section>Keyboard Shortcuts</q-item-section>
                </q-item>
                <q-item clickable v-close-popup :to="{ path: '/account' }">
                  <q-item-section avatar>
                    <q-icon name="manage_accounts" />
                  </q-item-section>
                  <q-item-section>My Account</q-item-section>
                </q-item>
                <q-item clickable v-close-popup @click="logout">
                  <q-item-section avatar>
                    <q-icon name="logout" color="red-3" />
                  </q-item-section>
                  <q-item-section class="text-red-2">Log out</q-item-section>
                </q-item>
              </q-list>
            </q-menu>
          </q-btn>
        </div>
      </q-toolbar>
    </q-header>

    <q-page-container class="app-page-container">
      <InstallPrompt />
      <router-view />
      <AppFooter />
    </q-page-container>

    <q-footer class="mobile-bottom-nav">
      <nav class="bottom-nav-grid" aria-label="Mobile navigation">
        <router-link
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="bottom-nav-item"
          :class="{ active: route.path === item.to }"
        >
          <q-icon :name="item.icon" size="21px" />
          <span>{{ item.label }}</span>
        </router-link>
      </nav>
    </q-footer>

    <ShortcutsHelpDialog v-model="shortcutsOpen" />
  </q-layout>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppFooter from '@/components/AppFooter.vue';
import InstallPrompt from '@/components/InstallPrompt.vue';
import ShortcutsHelpDialog from '@/components/ShortcutsHelpDialog.vue';
import { useWorshipStore } from '@/stores/worship';

const route = useRoute();
const router = useRouter();
const store = useWorshipStore();
const avatarFailed = ref(false);
const shortcutsOpen = ref(false);
const isOnline = ref(typeof navigator === 'undefined' ? true : navigator.onLine);

function updateOnlineStatus(): void {
  isOnline.value = navigator.onLine;
}

function handleShortcutKeydown(event: KeyboardEvent): void {
  const target = event.target as HTMLElement | null;
  const isTyping =
    target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable;
  if (event.key === '?' && !isTyping) {
    event.preventDefault();
    shortcutsOpen.value = true;
  }
}

onMounted(() => {
  window.addEventListener('online', updateOnlineStatus);
  window.addEventListener('offline', updateOnlineStatus);
  window.addEventListener('keydown', handleShortcutKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener('online', updateOnlineStatus);
  window.removeEventListener('offline', updateOnlineStatus);
  window.removeEventListener('keydown', handleShortcutKeydown);
});

watch(
  () => store.user?.photoURL,
  () => {
    avatarFailed.value = false;
  },
);

const userInitials = computed(() => {
  const name = store.user?.name?.trim();
  if (!name) return '';
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part: string) => part[0]?.toUpperCase() ?? '')
    .join('');
});

const navItems = computed(() => {
  const items = [
    { label: 'Home', icon: 'home', to: '/dashboard' },
    { label: 'Chords', icon: 'music_note', to: '/chord-sheet' },
    { label: 'Songs', icon: 'library_music', to: '/songs' },
    { label: 'Set Lists', icon: 'playlist_add', to: '/setlists' },
    { label: 'Project', icon: 'present_to_all', to: '/project' },
    { label: 'History', icon: 'history', to: '/history' },
  ];
  if (store.isSuperUser) {
    items.push({ label: 'Users', icon: 'manage_accounts', to: '/users' });
  }
  return items;
});

function logout(): void {
  void store.logout().then(() => router.replace('/login'));
}
</script>

<style scoped>
.header-toolbar {
  max-width: 1240px;
  margin: 0 auto;
  width: 100%;
  min-height: 60px;
  gap: 12px;
  justify-content: space-between;
}

.header-left,
.header-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.brand-link {
  display: flex;
  align-items: center;
  gap: 10px;
  border: 0;
  background: transparent;
  color: inherit;
  padding: 4px 6px;
  border-radius: 10px;
  cursor: pointer;
}

.brand-link:hover {
  background: rgba(255, 255, 255, 0.06);
}

.header-logo {
  display: block;
  width: 34px;
  height: 34px;
  border-radius: 50%;
}

.header-title {
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: 0.01em;
  white-space: nowrap;
}

.desktop-nav {
  display: flex;
  align-items: center;
  gap: 4px;
}

.nav-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  border-radius: 8px;
  color: #b8c8d4;
  text-decoration: none;
  font-size: 0.9rem;
  font-weight: 500;
  transition: background 0.15s ease, color 0.15s ease;
  outline: none;
}

.nav-link:hover {
  background: rgba(255, 255, 255, 0.07);
  color: #f4f8fb;
}

.nav-link:focus-visible {
  background: rgba(195, 163, 91, 0.12);
  outline: 2px solid rgba(195, 163, 91, 0.4);
  outline-offset: 2px;
}

.nav-link.active {
  background: rgba(195, 163, 91, 0.16);
  color: #f0d995;
  font-weight: 600;
}

.offline-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(195, 163, 91, 0.16);
  border: 1px solid rgba(240, 217, 149, 0.3);
  color: #f0d995;
  font-size: 0.76rem;
  font-weight: 600;
  white-space: nowrap;
  transition: all 0.15s ease;
}

.offline-pill:hover {
  background: rgba(195, 163, 91, 0.24);
  border-color: rgba(240, 217, 149, 0.5);
}

.offline-pill:focus-visible {
  outline: 2px solid rgba(195, 163, 91, 0.4);
  outline-offset: 2px;
}

.account-pill {
  padding: 4px 8px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.08);
  gap: 8px;
}

.account-avatar {
  background: rgba(195, 163, 91, 0.22);
  color: #f0d995;
}

.account-initials {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.account-menu {
  background: #0d2c46;
  border: 1px solid #214561;
}

.user-name {
  color: #dce7ef;
  font-size: 0.84rem;
  font-weight: 500;
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mobile-only-nav {
  display: none;
}

.mobile-bottom-nav {
  display: none;
  background: rgba(9, 43, 70, 0.94);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-top: 1px solid #214561;
  padding-bottom: env(safe-area-inset-bottom);
}

.bottom-nav-grid {
  display: flex;
  align-items: stretch;
  height: 58px;
  overflow-x: auto;
  scrollbar-width: none;
}

.bottom-nav-grid::-webkit-scrollbar {
  display: none;
}

.bottom-nav-item {
  flex: 1 1 0;
  min-width: 0;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 0 4px;
  color: #9fb4c3;
  text-decoration: none;
  font-size: 0.68rem;
  font-weight: 500;
  white-space: nowrap;
  outline: none;
  -webkit-tap-highlight-color: transparent;
  transition: color 0.15s ease;
}

.bottom-nav-item:hover {
  color: #f0d995;
}

.bottom-nav-item.active {
  color: #f0d995;
  font-weight: 700;
}

.bottom-nav-item.active::before {
  content: '';
  position: absolute;
  top: 0;
  width: 28px;
  height: 2.5px;
  border-radius: 0 0 3px 3px;
  background: #c3a35b;
}

.bottom-nav-item:focus-visible {
  background: rgba(195, 163, 91, 0.12);
  outline: none;
}

@media (max-width: 860px) {
  .desktop-nav,
  .user-name,
  .offline-label {
    display: none;
  }

  .mobile-only-nav {
    display: inline-flex;
  }

  .mobile-bottom-nav {
    display: block;
  }

  .app-page-container {
    padding-bottom: calc(68px + env(safe-area-inset-bottom));
  }
}

@media (prefers-reduced-motion: reduce) {
  .ring-spin {
    animation: none;
  }
}
</style>
