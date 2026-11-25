// AROHA API service â€“ centralised HTTP client for backend communication
function getApiBase(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    if (typeof window !== "undefined" && window.location.hostname === "127.0.0.1") {
      return process.env.NEXT_PUBLIC_API_URL.replace("localhost", "127.0.0.1");
    }
    return process.env.NEXT_PUBLIC_API_URL;
  }
  if (typeof window !== "undefined" && window.location.hostname === "127.0.0.1") {
    return "http://127.0.0.1:8000";
  }
  return "http://localhost:8000";
}

const API_BASE = getApiBase();

interface ApiOptions extends RequestInit {
  noAuth?: boolean;
}

class ApiError extends Error {
  status: number;
  detail: string;
  constructor(status: number, detail: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

async function request<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { noAuth, ...fetchOptions } = options;
  const baseUrl = getApiBase();
  const url = `${baseUrl}${path}`;

  const headers: Record<string, string> = {
    ...(fetchOptions.headers as Record<string, string>),
  };

  // If token is stored in localStorage, attach Authorization header as fallback
  if (!noAuth && !headers["Authorization"] && typeof window !== "undefined") {
    const token = localStorage.getItem("aroha_token");
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }

  // Don't set Content-Type for FormData (browser sets boundary automatically)
  if (!(fetchOptions.body instanceof FormData)) {
    headers["Content-Type"] = headers["Content-Type"] || "application/json";
  }

  let res: Response;
  try {
    res = await fetch(url, {
      ...fetchOptions,
      headers,
      credentials: "include", // send cookies (aroha_session)
    });
  } catch (netErr: any) {
    throw new ApiError(
      0,
      `Cannot connect to backend server at ${baseUrl}. Please ensure the FastAPI backend is running.`
    );
  }

  if (!res.ok) {
    let detail = `Request failed with status ${res.status}`;
    try {
      const body = await res.json();
      if (typeof body.detail === "string") {
        detail = body.detail;
      } else if (Array.isArray(body.detail)) {
        // Pydantic / FastAPI validation error list: [{ loc, msg, type }]
        detail = body.detail
          .map((item: any) => {
            if (typeof item === "string") return item;
            const field = Array.isArray(item.loc)
              ? item.loc.filter((x: any) => x !== "body").join(".")
              : "";
            return field ? `${field}: ${item.msg}` : item.msg || JSON.stringify(item);
          })
          .join("; ");
      } else if (body.detail && typeof body.detail === "object") {
        detail = JSON.stringify(body.detail);
      } else if (body.message) {
        detail = typeof body.message === "string" ? body.message : JSON.stringify(body.message);
      }
    } catch {
      // response wasn't JSON
    }
    throw new ApiError(res.status, detail);
  }

  // Handle 204 No Content
  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

// ─── Auth ──────────────────────────────────────────────────────────────────

export interface User {
  id: number;
  name: string;
  full_name?: string;
  email: string;
  created_at: string;
}

export interface AuthResponse {
  user: User;
  access_token: string;
}

export const auth = {
  async register(data: { name?: string; full_name?: string; email: string; password: string }) {
    const displayName = (data.full_name || data.name || "").trim();
    const payload = {
      name: displayName,
      full_name: displayName,
      email: data.email.trim(),
      password: data.password,
    };
    return request<User>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
      noAuth: true,
    });
  },

  async login(data: { email: string; password: string }) {
    const res = await request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: data.email.trim(),
        password: data.password,
      }),
      noAuth: true,
    });
    if (typeof window !== "undefined" && res?.access_token) {
      localStorage.setItem("aroha_token", res.access_token);
    }
    return res;
  },

  async logout() {
    if (typeof window !== "undefined") {
      localStorage.removeItem("aroha_token");
    }
    return request<void>("/auth/logout", { method: "POST" });
  },

  me() {
    return request<User>("/auth/me");
  },

  forgotPassword(email: string) {
    return request<{ detail: string }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email: email.trim() }),
      noAuth: true,
    });
  },
};

// â”€â”€â”€ Users â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface UserSettings {
  connected_accounts: InstagramAccount[];
  consents: ConsentRecord[];
}

export interface ConsentRecord {
  consent_type: string;
  consent_status: string;
  recorded_at: string;
  withdrawn_at: string | null;
}

