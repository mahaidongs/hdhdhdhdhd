# 艺术品晒单推荐系统 - 特征工程文档

## 概述

本文档详细说明了艺术品晒单推荐系统中使用的所有 Metarank 特征，包括特征定义、计算方法和业务意义。

## 特征分类

### 1. 用户行为特征

#### 1.1 深度浏览特征

这些特征用于识别用户对晒单内容的深度兴趣。

| 特征名称 | 类型 | 说明 | 业务意义 |
|---------|------|------|---------|
| `deep_view_rate_7d` | Rate | 过去7天深度浏览率 (深度浏览次数 / 总浏览次数) | 衡量内容质量，深度浏览率高说明内容吸引人 |
| `avg_view_duration` | Number | 平均浏览时长（秒） | 用户停留时间越长，说明内容越有价值 |
| `avg_scroll_depth` | Number | 平均滚动深度（%） | 用户是否完整浏览内容，高滚动深度表示内容完整度高 |
| `avg_image_views` | Number | 平均查看图片数量 | 衡量用户对艺术品的兴趣程度 |

**深度浏览判定标准：**
- 浏览时长 ≥ 10秒
- 滚动深度 ≥ 50%
- 查看至少1张图片

#### 1.2 快速退出特征

识别用户对内容不感兴趣的信号。

| 特征名称 | 类型 | 说明 | 业务意义 |
|---------|------|------|---------|
| `quick_exit_rate_7d` | Rate | 过去7天快速退出率 | 负向信号，高退出率说明内容与用户不匹配 |
| `bounce_rate_24h` | Rate | 过去24小时跳出率 | 实时反馈内容质量问题 |

**快速退出判定标准：**
- 浏览时长 < 3秒
- 未进行任何互动

#### 1.3 喜好特征

显式的用户反馈信号。

| 特征名称 | 类型 | 说明 | 业务意义 |
|---------|------|------|---------|
| `like_rate_7d` | Rate | 过去7天点赞率 | 强正向信号，直接反映用户喜好 |
| `dislike_rate_7d` | Rate | 过去7天不喜欢率 | 强负向信号，应降低类似内容推荐 |
| `net_sentiment_score` | Number | 净情感分数 (点赞 - 不喜欢) | 综合用户情感倾向 |

### 2. 社交互动特征

#### 2.1 关注作者相关

| 特征名称 | 类型 | 说明 | 业务意义 |
|---------|------|------|---------|
| `author_follow_rate` | Rate | 通过晒单关注作者的转化率 | 衡量晒单吸引力和作者影响力 |
| `author_followers_count` | Number | 作者粉丝数 | 作者影响力指标，KOL的内容更有传播价值 |
| `user_followed_author` | Boolean | 用户是否已关注该作者 | 个性化特征，已关注作者的内容权重更高 |

**业务策略：**
- 用户已关注的作者新晒单应优先推荐
- 高粉丝数作者的内容具有更高的冷启动权重

#### 2.2 分享和评论

| 特征名称 | 类型 | 说明 | 业务意义 |
|---------|------|------|---------|
| `share_rate_7d` | Rate | 过去7天分享率 | 内容传播价值，高分享率说明内容有传播性 |
| `comment_rate_7d` | Rate | 过去7天评论率 | 内容讨论度，评论多说明内容有争议性或话题性 |

### 3. 购物车转化特征

这是最重要的商业转化指标。

| 特征名称 | 类型 | 说明 | 业务意义 |
|---------|------|------|---------|
| `add_to_cart_rate_7d` | Rate | 过去7天加购率 | 核心转化指标，直接影响GMV |
| `add_to_cart_rate_24h` | Rate | 过去24小时加购率 | 实时转化趋势 |
| `user_cart_conversion_rate` | Rate | 用户过去30天加购转化率 | 用户购买倾向，高转化用户应推荐更多商业化内容 |

**权重说明：**
- 加购特征在排序模型中权重最高（2.0）
- 优先推荐高加购率的晒单

