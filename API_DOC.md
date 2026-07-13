# EcommerceAPI 接口文档

## 一、系统架构概述

EcommerceAPI 是一个基于微服务架构的电商后端系统，采用 GraphQL 作为对外统一 API 层，内部通过 gRPC 进行服务间通信。

### 1.1 服务组成

| 服务 | 技术栈 | 通信协议 | 端口 | 说明 |
|------|--------|----------|------|------|
| GraphQL Gateway | Go + Gin + gqlgen | HTTP | 8080 | 对外统一 API 网关 |
| Account Service | Go | gRPC | 8080 | 账户与认证服务（PostgreSQL） |
| Product Service | Go | gRPC | 8080 | 商品服务（Elasticsearch + Kafka） |
| Order Service | Go | gRPC | 8080 | 订单服务（PostgreSQL + Kafka） |
| Payment Service | Go | gRPC + HTTP | 8080/8081 | 支付服务（Dodo Payments + Kafka） |
| Recommender Service | Python + surprise | gRPC | 50051 | 推荐服务（SVD 协同过滤） |

### 1.2 认证方式

- 认证机制：JWT（HS256）
- Token 传递方式：通过 HttpOnly Cookie（`token`）自动携带
- Cookie 有效期：3600 秒（1 小时）
- 登录/注册成功后自动设置 Cookie，`/graphql` 端点通过中间件自动解析 JWT 并将 `userID` 注入请求上下文

---

## 二、公共 HTTP 端点

> GraphQL Gateway 对外暴露 3 个 HTTP 端点，运行在端口 **8080**。

### 2.1 健康检查

- **方法**：`GET`
- **路径**：`/health`
- **认证**：无需
- **说明**：服务存活探针
- **响应示例**：

```json
{
  "message": "It works"
}
```

### 2.2 GraphQL Playground

- **方法**：`GET`
- **路径**：`/playground`
- **认证**：无需
- **说明**：GraphQL 交互式调试界面，指向 `/graphql` 端点

### 2.3 GraphQL 端点

- **方法**：`POST`
- **路径**：`/graphql`
- **认证**：可选 JWT Cookie（部分操作需要登录）
- **Content-Type**：`application/json`
- **说明**：所有 GraphQL 查询和变更操作都通过此端点执行
- **支持传输方式**：`POST`（JSON）、`MultipartForm`（文件上传）

---

## 三、GraphQL Schema 类型定义

### 3.1 标量类型

| 类型 | 说明 |
|------|------|
| `Time` | 自定义时间戳标量 |
| `String` | 字符串 |
| `Int` | 整数 |
| `Float` | 浮点数 |
| `Boolean` | 布尔值 |

### 3.2 对象类型

#### Account（账户）

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | `Int!` | 账户 ID |
| `name` | `String!` | 用户名 |
| `email` | `String!` | 邮箱 |
| `orders` | `[Order!]!` | 该账户的订单列表（关联查询） |

#### Product（商品）

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | `String!` | 商品 ID（UUID） |
| `name` | `String!` | 商品名称 |
| `description` | `String!` | 商品描述 |
| `price` | `Float!` | 商品价格 |
| `accountId` | `Int!` | 所属商家账户 ID |

#### Order（订单）

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | `Int!` | 订单 ID |
| `createdAt` | `Time!` | 创建时间 |
| `totalPrice` | `Float!` | 订单总价 |
| `products` | `[OrderedProduct!]!` | 订单商品列表 |

#### OrderedProduct（订单商品）

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | `String!` | 商品 ID |
| `name` | `String!` | 商品名称 |
| `description` | `String!` | 商品描述 |
| `price` | `Float!` | 商品单价 |
| `quantity` | `Int!` | 购买数量 |

#### AuthResponse（认证响应）

| 字段 | 类型 | 说明 |
|------|------|------|
| `token` | `String!` | JWT Token |

#### RedirectResponse（重定向响应）

