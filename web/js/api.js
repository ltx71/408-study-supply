/**
 * 408 上岸岛 · API 客户端
 * 版权声明：本项目全部代码、文案、题目与视觉设计版权归 罗天祥 所有。
 */

const BASE = "/api";
const TIMEOUT = 15000;

async function request(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const res = await fetch(BASE + path, {
      method: options.method || "GET",
      headers: {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json; charset=UTF-8" } : {}),
        ...(options.headers || {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      credentials: "same-origin",
      signal: controller.signal,
    });
    let payload = null;
    try {
      payload = await res.json();
    } catch (e) {
      throw new Error("服务器返回了无法识别的内容（HTTP " + res.status + "）");
    }
    if (!res.ok || !payload || payload.ok !== true) {
      const error = new Error((payload && payload.error) || "请求失败（HTTP " + res.status + "）");
      // 401 = 还没输入昵称/访问码，或登录已过期，界面据此回到“进入空间”页。
      error.status = res.status;
      throw error;
    }
    return payload.data;
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("请求超时，请检查服务是否还在运行。");
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function get(path, params) {
  let url = path;
  if (params) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "" && value !== "all") {
        query.set(key, String(value));
      }
    });
    const text = query.toString();
    if (text) url += "?" + text;
  }
  return request(url);
}

export const api = {
  health: () => get("/health"),
  authStatus: () => get("/auth/status"),
  authEnter: (nickname, code) => request("/auth/enter", { method: "POST", body: { nickname, code } }),
  authLeave: () => request("/auth/leave", { method: "POST", body: {} }),
  meta: () => get("/meta"),
  signStatus: () => get("/sign/status"),
  previewSign: () => request("/sign/preview", { method: "POST", body: {} }),
  sign: (token) => request("/sign", { method: "POST", body: { token } }),
  scenes: () => get("/scenes"),
  quiz: (params) => get("/quiz", params),
  answer: (payload) => request("/answer", { method: "POST", body: payload }),
  completeSession: (payload) => request("/session/complete", { method: "POST", body: payload }),
  wrongbook: (params) => get("/wrongbook", params),
  saveNote: (id, note) => request("/wrongbook/note", { method: "POST", body: { id, note } }),
  masterWrong: (id, mastered) => request("/wrongbook/master", { method: "POST", body: { id, mastered } }),
  profile: () => get("/profile"),
  settings: (sound, reduceMotion) => request("/settings", { method: "POST", body: { sound, reduceMotion } }),
  musicList: () => get("/music/list"),
  communityHot: (limit) => get("/community/hot", { limit: limit || 3 }),
  communityComments: (qid) => get("/community/comments", { qid }),
  communityQuestion: (qid) => get("/community/question", { qid }),
  communityComment: (payload) => request("/community/comment", { method: "POST", body: payload }),
  communityLike: (commentId, liked) => request("/community/like", { method: "POST", body: { commentId, liked } }),
  communityFavorite: (qid, favorited) => request("/community/favorite", { method: "POST", body: { qid, favorited } }),
  communityReport: (commentId, reason) => request("/community/report", { method: "POST", body: { commentId, reason } }),
  adminQueue: (token) => request("/community/admin/queue", { headers: { "X-Admin-Token": token } }),
  adminModerate: (token, id, status) => request("/community/admin/moderate", {
    method: "POST", headers: { "X-Admin-Token": token }, body: { id, status },
  }),
};

export default api;
