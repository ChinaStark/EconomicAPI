const GRAPHQL_ENDPOINT = '/graphql';

async function request(query, variables = {}) {
  const res = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ query, variables })
  });
  const data = await res.json();
  if (data.errors) {
    const msg = data.errors.map(e => e.message).join('; ');
    throw new Error(msg);
  }
  return data.data;
}

// Queries
export const Q_PRODUCTS = `
  query Products($skip: Int!, $take: Int!, $query: String) {
    product(pagination: { skip: $skip, take: $take }, query: $query) {
      id name description price accountId
    }
  }
`;

export const Q_PRODUCT_BY_ID = `
  query ProductById($id: String!) {
    product(id: $id) {
      id name description price accountId
    }
  }
`;

export const Q_PRODUCTS_BY_IDS = `
  query ProductsByIds($ids: [String]!, $skip: Int!, $take: Int!) {
    product(pagination: { skip: $skip, take: $take }, viewedProductsIds: $ids) {
      id name description price accountId
    }
  }
`;

export const Q_RECOMMENDED = `
  query Recommended($skip: Int!, $take: Int!) {
    product(byAccountId: true, pagination: { skip: $skip, take: $take }) {
      id name description price accountId
    }
  }
`;

export const Q_ACCOUNT_BY_ID = `
  query AccountById($id: Int!) {
    accounts(id: $id) {
      id name email
      orders { id createdAt totalPrice status products { id name price quantity } }
    }
  }
`;

// Mutations
export const M_REGISTER = `
  mutation Register($name: String!, $email: String!, $password: String!) {
    register(account: { name: $name, email: $email, password: $password }) {
      token
    }
  }
`;

export const M_LOGIN = `
  mutation Login($email: String!, $password: String!) {
    login(account: { email: $email, password: $password }) {
      token
    }
  }
`;

export const M_CREATE_PRODUCT = `
  mutation CreateProduct($name: String!, $description: String!, $price: Float!) {
    createProduct(product: { name: $name, description: $description, price: $price }) {
      id name description price accountId
    }
  }
`;

export const M_UPDATE_PRODUCT = `
  mutation UpdateProduct($id: String!, $name: String!, $description: String!, $price: Float!) {
    updateProduct(product: { id: $id, name: $name, description: $description, price: $price }) {
      id name description price accountId
    }
  }
`;

export const M_DELETE_PRODUCT = `
  mutation DeleteProduct($id: String!) {
    deleteProduct(id: $id)
  }
`;

export const M_CREATE_ORDER = `
  mutation CreateOrder($products: [OrderedProductInput!]!) {
    createOrder(order: { products: $products }) {
      id createdAt totalPrice status
      products { id name price quantity }
    }
  }
`;

export const M_CHECKOUT = `
  mutation CreateCheckout($accountId: Int!, $email: String!, $name: String!, $redirectUrl: String!, $products: [CheckoutProductInput!]!, $orderId: Int!) {
    createCheckoutSession(details: {
      accountId: $accountId
      email: $email
      name: $name
      redirectUrl: $redirectUrl
      products: $products
      orderId: $orderId
    }) {
      url
    }
  }
`;

export const M_PORTAL = `
  mutation CustomerPortal($accountId: Int!, $email: String!, $name: String!) {
    createCustomerPortalSession(credentials: { accountId: $accountId, email: $email, name: $name }) {
      url
    }
  }
`;

export default {
  request,
  // queries
  Q_PRODUCTS, Q_PRODUCT_BY_ID, Q_PRODUCTS_BY_IDS, Q_RECOMMENDED, Q_ACCOUNT_BY_ID,
  // mutations
  M_REGISTER, M_LOGIN, M_CREATE_PRODUCT, M_UPDATE_PRODUCT, M_DELETE_PRODUCT,
  M_CREATE_ORDER, M_CHECKOUT, M_PORTAL
};
