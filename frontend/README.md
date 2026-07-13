# E-Commerce Frontend

Vue 3 + Vite 前端，通过 GraphQL 对接后端 API。

## 启动

```bash
# 1. 先确保后端服务已启动
cd ..
docker compose up -d

# 2. 安装依赖并启动前端开发服务器
cd frontend
npm install
npm run dev
```

前端将运行在 `http://localhost:3000`，Vite proxy 会自动将 `/graphql` 请求转发到 `http://localhost:8080`（后端 GraphQL 网关），无需配置 CORS。

## 技术栈

- Vue 3 (Composition API)
- Vue Router 4
- Vite 6
- 原生 CSS（无 UI 库）
- GraphQL 通过原生 fetch 调用

## 页面说明

| 路径 | 页面 | 说明 |
|------|------|------|
| `/` | 商品首页 | 商品列表、搜索、登录用户个性化推荐、未登录用户浏览推荐 |
| `/product/:id` | 商品详情 | 商品详情、加入购物车 |
| `/my-products` | 我的商品 | 商家管理自己的商品（增删改，需登录） |
| `/cart` | 购物车 | 查看购物车、调整数量、结算下单、跳转支付 |
| `/orders` | 我的订单 | 订单列表、去支付、管理支付方式（需登录） |
| `/payment/callback` | 支付回调 | 支付完成后的落地页 |

## 注意事项

- 认证方式：JWT 通过 HttpOnly Cookie 传递，前端通过 localStorage 存储 userId 标识当前用户
- 支付集成：使用 Dodo Payments 托管支付页面，若未配置 `DODO_API_KEY` 环境变量，订单会被创建但支付跳转失败，页面会给出提示
- 购物车数据存储在 localStorage，不清空浏览器数据不会丢失