export const users = {
  getProfile() {
    return request<User>("/users/profile");
  },

  updateProfile(data: { name: string }) {
    return request<User>("/users/profile", {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  getSettings() {
    return request<UserSettings>("/users/settings");
  },

  deleteAccount() {
    return request<void>("/users/account", { method: "DELETE" });
  },
};

// â”€â”€â”€ Consent â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const consent = {
  getAll() {
    return request<Record<string, ConsentRecord>>("/users/consent");
  },

  update(consentType: "media_retention" | "model_training", granted: boolean) {
    return request<ConsentRecord>("/users/consent", {
      method: "PUT",
      body: JSON.stringify({ consent_type: consentType, granted }),
    });
  },
};

// â”€â”€â”€ Instagram â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface InstagramAccount {
  platform: string;
  platform_user_id: string;
  username: string;
  connection_status: string;
  connected_at: string;
}

export interface GrowthPoint {
  date: string;
  followers: number;
}

export interface AnalyticsData {
  followers_count?: number;
  media_count?: number;
  [key: string]: number | undefined;
}

// Raw /instagram/analytics payload, including the relationships object.
// (getAnalytics() flattens metric objects to plain numbers, which would
// turn `relationships` into NaN, so pages that need it use getAnalyticsRaw.)
export interface Relationships {
  mutuals_count: number;
  mutuals: unknown[];
  dont_follow_back_count: number;
  dont_follow_back: unknown[];
  recent_unfollowers_count: number;
  recent_unfollowers: unknown[];
  note?: string;
}

export interface AnalyticsMetric {
  value?: number;
  captured_at?: string;
  source?: string;
}

export interface AnalyticsRaw {
  followers_count?: AnalyticsMetric;
  follows_count?: AnalyticsMetric;
  media_count?: AnalyticsMetric;
  reach?: AnalyticsMetric;
  engagement_rate?: AnalyticsMetric;
  audit_summary?: Record<string, unknown>;
  relationships?: Relationships;
  [key: string]: unknown;
}

export const instagram = {
  connectCustomAccount(data: { username?: string; access_token?: string; external_url?: string }) {
    return request<{ connected: boolean; username: string; platform_user_id: string }>("/instagram/connect-account", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  getConnectUrl() {
    return request<{ url: string }>("/instagram/connect");
  },

  getAccount() {
    return request<InstagramAccount>("/instagram/account");
  },

  disconnect() {
    return request<{ detail: string }>("/instagram/disconnect", {
      method: "POST",
    });
  },

  sync() {
    return request<{
      detail: string;
      followers_count?: number;
      following_count?: number;
      media_count?: number;
      relationships?: Relationships;
      audit?: {
        status: string;
        audited_media_count: number;
        new_issues_detected: number;
        existing_issues_updated: number;
      };
    }>("/instagram/sync", {
      method: "POST",
    });
  },

  getGrowth() {
    return request<{ data: GrowthPoint[] }>("/instagram/growth");
  },

  async getAnalytics(): Promise<AnalyticsData> {
    const raw = await request<Record<string, number | { value?: number }>>("/instagram/analytics");
    const out: AnalyticsData = {};
    for (const [k, v] of Object.entries(raw || {})) {
      out[k] = typeof v === "object" && v !== null && "value" in v ? Number(v.value ?? 0) : Number(v ?? 0);
    }
    return out;
  },

  getAnalyticsRaw() {
    return request<AnalyticsRaw>("/instagram/analytics");
  },

  getMedia() {
    return request<{ data: unknown[] }>("/instagram/media");
  },
};

// â”€â”€â”€ Link Analyzer â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface LinkReport {
  id: number;
  detected_url: string;
  final_url?: string;
  source_type: string;
  is_promotional: boolean;
  response_status: number | null;
  validation_result: string;
  error_category?: string | null;
  issue_description: string | null;
  checked_at: string;
  redirect_count?: number;
  redirect_chain?: string[] | string | null;
  response_time_ms?: number | null;
}

export const links = {
  analyze(data: { text?: string; urls?: string[] }) {
    return request<LinkReport[]>("/links/analyze", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  getReports(skip = 0, limit = 50) {
    return request<LinkReport[]>(`/links/reports?skip=${skip}&limit=${limit}`);
  },

  getReport(reportId: number) {
    return request<LinkReport>(`/links/reports/${reportId}`);
  },

  scanMedia(mediaId: number, platformMediaId: string) {
    return request<{ message: string; media_id: number }>("/links/scan-media", {
      method: "POST",
      body: JSON.stringify({
        media_id: mediaId,
        platform_media_id: platformMediaId,
        media_type: "VIDEO"
      }),
    });
  }
};

// â”€â”€â”€ Audio Detector â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface AudioAnalyzeResult {
  report_id?: number;
  status: string;
  similarity: number;
  details?: {
    silent_ratio?: number;
    duration_s?: number;
    similarity?: number;
  };
}

export interface AudioReport {
  id: number;
  detected_status: string;
  similarity_score: number | null;
  analysis_date: string;
  audio_reference_id: number | null;
}

export const audio = {
  uploadReference(file: File) {
    const formData = new FormData();
    formData.append("file", file);
    return request<{ reference_id: number }>("/audio/upload-reference", {
      method: "POST",
      body: formData,
    });
  },

  analyze(file: File, referenceId?: number) {
    const formData = new FormData();
    formData.append("file", file);
    if (referenceId) {
      formData.append("reference_id", String(referenceId));
    }
    return request<AudioAnalyzeResult>("/audio/analyze", {
      method: "POST",
      body: formData,
    });
  },

  getHistory() {
    return request<AudioReport[]>("/audio/history");
  },

  getReport(reportId: number) {
    return request<AudioReport>(`/audio/report/${reportId}`);
  },
};

// â”€â”€â”€ Lip-Sync â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface LipSyncReport {
  id: number;
  video_reference: string;
  synchronization_status: string;
  estimated_offset_ms: number | null;
  confidence_score: number | null;
  analysis_report: Record<string, unknown> | null;
  created_at: string;
}

export interface LipSyncAnalyzeResult {
  status: string;
  offset_ms: number;
  confidence: number;
  mouth_landmarks: number;
  diagnostic: string;
}

export const lipsync = {
  upload(file: File) {
    const formData = new FormData();
    formData.append("file", file);
    return request<{ job_id: number }>("/lipsync/upload", {
      method: "POST",
      body: formData,
    });
  },

  analyze(file: File) {
    const formData = new FormData();
    formData.append("file", file);
    return request<LipSyncAnalyzeResult>("/lipsync/analyze", {
      method: "POST",
      body: formData,
    });
  },

  getStatus(jobId: number) {
    return request<{ status: string; progress: number }>(`/lipsync/status/${jobId}`);
  },

  getReport(reportId: number) {
    return request<LipSyncReport>(`/lipsync/report/${reportId}`);
  },
};

// â”€â”€â”€ News â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface NewsArticle {
  id: number;
  title: string;
  description: string | null;
  source: string;
  article_url: string;
  image_url: string | null;
  category: string;
  published_at: string | null;
}

export interface CategoryCount {
  category: string;
  count: number;
}

export const news = {
  getArticles(params?: { category?: string; q?: string; skip?: number; limit?: number }) {
    const searchParams = new URLSearchParams();
    if (params?.category) searchParams.set("category", params.category);
    if (params?.q) searchParams.set("q", params.q);
    if (params?.skip) searchParams.set("skip", String(params.skip));
    if (params?.limit) searchParams.set("limit", String(params.limit));
    const qs = searchParams.toString();
    return request<NewsArticle[]>(`/news${qs ? `?${qs}` : ""}`, { noAuth: true });
  },

  getCategories() {
    return request<CategoryCount[]>("/news/categories", { noAuth: true });
  },

  getTrending() {
    return request<NewsArticle[]>("/news/trending", { noAuth: true });
  },

  getArticle(id: number) {
    return request<NewsArticle>(`/news/${id}`, { noAuth: true });
  },

  refresh() {
    return request<{ added: number; detail?: string }>("/news/refresh", { method: "POST" });
  },
};

// â”€â”€â”€ Notifications & Feature Catalogs â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface MediaItem {
  id: number;
  platform_media_id: string | null;
  media_type: string;
  media_reference: string | null;
  permalink: string | null;
  thumbnail_url: string | null;
  caption: string | null;
  created_at: string;
}