| 字段 | 类型 | 说明 |
|------|------|------|
| `url` | `String!` | 重定向 URL |

### 3.3 输入类型

#### PaginationInput（分页参数）

| 字段 | 类型 | 说明 |
|------|------|------|
| `skip` | `Int!` | 跳过条数（偏移量） |
| `take` | `Int!` | 获取条数（上限 100） |

#### RegisterInput（注册输入）

| 字段 | 类型 | 说明 |
|------|------|------|
| `name` | `String!` | 用户名 |
| `email` | `String!` | 邮箱 |
| `password` | `String!` | 密码（bcrypt 加密存储） |

#### LoginInput（登录输入）

| 字段 | 类型 | 说明 |
|------|------|------|
| `email` | `String!` | 邮箱 |
| `password` | `String!` | 密码 |

#### CreateProductInput（创建商品输入）

| 字段 | 类型 | 说明 |
|------|------|------|
| `name` | `String!` | 商品名称 |
| `description` | `String!` | 商品描述 |
| `price` | `Float!` | 商品价格 |

#### UpdateProductInput（更新商品输入）

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | `String!` | 商品 ID |
| `name` | `String!` | 商品名称 |
| `description` | `String!` | 商品描述 |
| `price` | `Float!` | 商品价格 |

#### OrderedProductInput（订单商品输入）

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | `String!` | 商品 ID |
| `quantity` | `Int!` | 购买数量（必须 > 0） |

#### OrderInput（创建订单输入）

| 字段 | 类型 | 说明 |
|------|------|------|
| `products` | `[OrderedProductInput]!` | 商品列表 |

#### CustomerPortalSessionInput（客户门户会话输入）

| 字段 | 类型 | 说明 |
|------|------|------|
| `accountId` | `Int!` | 账户 ID |
| `email` | `String!` | 邮箱 |
| `name` | `String!` | 用户名 |

#### CheckoutProductInput（结账商品输入）

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | `String!` | 商品 ID |
| `quantity` | `Int!` | 购买数量 |

#### CheckoutInput（结账输入）

| 字段 | 类型 | 说明 |
|------|------|------|
| `accountId` | `Int!` | 账户 ID |
| `email` | `String!` | 邮箱 |
| `name` | `String!` | 用户名 |
| `redirectUrl` | `String!` | 支付完成后跳转 URL |
| `products` | `[CheckoutProductInput]!` | 商品列表 |
| `orderId` | `Int!` | 订单 ID |

---

## 四、GraphQL 查询（Query）

> 所有查询均通过 `POST /graphql` 发起。

### 4.1 accounts - 查询账户列表

- **认证**：无需
- **说明**：分页查询账户列表，或根据 ID 查询单个账户

**参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `pagination` | `PaginationInput` | 否 | 分页参数（skip/take），take 上限 100 |
| `id` | `Int` | 否 | 账户 ID，提供时返回单个账户 |

**返回：** `[Account!]!`

**示例 - 查询账户列表：**

```graphql
query {
  accounts(pagination: { skip: 0, take: 10 }) {
    id
    name
    email
  }
}
```

**示例 - 查询单个账户（含订单）：**

```graphql
query {
  accounts(id: 1) {
    id
    name
    email
    orders {
      id
      totalPrice
      createdAt
      products {
        name
        price
        quantity
      }
    }
  }
}
```

---

### 4.2 product - 查询商品列表/详情/推荐

- **认证**：部分模式需要（`byAccountId: true` 时需要登录）
- **说明**：多功能商品查询接口，根据传入参数不同，支持以下模式：
  1. **按 ID 查询**：传入 `id`，返回单个商品
  2. **基于浏览记录推荐**：传入 `viewedProductsIds`，返回推荐商品
  3. **个性化推荐**：传入 `byAccountId: true`，返回当前登录用户的个性化推荐（需登录）
  4. **搜索/列表**：默认模式，传入 `query` 关键词进行全文搜索，或不传获取商品列表

