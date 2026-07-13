<template>
  <div>
    <div class="page-header">
      <h1 class="page-title">🛒 购物车</h1>
    </div>

    <div v-if="store.state.cart.length === 0" class="empty-state">
      <div class="icon">🛒</div>
      <p>购物车是空的</p>
      <router-link to="/">去逛逛</router-link>
    </div>

    <div v-else class="cart-page">
      <div class="card">
        <div v-for="item in store.state.cart" :key="item.id" class="cart-item">
          <div>
            <div style="font-weight: 600;">{{ item.name }}</div>
            <div style="color: var(--gray-500); font-size: 13px;">¥{{ item.price.toFixed(2) }} / 件</div>
          </div>
          <div style="display: flex; align-items: center; gap: 20px;">
            <div class="cart-qty">
              <button class="btn-outline" @click="store.updateCartQty(item.id, item.quantity - 1)">-</button>
              <span>{{ item.quantity }}</span>
              <button class="btn-outline" @click="store.updateCartQty(item.id, item.quantity + 1)">+</button>
            </div>
            <div style="font-weight: 600; min-width: 80px; text-align: right;">
              ¥{{ (item.price * item.quantity).toFixed(2) }}
            </div>
            <button class="btn-outline" @click="store.removeFromCart(item.id)" style="color: var(--danger);">删除</button>
          </div>
        </div>
      </div>

      <div class="card cart-summary">
        <h3 style="margin-bottom: 12px;">订单摘要</h3>
        <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
          <span>商品数量</span>
          <span>{{ totalQty }} 件</span>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 16px; font-size: 20px; font-weight: 700;">
          <span>总计</span>
          <span style="color: var(--primary);">¥{{ totalPrice.toFixed(2) }}</span>
        </div>

        <div v-if="!store.state.account" style="margin-bottom: 12px;">
          <div class="alert alert-error" style="margin-bottom: 8px;">请先登录以完成下单</div>
          <button class="btn-primary" style="width: 100%;" @click="store.openLogin('login')">登录 / 注册</button>
        </div>
        <button v-else class="btn-primary" style="width: 100%; padding: 12px; font-size: 16px;"
                @click="checkout" :disabled="checkingOut">
          {{ checkingOut ? '创建订单中...' : '去结算' }}
        </button>

        <button class="btn-outline" style="width: 100%; margin-top: 8px;" @click="store.clearCart()">
          清空购物车
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import { inject, computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import gql from '../graphql/client.js';

export default {
  name: 'CartView',
  setup() {
    const store = inject('store');
    const router = useRouter();
    const checkingOut = ref(false);

    const totalPrice = computed(() =>
      store.state.cart.reduce((s, i) => s + i.price * i.quantity, 0)
    );
    const totalQty = computed(() =>
      store.state.cart.reduce((s, i) => s + i.quantity, 0)
    );

    async function checkout() {
      if (!store.state.account) return;
      checkingOut.value = true;
      try {
        // Step 1: Create order
        const orderProducts = store.state.cart.map(i => ({ id: i.id, quantity: i.quantity }));
        const orderData = await gql.request(gql.M_CREATE_ORDER, { products: orderProducts });
        const order = orderData.createOrder;

        // Step 2: Create checkout session
        const redirectUrl = window.location.origin + '/payment/callback';
        const account = store.state.account;
        const checkoutProducts = store.state.cart.map(i => ({ id: i.id, quantity: i.quantity }));

        try {
          const checkoutData = await gql.request(gql.M_CHECKOUT, {
            accountId: account.id,
            email: account.email,
            name: account.name,
            redirectUrl,
            products: checkoutProducts,
            orderId: order.id
          });
          // Redirect to payment page
          store.clearCart();
          window.location.href = checkoutData.createCheckoutSession.url;
        } catch (paymentErr) {
          // Payment service not configured — order created but no payment
          store.clearCart();
          alert(`订单已创建（订单号: ${order.id}），但支付服务未配置，无法跳转支付。\n请在"我的订单"中查看。`);
          router.push('/orders');
        }
      } catch (e) {
        alert('下单失败: ' + e.message);
      } finally {
        checkingOut.value = false;
      }
    }

    return { store, totalPrice, totalQty, checkout, checkingOut };
  }
};
</script>
