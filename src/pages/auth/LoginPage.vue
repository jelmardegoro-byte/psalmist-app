<template>
  <q-layout view="lHh Lpr lFf" class="login-layout">
    <q-page-container>
      <q-page class="flex flex-center login-page">
        <div class="ambient-glow ambient-glow--blue" aria-hidden="true" />
        <div class="ambient-glow ambient-glow--gold" aria-hidden="true" />

        <section class="login-card" aria-labelledby="login-heading">
          <div class="brand-halo">
            <div class="brand-mark">
              <img
                src="~@/assets/church-logo.png"
                alt="Maranatha Family Church International Ministries"
              />
            </div>
          </div>

          <div class="eyebrow-pill">
            <span class="eyebrow-dot" aria-hidden="true" />
            <span>PRAISE &amp; WORSHIP</span>
          </div>

          <h1 id="login-heading">Welcome to Psalmist App</h1>
          <p class="subtitle">
            Sign in with your Google account to manage songs, transpose chord sheets, and build set
            lists.
          </p>

          <q-banner
            v-if="authError"
            rounded
            dense
            class="error-banner q-mb-md text-left"
            role="alert"
          >
            <template #avatar>
              <q-icon name="error_outline" color="red-3" />
            </template>
            <span class="error-text">{{ authError }}</span>
            <template #action>
              <q-btn
                flat
                dense
                round
                size="sm"
                icon="close"
                color="red-2"
                aria-label="Dismiss error"
                @click="authError = ''"
              />
            </template>
          </q-banner>

          <q-btn
            class="google-button full-width"
            unelevated
            no-caps
            :loading="signingIn"
            :disable="signingIn"
            @click="loginWithGoogle"
          >
            <svg class="google-icon" viewBox="0 0 48 48" aria-hidden="true">
              <path
                fill="#FFC107"
                d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z"
              />
              <path
                fill="#34A853"
                d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z"
              />
              <path
                fill="#4A90E2"
                d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z"
              />
              <path
                fill="#EA4335"
                d="M24 12c3 0 5.6 1 7.7 3.1l5.8-5.8A19.3 19.3 0 0 0 24 4 20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12Z"
              />
            </svg>
            <span>{{ signingIn ? 'Connecting to Google…' : 'Continue with Google' }}</span>
          </q-btn>
          <p class="mobile-signin-note">
            On mobile, Google sign-in opens in this tab and returns here.
          </p>

          <div class="feature-strip" aria-label="Included tools">
            <span><q-icon name="library_music" size="14px" /> Song Library</span>
            <span><q-icon name="music_note" size="14px" /> Chord Sheets</span>
            <span><q-icon name="queue_music" size="14px" /> Set Lists</span>
          </div>

          <div class="card-divider" />

          <p v-if="!isFirebaseConfigured" class="setup-note">
            Firebase is not configured yet. Add your web app keys to <code>.env</code> and enable
            Google sign-in.
          </p>
          <p v-else class="privacy-note">
            Secured with Google Sign-In. Songs and set lists sync to the cloud with offline browser
            backup.
          </p>
        </section>
        <AppFooter />
      </q-page>
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import AppFooter from '@/components/AppFooter.vue';
import {
  completeGoogleRedirectSignIn,
  formatFirebaseAuthError,
  isFirebaseConfigured,
} from '@/services/firebaseAuth';
import { useWorshipStore } from '@/stores/worship';

const router = useRouter();
const store = useWorshipStore();
const signingIn = ref(false);
const authError = ref('');

onMounted(async () => {
  try {
    const redirectedUser = await completeGoogleRedirectSignIn();
    if (redirectedUser) {
      await store.initializeAuth();
      await router.replace(store.hasActiveAccess ? '/dashboard' : '/pending');
    }
  } catch (error) {
    authError.value = formatFirebaseAuthError(error);
  }
});

async function loginWithGoogle(): Promise<void> {
  authError.value = '';
  signingIn.value = true;
  try {
    const signedIn = await store.loginWithGoogle();
    if (signedIn) {
      await router.replace(store.hasActiveAccess ? '/dashboard' : '/pending');
    }
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;

    authError.value = formatFirebaseAuthError(error);
  } finally {
    signingIn.value = false;
  }
}
</script>

<style scoped>
.login-layout,
.login-page {
  min-height: 100dvh;
}