export interface IssueNotification {
  id: number;
  user_id: number;
  media_id: number | null;
  issue_category: "broken_link" | "audio_loss" | "lipsync_mismatch";
  issue_type: string;
  severity: "critical" | "warning" | "info";
  title: string;
  description: string;
  recommendation: string | null;
  detected_url: string | null;
  final_url?: string | null;      // Phase 4 field
  source_type?: string | null;    // Phase 4 field
  http_status: number | null;
  audio_status: string | null;
  previous_audio_ref: string | null;
  current_audio_status: string | null;
  similarity_score: number | null;
  sync_offset_ms: number | null;
  confidence_score: number | null;
  problem_timestamps: string | null;
  analysis_report?: Record<string, any> | null;
  is_read: boolean;
  is_resolved: boolean;
  is_dismissed: boolean;
  analysis_timestamp: string;
  last_checked_at: string;
  resolved_at: string | null;
  media?: MediaItem | null;
}

export interface NotificationSummary {
  total_issues: number;
  broken_link_issues: number;
  audio_issues: number;
  lipsync_issues: number;
  unresolved_issues: number;
  resolved_issues: number;
  unread_count: number;
}

export const notifications = {
  getNotifications(params?: { category?: string; status?: string; media_id?: number; limit?: number; skip?: number }) {
    const sp = new URLSearchParams();
    if (params?.category) sp.set("category", params.category);
    if (params?.status) sp.set("status", params.status);
    if (params?.media_id !== undefined) sp.set("media_id", String(params.media_id));
    if (params?.limit !== undefined) sp.set("limit", String(params.limit));
    if (params?.skip !== undefined) sp.set("skip", String(params.skip));
    const qs = sp.toString();
    return request<IssueNotification[]>(`/notifications${qs ? `?${qs}` : ""}`);
  },

  getSummary() {
    return request<NotificationSummary>("/notifications/summary");
  },

  getCatalog(category: "broken_link" | "audio_loss" | "lipsync_mismatch", status: string = "all") {
    return request<IssueNotification[]>(`/notifications/catalog/${category}?status=${status}`);
  },

  getDetail(issueId: number) {
    return request<IssueNotification>(`/notifications/${issueId}`);
  },

  markRead(issueId: number) {
    return request<IssueNotification>(`/notifications/${issueId}/read`, { method: "PUT" });
  },

  markResolved(issueId: number) {
    return request<IssueNotification>(`/notifications/${issueId}/resolve`, { method: "PUT" });
  },

  markUnresolved(issueId: number) {
    return request<IssueNotification>(`/notifications/${issueId}/unresolve`, { method: "PUT" });
  },

  dismiss(issueId: number) {
    return request<{ dismissed: boolean; issue_id: number }>(`/notifications/${issueId}`, { method: "DELETE" });
  },

  triggerScan() {
    return request<{
      status: string;
      audited_media_count: number;
      new_issues_detected: number;
      existing_issues_updated: number;
    }>("/notifications/scan", { method: "POST" });
  },
};

