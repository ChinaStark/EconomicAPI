<template>
  <div>
    <div class="page-header">
      <h1 class="page-title">📋 我的订单</h1>
      <button v-if="store.state.account" class="btn-outline" @click="openPortal">管理支付方式</button>
    </div>

    <div v-if="loading" style="text-align: center; padding: 40px;">加载中...</div>
    <div v-else-if="orders.length === 0" class="empty-state">
      <div class="icon">📋</div>
      <p>暂无订单</p>
      <router-link to="/">去购物</router-link>
    </div>
    <div v-else>
      <div v-for="order in orders" :key="order.id" class="card" style="margin-bottom: 16px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <div>
            <strong>订单 #{{ order.id }}</strong>
            <span style="color: var(--gray-500); font-size: 13px; margin-left: 12px;">
              {{ formatDate(order.createdAt) }}
            </span>
          </div>
          <span :class="['badge', badgeClass(order.status)]">{{ statusLabel(order.status) }}</span>
        </div>

        <!-- Countdown timer for pending orders -->
        <div v-if="order.status === 'pending'" class="countdown-bar">
          <span class="countdown-label">⏰ 支付剩余时间:</span>
          <span :class="['countdown-timer', countdownUrgent(order) ? 'countdown-urgent' : '']">{{ formatCountdown(order) }}</span>
          <span v-if="isExpired(order)" class="countdown-expired">即将自动取消</span>
        </div>

        <table>
          <thead>
            <tr><th>商品</th><th>单价</th><th>数量</th><th>小计</th></tr>
          </thead>
          <tbody>
            <tr v-for="p in order.products" :key="p.id">
              <td>{{ p.name }}</td>
              <td>¥{{ p.price.toFixed(2) }}</td>
              <td>{{ p.quantity }}</td>
              <td>¥{{ (p.price * p.quantity).toFixed(2) }}</td>
            </tr>
          </tbody>
        </table>
        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--gray-200);">
          <span style="font-size: 18px; font-weight: 700;">
            总计: <span style="color: var(--primary);">¥{{ order.totalPrice.toFixed(2) }}</span>
          </span>
          <button v-if="order.status === 'pending' && !isExpired(order)" class="btn-primary" @click="payOrder(order)">去支付</button>
          <span v-else-if="order.status === 'cancelled'" style="color: var(--gray-500); font-size: 14px;">订单已取消</span>
          <span v-else-if="order.status === 'paid'" style="color: #16a34a; font-size: 14px;">✓ 已支付</span>
          <span v-else style="color: var(--gray-500); font-size: 14px;">{{ statusLabel(order.status) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { inject, ref, onMounted, onUnmounted } from 'vue';
import gql from '../graphql/client.js';

const ORDER_TIMEOUT_MINUTES = 30;

export default {
  name: 'OrdersView',
  setup() {
    const store = inject('store');
    const orders = ref([]);
    const loading = ref(true);
    const now = ref(Date.now());
    let pollTimer = null;
    let tickTimer = null;

    let expiryTriggered = new Set();

    function tick() {
      now.value = Date.now();
      // When any pending order hits zero, trigger immediate refresh
      for (const order of orders.value) {
        if (order.status === 'pending' && getRemainingMs(order) <= 0 && !expiryTriggered.has(order.id)) {
          expiryTriggered.add(order.id);
          loadOrders();
          break;
        }
      }
    }

    async function loadOrders() {
      try {
        await store.fetchAccount();
        orders.value = store.state.account?.orders || [];
        // Reset expiry tracking for orders that are no longer pending
        for (const order of orders.value) {
          if (order.status !== 'pending') {
            expiryTriggered.delete(order.id);
          }
        }
      } catch (e) {
        console.error('加载订单失败:', e);
      } finally {
        loading.value = false;
      }
    }

    function formatDate(ts) {
      if (!ts) return '';
      const d = new Date(ts);
      return d.toLocaleString('zh-CN');
    }

    function statusLabel(status) {
      switch (status) {
        case 'pending': return '待支付';
        case 'paid': return '已支付';
        case 'cancelled': return '已取消';
        case 'failed': return '支付失败';
        default: return status || '未知';
      }
    }

    function badgeClass(status) {
      switch (status) {
        case 'pending': return 'badge-pending';
        case 'paid': return 'badge-paid';
        case 'cancelled': return 'badge-cancelled';
        case 'failed': return 'badge-cancelled';
        default: return 'badge-pending';
      }
    }

    function getRemainingMs(order) {
      if (!order.createdAt) return 0;
      const createdAt = new Date(order.createdAt).getTime();
      const deadline = createdAt + ORDER_TIMEOUT_MINUTES * 60 * 1000;
      return deadline - now.value;
    }

    function isExpired(order) {
      return getRemainingMs(order) <= 0;
    }

    function countdownUrgent(order) {
      const remaining = getRemainingMs(order);
      return remaining > 0 && remaining < 5 * 60 * 1000;
    }

    function formatCountdown(order) {
      const remaining = Math.max(0, getRemainingMs(order));
      const totalSeconds = Math.floor(remaining / 1000);
      const minutes = Math.floor(totalSeconds / 60);
      const seconds = totalSeconds % 60;
      return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }

    async function openPortal() {
      try {
        const acc = store.state.account;
        const data = await gql.request(gql.M_PORTAL, {
          accountId: acc.id, email: acc.email, name: acc.name
        });
        window.location.href = data.createCustomerPortalSession.url;
      } catch (e) {
        alert('无法打开支付门户: ' + e.message);
      }
    }

    async function payOrder(order) {
      try {
        const acc = store.state.account;
        const redirectUrl = window.location.origin + '/payment/callback';
        const products = order.products.map(p => ({ id: p.id, quantity: p.quantity }));
        const data = await gql.request(gql.M_CHECKOUT, {
          accountId: acc.id, email: acc.email, name: acc.name,
          redirectUrl, products, orderId: order.id
        });
        window.location.href = data.createCheckoutSession.url;
      } catch (e) {
        alert('支付跳转失败: ' + e.message);
      }
    }

    onMounted(() => {
      loadOrders();
      pollTimer = setInterval(loadOrders, 30000);
      tickTimer = setInterval(tick, 1000);
    });

    onUnmounted(() => {
      if (pollTimer) clearInterval(pollTimer);
      if (tickTimer) clearInterval(tickTimer);
    });

    return {
      store, orders, loading, now,
      formatDate, openPortal, payOrder, statusLabel, badgeClass,
      formatCountdown, isExpired, countdownUrgent
    };
  }
};
</script>
