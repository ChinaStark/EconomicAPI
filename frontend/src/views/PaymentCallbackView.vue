<template>
  <div style="text-align: center; padding: 80px 20px;">
    <div style="font-size: 64px; margin-bottom: 16px;">✅</div>
    <h1 style="font-size: 28px; margin-bottom: 12px;">支付流程已完成</h1>
    <p style="color: var(--gray-500); margin-bottom: 24px;">
      支付结果将由支付平台异步通知，你可以在"我的订单"中查看最新状态。
    </p>
    <div style="display: flex; gap: 12px; justify-content: center;">
      <router-link to="/orders" class="btn-primary" style="padding: 12px 24px;">查看我的订单</router-link>
      <router-link to="/" class="btn-outline" style="padding: 12px 24px;">继续购物</router-link>
    </div>
  </div>
</template>

<script>
export default { name: 'PaymentCallbackView' };
</script>
