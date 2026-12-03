// 서버 호출 공통 함수. 로그인 토큰(Authorization)을 자동으로 붙이고, 실패하면 서버가 준 메시지로 Error 를 던진다.
const TOKEN_KEY = "base_auth_token";
export const AUTH_EXPIRED_EVENT = "base-auth-expired";

export function getStoredToken() {
    try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}

export function setStoredToken(token) {
    try {
        if (token) localStorage.setItem(TOKEN_KEY, token);
        else localStorage.removeItem(TOKEN_KEY);
    } catch { /* 저장소를 못 쓰는 환경이면 메모리 상태로만 동작한다 */ }
}

export async function request(path, { method = "GET", body, headers = {}, raw = false } = {}) {
    const token = getStoredToken();
    const isForm = typeof FormData !== "undefined" && body instanceof FormData;
    const h = { ...headers };
    if (body !== undefined && !isForm && !h["Content-Type"]) h["Content-Type"] = "application/json";
    if (token) h.Authorization = `Bearer ${token}`;
    const response = await fetch(`/api${path}`, {
        method, headers: h, body: body === undefined ? undefined : (isForm ? body : JSON.stringify(body)),
    });
    if (response.status === 401 && token && !path.startsWith("/auth/login")) {
        window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }
    if (raw && response.ok) return response; // 파일 내려받기 등: Response 를 그대로 돌려준다
    const text = await response.text();
    let data = null;
    if (text) { try { data = JSON.parse(text); } catch { data = text; } }
    if (!response.ok) {
        let message = data && typeof data === "object" ? data.detail || data.message : data;
        if (Array.isArray(message)) message = message.map((m) => m.msg).join(", ");
        const error = new Error(message || `요청이 실패했습니다 (HTTP ${response.status})`);
        error.status = response.status;
        throw error;
    }
    return data;
}

function client(prefix) {
    return {
        get: (path) => request(`${prefix}${path}`),
        post: (path, body) => request(`${prefix}${path}`, { method: "POST", body: body ?? {} }),
        put: (path, body) => request(`${prefix}${path}`, { method: "PUT", body: body ?? {} }),
        del: (path) => request(`${prefix}${path}`, { method: "DELETE" }),
        /** 파일 내려받기용: Response 를 돌려준다. 예) const r = await api.download("/export"); const blob = await r.blob(); */
        download: (path) => request(`${prefix}${path}`, { raw: true }),
    };
}

/** 프레임워크 API (/api/...) */
export const api = client("");

/** 업무 페이지 전용 API. moduleApi("payroll").get("/items") → GET /api/m/payroll/items */
export function moduleApi(moduleId) {
    return client(`/m/${moduleId}`);
}