// ─── YouTube Zero-Token Auditor ──────────────────────────────────────────────

export interface YouTubeAccount {
  platform: string;
  platform_user_id: string;
  username: string;
  channel_title?: string;
  avatar_url?: string | null;
  external_url?: string | null;
  subscribers: number;
  connection_status: string;
  connected_at?: string;
}

export interface YouTubeCheckedLink {
  url: string;
  final_url?: string | null;
  status_code: number | null;
  response_time_ms: number;
  validation_result: string;
  is_broken: boolean;
}

export interface YouTubeVideo {
  id: string;
  media_id?: number;
  title: string;
  description?: string;
  url: string;
  thumbnail: string;
  views: number;
  likes: number;
  comments: number;
  duration_sec: number;
  engagement_rate?: number;
  audio_status: "Audio Intact" | "Audio Loss / Silent Track" | "Audio Missing / Muted" | string;
  has_audio: boolean;
  rms_db?: number | null;
  silence_ratio?: number | null;
  audio_deep_audited?: boolean;
  offset_ms?: number | null;
  lipsync_status?: string;
  lipsync_confidence?: number | null;
  lipsync_deep_audited?: boolean;
  broken_links_count?: number;
  checked_links?: YouTubeCheckedLink[];
  created_at?: string;
  published_at?: string;
}

