/**
 * 艺术品晒单推荐服务
 * 集成 Metarank 进行个性化排序
 */

interface RankingItem {
  id: string;
  artwork_id: string;
  author_id: string;
  title: string;
  description: string;
  images: string[];
  created_at: string;
  categories: string[];
  price_range: string;
  likes_count: number;
  comments_count: number;
  shares_count: number;
}

interface RankingRequest {
  user: string;
  items: string[];
  limit?: number;
  offset?: number;
  filters?: {
    categories?: string[];
    price_range?: string[];
    min_likes?: number;
  };
}

interface RankingResponse {
  items: Array<{
    item: string;
    score: number;
    rank: number;
  }>;
  took: number;
}

export class ArtworkRecommendationService {
  private metarankEndpoint: string;
  private recallService: RecallService;

  constructor(metarankEndpoint: string, recallService: RecallService) {
    this.metarankEndpoint = metarankEndpoint;
    this.recallService = recallService;
  }

  /**
   * 获取个性化推荐的艺术品晒单
   *
   * @param userId 用户ID
   * @param limit 返回数量
   * @param filters 过滤条件
   * @returns 排序后的晒单列表
   */
  async getRecommendations(
    userId: string,
    limit: number = 20,
    filters?: {
      categories?: string[];
      price_range?: string[];
      min_likes?: number;
    }
  ): Promise<RankingItem[]> {
    try {
      // 第一阶段：召回
      const recalledItems = await this.recallService.recall(userId, limit * 5, filters);

      if (recalledItems.length === 0) {
        return [];
      }

      // 第二阶段：使用 Metarank 进行精排
      const rankedItems = await this.rankItems({
        user: userId,
        items: recalledItems.map(item => item.id),
        limit,
      });

      // 合并排序结果和原始数据
      const itemsMap = new Map(recalledItems.map(item => [item.id, item]));
      const results: RankingItem[] = [];

      for (const rankedItem of rankedItems.items) {
        const item = itemsMap.get(rankedItem.item);
        if (item) {
          results.push({
            ...item,
            // 可以附加排序分数用于调试
            // score: rankedItem.score,
          });
        }
      }

      return results;
    } catch (error) {
      console.error('Error getting recommendations:', error);
      throw error;
    }
  }

