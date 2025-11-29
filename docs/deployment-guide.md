# 艺术品晒单推荐系统 - 部署指南

## 系统架构

```
┌─────────────┐
│   前端应用   │ (React/Vue)
└──────┬──────┘
       │ 事件上报
       ↓
┌─────────────┐
│ 事件追踪SDK  │ (event-tracker.ts)
└──────┬──────┘
       │
       ↓
┌─────────────────────────────────────┐
│            Metarank                  │
│  ┌──────────────┐  ┌──────────────┐ │
│  │  特征计算     │  │  模型服务     │ │
│  └──────────────┘  └──────────────┘ │
└─────────────────────────────────────┘
       ↑                    ↓
       │                    │
┌──────┴──────┐    ┌────────┴─────────┐
│  事件存储    │    │  推荐服务 API     │
│  (Kafka)    │    │  (Node.js/Python) │
└─────────────┘    └───────────────────┘
       │                    ↑
       ↓                    │
┌─────────────┐    ┌────────┴─────────┐
│ 特征存储     │    │   召回服务        │
│ (Redis)     │    │ (Elasticsearch)   │
└─────────────┘    └───────────────────┘
```

## 环境准备

### 1. 安装 Metarank

#### 使用 Docker (推荐)

```bash
# 拉取 Metarank 镜像
docker pull metarank/metarank:latest

# 创建配置目录
mkdir -p ~/metarank/config
mkdir -p ~/metarank/data

# 复制配置文件
cp metarank/config.yml ~/metarank/config/

# 启动 Metarank
docker run -d \
  --name metarank \
  -p 8080:8080 \
  -v ~/metarank/config:/opt/metarank/config \
  -v ~/metarank/data:/opt/metarank/data \
  metarank/metarank:latest \
  serve --config /opt/metarank/config/config.yml
```

#### 使用二进制文件

```bash
# 下载最新版本
wget https://github.com/metarank/metarank/releases/download/v0.7.0/metarank-0.7.0.jar

# 启动服务
java -jar metarank-0.7.0.jar serve --config metarank/config.yml
```

### 2. 配置数据存储

#### Redis (特征存储)

```bash
# 使用 Docker 启动 Redis
docker run -d \
  --name redis \
  -p 6379:6379 \
  redis:7-alpine \
  redis-server --appendonly yes
```

#### Kafka (事件流)

```bash
# 使用 Docker Compose 启动 Kafka
cat > docker-compose.kafka.yml <<EOF
version: '3'
services:
  zookeeper:
    image: confluentinc/cp-zookeeper:7.4.0
    environment:
      ZOOKEEPER_CLIENT_PORT: 2181
      ZOOKEEPER_TICK_TIME: 2000

  kafka:
    image: confluentinc/cp-kafka:7.4.0
    depends_on:
      - zookeeper
    ports:
      - 9092:9092
    environment:
      KAFKA_BROKER_ID: 1
      KAFKA_ZOOKEEPER_CONNECT: zookeeper:2181
      KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://localhost:9092
      KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: 1
EOF

docker-compose -f docker-compose.kafka.yml up -d
```

## 数据导入

### 1. 导入历史数据

```bash
# 准备训练数据（Parquet 格式）
# 数据格式参考 docs/data-schema.md

# 导入到 Metarank
metarank import \
  --config metarank/config.yml \
  --data s3://artwork-recommendations/training-data/ \
  --format parquet
```

### 2. 实时事件流

#### Node.js 示例

```typescript
import { Kafka } from 'kafkajs';

const kafka = new Kafka({
  clientId: 'artwork-recommendation',
  brokers: ['localhost:9092'],
});

const producer = kafka.producer();

// 发送事件到 Kafka
async function sendEvent(event: any) {
  await producer.send({
    topic: 'metarank-events',
    messages: [
      {
        key: event.user,
        value: JSON.stringify(event),
      },
    ],
  });
}

// 使用示例
await sendEvent({
  event: 'interaction',
  type: 'view',
  user: 'user_123',
  item: 'post_456',
  timestamp: new Date().toISOString(),
  session: 'session_789',
});
```

## 模型训练

### 1. 准备训练数据

训练数据需要包含以下字段：

```json
{
  "event": "interaction",
  "type": "view|like|add_to_cart|...",
  "user": "user_id",
  "item": "post_id",
  "timestamp": "2024-01-15T10:30:00Z",
  "session": "session_id",
  "ranking_position": 3,
  "label": 1  // 1 for positive interaction, 0 for negative
}
```

### 2. 训练模型

```bash
# LambdaMART 模型
metarank train \
  --config metarank/config.yml \
  --data s3://artwork-recommendations/training-data/ \
  --model artwork_post_ranking \
  --output models/artwork_ranking.model

# Transformer 深度模型
metarank train \
  --config metarank/config.yml \
  --data s3://artwork-recommendations/training-data/ \
  --model artwork_post_ranking_deep \
  --output models/artwork_ranking_transformer.pt
```

### 3. 模型评估

```bash
# 评估模型性能
metarank eval \
  --config metarank/config.yml \
  --model models/artwork_ranking.model \
  --test-data s3://artwork-recommendations/test-data/ \
  --metrics ndcg@10,mrr,precision@10
```

## API 集成

### 1. 推荐 API

