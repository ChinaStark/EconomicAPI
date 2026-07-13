<template>
  <nav class="navbar">
    <div class="container">
      <router-link to="/" class="nav-brand">🛍️ E-Shop</router-link>
      <div class="nav-links">
        <router-link to="/" class="nav-link">商品</router-link>
        <router-link v-if="store.state.account" to="/my-products" class="nav-link">我的商品</router-link>
        <router-link v-if="store.state.account" to="/orders" class="nav-link">我的订单</router-link>
        <router-link to="/cart" class="nav-link cart-badge" :data-count="cartCount">
          🛒 购物车
        </router-link>
        <template v-if="store.state.account">
          <span class="nav-link" style="color: var(--gray-500);">{{ store.state.account.name }}</span>
          <button class="btn-outline" @click="store.logout()">退出</button>
        </template>
        <template v-else>
          <button class="btn-primary" @click="store.openLogin('login')">登录</button>
        </template>
      </div>
    </div>
  </nav>
</template>

<script>
import { inject, computed } from 'vue';

export default {
  name: 'Navbar',
  setup() {
    const store = inject('store');
    const cartCount = computed(() =>
      store.state.cart.reduce((s, i) => s + i.quantity, 0)
    );
    return { store, cartCount };
  }
};
</script>
