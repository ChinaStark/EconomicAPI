<template>
  <div class="product-card">
    <div style="background: linear-gradient(135deg, var(--primary-light), #e0e7ff); height: 160px; display: flex; align-items: center; justify-content: center; font-size: 48px;">
      📦
    </div>
    <div class="product-card-body">
      <div class="product-card-name">{{ product.name }}</div>
      <div class="product-card-desc">{{ product.description }}</div>
      <div class="product-card-price">¥{{ product.price.toFixed(2) }}</div>
      <div style="display: flex; gap: 8px; margin-top: auto;">
        <router-link :to="`/product/${product.id}`" class="btn-outline" style="flex: 1; text-align: center;">查看详情</router-link>
        <button class="btn-primary" @click="$emit('add-to-cart', product)">加入购物车</button>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'ProductCard',
  props: { product: { type: Object, required: true } },
  emits: ['add-to-cart']
};
</script>
