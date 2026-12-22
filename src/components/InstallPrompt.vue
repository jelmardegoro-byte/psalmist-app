<template>
  <q-banner v-if="canInstall" rounded class="install-banner" role="status">
    <template #avatar>
      <q-icon name="install_mobile" size="22px" />
    </template>
    <span class="install-text">Install Psalmist App for quick access on this device.</span>
    <template #action>
      <q-btn flat dense no-caps color="secondary" label="Install" @click="install" />
      <q-btn flat dense round size="sm" icon="close" aria-label="Dismiss install prompt" @click="dismiss" />
    </template>
  </q-banner>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';

const DISMISS_KEY = 'psalmist_install_prompt_dismissed';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const deferredPrompt = ref<BeforeInstallPromptEvent | null>(null);
const canInstall = ref(false);

function handleBeforeInstallPrompt(event: Event): void {
  event.preventDefault();
  deferredPrompt.value = event as BeforeInstallPromptEvent;
  try {
    if (localStorage.getItem(DISMISS_KEY) === '1') return;
  } catch {
    // Ignore storage access errors
  }
  canInstall.value = true;
}

async function install(): Promise<void> {
  const prompt = deferredPrompt.value;
  if (!prompt) return;
  canInstall.value = false;
  await prompt.prompt().catch(() => undefined);
  await prompt.userChoice.catch(() => undefined);
  deferredPrompt.value = null;
}

function dismiss(): void {
  canInstall.value = false;
  try {
    localStorage.setItem(DISMISS_KEY, '1');
  } catch {
    // Ignore storage access errors
  }
}

onMounted(() => {
  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('appinstalled', () => {
    canInstall.value = false;
    deferredPrompt.value = null;
  });
});

onBeforeUnmount(() => {
  window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
});
</script>

<style scoped>
.install-banner {
  background: rgba(13, 44, 70, 0.95);
  border: 1px solid #214561;
  color: #dce7ef;
  border-radius: 12px;
  margin: 10px auto 0;
  max-width: 1240px;
  padding: 0 14px;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25);
}

.install-text {
  font-size: 0.86rem;
}
</style>
