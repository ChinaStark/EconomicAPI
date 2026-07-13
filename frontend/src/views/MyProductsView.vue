<template>
  <div>
    <div class="page-header">
      <h1 class="page-title">我的商品</h1>
      <button class="btn-primary" @click="openForm()">+ 发布新商品</button>
    </div>

    <!-- Product form modal -->
    <div v-if="showForm" class="modal-overlay" @click.self="showForm = false">
      <div class="modal" style="width: 500px; position: relative;">
        <button class="modal-close" @click="showForm = false">×</button>
        <h2>{{ editing ? '编辑商品' : '发布新商品' }}</h2>
        <div v-if="error" class="alert alert-error">{{ error }}</div>
        <form @submit.prevent="save">
          <div class="form-group">
            <label>商品名称</label>
            <input v-model="form.name" type="text" required />
          </div>
          <div class="form-group">
            <label>商品描述</label>
            <textarea v-model="form.description" rows="3" required></textarea>
          </div>
          <div class="form-group">
            <label>价格 (¥)</label>
            <input v-model.number="form.price" type="number" min="0" step="0.01" required />
          </div>
          <button class="btn-primary" type="submit" :disabled="saving">{{ saving ? '保存中...' : '保存' }}</button>
        </form>
      </div>
    </div>

    <!-- Product list -->
    <div v-if="loading" style="text-align: center; padding: 40px;">加载中...</div>
    <div v-else-if="myProducts.length === 0" class="empty-state">
      <div class="icon">📦</div>
      <p>你还没有发布任何商品</p>
    </div>
    <div v-else class="card">
      <table>
        <thead>
          <tr><th>商品名</th><th>描述</th><th>价格</th><th style="width: 180px;">操作</th></tr>
        </thead>
        <tbody>
          <tr v-for="p in myProducts" :key="p.id">
            <td><strong>{{ p.name }}</strong></td>
            <td style="color: var(--gray-500); max-width: 300px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">{{ p.description }}</td>
            <td>¥{{ p.price.toFixed(2) }}</td>
            <td>
              <button class="btn-outline" style="margin-right: 6px;" @click="openForm(p)">编辑</button>
              <button class="btn-danger" @click="deleteProduct(p)">删除</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script>
import { inject, ref, onMounted } from 'vue';
import gql from '../graphql/client.js';

export default {
  name: 'MyProductsView',
  setup() {
    const store = inject('store');
    const products = ref([]);
    const myProducts = ref([]);
    const loading = ref(true);
    const showForm = ref(false);
    const editing = ref(null);
    const saving = ref(false);
    const error = ref(null);
    const form = ref({ name: '', description: '', price: 0 });

    async function loadProducts() {
      loading.value = true;
      try {
        const data = await gql.request(gql.Q_PRODUCTS, { skip: 0, take: 200, query: null });
        products.value = data.product;
        const myId = store.state.userId;
        myProducts.value = data.product.filter(p => p.accountId === myId);
      } catch (e) {
        alert('加载失败: ' + e.message);
      } finally {
        loading.value = false;
      }
    }

    function openForm(product = null) {
      error.value = null;
      if (product) {
        editing.value = product;
        form.value = { name: product.name, description: product.description, price: product.price };
      } else {
        editing.value = null;
        form.value = { name: '', description: '', price: 0 };
      }
      showForm.value = true;
    }

    async function save() {
      saving.value = true;
      error.value = null;
      try {
        if (editing.value) {
          await gql.request(gql.M_UPDATE_PRODUCT, {
            id: editing.value.id,
            name: form.value.name,
            description: form.value.description,
            price: form.value.price
          });
        } else {
          await gql.request(gql.M_CREATE_PRODUCT, {
            name: form.value.name,
            description: form.value.description,
            price: form.value.price
          });
        }
        showForm.value = false;
        await loadProducts();
      } catch (e) {
        error.value = e.message;
      } finally {
        saving.value = false;
      }
    }

    async function deleteProduct(product) {
      if (!confirm(`确定删除 "${product.name}" 吗？`)) return;
      try {
        await gql.request(gql.M_DELETE_PRODUCT, { id: product.id });
        await loadProducts();
      } catch (e) {
        alert('删除失败: ' + e.message);
      }
    }

    onMounted(loadProducts);

    return { myProducts, loading, showForm, editing, saving, error, form, openForm, save, deleteProduct };
  }
};
</script>