```typescript
// src/api/recommendation-api.ts
import express from 'express';
import { ArtworkRecommendationService, DefaultRecallService } from '../services/recommendation-service';

const app = express();
const recallService = new DefaultRecallService(database);
const recommendationService = new ArtworkRecommendationService(
  'http://localhost:8080',
  recallService
);

// 获取个性化推荐
app.get('/api/recommendations', async (req, res) => {
  const { user_id, limit = 20, categories, price_range } = req.query;

  const recommendations = await recommendationService.getRecommendations(
    user_id as string,
    Number(limit),
    {
      categories: categories ? (categories as string).split(',') : undefined,
      price_range: price_range ? (price_range as string).split(',') : undefined,
    }
  );

  res.json({
    user_id,
    recommendations,
    count: recommendations.length,
  });
});

// 获取热门晒单
app.get('/api/trending', async (req, res) => {
  const { user_id, time_window = '24h', limit = 20 } = req.query;

  const trending = await recommendationService.getTrendingPosts(
    user_id as string,
    time_window as '24h' | '7d' | '30d',
    Number(limit)
  );

  res.json({
    user_id,
    trending,
    time_window,
    count: trending.length,
  });
});

// 获取相似晒单
app.get('/api/similar/:post_id', async (req, res) => {
  const { post_id } = req.params;
  const { user_id, limit = 10 } = req.query;

  const similar = await recommendationService.getSimilarPosts(
    user_id as string,
    post_id,
    Number(limit)
  );

  res.json({
    user_id,
    post_id,
    similar,
    count: similar.length,
  });
});

// 获取关注作者的晒单
app.get('/api/following', async (req, res) => {
  const { user_id, limit = 20 } = req.query;

  const following = await recommendationService.getFollowingPosts(
    user_id as string,
    Number(limit)
  );

  res.json({
    user_id,
    following,
    count: following.length,
  });
});

app.listen(3000, () => {
  console.log('Recommendation API listening on port 3000');
});
```

### 2. 前端集成

```typescript
// src/pages/ArtworkFeed.tsx
import React, { useEffect, useState } from 'react';
import { useArtworkTracking } from '../hooks/useArtworkTracking';

interface ArtworkPost {
  id: string;
  artwork_id: string;
  author_id: string;
  title: string;
  images: string[];
  // ... 其他字段
}

export function ArtworkFeed() {
  const [posts, setPosts] = useState<ArtworkPost[]>([]);
  const userId = 'current_user_id'; // 从认证系统获取

  useEffect(() => {
    // 获取推荐
    fetch(`/api/recommendations?user_id=${userId}&limit=20`)
      .then(res => res.json())
      .then(data => setPosts(data.recommendations));
  }, [userId]);

  return (
    <div className="artwork-feed">
      {posts.map((post, index) => (
        <ArtworkPostCard
          key={post.id}
          post={post}
          userId={userId}
          rankingPosition={index}
        />
      ))}
    </div>
  );
}

function ArtworkPostCard({
  post,
  userId,
  rankingPosition,
}: {
  post: ArtworkPost;
  userId: string;
  rankingPosition: number;
}) {
  const {
    trackImageView,
    trackLike,
    trackDislike,
    trackShare,
    trackFollowAuthor,
    trackAddToCart,
  } = useArtworkTracking({
    metarankEndpoint: 'http://localhost:8080',
    userId,
    postId: post.id,
    rankingPosition,
    autoTrackView: true,
  });

  return (
    <div className="artwork-card">
      <img
        src={post.images[0]}
        alt={post.title}
        onLoad={trackImageView}
      />
      <div className="actions">
        <button onClick={trackLike}>点赞</button>
        <button onClick={trackDislike}>不喜欢</button>
        <button onClick={trackShare}>分享</button>
        <button onClick={() => trackFollowAuthor(post.author_id)}>
          关注作者
        </button>
        <button onClick={() => trackAddToCart(post.artwork_id)}>
          加入购物车
        </button>
      </div>
    </div>
  );
}
```

## 监控和运维

### 1. Metarank 监控

```bash
# 查看 Metarank 健康状态
curl http://localhost:8080/health

# 查看特征统计
curl http://localhost:8080/metrics

# 查看模型性能
curl http://localhost:8080/models/artwork_post_ranking/stats
```

### 2. 日志配置

```yaml
# metarank/logging.yml
logging:
  level: INFO
  appenders:
    - type: file
      file: /var/log/metarank/metarank.log
      maxFileSize: 100MB
      maxBackupIndex: 10
    - type: console
```

### 3. 性能优化

#### 特征缓存

```yaml
# config.yml
cache:
  type: redis
  host: localhost
  port: 6379
  ttl: 3600  # 1小时
```

#### 批量处理

```yaml
# config.yml
batch:
  size: 1000
  timeout: 5s
```

## 常见问题

### Q1: Metarank 启动失败

**A:** 检查配置文件格式是否正确：

```bash
metarank validate --config metarank/config.yml
```

### Q2: 特征值为空

**A:** 确保已经导入了足够的历史数据，特征计算需要一定的时间窗口。

### Q3: 推荐结果不理想

**A:**
1. 检查特征覆盖率
2. 调整特征权重
3. 增加训练数据量
4. 尝试不同的模型参数

### Q4: 性能问题

**A:**
1. 启用 Redis 缓存
2. 增加批量处理大小
3. 使用更强的服务器
4. 考虑水平扩展

## 扩展性方案

### 水平扩展

```yaml
# docker-compose.scale.yml
version: '3'
services:
  metarank:
    image: metarank/metarank:latest
    deploy:
      replicas: 3
    ports:
      - "8080-8082:8080"
```

### 负载均衡

```nginx
# nginx.conf
upstream metarank {
    least_conn;
    server localhost:8080;
    server localhost:8081;
    server localhost:8082;
}

server {
    listen 80;
    location /rank {
        proxy_pass http://metarank;
    }
}
```

## 下一步

1. 阅读 [特征工程文档](./feature-engineering.md)
2. 查看 [数据 Schema 定义](./data-schema.md)
3. 参考 [API 文档](./api-reference.md)
4. 了解 [A/B 测试方案](./ab-testing.md)