**参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `pagination` | `PaginationInput` | 否 | 分页参数 |
| `query` | `String` | 否 | 搜索关键词（全文搜索） |
| `id` | `String` | 否 | 商品 ID |
| `viewedProductsIds` | `[String]` | 否 | 浏览过的商品 ID 列表，用于相关推荐 |
| `byAccountId` | `Boolean` | 否 | 是否获取当前用户的个性化推荐（需登录） |

**返回：** `[Product!]!`

**示例 - 获取商品列表：**

```graphql
query {
  product(pagination: { skip: 0, take: 20 }) {
    id
    name
    description
    price
    accountId
  }
}
```

**示例 - 搜索商品：**

```graphql
query {
  product(pagination: { skip: 0, take: 20 }, query: "手机") {
    id
    name
    price
  }
}
```

**示例 - 查询单个商品：**

```graphql
query {
  product(id: "product-uuid-here") {
    id
    name
    description
    price
    accountId
  }
}
```

**示例 - 基于浏览记录推荐（未登录用户）：**

```graphql
query {
  product(viewedProductsIds: ["prod-id-1", "prod-id-2"], pagination: { skip: 0, take: 5 }) {
    id
    name
    price
  }
}
```

**示例 - 个性化推荐（需登录）：**

```graphql
query {
  product(byAccountId: true) {
    id
    name
    price
  }
}
```

---

## 五、GraphQL 变更（Mutation）

> 所有变更均通过 `POST /graphql` 发起。

### 5.1 register - 用户注册

- **认证**：无需
- **说明**：注册新账户，成功后自动设置 `token` Cookie
- **副作用**：密码使用 bcrypt 加密存储到 PostgreSQL

**参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `account` | `RegisterInput!` | 是 | 注册信息（name, email, password） |

**返回：** `AuthResponse`（包含 JWT token）

**示例：**

```graphql
mutation {
  register(account: {
    name: "张三"
    email: "zhangsan@example.com"
    password: "myPassword123"
  }) {
    token
  }
}
```

---

### 5.2 login - 用户登录

- **认证**：无需
- **说明**：验证邮箱和密码，成功后自动设置 `token` Cookie

**参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `account` | `LoginInput!` | 是 | 登录信息（email, password） |

**返回：** `AuthResponse`（包含 JWT token）

**示例：**

```graphql
mutation {
  login(account: {
    email: "zhangsan@example.com"
    password: "myPassword123"
  }) {
    token
  }
}
```

---

### 5.3 createProduct - 创建商品

- **认证**：**需要登录**（JWT）
- **说明**：为当前登录用户创建新商品
- **副作用**：商品数据存储到 Elasticsearch，同时向 Kafka `product_events` 主题发送 `product_created` 事件供推荐服务同步

**参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `product` | `CreateProductInput!` | 是 | 商品信息（name, description, price） |

**返回：** `Product`

**示例：**

```graphql
mutation {
  createProduct(product: {
    name: "iPhone 15 Pro"
    description: "最新款苹果手机"
    price: 8999.99
  }) {
    id
    name
    description
    price
    accountId
  }
}
```

---

### 5.4 updateProduct - 更新商品

- **认证**：**需要登录**（JWT）
- **说明**：更新当前登录用户拥有的商品（只能更新自己的商品）
- **副作用**：更新 Elasticsearch 中的商品数据，向 Kafka 发送 `product_updated` 事件

**参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `product` | `UpdateProductInput!` | 是 | 更新后的商品信息（id, name, description, price） |

**返回：** `Product`

**示例：**

```graphql
mutation {
  updateProduct(product: {
    id: "product-uuid-here"
    name: "iPhone 15 Pro Max"
    description: "更新后的描述"
    price: 9999.99
  }) {
    id
    name
    price
  }
}
```

---

### 5.5 deleteProduct - 删除商品

