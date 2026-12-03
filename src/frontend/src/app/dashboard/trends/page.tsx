"use client";

import React, { useState, useEffect } from "react";
import { youtube, type YouTubeTrendArticle } from "@/services/api";
import {
  Newspaper,
  Search,
  RefreshCw,
  ExternalLink,
  Clock,
} from "lucide-react";

const CATEGORIES = [
  { id: "", label: "All" },
  { id: "india", label: "YouTube India" },
  { id: "shorts", label: "YouTube Shorts" },
  { id: "economy", label: "Creator Economy" },
  { id: "algorithm", label: "YouTube Algorithm" },
];

export default function TrendsPage() {
  const [articles, setArticles] = useState<YouTubeTrendArticle[]>([]);
  const [selectedCat, setSelectedCat] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadNews = async () => {
    setLoading(true);
    try {
      const data = await youtube.getTrends({
        category: selectedCat || undefined,
        q: searchQuery || undefined,
      });
      setArticles(data || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNews();
  }, [selectedCat]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadNews();
  };

  const handleRefreshFeed = async () => {
    setRefreshing(true);
    try {
      await loadNews();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            YouTube Trends &amp; News (India)
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Real-time creator economy updates, Shorts algorithmic shifts, and policy notices from Google News RSS
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefreshFeed}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--card-bg)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--hover-bg)] transition-colors disabled:opacity-50 shrink-0"
        >
          <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
          {refreshing ? "Fetching RSS..." : "Refresh Live Feed"}
        </button>
      </div>

      {/* Search & Category Filters */}
      <div className="space-y-3">
        <form onSubmit={handleSearch} className="relative w-full md:w-96">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search YouTube India, Shorts, policy..."
            className="w-full pl-9 pr-20 py-2 bg-[var(--subtle-bg)] border border-[var(--border-subtle)] rounded-lg text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-neutral-500"
          />
          <button
            type="submit"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1 rounded-md text-xs font-medium bg-[var(--text-primary)] text-[var(--content-bg)]"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id || "all"}
              type="button"
              onClick={() => setSelectedCat(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                selectedCat === cat.id
                  ? "bg-[var(--text-primary)] text-[var(--content-bg)] border-transparent"
                  : "bg-[var(--card-bg)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-bg)]"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Articles Grid */}
      {loading ? (
        <div className="py-16 text-center text-xs text-[var(--text-muted)]">
          Fetching live YouTube creator news...
        </div>
      ) : articles.length === 0 ? (
        <div className="py-16 text-center text-xs text-[var(--text-muted)] bg-[var(--card-bg)] rounded-xl border border-[var(--border-subtle)] p-8">
          <Newspaper size={28} className="mx-auto mb-2" />
          <p className="font-medium text-sm text-[var(--text-primary)]">
            No articles match your query
          </p>
          <p className="mt-1">Try another category filter or click Refresh Live Feed.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {articles.map((item) => (
            <article
              key={item.id}
              className="p-5 bg-[var(--card-bg)] rounded-xl border border-[var(--border-subtle)] hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="px-2 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider bg-[var(--subtle-bg)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                    {item.category}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)] truncate max-w-[160px]" title={item.source}>
                    {item.source}
                  </span>
                </div>

                <a
                  href={item.article_url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-sm text-[var(--text-primary)] hover:underline leading-snug line-clamp-3 block"
                >
                  {item.title}
                </a>

                {item.description && (
                  <p className="text-xs text-[var(--text-muted)] mt-2 leading-relaxed line-clamp-3">
                    {item.description}
                  </p>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <span className="flex items-center gap-1">
                  <Clock size={12} />
                  {item.published_at ? new Date(item.published_at).toLocaleDateString() : "Recent"}
                </span>

                <a
                  href={item.article_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)] hover:underline"
                >
                  Read Source <ExternalLink size={11} />
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
