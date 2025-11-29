# 数据 Schema 定义

本文档定义了艺术品晒单推荐系统所需的所有数据结构。

## 事件数据

### 1. Item Event (晒单元数据)

```json
{
  "event": "item",
  "id": "post_123456",
  "timestamp": "2024-01-15T10:30:00Z",
  "fields": [
    {
      "name": "id",
      "value": "post_123456"
    },
    {
      "name": "artwork_id",
      "value": "artwork_789012"
    },
    {
      "name": "author_id",
      "value": "author_345678"
    },
    {
      "name": "author_followers_count",
      "value": 1520
    },
    {
      "name": "created_at",
      "value": "2024-01-15T08:00:00Z"
    },
    {
      "name": "categories",
      "value": ["oil_painting", "landscape"]
    },
    {
      "name": "price_range",
      "value": "mid_range"
    },
    {
      "name": "likes_count",
      "value": 245
    },
    {
      "name": "comments_count",
      "value": 32
    },
    {
      "name": "shares_count",
      "value": 18
    },
    {
      "name": "artwork_tags",
      "value": ["impressionism", "nature", "canvas"]
    }
  ]
}
```

### 2. User Event (用户元数据)

```json
{
  "event": "user",
  "id": "user_123456",
  "timestamp": "2024-01-15T10:30:00Z",
  "fields": [
    {
      "name": "id",
      "value": "user_123456"
    },
    {
      "name": "preferred_categories",
      "value": ["oil_painting", "watercolor", "photography"]
    },
    {
      "name": "price_sensitivity",
      "value": "mid_range"
    },
    {
      "name": "following_count",
      "value": 128
    },
    {
      "name": "followers_count",
      "value": 342
    }
  ]
}
```

### 3. Interaction Event (交互事件)

#### 基础浏览事件

```json
{
  "event": "interaction",
  "type": "view",
  "user": "user_123456",
  "item": "post_789012",
  "timestamp": "2024-01-15T10:30:00Z",
  "session": "session_abc123",
  "ranking_position": 3
}
```

#### 深度浏览事件

```json
{
  "event": "interaction",
  "type": "deep_view",
  "user": "user_123456",
  "item": "post_789012",
  "timestamp": "2024-01-15T10:30:45Z",
  "session": "session_abc123",
  "duration": 45.5,
  "scroll_depth": 85,
  "image_views": 4
}
```

#### 快速退出事件

```json
{
  "event": "interaction",
  "type": "quick_exit",
  "user": "user_123456",
  "item": "post_789012",
  "timestamp": "2024-01-15T10:30:02Z",
  "session": "session_abc123",
  "duration": 2.1,
  "scroll_depth": 15,
  "image_views": 0
}
```

#### 点赞事件

```json
{
  "event": "interaction",
  "type": "like",
  "user": "user_123456",
  "item": "post_789012",
  "timestamp": "2024-01-15T10:31:00Z",
  "session": "session_abc123"
}
```

#### 不喜欢事件

```json
{
  "event": "interaction",
  "type": "dislike",
  "user": "user_123456",
  "item": "post_789012",
  "timestamp": "2024-01-15T10:31:00Z",
  "session": "session_abc123"
}
```

#### 分享事件

```json
{
  "event": "interaction",
  "type": "share",
  "user": "user_123456",
  "item": "post_789012",
  "timestamp": "2024-01-15T10:32:00Z",
  "session": "session_abc123"
}
```

#### 评论事件

```json
{
  "event": "interaction",
  "type": "comment",
  "user": "user_123456",
  "item": "post_789012",
  "timestamp": "2024-01-15T10:33:00Z",
  "session": "session_abc123"
}
```

#### 关注作者事件

```json
{
  "event": "interaction",
  "type": "follow_author",
  "user": "user_123456",
  "item": "post_789012",
  "timestamp": "2024-01-15T10:34:00Z",
  "session": "session_abc123"
}
```

#### 加入购物车事件

```json
{
  "event": "interaction",
  "type": "add_to_cart",
  "user": "user_123456",
  "item": "post_789012",
  "timestamp": "2024-01-15T10:35:00Z",
  "session": "session_abc123"
}
```

