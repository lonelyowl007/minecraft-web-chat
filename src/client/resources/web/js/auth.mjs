// @ts-check
'use strict';

const STORAGE_KEY = 'webChatAuthToken';

/**
 * Resolve and persist the auth token from the URL query string.
 * @returns {string}
 */
export function resolveAuthToken() {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('token');
    if (fromQuery) {
        sessionStorage.setItem(STORAGE_KEY, fromQuery);
        params.delete('token');
        const clean = `${window.location.pathname}${params.toString() ? `?${params}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', clean);
        return fromQuery;
    }
    return sessionStorage.getItem(STORAGE_KEY) || '';
}

/**
 * @param {string} token
 * @returns {Record<string, string>}
 */
export function authHeaders(token) {
    if (!token) {
        return {};
    }
    return {
        Authorization: `Bearer ${token}`,
        'X-Web-Chat-Token': token,
    };
}

/**
 * @param {string} token
 * @returns {string}
 */
export function websocketUrl(token) {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const query = token ? `?token=${encodeURIComponent(token)}` : '';
    return `${protocol}//${location.host}/chat${query}`;
}
