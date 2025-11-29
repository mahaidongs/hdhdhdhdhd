/**
 * 艺术品晒单推荐系统 - 事件跟踪模块
 * 用于收集用户行为数据并发送到 Metarank
 */

export interface ArtworkPost {
  id: string;
  artwork_id: string;
  author_id: string;
  author_followers_count: number;
  created_at: string;
  categories: string[];
  price_range: string;
  likes_count: number;
  comments_count: number;
  shares_count: number;
  artwork_tags: string[];
}

export interface UserProfile {
  id: string;
  preferred_categories: string[];
  price_sensitivity: string;
  following_count: number;
  followers_count: number;
}

export interface InteractionEvent {
  type: 'view' | 'deep_view' | 'quick_exit' | 'like' | 'dislike' | 'share' | 'add_to_cart' | 'follow_author' | 'comment';
  user: string;
  item: string;
  timestamp: string;
  session: string;
  duration?: number;
  scroll_depth?: number;
  image_views?: number;
  ranking_position?: number;
}

export class ArtworkEventTracker {
  private metarankEndpoint: string;
  private sessionId: string;
  private viewStartTime: number = 0;
  private maxScrollDepth: number = 0;
  private imageViewCount: number = 0;
  private scrollThreshold: number = 50; // 深度浏览滚动阈值 (%)
  private deepViewDuration: number = 10; // 深度浏览时长阈值 (秒)
  private quickExitDuration: number = 3; // 快速退出时长阈值 (秒)

  constructor(metarankEndpoint: string) {
    this.metarankEndpoint = metarankEndpoint;
    this.sessionId = this.generateSessionId();
    this.initScrollTracking();
  }

  /**
   * 生成会话ID
   */
  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 初始化滚动深度追踪
   */
  private initScrollTracking(): void {
    if (typeof window !== 'undefined') {
      let ticking = false;
      window.addEventListener('scroll', () => {
        if (!ticking) {
          window.requestAnimationFrame(() => {
            const scrollDepth = this.calculateScrollDepth();
            this.maxScrollDepth = Math.max(this.maxScrollDepth, scrollDepth);
            ticking = false;
          });
          ticking = true;
        }
      });
    }
  }

  /**
   * 计算滚动深度百分比
   */
  private calculateScrollDepth(): number {
    if (typeof window === 'undefined') return 0;

    const windowHeight = window.innerHeight;
    const documentHeight = document.documentElement.scrollHeight;
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;

    const scrollDepth = ((scrollTop + windowHeight) / documentHeight) * 100;
    return Math.min(Math.round(scrollDepth), 100);
  }