- **认证**：**需要登录**（JWT）
- **说明**：删除当前登录用户拥有的商品
- **副作用**：从 Elasticsearch 删除商品，向 Kafka 发送 `product_deleted` 事件

**参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `id` | `String!` | 是 | 要删除的商品 ID |

**返回：** `Boolean`（成功返回 `true`）

**示例：**

```graphql
mutation {
  deleteProduct(id: "product-uuid-here")
}
```

---

### 5.6 createOrder - 创建订单

- **认证**：**需要登录**（JWT）
- **说明**：为当前登录用户创建订单。系统会验证每个商品数量必须 > 0，自动从商品服务获取商品名称、描述、单价并计算总价
- **副作用**：订单存储到 PostgreSQL，同时向 Kafka 发送订单创建事件

**参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `order` | `OrderInput!` | 是 | 订单信息（products 列表，每个商品包含 id 和 quantity） |

**返回：** `Order`

**示例：**

```graphql
mutation {
  createOrder(order: {
    products: [
      { id: "product-uuid-1", quantity: 2 }
      { id: "product-uuid-2", quantity: 1 }
    ]
  }) {
    id
    createdAt
    totalPrice
    products {
      id
      name
      price
      quantity
    }
  }
}
```

---

### 5.7 createCustomerPortalSession - 创建客户门户会话

- **认证**：无需（凭证通过参数显式传递）
- **说明**：创建 Dodo Payments 客户账单管理门户会话，返回门户 URL，用户可在该页面管理已保存的支付方式

**参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `credentials` | `CustomerPortalSessionInput` | 是 | 客户信息（accountId, email, name） |

**返回：** `RedirectResponse`（包含门户 URL）

**示例：**

```graphql
mutation {
  createCustomerPortalSession(credentials: {
    accountId: 1
    email: "zhangsan@example.com"
    name: "张三"
  }) {
    url
  }
}
```

---

### 5.8 createCheckoutSession - 创建结账会话

- **认证**：无需（凭证通过参数显式传递）
- **说明**：创建 Dodo Payments 结账会话，返回托管结账页面 URL，客户端应将用户重定向到该 URL 完成支付

**参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `details` | `CheckoutInput` | 是 | 结账信息（accountId, email, name, redirectUrl, products, orderId） |

**返回：** `RedirectResponse`（包含结账页面 URL）

**示例：**

```graphql
mutation {
  createCheckoutSession(details: {
    accountId: 1
    email: "zhangsan@example.com"
    name: "张三"
    redirectUrl: "https://mystore.com/order/success"
    orderId: 123
    products: [
      { id: "product-uuid-1", quantity: 2 }
    ]
  }) {
    url
  }
}
```

---

## 六、Webhook 端点（内部）

> Payment Service 额外运行一个 HTTP 服务器（端口 **8081**），用于接收第三方支付（Dodo Payments）的回调通知。

### 6.1 Payment Webhook - 支付结果回调

- **方法**：`POST`
- **路径**：`/webhook/payment`
- **端口**：8081
- **认证**：HMAC-SHA256 签名验证（通过 `webhook-signature` 请求头，使用 `DODO_WEBHOOK_SECRET` 验证）
- **说明**：接收 Dodo Payments 的支付结果回调，支持事件类型 `payment.succeeded`（支付成功）和 `payment.failed`（支付失败）
- **处理逻辑**：
  1. 验证 HMAC 签名
  2. 解析回调数据
  3. 持久化交易记录（Transaction）到数据库
  4. 调用订单服务 gRPC 接口 `UpdateOrderStatus` 更新订单支付状态
- **非 POST 方法**：返回 HTTP 405 Method Not Allowed

---

## 七、内部 gRPC 服务接口

> 以下接口仅在微服务内部通过 gRPC 通信，不对外暴露。

### 7.1 Account Service（账户服务）

