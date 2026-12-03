const rawApiUrl = (import.meta.env.VITE_API_URL ?? '').trim();

export const API_BASE_URL = rawApiUrl.replace(/\\/+$/, '');
export const isApiConfigured = /^https?:\\/\\//.test(API_BASE_URL);

export class ApiRequestError extends Error {
    status: number;

    constructor(message: string, status: number) {
        super(message);
        this.name = 'ApiRequestError';
        this.status = status;
    }
}

export async function apiRequest<T>(
    path: string,
    options: {
        method?: string;
        body?: unknown;
        token?: string | null;
    } = {}
): Promise<T> {
    if (!isApiConfigured) {
        throw new Error('Backend API URL is not configured.');
    }

    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
    };
    if (options.token) {
        headers.Authorization = `Bearer ${options.token}`;
    }

    const response = await fetch(`${API_BASE_URL}${path}`, {
        method: options.method ?? 'GET',
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const message =
            typeof data?.error === 'string' ? data.error : `Request failed (${response.status})`;
        throw new ApiRequestError(message, response.status);
    }

    return data as T;
}
