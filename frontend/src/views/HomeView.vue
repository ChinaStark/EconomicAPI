<template>
  <div>
    <div class="page-header">
      <h1 class="page-title">商品</h1>
    </div>

    <div class="search-bar">
      <input v-model="search" type="text" placeholder="搜索商品..." @keyup.enter="loadProducts" />
      <button class="btn-primary" @click="loadProducts">搜索</button>
    </div>

    <!-- Recommended for logged-in users -->
    <template v-if="store.state.account && recommended.length > 0 && !search">
      <h2 class="section-title">✨ 为你推荐</h2>
      <div class="grid grid-products">
        <ProductCard v-for="p in recommended" :key="'rec-' + p.id" :product="p" @add-to-cart="handleAddToCart" />
      </div>
    </template>

    <!-- Viewed-based recommendations for guests -->
    <template v-if="!store.state.account && viewedRecs.length > 0 && !search">
      <h2 class="section-title">👀 猜你喜欢</h2>
      <div class="grid grid-products">
        <ProductCard v-for="p in viewedRecs" :key="'viewed-' + p.id" :product="p" @add-to-cart="handleAddToCart" />
      </div>
    </template>

    <h2 class="section-title">{{ search ? `搜索: "${search}"` : '全部商品' }}</h2>

    <div v-if="loading" style="text-align: center; padding: 40px; color: var(--gray-500);">加载中...</div>
    <div v-else-if="products.length === 0" class="empty-state">
      <div class="icon">🔍</div>
      <p>没有找到商品</p>
    </div>
    <div v-else class="grid grid-products">
      <ProductCard v-for="p in products" :key="p.id" :product="p" @add-to-cart="handleAddToCart" />
    </div>

    <div v-if="products.length >= take" style="text-align: center; margin: 24px 0;">
      <button class="btn-outline" @click="loadMore">加载更多</button>
    </div>
  </div>
</template>

<script>
import { inject, ref, onMounted, watch } from 'vue';
import gql from '../graphql/client.js';
import ProductCard from '../components/ProductCard.vue';

export default {
  name: 'HomeView',
  components: { ProductCard },
  setup() {
    const store = inject('store');
    const products = ref([]);
    const recommended = ref([]);
    const viewedRecs = ref([]);
    const search = ref('');
    const loading = ref(false);
    const skip = ref(0);
    const take = 20;

    async function loadProducts(reset = true) {
      loading.value = true;
      try {
        const s = reset ? 0 : skip.value;
        const data = await gql.request(gql.Q_PRODUCTS, { skip: s, take, query: search.value || null });
        if (reset) {
          products.value = data.product;
          skip.value = data.product.length;
        } else {
          products.value.push(...data.product);
          skip.value += data.product.length;
        }
      } catch (e) {
        alert('加载商品失败: ' + e.message);
      } finally {
        loading.value = false;
      }
    }

    async function loadRecommended() {
      if (!store.state.account) return;
      try {
        const data = await gql.request(gql.Q_RECOMMENDED, { skip: 0, take: 6 });
        recommended.value = data.product || [];
      } catch { /* auth may not be ready yet */ }
    }

    function loadViewedRecs() {
      const viewed = JSON.parse(localStorage.getItem('viewedProducts') || '[]');
      if (viewed.length > 0) {
        gql.request(gql.Q_PRODUCTS_BY_IDS, { ids: viewed.slice(-5), skip: 0, take: 6 })
          .then(data => { viewedRecs.value = data.product || []; })
          .catch(() => {});
      }
    }

    function loadMore() {
      loadProducts(false);
    }

    function handleAddToCart(product) {
      store.addToCart(product);
    }

    onMounted(() => {
      loadProducts();
      loadRecommended();
      loadViewedRecs();
    });

    watch(() => store.state.account, (newVal) => {
      if (newVal) loadRecommended();
      else recommended.value = [];
    });

    return { store, products, recommended, viewedRecs, search, loading, loadProducts, loadMore, handleAddToCart, take };
  }
};
</script>