### 4. CTR 特征

点击率相关的统计特征。

| 特征名称 | 类型 | 说明 | 业务意义 |
|---------|------|------|---------|
| `global_ctr_7d` | Rate | 全局7天CTR | 晒单整体吸引力 |
| `ctr_by_position` | Rate | 分位置CTR | 消除位置偏差，真实反映内容质量 |

### 5. 时间特征

内容新鲜度和趋势相关。

| 特征名称 | 类型 | 说明 | 业务意义 |
|---------|------|------|---------|
| `item_age_hours` | Number | 晒单发布时长（小时） | 新内容通过freshness boost获得曝光机会 |
| `freshness_score` | Number | 新鲜度得分 | 基于时间衰减的得分，鼓励新内容 |
| `trending_score_24h` | Rate | 过去24小时趋势分数 | 识别爆款内容，快速提权 |

**时间衰减策略：**
```
freshness_score = 1 / (1 + item_age_hours / 24)^0.5
```

### 6. 内容质量特征

| 特征名称 | 类型 | 说明 | 业务意义 |
|---------|------|------|---------|
| `total_engagement` | Number | 总互动数 (点赞+评论+分享) | 综合内容质量指标 |
| `engagement_rate` | Number | 互动率 (总互动数 / 浏览数) | 标准化的质量指标 |
| `quality_score` | Number | 综合质量分数 | 多维度加权的质量评分 |

**质量分数计算：**
```
quality_score =
  0.4 * normalized_like_rate +
  0.3 * normalized_engagement_rate +
  0.2 * (1 - quick_exit_rate) +
  0.1 * normalized_author_followers
```

### 7. 个性化特征

#### 7.1 类别偏好

| 特征名称 | 类型 | 说明 | 业务意义 |
|---------|------|------|---------|
| `user_category_affinity` | Categorical | 用户类别亲和度 | 基于历史行为计算的类别偏好 |

**支持的艺术品类别：**
- `oil_painting` - 油画
- `watercolor` - 水彩画
- `sculpture` - 雕塑
- `digital_art` - 数字艺术
- `photography` - 摄影
- `mixed_media` - 综合材料
- `chinese_painting` - 国画
- `calligraphy` - 书法

#### 7.2 价格匹配

| 特征名称 | 类型 | 说明 | 业务意义 |
|---------|------|------|---------|
| `price_range_match` | Boolean | 价格区间是否匹配用户偏好 | 提高转化率，避免推荐用户无法承受的价格 |

**价格区间定义：**
- `budget` - 预算级 (< ¥1000)
- `mid_range` - 中档 (¥1000 - ¥5000)
- `premium` - 高端 (¥5000 - ¥20000)
- `luxury` - 奢侈品 (> ¥20000)

### 8. 协同过滤特征

| 特征名称 | 类型 | 说明 | 业务意义 |
|---------|------|------|---------|
| `similar_users_ctr` | Rate | 相似用户的CTR | 基于协同过滤的推荐信号 |
| `user_historical_engagement` | Number | 用户过去30天历史互动数 | 用户活跃度，活跃用户可推荐更多内容 |

### 9. 位置和排名特征

| 特征名称 | 类型 | 说明 | 业务意义 |
|---------|------|------|---------|
| `avg_ranking_position` | Number | 平均展示位置 | 了解内容通常展示在什么位置 |
| `position_bias_correction` | Number | 位置偏差修正 | 消除首屏优势，公平评估内容质量 |

## 特征权重配置

在 LambdaMART 模型中，各特征的权重如下：

```yaml
weights:
  # 转化类特征 - 最高权重
  add_to_cart_rate_7d: 2.0

  # 强互动信号
  deep_view_rate_7d: 1.0
  like_rate_7d: 1.2
  share_rate_7d: 1.1
  user_followed_author: 1.5

  # 负向信号
  quick_exit_rate_7d: -1.5
  dislike_rate_7d: -1.0

  # 质量信号
  global_ctr_7d: 1.0
  author_follow_rate: 0.9
  comment_rate_7d: 0.8

  # 个性化特征
  user_category_affinity: 1.0
  price_range_match: 0.8

  # 内容属性
  avg_view_duration: 0.8
  avg_scroll_depth: 0.7
  trending_score_24h: 0.7
  author_followers_count: 0.6
  freshness_score: 0.5
```