export interface YouTubeDeepAuditResult {
  status: string;
  video_id: string;
  media_id: number;
  has_audio: boolean;
  audio_status: string;
  rms_db: number;
  silence_ratio: number;
  offset_ms: number;
  lipsync_status: string;
  confidence: number;
  issues_flagged: number;
  diagnostic: string;
}

export interface YouTubeAnalyticsSummary {
  subscribers: number;
  recent_views: number;
  recent_likes: number;
  recent_comments: number;
  videos_scanned: number;
  avg_engagement_rate: number;
  unresolved_issues?: number;
}

export interface YouTubeSnapshot {
  date: string;
  subscribers: number;
}

export interface YouTubeAnalytics {
  channel: {
    username: string;
    channel_title: string;
    avatar_url?: string | null;
    external_url?: string | null;
  };
  summary: YouTubeAnalyticsSummary;
  videos: YouTubeVideo[];
  history: YouTubeSnapshot[];
}

export interface YouTubeLinkCheckResult {
  url: string;
  status_code: number | null;
  final_url: string | null;
  response_time_ms: number;
  is_broken: boolean;
  validation_result: string;
  issue_description?: string | null;
}

export interface YouTubeTrendArticle {
  id: string;
  title: string;
  description?: string | null;
  source: string;
  article_url: string;
  published_at?: string | null;
  category: string;
}

export const youtube = {
  connect(data: { handle: string; max_videos?: number }) {
    return request<{
      status: string;
      account: YouTubeAccount;
      stats: YouTubeAnalyticsSummary;
      videos: YouTubeVideo[];
      extracted_links: any[];
    }>("/youtube/connect", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  getAccount() {
    return request<YouTubeAccount>("/youtube/account");
  },

  sync() {
    return request<{
      status: string;
      account: YouTubeAccount;
      stats: YouTubeAnalyticsSummary;
      videos: YouTubeVideo[];
      extracted_links: any[];
    }>("/youtube/sync", {
      method: "POST",
    });
  },

  getAnalytics() {
    return request<YouTubeAnalytics>("/youtube/analytics");
  },

  getVideos() {
    return request<YouTubeVideo[]>("/youtube/videos");
  },

  deepAudit(videoId: string) {
    return request<YouTubeDeepAuditResult>(
      `/youtube/deep-audit/${encodeURIComponent(videoId)}`,
      { method: "POST" }
    );
  },

  checkLink(url: string) {
    return request<YouTubeLinkCheckResult>("/youtube/check-link", {
      method: "POST",
      body: JSON.stringify({ url }),
    });
  },

  getTrends(params?: { category?: string; q?: string }) {
    const sp = new URLSearchParams();
    if (params?.category) sp.set("category", params.category);
    if (params?.q) sp.set("q", params.q);
    const qs = sp.toString();
    return request<YouTubeTrendArticle[]>(`/youtube/trends${qs ? `?${qs}` : ""}`);
  },

  disconnect() {
    return request<{ status: string; message: string }>("/youtube/disconnect", {
      method: "POST",
    });
  },

  async exportDataset(): Promise<Blob> {
    const baseUrl = getApiBase();
    const token = typeof window !== "undefined" ? localStorage.getItem("aroha_token") : null;
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const res = await fetch(`${baseUrl}/youtube/export-dataset`, {
      headers,
      credentials: "include",
    });
    if (!res.ok) {
      throw new Error(`Failed to export dataset: status ${res.status}`);
    }
    return res.blob();
  },

  getDatasetStats() {
    return request<{
      dataset_name: string;
      total_records: number;
      datasets: {
        cleaned_videos: { file: string; count: number; description: string };
        description_urls: { file: string; count: number; description: string };
        audio_frames: { file: string; count: number; description: string };
        lipsync_samples: { file: string; count: number; description: string };
      };
      benchmarks: {
        average_engagement_rate: number;
        median_engagement_rate: number;
        average_views: number;
        median_views: number;
        average_likes: number;
        average_comments: number;
      };
      top_categories: Array<{ category: string; count: number; avg_engagement: number }>;
    }>("/youtube/dataset-stats");
  },
};

export { ApiError };


