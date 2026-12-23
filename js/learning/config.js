// Configure the trusted HTTPS Worker at build time. Never read proxy addresses from share links.
export const publicEndpoint = '';
export const sponsoredAccess = false;

export function approvedEndpoint(value) {
    if (!value) return '';
    try {
        const url = new URL(value);
        return url.protocol === 'https:' && !url.port && !url.hostname.endsWith('.localhost') &&
            /^(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,}$/.test(url.hostname) &&
            value === url.origin + '/ai' ? value : '';
    } catch { return ''; }
}
