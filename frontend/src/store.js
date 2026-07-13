import { reactive } from 'vue';
import gql from './graphql/client.js';

function decodeJwt(token) {
  try {
    const payload = token.split('.')[1];
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(atob(base64).split('').map(c =>
      '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
    ).join(''));
    return JSON.parse(json);
  } catch {
    return null;
  }
}

const storedUserId = localStorage.getItem('userId');

const state = reactive({
  account: null,
  userId: storedUserId ? parseInt(storedUserId) : null,
  cart: JSON.parse(localStorage.getItem('cart') || '[]'),
  showLogin: false,
  loginMode: 'login',
  error: null,
  loading: false
});

function saveCart() {
  localStorage.setItem('cart', JSON.stringify(state.cart));
}

async function fetchAccount() {
  if (!state.userId) {
    state.account = null;
    return;
  }
  try {
    const data = await gql.request(gql.Q_ACCOUNT_BY_ID, { id: state.userId });
    const accounts = data.accounts || [];
    state.account = accounts.length > 0 ? accounts[0] : null;
  } catch {
    state.account = null;
    state.userId = null;
    localStorage.removeItem('userId');
  }
}

async function login(email, password) {
  state.error = null;
  state.loading = true;
  try {
    const data = await gql.request(gql.M_LOGIN, { email, password });
    const token = data.login.token;
    const claims = decodeJwt(token);
    if (claims && claims.user_id) {
      state.userId = claims.user_id;
      localStorage.setItem('userId', String(claims.user_id));
      await fetchAccount();
    }
    state.showLogin = false;
  } catch (e) {
    state.error = e.message;
  } finally {
    state.loading = false;
  }
}

async function register(name, email, password) {
  state.error = null;
  state.loading = true;
  try {
    const data = await gql.request(gql.M_REGISTER, { name, email, password });
    const token = data.register.token;
    const claims = decodeJwt(token);
    if (claims && claims.user_id) {
      state.userId = claims.user_id;
      localStorage.setItem('userId', String(claims.user_id));
      await fetchAccount();
    }
    state.showLogin = false;
  } catch (e) {
    state.error = e.message;
  } finally {
    state.loading = false;
  }
}

function logout() {
  document.cookie = 'token=; Max-Age=0; path=/';
  state.account = null;
  state.userId = null;
  state.cart = [];
  localStorage.removeItem('userId');
  saveCart();
}

function openLogin(mode = 'login') {
  state.loginMode = mode;
  state.showLogin = true;
  state.error = null;
}

function closeLogin() {
  state.showLogin = false;
  state.error = null;
}

function addToCart(product) {
  const existing = state.cart.find(i => i.id === product.id);
  if (existing) {
    existing.quantity += 1;
  } else {
    state.cart.push({ id: product.id, name: product.name, price: product.price, quantity: 1 });
  }
  saveCart();
}

function removeFromCart(productId) {
  state.cart = state.cart.filter(i => i.id !== productId);
  saveCart();
}

function updateCartQty(productId, qty) {
  const item = state.cart.find(i => i.id === productId);
  if (item) {
    item.quantity = Math.max(1, qty);
    saveCart();
  }
}

function clearCart() {
  state.cart = [];
  saveCart();
}

export default {
  state,
  fetchAccount,
  login,
  register,
  logout,
  openLogin,
  closeLogin,
  addToCart,
  removeFromCart,
  updateCartQty,
  clearCart
};