  /**
   * 调用 Metarank 进行排序
   */
  private async rankItems(request: RankingRequest): Promise<RankingResponse> {
    try {
      const response = await fetch(`${this.metarankEndpoint}/rank/artwork_post_ranking`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user: request.user,
          items: request.items,
          count: request.limit,
        }),
      });

      if (!response.ok) {
        throw new Error(`Metarank ranking failed: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error calling Metarank:', error);
      throw error;
    }
  }

  /**
   * 获取相似晒单推荐
   * 基于当前浏览的晒单推荐相似内容
   */
  async getSimilarPosts(
    userId: string,
    currentPostId: string,
    limit: number = 10
  ): Promise<RankingItem[]> {
    try {
      // 召回相似晒单
      const similarItems = await this.recallService.recallSimilar(currentPostId, limit * 3);

      if (similarItems.length === 0) {
        return [];
      }

      // 使用 Metarank 进行个性化排序
      const rankedItems = await this.rankItems({
        user: userId,
        items: similarItems.map(item => item.id),
        limit,
      });

      const itemsMap = new Map(similarItems.map(item => [item.id, item]));
      const results: RankingItem[] = [];

      for (const rankedItem of rankedItems.items) {
        const item = itemsMap.get(rankedItem.item);
        if (item) {
          results.push(item);
        }
      }

      return results;
    } catch (error) {
      console.error('Error getting similar posts:', error);
      throw error;
    }
  }

  /**
   * 获取热门晒单
   * 基于趋势和热度
   */
  async getTrendingPosts(
    userId: string,
    timeWindow: '24h' | '7d' | '30d' = '24h',
    limit: number = 20
  ): Promise<RankingItem[]> {
    try {
      // 召回热门晒单
      const trendingItems = await this.recallService.recallTrending(timeWindow, limit * 2);

      if (trendingItems.length === 0) {
        return [];
      }

      // 使用 Metarank 进行个性化排序
      const rankedItems = await this.rankItems({
        user: userId,
        items: trendingItems.map(item => item.id),
        limit,
      });

      const itemsMap = new Map(trendingItems.map(item => [item.id, item]));
      const results: RankingItem[] = [];

      for (const rankedItem of rankedItems.items) {
        const item = itemsMap.get(rankedItem.item);
        if (item) {
          results.push(item);
        }
      }

      return results;
    } catch (error) {
      console.error('Error getting trending posts:', error);
      throw error;
    }
  }

  /**
   * 获取关注作者的晒单推荐
   */
  async getFollowingPosts(
    userId: string,
    limit: number = 20
  ): Promise<RankingItem[]> {
    try {
      // 召回关注作者的晒单
      const followingItems = await this.recallService.recallFollowing(userId, limit * 2);

      if (followingItems.length === 0) {
        return [];
      }

      // 使用 Metarank 进行排序
      const rankedItems = await this.rankItems({
        user: userId,
        items: followingItems.map(item => item.id),
        limit,
      });

      const itemsMap = new Map(followingItems.map(item => [item.id, item]));
      const results: RankingItem[] = [];

      for (const rankedItem of rankedItems.items) {
        const item = itemsMap.get(rankedItem.item);
        if (item) {
          results.push(item);
        }
      }

      return results;
    } catch (error) {
      console.error('Error getting following posts:', error);
      throw error;
    }
  }
}

/**
 * 召回服务接口
 * 实现多路召回策略
 */
export interface RecallService {
  /**
   * 通用召回
   */
  recall(userId: string, limit: number, filters?: any): Promise<RankingItem[]>;

  /**
   * 相似晒单召回
   */
  recallSimilar(postId: string, limit: number): Promise<RankingItem[]>;

  /**
   * 热门晒单召回
   */
  recallTrending(timeWindow: string, limit: number): Promise<RankingItem[]>;

  /**
   * 关注作者召回
   */
  recallFollowing(userId: string, limit: number): Promise<RankingItem[]>;
}

/**
 * 示例召回服务实现
 * 实际使用时应该连接到向量数据库、ES 等
 */
export class DefaultRecallService implements RecallService {
  private database: any; // 替换为实际的数据库连接

  constructor(database: any) {
    this.database = database;
  }

  async recall(userId: string, limit: number, filters?: any): Promise<RankingItem[]> {
    // 实现多路召回策略
    // 1. 协同过滤召回
    // 2. 内容召回（基于用户偏好的类别）
    // 3. 热门召回
    // 4. 向量召回（基于embedding相似度）

    // 这里是简化的示例
    const results = await this.database.query(`
      SELECT * FROM artwork_posts
      WHERE 1=1
      ${filters?.categories ? 'AND category IN (?)' : ''}
      ${filters?.price_range ? 'AND price_range IN (?)' : ''}
      ${filters?.min_likes ? 'AND likes_count >= ?' : ''}
      ORDER BY created_at DESC
      LIMIT ?
    `, [
      filters?.categories,
      filters?.price_range,
      filters?.min_likes,
      limit
    ]);

    return results;
  }

  async recallSimilar(postId: string, limit: number): Promise<RankingItem[]> {
    // 基于向量相似度或协同过滤召回相似晒单
    const results = await this.database.query(`
      SELECT p.* FROM artwork_posts p
      JOIN post_similarities s ON p.id = s.similar_post_id
      WHERE s.post_id = ?
      ORDER BY s.similarity_score DESC
      LIMIT ?
    `, [postId, limit]);

    return results;
  }

  async recallTrending(timeWindow: string, limit: number): Promise<RankingItem[]> {
    // 召回热门晒单
    const hours = timeWindow === '24h' ? 24 : timeWindow === '7d' ? 168 : 720;

    const results = await this.database.query(`
      SELECT * FROM artwork_posts
      WHERE created_at >= NOW() - INTERVAL ? HOUR
      ORDER BY (likes_count + comments_count * 2 + shares_count * 3) DESC
      LIMIT ?
    `, [hours, limit]);

    return results;
  }

  async recallFollowing(userId: string, limit: number): Promise<RankingItem[]> {
    // 召回关注作者的晒单
    const results = await this.database.query(`
      SELECT p.* FROM artwork_posts p
      JOIN user_follows f ON p.author_id = f.followed_user_id
      WHERE f.user_id = ?
      ORDER BY p.created_at DESC
      LIMIT ?
    `, [userId, limit]);

    return results;
  }
}