## 数据收集要求

### 必需的事件类型

1. **view** - 基础浏览事件
   - 何时触发：用户打开晒单详情页
   - 必需字段：user, item, timestamp, session

2. **deep_view** - 深度浏览事件
   - 何时触发：浏览时长 ≥ 10秒 且 滚动深度 ≥ 50%
   - 必需字段：user, item, duration, scroll_depth, image_views

3. **quick_exit** - 快速退出事件
   - 何时触发：浏览时长 < 3秒且无任何互动
   - 必需字段：user, item, duration

4. **like** / **dislike** - 喜好事件
   - 何时触发：用户点击点赞/不喜欢按钮
   - 必需字段：user, item, timestamp

5. **follow_author** - 关注作者事件
   - 何时触发：用户点击关注作者按钮
   - 必需字段：user, item, timestamp

6. **add_to_cart** - 加入购物车事件
   - 何时触发：用户点击加入购物车
   - 必需字段：user, item, timestamp

7. **share** - 分享事件
   - 何时触发：用户分享晒单
   - 必需字段：user, item, timestamp

8. **comment** - 评论事件
   - 何时触发：用户发表评论
   - 必需字段：user, item, timestamp

## A/B 测试建议

### 实验组配置

1. **基线模型** - 仅使用基础特征
   - CTR、点赞率、分享率
   - 不包含深度浏览和快速退出特征

2. **完整模型** - 使用所有特征
   - 包含本文档中的所有特征

3. **商业优化模型** - 强化转化特征
   - 加购特征权重提升至 3.0
   - 其他特征权重相应调整

### 关键指标

- **用户体验指标：**
  - 平均停留时长
  - 深度浏览率
  - 跳出率

- **互动指标：**
  - CTR
  - 点赞率
  - 分享率
  - 评论率

- **商业指标：**
  - 加购率
  - GMV
  - ARPU

## 特征监控

### 特征健康度检查

定期监控以下指标：

1. **特征覆盖率** - 每个特征的非空值比例
   - 目标：> 80%

2. **特征稳定性** - 特征分布的日环比变化
   - 目标：< 10% 波动

3. **特征重要性** - SHAP值或特征重要性排名
   - 定期评估特征贡献度

### 异常检测

设置告警阈值：

```yaml
alerts:
  quick_exit_rate_7d:
    threshold: > 0.5  # 快速退出率过高

  add_to_cart_rate_7d:
    threshold: < 0.01  # 加购率过低

  deep_view_rate_7d:
    threshold: < 0.1  # 深度浏览率过低
```

## 特征优化建议

### 短期优化（1-3个月）

1. **引入图像质量特征**
   - 图片清晰度得分
   - 图片数量
   - 主图吸引力（基于CV模型）

2. **增强社交特征**
   - 用户社交网络重叠度
   - 作者创作频率
   - 作者历史爆款数量

### 中期优化（3-6个月）

1. **深度学习特征**
   - 使用预训练模型提取图像embedding
   - 文本描述的语义embedding
   - 用户行为序列embedding

2. **实时特征**
   - 过去1小时的互动速度
   - 实时热度飙升检测

### 长期优化（6-12个月）

1. **多模态融合**
   - 图像+文本联合embedding
   - 跨模态相似度计算

2. **因果推断特征**
   - 使用因果模型消除混杂因素
   - 估计真实的treatment effect

## 参考资料

- [Metarank 官方文档](https://docs.metarank.ai/)
- [特征工程最佳实践](https://github.com/metarank/metarank)
- [推荐系统特征工程指南](https://arxiv.org/abs/2007.14906)
