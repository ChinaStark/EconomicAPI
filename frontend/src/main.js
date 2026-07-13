import { createApp } from 'vue';
import App from './App.vue';
import router from './router.js';
import store from './store.js';
import './style.css';

store.fetchAccount().finally(() => {
  router.beforeEach((to) => {
    if (to.meta.requiresAuth && !store.state.account) {
      store.openLogin();
      return '/';
    }
  });

  const app = createApp(App);
  app.provide('store', store);
  app.use(router);
  app.mount('#app');
});