| RPC 方法 | 请求 | 响应 | 说明 |
|----------|------|------|------|
| `Register` | `RegisterRequest { name, email, password }` | `StringValue`（JWT token） | 注册账户，密码 bcrypt 加密 |
| `Login` | `LoginRequest { email, password }` | `StringValue`（JWT token） | 登录验证，返回 JWT |
| `GetAccount` | `UInt64Value`（account id） | `AccountResponse { Account }` | 根据 ID 查询单个账户 |
| `GetAccounts` | `GetAccountsRequest { skip, take }` | `GetAccountsResponse { accounts }` | 分页查询账户列表 |

### 7.2 Product Service（商品服务）

| RPC 方法 | 请求 | 响应 | 说明 |
|----------|------|------|------|
| `PostProduct` | `CreateProductRequest { name, description, price, accountId }` | `ProductResponse` | 创建商品，发送 Kafka 事件 |
| `GetProduct` | `StringValue`（product id） | `ProductResponse` | 根据 ID 查询商品 |
| `GetProducts` | `GetProductsRequest { skip, take, ids, query }` | `ProductsResponse` | 商品列表/搜索/批量查询 |
| `UpdateProduct` | `UpdateProductRequest { id, name, description, price, accountId }` | `ProductResponse` | 更新商品（验证所有权） |
| `DeleteProduct` | `DeleteProductRequest { productId, accountId }` | `Empty` | 删除商品（验证所有权） |

### 7.3 Order Service（订单服务）

| RPC 方法 | 请求 | 响应 | 说明 |
|----------|------|------|------|
| `PostOrder` | `PostOrderRequest { accountId, products[] }` | `PostOrderResponse { Order }` | 创建订单，计算总价 |
| `GetOrdersForAccount` | `UInt64Value`（accountId） | `GetOrdersForAccountResponse` | 查询账户的所有订单 |
| `UpdateOrderStatus` | `UpdateOrderStatusRequest { orderId, status }` | `Empty` | 更新订单支付状态（由支付 webhook 调用） |

### 7.4 Payment Service（支付服务）

| RPC 方法 | 请求 | 响应 | 说明 |
|----------|------|------|------|
| `CreateCheckoutSession` | `CheckoutRequest { userId, email, name, redirectURL, products[], orderId }` | `StringValue`（checkout URL） | 创建 Dodo 结账会话 |
| `CreateCustomerPortalSession` | `CustomerPortalRequest { userId, email?, name? }` | `StringValue`（portal URL） | 创建客户账单管理门户 |

### 7.5 Recommender Service（推荐服务）

| RPC 方法 | 请求 | 响应 | 说明 |
|----------|------|------|------|
| `GetRecommendations` | `RecommendationRequestForUserId { user_id, skip, take }` | `RecommendationResponse` | 基于用户的个性化推荐（SVD 协同过滤） |
| `GetRecommendationsBasedOnViewed` | `RecommendationRequestOnViews { ids[], skip, take }` | `RecommendationResponse` | 基于浏览商品的相关推荐 |

---

## 八、快速参考

### 8.1 公开端点一览

启动后（`docker compose up`），可在主机访问以下端点：

| 方法 | URL | 说明 |
|------|-----|------|
| GET | `http://localhost:8080/health` | 健康检查 |
| GET | `http://localhost:8080/playground` | GraphQL Playground 调试界面 |
| POST | `http://localhost:8080/graphql` | GraphQL API 端点 |

### 8.2 需要认证的接口

以下 GraphQL 操作必须携带有效的 JWT Cookie（即用户必须已登录）：

- `createProduct` - 创建商品
- `updateProduct` - 更新商品
- `deleteProduct` - 删除商品
- `createOrder` - 创建订单
- `product(byAccountId: true)` - 个性化推荐

### 8.3 无需认证的接口

- `accounts` - 查询账户
- `product`（非 byAccountId 模式） - 商品列表/搜索/详情/浏览推荐
- `register` - 注册
- `login` - 登录
- `createCustomerPortalSession` - 创建支付门户
- `createCheckoutSession` - 创建结账会话