  /**
   * 发送事件到 Metarank
   */
  private async sendEvent(eventType: string, payload: any): Promise<void> {
    try {
      const response = await fetch(`${this.metarankEndpoint}/events`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          event: eventType,
          ...payload,
        }),
      });

      if (!response.ok) {
        console.error('Failed to send event to Metarank:', response.statusText);
      }
    } catch (error) {
      console.error('Error sending event to Metarank:', error);
    }
  }

  /**
   * 上报晒单元数据
   */
  async trackItemMetadata(post: ArtworkPost): Promise<void> {
    await this.sendEvent('item', {
      id: post.id,
      timestamp: new Date().toISOString(),
      fields: [
        { name: 'id', value: post.id },
        { name: 'artwork_id', value: post.artwork_id },
        { name: 'author_id', value: post.author_id },
        { name: 'author_followers_count', value: post.author_followers_count },
        { name: 'created_at', value: post.created_at },
        { name: 'categories', value: post.categories },
        { name: 'price_range', value: post.price_range },
        { name: 'likes_count', value: post.likes_count },
        { name: 'comments_count', value: post.comments_count },
        { name: 'shares_count', value: post.shares_count },
        { name: 'artwork_tags', value: post.artwork_tags },
      ],
    });
  }

  /**
   * 上报用户元数据
   */
  async trackUserMetadata(user: UserProfile): Promise<void> {
    await this.sendEvent('user', {
      id: user.id,
      timestamp: new Date().toISOString(),
      fields: [
        { name: 'id', value: user.id },
        { name: 'preferred_categories', value: user.preferred_categories },
        { name: 'price_sensitivity', value: user.price_sensitivity },
        { name: 'following_count', value: user.following_count },
        { name: 'followers_count', value: user.followers_count },
      ],
    });
  }

  /**
   * 开始追踪浏览
   */
  startViewTracking(postId: string, userId: string, rankingPosition?: number): void {
    this.viewStartTime = Date.now();
    this.maxScrollDepth = 0;
    this.imageViewCount = 0;

    // 发送初始浏览事件
    this.sendEvent('interaction', {
      type: 'view',
      user: userId,
      item: postId,
      timestamp: new Date().toISOString(),
      session: this.sessionId,
      ranking_position: rankingPosition,
    });
  }

  /**
   * 结束追踪浏览并判断行为类型
   */
  async endViewTracking(postId: string, userId: string): Promise<void> {
    const duration = (Date.now() - this.viewStartTime) / 1000; // 转换为秒
    const scrollDepth = this.maxScrollDepth;
    const imageViews = this.imageViewCount;

    // 判断是深度浏览还是快速退出
    let interactionType: 'deep_view' | 'quick_exit' | undefined;

    if (duration >= this.deepViewDuration && scrollDepth >= this.scrollThreshold) {
      interactionType = 'deep_view';
    } else if (duration < this.quickExitDuration) {
      interactionType = 'quick_exit';
    }

    // 发送详细的交互事件
    if (interactionType) {
      await this.sendEvent('interaction', {
        type: interactionType,
        user: userId,
        item: postId,
        timestamp: new Date().toISOString(),
        session: this.sessionId,
        duration,
        scroll_depth: scrollDepth,
        image_views: imageViews,
      });
    }
  }

  /**
   * 追踪图片查看
   */
  trackImageView(): void {
    this.imageViewCount++;
  }

  /**
   * 追踪点赞
   */
  async trackLike(postId: string, userId: string): Promise<void> {
    await this.sendEvent('interaction', {
      type: 'like',
      user: userId,
      item: postId,
      timestamp: new Date().toISOString(),
      session: this.sessionId,
    });
  }

  /**
   * 追踪不喜欢
   */
  async trackDislike(postId: string, userId: string): Promise<void> {
    await this.sendEvent('interaction', {
      type: 'dislike',
      user: userId,
      item: postId,
      timestamp: new Date().toISOString(),
      session: this.sessionId,
    });
  }

  /**
   * 追踪分享
   */
  async trackShare(postId: string, userId: string): Promise<void> {
    await this.sendEvent('interaction', {
      type: 'share',
      user: userId,
      item: postId,
      timestamp: new Date().toISOString(),
      session: this.sessionId,
    });
  }

  /**
   * 追踪评论
   */
  async trackComment(postId: string, userId: string): Promise<void> {
    await this.sendEvent('interaction', {
      type: 'comment',
      user: userId,
      item: postId,
      timestamp: new Date().toISOString(),
      session: this.sessionId,
    });
  }

  /**
   * 追踪关注作者
   */
  async trackFollowAuthor(postId: string, userId: string, authorId: string): Promise<void> {
    await this.sendEvent('interaction', {
      type: 'follow_author',
      user: userId,
      item: postId,
      timestamp: new Date().toISOString(),
      session: this.sessionId,
    });
  }

  /**
   * 追踪加入购物车
   */
  async trackAddToCart(postId: string, userId: string, artworkId: string): Promise<void> {
    await this.sendEvent('interaction', {
      type: 'add_to_cart',
      user: userId,
      item: postId,
      timestamp: new Date().toISOString(),
      session: this.sessionId,
    });
  }

  /**
   * 设置深度浏览阈值
   */
  setDeepViewThresholds(duration: number, scrollDepth: number): void {
    this.deepViewDuration = duration;
    this.scrollThreshold = scrollDepth;
  }

  /**
   * 设置快速退出阈值
   */
  setQuickExitThreshold(duration: number): void {
    this.quickExitDuration = duration;
  }
}

/**
 * 使用示例
 */
export function createArtworkTracker(metarankEndpoint: string): ArtworkEventTracker {
  return new ArtworkEventTracker(metarankEndpoint);
}
