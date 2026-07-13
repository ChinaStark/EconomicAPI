<template>
  <div v-if="loading" style="text-align: center; padding: 60px;">加载中...</div>
  <div v-else-if="!product" class="empty-state">
    <div class="icon">❓</div>
    <p>商品未找到</p>
    <router-link to="/">返回商品列表</router-link>
  </div>
  <div v-else class="product-detail">
    <div class="product-detail-image">📦</div>
    <div>
      <h1>{{ product.name }}</h1>
      <p style="color: var(--gray-500); font-size: 13px;">商家 ID: {{ product.accountId }}</p>
      <div class="price">¥{{ product.price.toFixed(2) }}</div>
      <p class="description">{{ product.description }}</p>
      <div style="display: flex; gap: 12px;">
        <button class="btn-primary" style="padding: 12px 32px; font-size: 16px;" @click="addToCart">
          🛒 加入购物车
        </button>
        <router-link to="/cart" class="btn-outline" style="padding: 12px 32px; font-size: 16px; display: flex; align-items: center;">
          去购物车
        </router-link>
      </div>
    </div>
  </div>
</template>

<script>
import { inject, ref, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import gql from '../graphql/client.js';

export default {
  name: 'ProductDetailView',
  setup() {
    const route = useRoute();
    const router = useRouter();
    const store = inject('store');
    const product = ref(null);
    const loading = ref(true);

    async function loadProduct() {
      loading.value = true;
      try {
        const data = await gql.request(gql.Q_PRODUCT_BY_ID, { id: route.params.id });
        product.value = data.product[0] || null;
        if (product.value) {
          const viewed = JSON.parse(localStorage.getItem('viewedProducts') || '[]');
          if (!viewed.includes(route.params.id)) {
            viewed.push(route.params.id);
            localStorage.setItem('viewedProducts', JSON.stringify(viewed.slice(-10)));
          }
        }
      } catch (e) {
        alert('加载商品失败: ' + e.message);
      } finally {
        loading.value = false;
      }
    }

    function addToCart() {
      if (product.value) {
        store.addToCart(product.value);
        alert('已加入购物车！');
      }
    }

    onMounted(loadProduct);

    return { product, loading, addToCart };
  }
};
</script>
