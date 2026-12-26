<template>
  <div class="not-found-page flex flex-center q-pa-md">
    <section class="not-found-card dark-panel">
      <div class="not-found-code">404</div>
      <h1 class="not-found-title">Page not found</h1>
      <p class="not-found-copy">
        The page you’re looking for doesn’t exist or may have been moved.
      </p>
      <q-btn
        color="primary"
        icon="home"
        label="Back to Dashboard"
        no-caps
        unelevated
        to="/dashboard"
      />
    </section>
  </div>
</template>

<style scoped>
.not-found-page {
  min-height: 100dvh;
  background:
    radial-gradient(circle at 80% 10%, rgba(195, 163, 91, 0.14), transparent 45%),
    radial-gradient(circle at 10% 10%, rgba(8, 127, 189, 0.18), transparent 50%),
    #071d30;
  color: #f4f8fb;
}

.not-found-card {
  width: min(420px, 100%);
  padding: 32px 24px;
  text-align: center;
}

.not-found-code {
  font-size: clamp(3.4rem, 12vw, 5rem);
  font-weight: 800;
  line-height: 1;
  color: #c3a35b;
  letter-spacing: 0.04em;
}

.not-found-title {
  margin: 10px 0 6px;
  font-size: 1.35rem;
  font-weight: 700;
}

.not-found-copy {
  margin: 0 0 22px;
  color: #9fb4c3;
  font-size: 0.92rem;
}
</style>
