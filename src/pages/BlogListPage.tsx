import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Clock,
  Search,
  Tag,
  User,
  X,
} from 'lucide-react';
import { Breadcrumb } from '../components/Breadcrumb';
import { SmartImage } from '../components/SmartImage';
import { EmptyState, ErrorState } from '../components/StateFeedback';
import { useStore } from '../context/StoreContext';
import { STORE_ASSETS } from '../data/assets';
import { resolveBlogCoverImage } from '../data/catalog';
import { storeApi } from '../lib/authApi';
import type { BlogPostItem } from '../types/store';
import {
  buildBreadcrumbJsonLd,
  removeJsonLdScript,
  SITE_ORIGIN,
  upsertJsonLdScript,
} from '../utils/seo';
import { formatDigits, formatPersianDate } from '../utils/storeLogic';

export const BlogListPage: React.FC = () => {
  const { buildHref, handleLinkClick, numeralMode } = useStore();

  useEffect(() => {
    upsertJsonLdScript(
      'blog-list-breadcrumb-jsonld',
      buildBreadcrumbJsonLd(
        [
          { name: 'فروشگاه موبایل امیر', url: '/' },
          { name: 'مجله تخصصی موبایل امیر', url: '/blog' },
        ],
        SITE_ORIGIN
      )
    );
    return () => {
      removeJsonLdScript('blog-list-breadcrumb-jsonld');
    };
  }, []);

  const initialUrlParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const [selectedCategory, setSelectedCategory] = useState<string>(
    initialUrlParams?.get('category') || 'all'
  );
  const [selectedTag, setSelectedTag] = useState<string>(initialUrlParams?.get('tag') || '');
  const [searchInput, setSearchInput] = useState<string>(initialUrlParams?.get('q') || '');
  const [submittedSearch, setSubmittedSearch] = useState<string>(initialUrlParams?.get('q') || '');
  const [page, setPage] = useState(1);
  const [retryCount, setRetryCount] = useState(0);

  const [posts, setPosts] = useState<BlogPostItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMessage(null);

    storeApi
      .getBlogPosts({
        category: selectedCategory !== 'all' ? selectedCategory : undefined,
        tag: selectedTag || undefined,
        q: submittedSearch || undefined,
        page,
        limit: 9,
      })
      .then((res) => {
        if (!active) return;
        setPosts(Array.isArray(res.posts) ? res.posts : []);
        setCategories(Array.isArray(res.categories) ? res.categories : []);
        setTotal(Number(res.total) || 0);
        setTotalPages(Math.max(1, Number(res.totalPages) || 1));
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(
          err instanceof Error ? err.message : 'خطا در دریافت مقالات مجله تخصصی.'
        );
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, selectedCategory, selectedTag, submittedSearch, retryCount]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSubmittedSearch(searchInput.trim());
  };

  const resetFilters = () => {
    setSelectedCategory('all');
    setSelectedTag('');
    setSearchInput('');
    setSubmittedSearch('');
    setPage(1);
  };

  const hasActiveFilters =
    selectedCategory !== 'all' || Boolean(selectedTag) || Boolean(submittedSearch);

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8">
      {/* Breadcrumb */}
      <Breadcrumb
        items={[
          { label: 'فروشگاه موبایل امیر', href: '/' },
          { label: 'مجله تخصصی موبایل امیر' },
        ]}
      />

      {/* Bento Obsidian Magazine Header + Search */}
      <section className="bento-obsidian relative overflow-hidden rounded-[28px] border border-white/10 p-6 sm:p-9 flex flex-col lg:flex-row lg:items-center justify-between gap-6 text-white shadow-[0_20px_50px_-22px_rgba(9,12,20,0.55)]">
        <div className="hero-grid-overlay absolute inset-0" aria-hidden="true" />
        <div className="relative z-10 space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[#C7D2FE] text-xs font-bold">
            <BookOpen className="w-3.5 h-3.5" strokeWidth={1.85} />
            <span>بررسی تخصصی و راهنمای خرید</span>
          </div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-white">
            مجله تخصصی موبایل امیر
          </h1>
          <p className="text-xs sm:text-sm text-[#CBD5E1] leading-7">
            مقایسه‌های میدانی دوربین پرچمداران، راهنمای انتخاب لوازم جانبی اورجینال، آموزش رجیستری همتا و بررسی فناوری‌های نوین موبایل.
          </p>
        </div>

        <form onSubmit={handleSearchSubmit} className="relative z-10 w-full lg:w-96 flex items-center gap-2">
          <div className="relative flex-1">
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="جستجو در عنوان یا برچسب مقالات"
              aria-label="جستجو در مقالات مجله"
              className="w-full h-11 pr-10 pl-4 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-xs sm:text-sm text-white placeholder:text-white/60 focus:bg-white/15 focus:outline-none focus:border-[#34D399]"
            />
            <Search
              className="w-4 h-4 text-white/70 absolute right-3.5 top-1/2 -translate-y-1/2"
              strokeWidth={1.75}
            />
          </div>
          <button
            type="submit"
            className="h-11 px-5 rounded-full bg-white hover:bg-[var(--accent-soft)] text-[#111114] text-xs sm:text-sm font-extrabold shrink-0 transition-colors"
          >
            جستجو
          </button>
        </form>
      </section>

      {/* Filter Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="فیلتر دسته‌بندی مقالات">
          <button
            type="button"
            aria-pressed={selectedCategory === 'all'}
            onClick={() => {
              setSelectedCategory('all');
              setPage(1);
            }}
            className={`min-h-[40px] px-4 rounded-full text-xs font-bold border transition-all ${
              selectedCategory === 'all'
                ? 'bg-[#111114] dark:bg-[#F8F9FA] text-white dark:text-[#111114] border-transparent shadow-xs'
                : 'bg-white dark:bg-[#111114] text-[#3F3F46] dark:text-[#B4B8C2] border-[#E4E6EB] dark:border-[#27272A] hover:border-[var(--accent)]/40 dark:hover:border-[var(--accent)]/40'
            }`}
          >
            همه مقالات
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={selectedCategory === cat}
              onClick={() => {
                setSelectedCategory(cat);
                setPage(1);
              }}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium border transition-colors ${
                selectedCategory === cat
                  ? 'bg-[#111114] text-white border-[var(--accent)]'
                  : 'bg-white dark:bg-[#111114] text-[#3F3F46] dark:text-[#B4B8C2] border-[#E4E6EB] dark:border-[#27272A] hover:border-[#D1D5DB] dark:hover:border-[#394862]'
              }`}
            >
              {cat}
            </button>
          ))}

          {selectedTag && (
            <button
              type="button"
              onClick={() => {
                setSelectedTag('');
                setPage(1);
              }}
              aria-label={`حذف فیلتر برچسب ${selectedTag}`}
              className="min-h-[38px] px-3 rounded-lg text-xs font-medium bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)] border border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] inline-flex items-center gap-1.5"
            >
              <Tag className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>برچسب: {selectedTag}</span>
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs text-[#63666E] dark:text-[#8C919C] tabular-nums">
          {!loading && <span>{formatDigits(total, numeralMode)} مقاله منتشرشده</span>}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-[var(--accent)] dark:text-[var(--accent)] hover:underline font-medium"
            >
              پاک کردن فیلترها
            </button>
          )}
        </div>
      </section>

      {/* Articles Grid */}
      {loading ? (
        <div
          aria-busy="true"
          aria-label="در حال بارگذاری مقالات"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="surface-card rounded-2xl overflow-hidden"
            >
              <div className="aspect-[16/9] skeleton-shimmer" />
              <div className="p-5 space-y-3">
                <div className="h-4 w-24 skeleton-shimmer rounded" />
                <div className="h-5 w-full skeleton-shimmer rounded" />
                <div className="h-4 w-5/6 skeleton-shimmer rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : errorMessage ? (
        <ErrorState
          title="خطا در دریافت مقالات مجله"
          message={errorMessage}
          onRetry={() => setRetryCount((c) => c + 1)}
        />
      ) : posts.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-7 h-7" strokeWidth={1.5} />}
          title="مقاله‌ای با این مشخصات یافت نشد"
          description="عبارت جستجو یا دسته‌بندی انتخاب‌شده را تغییر دهید تا سایر مقالات نمایش داده شوند."
          actionLabel="نمایش همه مقالات"
          onAction={resetFilters}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {posts.map((post) => (
            <article
              key={post.id}
              data-testid={`blog-card-${post.slug}`}
              className="group card-lift surface-card rounded-2xl overflow-hidden flex flex-col hover:border-[#D1D5DB] dark:hover:border-[#394862] hover:shadow-md transition-[border-color,box-shadow]"
            >
              <a
                href={buildHref(`/blog/${post.slug}`)}
                onClick={(e) => handleLinkClick(e, `/blog/${post.slug}`)}
                className="aspect-[16/9] bg-[#F3F5F8] dark:bg-[#18181B] overflow-hidden block"
              >
                <SmartImage
                  src={resolveBlogCoverImage(post.coverImage)}
                  fallbackSrc={STORE_ASSETS.aboutLab}
                  alt={post.title}
                  optimizeWidth={640}
                  sizes="(max-width: 768px) 92vw, 440px"
                  width={640}
                  height={360}
                  className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                />
              </a>

              <div className="p-5 flex-1 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#63666E] dark:text-[#8C919C]">
                  <span className="px-2.5 py-0.5 rounded-md bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent)] font-medium">
                    {post.category}
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>{formatDigits(post.readingTimeMinutes, numeralMode)} دقیقه مطالعه</span>
                  </span>
                </div>

                <h2 className="text-base font-semibold text-[#111114] dark:text-[#F8F9FA] leading-7">
                  <a
                    href={buildHref(`/blog/${post.slug}`)}
                    onClick={(e) => handleLinkClick(e, `/blog/${post.slug}`)}
                    className="hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] transition-colors"
                  >
                    {post.title}
                  </a>
                </h2>

                <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] leading-6 flex-1 line-clamp-3">
                  {post.excerpt}
                </p>

                {post.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {post.tags.slice(0, 3).map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          setSelectedTag(tag);
                          setPage(1);
                        }}
                        className="px-2 py-0.5 rounded bg-[#F6F7F9] dark:bg-[#0E0E11] hover:bg-[var(--accent-soft)] dark:hover:bg-[#062C22] border border-[#E4E6EB] dark:border-[#27272A] text-[11px] text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[var(--accent)] dark:hover:text-[var(--accent-hover)] transition-colors"
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>
                )}

                <div className="pt-3 border-t border-[#E4E6EB] dark:border-[#27272A] flex items-center justify-between text-[11px] text-[#63666E] dark:text-[#8C919C]">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <User className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>{post.authorName}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Calendar className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>{formatPersianDate(post.publishedAt, numeralMode)}</span>
                    </span>
                  </div>

                  <a
                    href={buildHref(`/blog/${post.slug}`)}
                    onClick={(e) => handleLinkClick(e, `/blog/${post.slug}`)}
                    className="text-xs font-medium text-[var(--accent)] dark:text-[var(--accent)] hover:underline inline-flex items-center gap-1 shrink-0"
                  >
                    <span>ادامه مطلب</span>
                    <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <nav aria-label="صفحه‌بندی مقالات" className="flex items-center justify-center gap-2 pt-2">
          {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((num) => (
            <button
              key={num}
              type="button"
              aria-label={`صفحه ${formatDigits(num, numeralMode)}`}
              aria-current={page === num ? 'page' : undefined}
              onClick={() => setPage(num)}
              className={`w-10 h-10 sm:w-9 sm:h-9 rounded-lg text-xs font-medium border tabular-nums transition-colors ${
                page === num
                  ? 'bg-[#111114] text-white border-[var(--accent)]'
                  : 'bg-white dark:bg-[#111114] text-[#111114] dark:text-[#F8F9FA] border-[#E4E6EB] dark:border-[#27272A] hover:border-[#D1D5DB] dark:hover:border-[#394862]'
              }`}
            >
              {formatDigits(num, numeralMode)}
            </button>
          ))}
        </nav>
      )}
    </div>
  );
};
