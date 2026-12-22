import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Clock,
  Share2,
  Tag,
  User,
} from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { SmartImage } from '../components/SmartImage';
import { EmptyState } from '../components/StateFeedback';
import { useStore } from '../context/StoreContext';
import { STORE_ASSETS } from '../data/assets';
import { resolveBlogCoverImage } from '../data/catalog';
import { storeApi } from '../lib/authApi';
import type { BlogPostItem } from '../types/store';
import {
  applyDocumentSeoMeta,
  buildBlogPostingJsonLd,
  buildBreadcrumbJsonLd,
  DEFAULT_SITE_NAME,
  removeJsonLdScript,
  resolveAbsoluteAssetUrl,
  resolveCanonicalUrl,
  SITE_ORIGIN,
  upsertJsonLdScript,
} from '../utils/seo';
import { formatDigits, formatPersianDate } from '../utils/storeLogic';

interface BlogDetailPageProps {
  slug: string;
}

const BLOG_JSONLD_ID = 'blog-posting-jsonld';
const BLOG_BREADCRUMB_ID = 'blog-breadcrumb-jsonld';

export const BlogDetailPage: React.FC<BlogDetailPageProps> = ({ slug }) => {
  const { buildHref, handleLinkClick, navigate, showToast, numeralMode } = useStore();
  const [post, setPost] = useState<BlogPostItem | null>(null);
  const [relatedPosts, setRelatedPosts] = useState<BlogPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);

    storeApi
      .getBlogPostBySlug(slug)
      .then((res) => {
        if (!active) return;
        setPost(res.post);
        setRelatedPosts(Array.isArray(res.relatedPosts) ? res.relatedPosts : []);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setPost(null);
        setRelatedPosts([]);
        setNotFound(true);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!post) {
      removeJsonLdScript(BLOG_JSONLD_ID);
      removeJsonLdScript(BLOG_BREADCRUMB_ID);
      return;
    }

    const canonicalUrl = resolveCanonicalUrl(`/blog/${encodeURIComponent(post.slug)}`, SITE_ORIGIN);
    const resolvedCover = resolveBlogCoverImage(post.coverImage);
    const ogImage = resolveAbsoluteAssetUrl(resolvedCover, SITE_ORIGIN);

    applyDocumentSeoMeta({
      title: `${post.title} | مجله تخصصی موبایل امیر`,
      description: post.excerpt,
      robots: 'index, follow',
      canonicalPath: `/blog/${encodeURIComponent(post.slug)}`,
      canonicalUrl,
      ogSiteName: DEFAULT_SITE_NAME,
      ogTitle: post.title,
      ogDescription: post.excerpt,
      ogType: 'article',
      ogUrl: canonicalUrl,
      ogImage,
      twitterCard: 'summary_large_image',
    });

    upsertJsonLdScript(
      BLOG_JSONLD_ID,
      buildBlogPostingJsonLd(post, { siteOrigin: SITE_ORIGIN, resolvedCoverImage: ogImage })
    );
    upsertJsonLdScript(
      BLOG_BREADCRUMB_ID,
      buildBreadcrumbJsonLd(
        [
          { name: 'فروشگاه موبایل امیر', url: '/' },
          { name: 'مجله تخصصی', url: '/blog' },
          { name: post.title, url: `/blog/${encodeURIComponent(post.slug)}` },
        ],
        SITE_ORIGIN
      )
    );

    return () => {
      removeJsonLdScript(BLOG_JSONLD_ID);
      removeJsonLdScript(BLOG_BREADCRUMB_ID);
    };
  }, [post]);

  const contentBlocks = useMemo(() => {
    if (!post?.content) return [];
    return post.content
      .split(/\n{2,}/)
      .map((block) => block.trim())
      .filter(Boolean);
  }, [post?.content]);

  const handleShare = async () => {
    if (!post || typeof window === 'undefined') return;
    const shareUrl = `${window.location.origin}/blog/${encodeURIComponent(post.slug)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('لینک مقاله کپی شد.', 'success');
    } catch {
      showToast('امکان کپی خودکار لینک در این مرورگر فراهم نیست.', 'info');
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 lg:px-8 py-10 space-y-6" aria-busy="true">
        <div className="h-4 w-48 skeleton-shimmer rounded" />
        <div className="bento-card p-6 sm:p-10 space-y-6">
          <div className="h-7 w-3/4 skeleton-shimmer rounded" />
          <div className="aspect-[16/9] skeleton-shimmer rounded-xl" />
          <div className="space-y-3">
            <div className="h-4 w-full skeleton-shimmer rounded" />
            <div className="h-4 w-5/6 skeleton-shimmer rounded" />
            <div className="h-4 w-4/6 skeleton-shimmer rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (notFound || !post) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <EmptyState
          icon={<BookOpen className="w-7 h-7" strokeWidth={1.5} />}
          title="مقاله مورد نظر یافت نشد"
          description="ممکن است این مقاله حذف یا آدرس آن جابه‌جا شده باشد. می‌توانید جدیدترین نقدها و راهنماهای خرید را در مجله تخصصی مشاهده کنید."
          actionLabel="بازگشت به مجله تخصصی"
          actionHref="/blog"
          secondaryLabel="صفحه اصلی"
          secondaryHref="/"
        />
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-6 sm:py-8 space-y-10">
      {/* Breadcrumb */}
      <Breadcrumb
        className="max-w-4xl mx-auto"
        items={[
          { label: 'فروشگاه موبایل امیر', href: '/' },
          { label: 'مجله تخصصی', href: '/blog' },
          { label: post.title },
        ]}
      />

      {/* Main Article */}
      <article className="max-w-4xl mx-auto bento-card p-5 sm:p-8 lg:p-10 space-y-6">
        <header className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="px-3 py-1 rounded-md bg-[#EEF2FF] dark:bg-[#1E1B4B] text-[#4F46E5] dark:text-[#A5B4FC] text-xs font-medium">
              {post.category}
            </span>
            <button
              type="button"
              onClick={handleShare}
              className="min-h-[38px] px-3 rounded-lg bg-[#F4F5F7] dark:bg-[#0D111A] hover:bg-[#EEF2FF] dark:hover:bg-[#1E1B4B] border border-[#E2E5EB] dark:border-[#1E2638] text-xs font-medium text-[#0A0D14] dark:text-[#F4F6FB] inline-flex items-center gap-1.5 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>کپی لینک مقاله</span>
            </button>
          </div>

          <h1 className="text-xl sm:text-2xl lg:text-[26px] font-semibold text-[#0A0D14] dark:text-[#F4F6FB] leading-9 sm:leading-10">
            {post.title}
          </h1>

          <p className="text-sm text-[#3E4756] dark:text-[#A8B2C5] leading-7">{post.excerpt}</p>

          <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-[#5C6678] dark:text-[#828FA6] border-t border-[#E2E5EB] dark:border-[#1E2638]">
            <span className="inline-flex items-center gap-1.5">
              <User className="w-4 h-4" strokeWidth={1.5} />
              <span>نویسنده: {post.authorName}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Calendar className="w-4 h-4" strokeWidth={1.5} />
              <span>{formatPersianDate(post.publishedAt, numeralMode)}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Clock className="w-4 h-4" strokeWidth={1.5} />
              <span>{formatDigits(post.readingTimeMinutes, numeralMode)} دقیقه زمان مطالعه</span>
            </span>
          </div>
        </header>

        <div className="aspect-[16/9] rounded-xl overflow-hidden bg-[#F3F5F8] dark:bg-[#151B28] border border-[#E2E5EB] dark:border-[#1E2638]">
          <SmartImage
            src={resolveBlogCoverImage(post.coverImage)}
            fallbackSrc={STORE_ASSETS.aboutLab}
            alt={post.title}
            loading="eager"
            fetchPriority="high"
            optimizeWidth={960}
            sizes="(max-width: 768px) 94vw, 896px"
            width={960}
            height={540}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="space-y-5 text-sm sm:text-[15px] text-[#242B35] dark:text-[#D0D7E2] leading-8">
          {contentBlocks.map((block, idx) => {
            if (block.startsWith('## ')) {
              return (
                <h2
                  key={idx}
                  className="text-base sm:text-lg font-semibold text-[#0A0D14] dark:text-[#F4F6FB] pt-3"
                >
                  {block.replace(/^##\s+/, '')}
                </h2>
              );
            }
            return <p key={idx}>{block}</p>;
          })}
        </div>

        {post.tags.length > 0 && (
          <div className="pt-5 border-t border-[#E2E5EB] dark:border-[#1E2638] flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#3E4756] dark:text-[#A8B2C5]">
              <Tag className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>برچسب‌ها:</span>
            </span>
            {post.tags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => navigate(`/blog?tag=${encodeURIComponent(tag)}`)}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#F4F5F7] dark:bg-[#0D111A] hover:bg-[#EEF2FF] dark:hover:bg-[#1E1B4B] border border-[#E2E5EB] dark:border-[#1E2638] text-xs text-[#3E4756] dark:text-[#A8B2C5] hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] transition-colors"
              >
                #{tag}
              </button>
            ))}
          </div>
        )}
      </article>

      {/* Related Articles */}
      {relatedPosts.length > 0 && (
        <section className="max-w-4xl mx-auto space-y-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg sm:text-xl font-semibold text-[#0A0D14] dark:text-[#F4F6FB]">
              مقالات مرتبط
            </h2>
            <a
              href={buildHref('/blog')}
              onClick={(e) => handleLinkClick(e, '/blog')}
              className="text-xs font-medium text-[#4F46E5] dark:text-[#A5B4FC] hover:underline inline-flex items-center gap-1"
            >
              <span>همه مقالات مجله</span>
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {relatedPosts.map((rel) => (
              <article
                key={rel.id}
                className="group surface-card rounded-2xl overflow-hidden flex flex-col hover:border-[#C5CEDB] dark:hover:border-[#394862] transition-colors"
              >
                <a
                  href={buildHref(`/blog/${rel.slug}`)}
                  onClick={(e) => handleLinkClick(e, `/blog/${rel.slug}`)}
                  className="aspect-[16/9] bg-[#F3F5F8] dark:bg-[#151B28] overflow-hidden block"
                >
                  <SmartImage
                    src={resolveBlogCoverImage(rel.coverImage)}
                    fallbackSrc={STORE_ASSETS.aboutLab}
                    alt={rel.title}
                    optimizeWidth={480}
                    sizes="(max-width: 768px) 92vw, 280px"
                    width={480}
                    height={270}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </a>
                <div className="p-4 flex-1 flex flex-col gap-2">
                  <span className="self-start px-2 py-0.5 rounded bg-[#EEF2FF] dark:bg-[#1E1B4B] text-[#4F46E5] dark:text-[#A5B4FC] text-[11px] font-medium">
                    {rel.category}
                  </span>
                  <h3 className="text-sm font-semibold text-[#0A0D14] dark:text-[#F4F6FB] leading-6">
                    <a
                      href={buildHref(`/blog/${rel.slug}`)}
                      onClick={(e) => handleLinkClick(e, `/blog/${rel.slug}`)}
                      className="hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] transition-colors"
                    >
                      {rel.title}
                    </a>
                  </h3>
                  <span className="text-[11px] text-[#5C6678] dark:text-[#828FA6] tabular-nums mt-auto pt-1">
                    {formatDigits(rel.readingTimeMinutes, numeralMode)} دقیقه مطالعه
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