## 数据库 Schema

### 晒单表 (artwork_posts)

```sql
CREATE TABLE artwork_posts (
  id VARCHAR(64) PRIMARY KEY,
  artwork_id VARCHAR(64) NOT NULL,
  author_id VARCHAR(64) NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  images JSON NOT NULL,  -- ["url1", "url2", ...]
  created_at TIMESTAMP NOT NULL,
  updated_at TIMESTAMP NOT NULL,
  categories JSON NOT NULL,  -- ["category1", "category2", ...]
  price_range VARCHAR(32) NOT NULL,  -- budget, mid_range, premium, luxury
  likes_count INT DEFAULT 0,
  comments_count INT DEFAULT 0,
  shares_count INT DEFAULT 0,
  views_count INT DEFAULT 0,
  artwork_tags JSON,  -- ["tag1", "tag2", ...]
  status VARCHAR(32) DEFAULT 'active',  -- active, deleted, hidden
  INDEX idx_author_id (author_id),
  INDEX idx_created_at (created_at),
  INDEX idx_categories (categories),
  INDEX idx_price_range (price_range)
);
```

### 用户表 (users)

```sql
CREATE TABLE users (
  id VARCHAR(64) PRIMARY KEY,
  username VARCHAR(128) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  avatar_url VARCHAR(512),
  bio TEXT,
  preferred_categories JSON,  -- ["category1", "category2", ...]
  price_sensitivity VARCHAR(32),  -- budget, mid_range, premium, luxury
  following_count INT DEFAULT 0,
  followers_count INT DEFAULT 0,
  created_at TIMESTAMP NOT NULL,
  updated_at TIMESTAMP NOT NULL,
  last_active_at TIMESTAMP,
  INDEX idx_email (email),
  INDEX idx_username (username)
);
```

### 用户关注表 (user_follows)

```sql
CREATE TABLE user_follows (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  followed_user_id VARCHAR(64) NOT NULL,
  created_at TIMESTAMP NOT NULL,
  UNIQUE KEY unique_follow (user_id, followed_user_id),
  INDEX idx_user_id (user_id),
  INDEX idx_followed_user_id (followed_user_id)
);
```

### 用户交互表 (user_interactions)

```sql
CREATE TABLE user_interactions (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  post_id VARCHAR(64) NOT NULL,
  interaction_type VARCHAR(32) NOT NULL,  -- view, like, share, etc.
  session_id VARCHAR(128),
  duration FLOAT,  -- 秒
  scroll_depth INT,  -- 百分比
  image_views INT,
  ranking_position INT,
  created_at TIMESTAMP NOT NULL,
  INDEX idx_user_post (user_id, post_id),
  INDEX idx_post_id (post_id),
  INDEX idx_interaction_type (interaction_type),
  INDEX idx_created_at (created_at)
);
```

### 购物车表 (shopping_cart)

```sql
CREATE TABLE shopping_cart (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  artwork_id VARCHAR(64) NOT NULL,
  post_id VARCHAR(64),  -- 可能从晒单加入购物车
  quantity INT DEFAULT 1,
  added_at TIMESTAMP NOT NULL,
  updated_at TIMESTAMP NOT NULL,
  status VARCHAR(32) DEFAULT 'active',  -- active, purchased, removed
  UNIQUE KEY unique_user_artwork (user_id, artwork_id),
  INDEX idx_user_id (user_id),
  INDEX idx_post_id (post_id)
);
```

## 训练数据格式

### Parquet Schema

用于 Metarank 训练的数据格式：

