# 艺术品晒单推荐系统

基于 Metarank 的艺术品晒单个性化推荐系统，通过深度用户行为分析和机器学习排序，为用户推荐最相关的艺术品晒单内容。

## 📋 目录

- [核心特性](#核心特性)
- [系统架构](#系统架构)
- [快速开始](#快速开始)
- [特征说明](#特征说明)
- [API 文档](#api-文档)
- [部署指南](#部署指南)
- [文档](#文档)

## 🎯 核心特性

### 1. 深度行为分析

- **深度浏览识别**：通过浏览时长（≥10秒）、滚动深度（≥50%）、图片查看数量识别用户真实兴趣
- **快速退出检测**：识别不相关内容（浏览时长 <3秒），避免推荐类似内容
- **多维度互动追踪**：点赞、不喜欢、分享、评论、关注作者等多种互动信号

### 2. 社交特征

- **关注作者推荐**：优先推荐用户关注作者的新晒单
- **作者影响力**：基于作者粉丝数和历史表现加权
- **社交传播性**：高分享率、高评论率内容获得更多曝光

### 3. 商业转化

- **购物车转化优化**：加购率作为核心排序指标（权重 2.0）
- **价格匹配**：根据用户价格敏感度推荐合适价格区间的商品
- **转化漏斗分析**：浏览 → 深度浏览 → 点赞 → 加购 → 购买

### 4. 智能排序

- **多路召回**：协同过滤 + 内容召回 + 热门召回 + 向量召回
- **Metarank 精排**：使用 LambdaMART 和 Transformer 深度模型
- **实时特征**：24小时趋势分数、实时热度检测

## 🏗️ 系统架构

```
┌─────────────────────────────────────────────────────────────┐
│                       前端应用层                              │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐        │
│  │ 晒单详情页   │  │  推荐列表   │  │  个人中心   │        │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘        │
└─────────┼─────────────────┼─────────────────┼──────────────┘
          │                 │                 │
          └─────────────────┴─────────────────┘
                            │
                            ↓
          ┌─────────────────────────────────┐
          │      事件追踪 SDK                │
          │  (event-tracker.ts)             │
          └─────────────┬───────────────────┘
                        │
          ┌─────────────┴───────────────┐
          │                             │
          ↓                             ↓
┌─────────────────┐           ┌─────────────────┐
│   Metarank      │           │  推荐服务 API    │
│ ┌─────────────┐ │           │ ┌─────────────┐ │
│ │ 特征计算     │ │           │ │  召回服务   │ │
│ └─────────────┘ │           │ └─────────────┘ │
│ ┌─────────────┐ │           │ ┌─────────────┐ │
│ │ 模型服务     │◄┼───────────┼─┤  排序服务   │ │
│ └─────────────┘ │           │ └─────────────┘ │
└────────┬────────┘           └─────────────────┘
         │
         ↓
┌─────────────────────────────────────────┐
│           数据存储层                      │
│  ┌────────┐  ┌────────┐  ┌────────┐   │
│  │ Redis  │  │ Kafka  │  │  ES    │   │
│  └────────┘  └────────┘  └────────┘   │
└─────────────────────────────────────────┘
```

## 🚀 快速开始

### 前置要求

- Node.js 16+
- Java 11+ (用于运行 Metarank)
- Redis 6+
- Kafka (可选，用于事件流)

### 安装

1. **克隆仓库**

```bash
git clone https://github.com/mahaidongs/hdhdhdhdhd.git
cd hdhdhdhdhd
```

2. **安装依赖**

```bash
npm install
```

3. **启动 Metarank**

```bash
# 使用 Docker
docker run -d \
  --name metarank \
  -p 8080:8080 \
  -v $(pwd)/metarank/config.yml:/opt/metarank/config/config.yml \
  metarank/metarank:latest \
  serve --config /opt/metarank/config/config.yml
```

4. **启动推荐服务**

```bash
npm run dev
```

### 基础使用

#### 前端集成

```typescript
import { useArtworkTracking } from './hooks/useArtworkTracking';

function ArtworkPostDetail({ post, userId }) {
  const {
    trackLike,
    trackDislike,
    trackAddToCart,
    trackFollowAuthor,
  } = useArtworkTracking({
    metarankEndpoint: 'http://localhost:8080',
    userId,
    postId: post.id,
    rankingPosition: 0,
    autoTrackView: true,  // 自动追踪浏览
  });

  return (
    <div>
      <h1>{post.title}</h1>
      <button onClick={trackLike}>点赞</button>
      <button onClick={trackDislike}>不喜欢</button>
      <button onClick={() => trackAddToCart(post.artwork_id)}>
        加入购物车
      </button>
      <button onClick={() => trackFollowAuthor(post.author_id)}>
        关注作者
      </button>
    </div>
  );
}
```

#### 获取推荐

```typescript
// 获取个性化推荐
const recommendations = await fetch(
  `/api/recommendations?user_id=${userId}&limit=20`
).then(res => res.json());

// 获取热门晒单
const trending = await fetch(
  `/api/trending?user_id=${userId}&time_window=24h`
).then(res => res.json());

// 获取相似晒单
const similar = await fetch(
  `/api/similar/${postId}?user_id=${userId}&limit=10`
).then(res => res.json());
```

## 📊 特征说明

### 核心特征分类

#### 1. 用户行为特征（权重：高）

| 特征 | 说明 | 权重 |
|------|------|------|
| `deep_view_rate_7d` | 深度浏览率 | 1.0 |
| `quick_exit_rate_7d` | 快速退出率（负向） | -1.5 |
| `like_rate_7d` | 点赞率 | 1.2 |
| `add_to_cart_rate_7d` | 加购率 | **2.0** |

#### 2. 社交特征（权重：中）

| 特征 | 说明 | 权重 |
|------|------|------|
| `author_follow_rate` | 关注作者转化率 | 0.9 |
| `user_followed_author` | 是否关注作者 | 1.5 |
| `share_rate_7d` | 分享率 | 1.1 |
| `comment_rate_7d` | 评论率 | 0.8 |

#### 3. 内容质量特征（权重：中）

| 特征 | 说明 | 权重 |
|------|------|------|
| `avg_view_duration` | 平均浏览时长 | 0.8 |
| `avg_scroll_depth` | 平均滚动深度 | 0.7 |
| `global_ctr_7d` | 全局CTR | 1.0 |

详细特征说明请查看 [特征工程文档](./docs/feature-engineering.md)。

## 📚 API 文档

### 推荐 API

#### GET /api/recommendations

获取个性化推荐列表

**参数：**
- `user_id` (必需): 用户ID
- `limit` (可选): 返回数量，默认 20
- `categories` (可选): 类别过滤，逗号分隔
- `price_range` (可选): 价格区间过滤

**响应：**
```json
{
  "user_id": "user_123",
  "recommendations": [
    {
      "id": "post_456",
      "artwork_id": "artwork_789",
      "title": "印象派风景画",
      "author_id": "author_101",
      "images": ["url1", "url2"],
      "price_range": "mid_range",
      "likes_count": 245
    }
  ],
  "count": 20
}
```

#### GET /api/trending

获取热门晒单

**参数：**
- `user_id` (必需): 用户ID
- `time_window` (可选): 时间窗口，24h/7d/30d，默认 24h
- `limit` (可选): 返回数量，默认 20

#### GET /api/similar/:post_id

获取相似晒单

**参数：**
- `post_id` (路径参数): 当前晒单ID
- `user_id` (必需): 用户ID
- `limit` (可选): 返回数量，默认 10

#### GET /api/following

获取关注作者的晒单

**参数：**
- `user_id` (必需): 用户ID
- `limit` (可选): 返回数量，默认 20

## 🔧 部署指南

详细部署步骤请查看 [部署指南](./docs/deployment-guide.md)。

### Docker Compose 快速部署

```bash
# 启动所有服务
docker-compose up -d

# 查看服务状态
docker-compose ps

# 查看日志
docker-compose logs -f metarank
```

### 生产环境配置

1. **配置 Redis 缓存**
2. **启用 Kafka 事件流**
3. **配置负载均衡**
4. **启用监控告警**

详见 [部署指南](./docs/deployment-guide.md)。

## 📖 文档

- [特征工程文档](./docs/feature-engineering.md) - 详细的特征定义和业务意义
- [部署指南](./docs/deployment-guide.md) - 完整的部署和运维指南
- [数据 Schema](./docs/data-schema.md) - 数据结构定义
- [API 参考](./docs/api-reference.md) - API 接口文档

## 🔍 核心文件说明

```
hdhdhdhdhd/
├── metarank/
│   └── config.yml              # Metarank 配置文件
├── src/
│   ├── tracking/
│   │   └── event-tracker.ts    # 事件追踪 SDK
│   ├── hooks/
│   │   └── useArtworkTracking.tsx  # React Hook
│   └── services/
│       └── recommendation-service.ts  # 推荐服务
├── docs/
│   ├── feature-engineering.md  # 特征工程文档
│   ├── deployment-guide.md     # 部署指南
│   └── data-schema.md          # 数据 Schema
└── README.md
```

## 🎯 特性亮点

### 1. 深度浏览 vs 快速退出

系统能够精准区分用户的真实兴趣：

- **深度浏览**：浏览时长 ≥ 10秒 + 滚动深度 ≥ 50% → 强正向信号
- **快速退出**：浏览时长 < 3秒 → 强负向信号，降低类似内容权重

### 2. 关注作者机制

- 用户关注的作者新晒单优先推荐（权重 1.5）
- 通过晒单关注作者的转化率作为质量指标
- 高粉丝数作者的内容获得冷启动加权

### 3. 购物车转化优化

- 加购率作为最高权重特征（2.0）
- 基于用户历史加购行为的个性化
- 价格区间智能匹配，提高转化率

## 🚦 性能指标

- **事件延迟**：< 100ms
- **推荐延迟**：< 200ms
- **特征计算延迟**：< 50ms
- **QPS**：> 1000

## 📈 监控指标

- **用户体验指标**：深度浏览率、跳出率、平均停留时长
- **互动指标**：CTR、点赞率、分享率、评论率
- **商业指标**：加购率、转化率、GMV、ARPU

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

## 📄 许可证

MIT License

## 📧 联系方式

如有问题或建议，请提交 Issue 或联系维护者。
