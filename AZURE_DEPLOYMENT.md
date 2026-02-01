# Azure 部署指南 - Sweet Delights Bakery

## 已部署的资源信息

| 资源 | 名称 | 区域 |
|------|------|------|
| 资源组 | PastryApp | West US |
| App Service | sweet-delights-bakery | West US |
| Cosmos DB | pastrycosmosdb2026 | West US 2 |

**线上地址**: https://sweet-delights-bakery.azurewebsites.net

## 部署步骤

### 前提条件
- Node.js 18+
- Azure CLI (`pip3 install azure-cli --user`)
- Azure 订阅

### 1. 登录 Azure

```bash
# 添加 Azure CLI 到 PATH
export PATH="$HOME/Library/Python/3.9/bin:$PATH"

# 登录（使用设备码方式）
az login --tenant YOUR_TENANT_ID --use-device-code

# 设置订阅
az account set --subscription YOUR_SUBSCRIPTION_ID
```

### 2. 构建应用

```bash
# 安装依赖
npm install
cd client && npm install

# 构建 React 前端
npm run build
cd ..

# 安装生产依赖
npm install --omit=dev
```

### 3. 创建部署包

```bash
# 创建 ZIP 包（包含 node_modules）
zip -r deploy.zip package.json package-lock.json server client/build client/package.json node_modules
```

### 4. 部署到 Azure

```bash
az webapp deployment source config-zip \
  --name sweet-delights-bakery \
  --resource-group PastryApp \
  --src deploy.zip
```

### 5. 验证部署

```bash
# 检查健康状态
curl https://sweet-delights-bakery.azurewebsites.net/api/health

# 检查库存 API
curl https://sweet-delights-bakery.azurewebsites.net/api/inventory
```

## 环境变量配置

如需修改环境变量：

```bash
az webapp config appsettings set \
  --name sweet-delights-bakery \
  --resource-group PastryApp \
  --settings \
    COSMOS_ENDPOINT="https://pastrycosmosdb2026.documents.azure.com:443/" \
    COSMOS_KEY="YOUR_COSMOS_KEY" \
    COSMOS_DATABASE="pastry-db" \
    ADMIN_KEY="YOUR_ADMIN_KEY" \
    NODE_ENV="production"
```

## 查看日志

```bash
# 实时日志
az webapp log tail --name sweet-delights-bakery --resource-group PastryApp

# 部署日志
az webapp log deployment show --name sweet-delights-bakery --resource-group PastryApp
```

## 重启应用

```bash
az webapp restart --name sweet-delights-bakery --resource-group PastryApp
```

## 本地开发

```bash
# 启动后端（端口 3001）
npm run server

# 启动前端开发服务器（另一个终端）
cd client && npm start

# 或同时启动
npm run dev
```
