export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "";

export interface User {
  id: string;
  name: string;
  email: string;
  role: "sme" | "reviewer" | "investor" | "partner" | "admin";
  status: string;
  preferred_language?: string;
  email_verified?: boolean;
  approval_required?: boolean;
  access_token?: string;
}

const TOKEN_STORAGE_KEY = "gc_access_token";

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | undefined | null) {
  if (typeof window === "undefined" || !token) return;
  try {
    window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // ignore
  }
}

export function clearAuthToken() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;
  const token = getAuthToken();
  const headers: Record<string, string> = {
    "X-Requested-With": "greenchain",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers as Record<string, string> | undefined),
  };

  const res = await fetch(`${API_BASE}/api/v1${path}`, {
    ...options,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { detail: text };
  }

  if (!res.ok) {
    if (res.status === 401) {
      clearAuthToken();
    }
    const msg =
      typeof data?.detail === "string"
        ? data.detail
        : Array.isArray(data?.detail)
          ? data.detail.map((d: any) => d.msg || JSON.stringify(d)).join("; ")
          : `Request failed (${res.status})`;
    throw new ApiError(msg, res.status);
  }
  return data as T;
}

export const api = {
  health: () => apiFetch("/health"),
  methodology: () => apiFetch("/methodology"),
  login: async (email: string, password: string, expectedRole?: string, rememberMe = false) => {
    const user = await apiFetch<User>("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email,
        password,
        ...(expectedRole ? { expected_role: expectedRole } : {}),
        remember_me: rememberMe,
      }),
    });
    if (user?.access_token) setAuthToken(user.access_token);
    return user;
  },
  register: async (
    name: string,
    email: string,
    password: string,
    role: "sme" | "investor" | "partner" | "reviewer",
    extra: Record<string, any> = {}
  ) => {
    const user = await apiFetch<User>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password, role, ...extra }),
    });
    if (user?.access_token) setAuthToken(user.access_token);
    return user;
  },
  forgotPassword: (email: string) =>
    apiFetch<{ ok: boolean; message: string; dev_reset_token?: string }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  resetPassword: (token: string, newPassword: string) =>
    apiFetch<{ ok: boolean; message: string }>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, new_password: newPassword }),
    }),
  logout: async () => {
    try {
      return await apiFetch("/auth/logout", { method: "POST" });
    } finally {
      clearAuthToken();
    }
  },
  me: () => apiFetch<User>("/auth/me"),
  updateLanguagePreference: (preferred_language: string) =>
    apiFetch<User>("/auth/preferences", {
      method: "PATCH",
      body: JSON.stringify({ preferred_language }),
    }),

  // Notifications
  notifications: () => apiFetch<{ notifications: any[] }>("/notifications"),
  markNotificationRead: (id: string) =>
    apiFetch(`/notifications/${id}/read`, { method: "POST" }),

  // SME
  smeDashboard: () => apiFetch("/companies/me/dashboard"),
  smeProfile: () => apiFetch("/companies/me"),
  createCompany: (payload: any) =>
    apiFetch("/companies", { method: "POST", body: JSON.stringify(payload) }),
  updateCompany: (payload: any) =>
    apiFetch("/companies/me", { method: "PATCH", body: JSON.stringify(payload) }),
  smePeriods: () => apiFetch("/companies/me/periods"),
  createPeriod: (payload: { label: string; baseline_year?: number }) =>
    apiFetch("/companies/me/periods", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  smeMetrics: (periodId?: string) =>
    apiFetch(`/companies/me/metrics${periodId ? `?period_id=${periodId}` : ""}`),
  saveMetric: (payload: {
    reporting_period_id: string;
    metric_key: string;
    value: number | null;
    unit: string;
    is_missing?: boolean;
  }) =>
    apiFetch("/companies/me/metrics", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listDocuments: () => apiFetch("/documents"),
  uploadDocument: (formData: FormData) =>
    apiFetch("/documents", { method: "POST", body: formData }),
  documentPreview: (documentId: string) =>
    apiFetch(`/documents/${documentId}/preview`),
  extractDocument: (documentId: string) =>
    apiFetch(`/documents/${documentId}/extract`, { method: "POST" }),
  confirmDocument: (
    documentId: string,
    fields: Array<{ field: string; value: number; unit: string; confirm: boolean }>,
    reportingPeriodId?: string
  ) =>
    apiFetch(`/documents/${documentId}/confirm`, {
      method: "POST",
      body: JSON.stringify({ fields, reporting_period_id: reportingPeriodId }),
    }),
  smeAssessments: () => apiFetch("/companies/me/assessments"),
  createAssessment: (reportingPeriodId: string) =>
    apiFetch("/assessments", {
      method: "POST",
      body: JSON.stringify({ reporting_period_id: reportingPeriodId }),
    }),
  calculateAssessment: (assessmentId: string) =>
    apiFetch(`/assessments/${assessmentId}/calculate`, { method: "POST" }),
  analyzeAssessment: (assessmentId: string) =>
    apiFetch(`/assessments/${assessmentId}/analyze`, { method: "POST" }),
  requestReview: (assessmentId: string) =>
    apiFetch(`/assessments/${assessmentId}/request-review`, { method: "POST" }),
  smeEvidence: () => apiFetch("/companies/me/evidence"),
  smeOpportunities: () => apiFetch("/companies/me/opportunities"),
  smePassport: () => apiFetch("/companies/me/passport"),
  askAnalytics: (question: string) =>
    apiFetch("/analytics/ask", {
      method: "POST",
      body: JSON.stringify({ question }),
    }),

  // Reviewer
  reviewerDashboard: () => apiFetch("/reviewer/dashboard"),
  reviewerQueue: (status?: string) =>
    apiFetch(`/reviewer/queue${status ? `?status=${status}` : ""}`),
  reviewerCase: (caseId: string) => apiFetch(`/reviewer/cases/${caseId}`),
  reviewerDecision: (
    caseId: string,
    decision: "approve" | "reject" | "request_info",
    comment: string
  ) =>
    apiFetch(`/reviewer/cases/${caseId}/decision`, {
      method: "POST",
      body: JSON.stringify({ decision, comment }),
    }),
  reviewerHistory: () => apiFetch("/reviewer/history"),
  issueCredential: (assessmentId: string) =>
    apiFetch(`/credentials/${assessmentId}/issue`, { method: "POST" }),

  // Investor
  investorDashboard: () => apiFetch("/investor/dashboard"),
  investorMatches: () => apiFetch("/investor/matches"),
  investorProfile: () => apiFetch("/investor/profile"),
  saveInvestorProfile: (payload: any) =>
    apiFetch("/investor/profile", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  investorShortlist: () => apiFetch("/investor/shortlist"),
  addShortlist: (companyId: string) =>
    apiFetch("/investor/shortlist", {
      method: "POST",
      body: JSON.stringify({ company_id: companyId }),
    }),
  removeShortlist: (companyId: string) =>
    apiFetch(`/investor/shortlist/${companyId}`, { method: "DELETE" }),
  investorInterests: () => apiFetch("/investor/interest"),
  expressInterest: (companyId: string, note: string) =>
    apiFetch("/investor/interest", {
      method: "POST",
      body: JSON.stringify({ company_id: companyId, note }),
    }),

  // Public Credential Verification
  getCredential: (credentialId: string) =>
    apiFetch(`/credentials/${credentialId}`),
  verifyCredential: (credentialId: string) =>
    apiFetch(`/credentials/${credentialId}/verify`),

  // Admin
  adminOverview: () => apiFetch("/admin/overview"),
  adminUsers: () => apiFetch("/admin/users"),
  adminUpdateUserStatus: (userId: string, status: "active" | "suspended") =>
    apiFetch(`/admin/users/${userId}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  adminAssessments: () => apiFetch("/admin/assessments"),
  adminOpportunities: () => apiFetch("/admin/opportunities"),
  adminCreateOpportunity: (payload: any) =>
    apiFetch("/admin/opportunities", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  adminAgentRuns: () => apiFetch("/admin/agent-runs"),
  adminChain: () => apiFetch("/admin/blockchain-transactions"),
  adminAuditLogs: () => apiFetch("/admin/audit-logs"),
  adminSettings: () => apiFetch("/admin/settings"),
  adminResetDemo: () => apiFetch("/admin/demo/reset", { method: "POST" }),

  // Green Partnership Network
  listPartners: (params?: { category?: string; search?: string; verified_only?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.category) qs.set("category", params.category);
    if (params?.search) qs.set("search", params.search);
    if (params?.verified_only) qs.set("verified_only", "true");
    const q = qs.toString();
    return apiFetch(`/partners${q ? `?${q}` : ""}`);
  },
  recommendedPartners: () => apiFetch("/partners/recommended"),
  sendPartnershipRequest: (partnerId: string, requirements: string) =>
    apiFetch("/partners/requests", {
      method: "POST",
      body: JSON.stringify({ partner_id: partnerId, requirements }),
    }),
  smePartnershipRequests: () => apiFetch("/companies/me/partnership-requests"),
  updateSmePartnershipRequest: (reqId: string, status: "accepted" | "rejected", proposalNote = "") =>
    apiFetch(`/companies/me/partnership-requests/${reqId}`, {
      method: "PATCH",
      body: JSON.stringify({ status, proposal_note: proposalNote }),
    }),
  partnerProfile: () => apiFetch("/partner/profile"),
  savePartnerProfile: (payload: any) =>
    apiFetch("/partner/profile", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  partnerRequests: () => apiFetch("/partner/requests"),
  updatePartnerRequest: (reqId: string, status: string, proposalNote = "") =>
    apiFetch(`/partner/requests/${reqId}`, {
      method: "PATCH",
      body: JSON.stringify({ status, proposal_note: proposalNote }),
    }),
  adminPartners: () => apiFetch("/admin/partners"),
  adminVerifyPartner: (partnerId: string, verificationStatus: "verified" | "rejected" | "pending", verificationNote = "") =>
    apiFetch(`/admin/partners/${partnerId}/verify`, {
      method: "PATCH",
      body: JSON.stringify({ verification_status: verificationStatus, verification_note: verificationNote }),
    }),

  // ECO Token Enhancement
  ecoDashboard: () => apiFetch("/eco/dashboard"),
  ecoWallet: () => apiFetch("/eco/wallet"),
  ecoTransactions: () => apiFetch("/eco/transactions"),
  ecoRewards: () => apiFetch("/eco/rewards"),
  claimEcoReward: (activityKey: string, evidenceRef: string, note = "") =>
    apiFetch("/eco/rewards/claim", {
      method: "POST",
      body: JSON.stringify({ activity_key: activityKey, evidence_ref: evidenceRef, note }),
    }),
  ecoRedemptions: () => apiFetch("/eco/redemptions"),
  redeemEcoUtility: (utilityId: string) =>
    apiFetch("/eco/redeem", {
      method: "POST",
      body: JSON.stringify({ utility_id: utilityId }),
    }),
  ecoAnalytics: () => apiFetch("/eco/analytics"),
  adminEcoOverview: () => apiFetch("/admin/eco/overview"),
  adminReviewEcoActivity: (activityId: string, decision: "approve" | "reject" | "suspend", note = "") =>
    apiFetch(`/admin/eco/activities/${activityId}/review`, {
      method: "POST",
      body: JSON.stringify({ decision, note }),
    }),
  adminCreateEcoCatalog: (payload: any) =>
    apiFetch("/admin/eco/catalog", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  adminUpdateEcoCatalog: (utilityId: string, payload: any) =>
    apiFetch(`/admin/eco/catalog/${utilityId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  adminEcoRules: () => apiFetch("/admin/eco/rules"),
  adminUpdateEcoRule: (
    activityKey: string,
    rewardAmount: number,
    enabled: boolean,
    extra?: { max_per_period?: number; eligibility_condition?: string; requires_verification?: boolean }
  ) =>
    apiFetch(`/admin/eco/rules/${activityKey}`, {
      method: "PATCH",
      body: JSON.stringify({ reward_amount: rewardAmount, enabled, ...extra }),
    }),

  // Contact & Blog
  submitContact: (payload: {
    name: string;
    email: string;
    organization?: string;
    topic: string;
    message: string;
  }) =>
    apiFetch("/contact", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listBlog: (params?: { category?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.category) qs.set("category", params.category);
    if (params?.search) qs.set("search", params.search);
    const q = qs.toString();
    return apiFetch(`/blog${q ? `?${q}` : ""}`);
  },
  getBlogPost: (slug: string) => apiFetch(`/blog/${encodeURIComponent(slug)}`),
  chat: (message: string, locale = "en") =>
    apiFetch<{ reply: string; mode: string; locale?: string }>("/chat", {
      method: "POST",
      body: JSON.stringify({ message, locale }),
    }),
};