.login-page {
  position: relative;
  overflow: hidden;
  flex-direction: column;
  gap: 16px;
  padding: max(20px, env(safe-area-inset-top)) 16px max(20px, env(safe-area-inset-bottom));
  background:
    radial-gradient(circle at 50% 0%, rgba(8, 127, 189, 0.22), transparent 55%),
    radial-gradient(circle at 85% 90%, rgba(195, 163, 91, 0.12), transparent 45%), #071d30;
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
  top: -110px;
  left: -80px;
  background: #087fbd;
}

.ambient-glow--gold {
  width: 280px;
  height: 280px;
  bottom: -100px;
  right: -70px;
  background: #c3a35b;
  opacity: 0.2;
}

.login-card {
  position: relative;
  z-index: 1;
  width: min(430px, 100%);
  padding: 36px 32px 28px;
  text-align: center;
  background: rgba(13, 44, 70, 0.88);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.42),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  border-radius: 22px;
  animation: cardEnter 0.45s cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes cardEnter {
  from {
    opacity: 0;
    transform: translateY(12px) scale(0.985);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.brand-halo {
  width: 110px;
  height: 110px;
  margin: 0 auto 18px;
  padding: 4px;
  border-radius: 50%;
  background: linear-gradient(145deg, rgba(195, 163, 91, 0.7), rgba(8, 127, 189, 0.35));
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.36);
}

.brand-mark {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  overflow: hidden;
  background: #071d30;
}

.brand-mark img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.eyebrow-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 12px;
  margin-bottom: 12px;
  border-radius: 999px;
  background: rgba(195, 163, 91, 0.12);
  border: 1px solid rgba(195, 163, 91, 0.28);
  color: #dfc37d;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.14em;
}

.eyebrow-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #c3a35b;
}

h1 {
  font-size: 1.65rem;
  line-height: 1.2;
  margin: 0;
  font-weight: 700;
  letter-spacing: -0.015em;
  color: #f4f8fb;
  text-wrap: balance;
}

.subtitle {
  color: #b8c8d4;
  font-size: 0.92rem;
  line-height: 1.5;
  margin: 10px 0 24px;
  text-wrap: balance;
}

.error-banner {
  background: rgba(185, 28, 28, 0.22);
  border: 1px solid rgba(248, 113, 113, 0.4);
  color: #fecaca;
}

.error-text {
  font-size: 0.83rem;
  line-height: 1.4;
}

.google-button {
  min-height: 50px;
  border: 1px solid rgba(255, 255, 255, 0.85);
  border-radius: 12px;
  background: #ffffff;
  color: #1f2937;
  font-size: 0.96rem;
  font-weight: 600;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2);
  transition:
    transform 0.16s ease,
    box-shadow 0.16s ease,
    background-color 0.16s ease;
}

.google-button :deep(.q-btn__content) {
  gap: 10px;
}

.google-button:hover:not(:disabled) {
  background: #f8fafc;
  transform: translateY(-1px);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.28);
}

.google-button:active:not(:disabled) {
  transform: translateY(0);
}

.google-icon {
  width: 20px;
  height: 20px;
  flex: none;
}

.mobile-signin-note {
  display: none;
  margin: 10px 0 0;
  color: #9fb4c3;
  font-size: 0.76rem;
  line-height: 1.4;
  text-align: center;
}

.feature-strip {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px 16px;
  margin-top: 20px;
  color: #9fb4c3;
  font-size: 0.78rem;
}

.feature-strip span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.card-divider {
  height: 1px;
  margin: 18px 0 14px;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.12), transparent);
}

.setup-note {
  margin: 0;
  color: #f0d995;
  font-size: 0.81rem;
  line-height: 1.5;
}

.setup-note code {
  color: #fff;
  background: rgba(255, 255, 255, 0.12);
  padding: 1px 6px;
  border-radius: 4px;
}

.privacy-note {
  margin: 0;
  color: #8fa6b8;
  font-size: 0.79rem;
  line-height: 1.45;
}

@media (max-width: 520px) {
  .mobile-signin-note {
    display: block;
  }

  .login-card {
    padding: 30px 22px 24px;
    border-radius: 20px;
  }

  .brand-halo {
    width: 96px;
    height: 96px;
  }

  h1 {
    font-size: 1.48rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .login-card {
    animation: none;
  }

  .google-button {
    transition: none;
  }
}
</style>
