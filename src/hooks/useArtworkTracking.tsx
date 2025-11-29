/**
 * React Hook - 艺术品晒单追踪
 * 用于在 React 组件中轻松集成用户行为追踪
 */

import { useEffect, useRef, useCallback } from 'react';
import { ArtworkEventTracker, ArtworkPost, UserProfile } from '../tracking/event-tracker';

interface UseArtworkTrackingOptions {
  metarankEndpoint: string;
  userId: string;
  postId: string;
  rankingPosition?: number;
  autoTrackView?: boolean; // 是否自动追踪浏览
  deepViewDuration?: number; // 深度浏览时长阈值（秒）
  scrollThreshold?: number; // 深度浏览滚动阈值（%）
  quickExitDuration?: number; // 快速退出时长阈值（秒）
}

export function useArtworkTracking(options: UseArtworkTrackingOptions) {
  const {
    metarankEndpoint,
    userId,
    postId,
    rankingPosition,
    autoTrackView = true,
    deepViewDuration = 10,
    scrollThreshold = 50,
    quickExitDuration = 3,
  } = options;

  const trackerRef = useRef<ArtworkEventTracker | null>(null);
  const hasTrackedView = useRef(false);

  // 初始化追踪器
  useEffect(() => {
    if (!trackerRef.current) {
      trackerRef.current = new ArtworkEventTracker(metarankEndpoint);
      trackerRef.current.setDeepViewThresholds(deepViewDuration, scrollThreshold);
      trackerRef.current.setQuickExitThreshold(quickExitDuration);
    }
  }, [metarankEndpoint, deepViewDuration, scrollThreshold, quickExitDuration]);

  // 自动追踪浏览
  useEffect(() => {
    if (autoTrackView && !hasTrackedView.current && trackerRef.current) {
      trackerRef.current.startViewTracking(postId, userId, rankingPosition);
      hasTrackedView.current = true;

      // 页面卸载时结束追踪
      return () => {
        if (trackerRef.current) {
          trackerRef.current.endViewTracking(postId, userId);
        }
      };
    }
  }, [autoTrackView, postId, userId, rankingPosition]);

  // 追踪图片查看
  const trackImageView = useCallback(() => {
    trackerRef.current?.trackImageView();
  }, []);

  // 追踪点赞
  const trackLike = useCallback(async () => {
    if (trackerRef.current) {
      await trackerRef.current.trackLike(postId, userId);
    }
  }, [postId, userId]);

  // 追踪不喜欢
  const trackDislike = useCallback(async () => {
    if (trackerRef.current) {
      await trackerRef.current.trackDislike(postId, userId);
    }
  }, [postId, userId]);

  // 追踪分享
  const trackShare = useCallback(async () => {
    if (trackerRef.current) {
      await trackerRef.current.trackShare(postId, userId);
    }
  }, [postId, userId]);

  // 追踪评论
  const trackComment = useCallback(async () => {
    if (trackerRef.current) {
      await trackerRef.current.trackComment(postId, userId);
    }
  }, [postId, userId]);

  // 追踪关注作者
  const trackFollowAuthor = useCallback(async (authorId: string) => {
    if (trackerRef.current) {
      await trackerRef.current.trackFollowAuthor(postId, userId, authorId);
    }
  }, [postId, userId]);

  // 追踪加入购物车
  const trackAddToCart = useCallback(async (artworkId: string) => {
    if (trackerRef.current) {
      await trackerRef.current.trackAddToCart(postId, userId, artworkId);
    }
  }, [postId, userId]);

  // 上报晒单元数据
  const trackItemMetadata = useCallback(async (post: ArtworkPost) => {
    if (trackerRef.current) {
      await trackerRef.current.trackItemMetadata(post);
    }
  }, []);

  // 上报用户元数据
  const trackUserMetadata = useCallback(async (user: UserProfile) => {
    if (trackerRef.current) {
      await trackerRef.current.trackUserMetadata(user);
    }
  }, []);

  return {
    trackImageView,
    trackLike,
    trackDislike,
    trackShare,
    trackComment,
    trackFollowAuthor,
    trackAddToCart,
    trackItemMetadata,
    trackUserMetadata,
  };
}

/**
 * 使用示例组件
 */
export function ArtworkPostDetailExample() {
  const postId = 'post_123';
  const userId = 'user_456';
  const artworkId = 'artwork_789';
  const authorId = 'author_111';

  const {
    trackImageView,
    trackLike,
    trackDislike,
    trackShare,
    trackComment,
    trackFollowAuthor,
    trackAddToCart,
  } = useArtworkTracking({
    metarankEndpoint: 'http://localhost:8080',
    userId,
    postId,
    rankingPosition: 3,
    autoTrackView: true,
    deepViewDuration: 10,
    scrollThreshold: 50,
    quickExitDuration: 3,
  });

  return (
    <div className="artwork-post-detail">
      {/* 图片轮播 */}
      <div className="image-carousel">
        <img
          src="/artwork1.jpg"
          alt="Artwork"
          onLoad={trackImageView} // 图片加载时追踪
        />
      </div>

      {/* 互动按钮 */}
      <div className="interaction-buttons">
        <button onClick={trackLike}>
          ❤️ 点赞
        </button>

        <button onClick={trackDislike}>
          👎 不喜欢
        </button>

        <button onClick={trackShare}>
          🔗 分享
        </button>

        <button onClick={trackComment}>
          💬 评论
        </button>
      </div>

      {/* 作者信息 */}
      <div className="author-info">
        <button onClick={() => trackFollowAuthor(authorId)}>
          ➕ 关注作者
        </button>
      </div>

      {/* 购物车按钮 */}
      <div className="shopping-cart">
        <button onClick={() => trackAddToCart(artworkId)}>
          🛒 加入购物车
        </button>
      </div>
    </div>
  );
}