```python
import pyarrow as pa

schema = pa.schema([
    # 基础字段
    ('user_id', pa.string()),
    ('item_id', pa.string()),
    ('timestamp', pa.timestamp('ms')),
    ('session_id', pa.string()),

    # 交互类型
    ('interaction_type', pa.string()),  # view, like, add_to_cart, etc.

    # 标签
    ('label', pa.int32()),  # 1 for positive, 0 for negative
    ('ranking_position', pa.int32()),

    # 用户特征
    ('user_preferred_categories', pa.list_(pa.string())),
    ('user_price_sensitivity', pa.string()),
    ('user_following_count', pa.int32()),
    ('user_followers_count', pa.int32()),

    # 晒单特征
    ('item_artwork_id', pa.string()),
    ('item_author_id', pa.string()),
    ('item_author_followers_count', pa.int32()),
    ('item_categories', pa.list_(pa.string())),
    ('item_price_range', pa.string()),
    ('item_likes_count', pa.int32()),
    ('item_comments_count', pa.int32()),
    ('item_shares_count', pa.int32()),
    ('item_age_hours', pa.float32()),

    # 上下文特征
    ('duration', pa.float32()),  # 浏览时长
    ('scroll_depth', pa.int32()),  # 滚动深度
    ('image_views', pa.int32()),  # 查看图片数
])
```

### 示例训练数据

```json
{
  "user_id": "user_123456",
  "item_id": "post_789012",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "session_id": "session_abc123",
  "interaction_type": "like",
  "label": 1,
  "ranking_position": 3,
  "user_preferred_categories": ["oil_painting", "watercolor"],
  "user_price_sensitivity": "mid_range",
  "user_following_count": 128,
  "user_followers_count": 342,
  "item_artwork_id": "artwork_345678",
  "item_author_id": "author_901234",
  "item_author_followers_count": 1520,
  "item_categories": ["oil_painting", "landscape"],
  "item_price_range": "mid_range",
  "item_likes_count": 245,
  "item_comments_count": 32,
  "item_shares_count": 18,
  "item_age_hours": 2.5,
  "duration": 45.5,
  "scroll_depth": 85,
  "image_views": 4
}
```

## 枚举值定义

### 艺术品类别 (categories)

```
oil_painting      - 油画
watercolor        - 水彩画
sculpture         - 雕塑
digital_art       - 数字艺术
photography       - 摄影
mixed_media       - 综合材料
chinese_painting  - 国画
calligraphy       - 书法
```

### 价格区间 (price_range)

```
budget    - 预算级 (< ¥1,000)
mid_range - 中档 (¥1,000 - ¥5,000)
premium   - 高端 (¥5,000 - ¥20,000)
luxury    - 奢侈品 (> ¥20,000)
```

### 交互类型 (interaction_type)

```
view          - 浏览
deep_view     - 深度浏览
quick_exit    - 快速退出
like          - 点赞
dislike       - 不喜欢
share         - 分享
comment       - 评论
follow_author - 关注作者
add_to_cart   - 加入购物车
```

### 晒单状态 (status)

```
active  - 正常
deleted - 已删除
hidden  - 隐藏
```

## 数据质量要求

### 必需字段检查

```python
def validate_interaction_event(event):
    required_fields = ['event', 'user', 'item', 'timestamp', 'session']
    for field in required_fields:
        if field not in event:
            raise ValueError(f"Missing required field: {field}")

    # 类型检查
    if event['event'] != 'interaction':
        raise ValueError("Invalid event type")

    # 时间戳格式检查
    try:
        datetime.fromisoformat(event['timestamp'])
    except:
        raise ValueError("Invalid timestamp format")

    return True
```

### 数据范围检查

```python
def validate_metrics(event):
    if 'duration' in event:
        if event['duration'] < 0 or event['duration'] > 3600:
            raise ValueError("Duration out of range")

    if 'scroll_depth' in event:
        if event['scroll_depth'] < 0 or event['scroll_depth'] > 100:
            raise ValueError("Scroll depth out of range")

    if 'image_views' in event:
        if event['image_views'] < 0 or event['image_views'] > 100:
            raise ValueError("Image views out of range")

    return True
```

## 数据采集最佳实践

1. **去重**：使用 session_id + timestamp + user + item 组合去重
2. **时间同步**：统一使用 UTC 时间
3. **数据完整性**：确保所有必需字段都有值
4. **数据新鲜度**：实时事件延迟应小于 1 秒
5. **批量上报**：客户端缓存事件，每 5 秒或 10 个事件批量上报
