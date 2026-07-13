import { createRouter, createWebHistory } from 'vue-router';
import HomeView from './views/HomeView.vue';
import ProductDetailView from './views/ProductDetailView.vue';
import MyProductsView from './views/MyProductsView.vue';
import CartView from './views/CartView.vue';
import OrdersView from './views/OrdersView.vue';
import PaymentCallbackView from './views/PaymentCallbackView.vue';

const routes = [
  { path: '/', component: HomeView },
  { path: '/product/:id', component: ProductDetailView },
  { path: '/my-products', component: MyProductsView, meta: { requiresAuth: true } },
  { path: '/cart', component: CartView },
  { path: '/orders', component: OrdersView, meta: { requiresAuth: true } },
  { path: '/payment/callback', component: PaymentCallbackView }
];

const router = createRouter({ history: createWebHistory(), routes });

export default router;
