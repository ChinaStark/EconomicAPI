<template>
  <div>
    <Navbar />
    <main class="container">
      <router-view />
    </main>
    <LoginModal v-if="store.state.showLogin" />
  </div>
</template>

<script>
import { inject } from 'vue';
import Navbar from './components/Navbar.vue';
import LoginModal from './components/LoginModal.vue';

export default {
  name: 'App',
  components: { Navbar, LoginModal },
  setup() {
    const store = inject('store');
    return { store };
  }
};
</script>
