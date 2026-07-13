<template>
  <div class="modal-overlay" @click.self="store.closeLogin()">
    <div class="modal" style="position: relative;">
      <button class="modal-close" @click="store.closeLogin()">×</button>
      <h2>{{ isLogin ? '登录' : '注册' }}</h2>

      <div v-if="store.state.error" class="alert alert-error">{{ store.state.error }}</div>

      <form @submit.prevent="submit">
        <div v-if="!isLogin" class="form-group">
          <label>用户名</label>
          <input v-model="name" type="text" placeholder="输入用户名" required />
        </div>
        <div class="form-group">
          <label>邮箱</label>
          <input v-model="email" type="email" placeholder="输入邮箱" required />
        </div>
        <div class="form-group">
          <label>密码</label>
          <input v-model="password" type="password" placeholder="输入密码" required minlength="6" />
        </div>
        <button class="btn-primary" type="submit" :disabled="store.state.loading">
          {{ store.state.loading ? '请稍候...' : (isLogin ? '登录' : '注册') }}
        </button>
      </form>

      <p class="modal-switch">
        {{ isLogin ? '还没有账号？' : '已有账号？' }}
        <a href="#" @click.prevent="toggle">{{ isLogin ? '立即注册' : '去登录' }}</a>
      </p>
    </div>
  </div>
</template>

<script>
import { inject, ref, computed, watch } from 'vue';

export default {
  name: 'LoginModal',
  setup() {
    const store = inject('store');
    const email = ref('');
    const password = ref('');
    const name = ref('');
    const isLogin = computed(() => store.state.loginMode === 'login');

    function toggle() {
      store.state.loginMode = isLogin.value ? 'register' : 'login';
    }

    async function submit() {
      if (isLogin.value) {
        await store.login(email.value, password.value);
      } else {
        await store.register(name.value, email.value, password.value);
      }
    }

    watch(() => store.state.showLogin, (val) => {
      if (val) { email.value = ''; password.value = ''; name.value = ''; }
    });

    return { store, email, password, name, isLogin, toggle, submit };
  }
};
</script>
