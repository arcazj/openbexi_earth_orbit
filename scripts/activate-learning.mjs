import {readFile, writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {approvedEndpoint, publicEndpoint, sponsoredAccess} from '../js/learning/config.js';

const config = new URL('../js/learning/config.js', import.meta.url);
const origin = 'https://arcazj.github.io';

// No keys or actual completions are used in a readiness check.
export async function verifyEndpoint(endpoint, sponsored, request = fetch) {
    if (!approvedEndpoint(endpoint)) throw Error('Expected a dedicated HTTPS host ending in /ai.');
    const call = (path, method, headers = {}, body) => request(endpoint + path, {
        method, headers: {Origin: origin, ...headers}, body,
        redirect: 'error', credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(12000)
    });
    const allowed = response => response.headers.get('access-control-allow-origin') === origin &&
        response.headers.get('cache-control') === 'no-store';
    const status = await call('/status', 'GET');
    if (!status.ok || !allowed(status)) throw Error('Worker unavailable or unexpected Pages origin or cache policy.');
    const info = await status.json();
    if (info.service !== 'openbexi-learning' || info.version !== 1 ||
        !Number.isInteger(info.outputLimit) || info.outputLimit < 128 || info.outputLimit > 1100 ||
        info.sponsored !== sponsored) throw Error('Unexpected service, token limit or sponsorship setting.');
    const preflight = await call('/ask', 'OPTIONS', {
        'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type'
    });
    if (preflight.status !== 204 || !allowed(preflight) ||
        !/\bPOST\b/.test(preflight.headers.get('access-control-allow-methods')) ||
        !/\bcontent-type\b/i.test(preflight.headers.get('access-control-allow-headers'))) {
        throw Error('Worker preflight failed.');
    }
    const denied = await call('/status', 'GET', {Origin: 'https://unapproved.invalid'});
    if (denied.status !== 403 || denied.headers.has('access-control-allow-origin')) {
        throw Error('Worker accepted an unapproved origin.');
    }
    const missing = await call('/models', 'POST', {'Content-Type': 'application/json'},
        JSON.stringify({provider: 'openai', credential: ''}));
    if (missing.status !== 401 || !allowed(missing)) throw Error('Worker credential or rate-limit check failed.');
    return info;
}

export function configure(source, endpoint, sponsored) {
    if ((endpoint && !approvedEndpoint(endpoint)) || (!endpoint && sponsored)) throw Error('Invalid configuration.');
    const next = source.replace(/^export const publicEndpoint = '[^']*';$/m, "export const publicEndpoint = '" + endpoint + "';")
        .replace(/^export const sponsoredAccess = (?:false|true);$/m, 'export const sponsoredAccess = ' + sponsored + ';');
    if (!next.includes("export const publicEndpoint = '" + endpoint + "';") ||
        !next.includes('export const sponsoredAccess = ' + sponsored + ';')) throw Error('Unexpected config format.');
    return next;
}

async function main(args) {
    const [target, option] = args;
    const check = target === '--check', disable = target === '--disable';
    if (!target || args.length > 2 || (option && (check || disable || option !== '--sponsored'))) {
        throw Error('Usage: npm run ai:activate -- https://host.example/ai [--sponsored] or --disable');
    }
    const endpoint = check ? publicEndpoint : disable ? '' : target;
    const sponsored = check ? sponsoredAccess : option === '--sponsored';
    if (check && !endpoint) throw Error('No hosted Worker configured. Browser AI and offline lessons work independently.');
    if (endpoint) {
        const info = await verifyEndpoint(endpoint, sponsored);
        console.log('Verified', endpoint, 'with output limit', info.outputLimit, 'and sponsorship', info.sponsored);
    }
    if (!check) {
        const source = await readFile(config, 'utf8');
        const next = configure(source, endpoint, sponsored);
        if (source !== next) await writeFile(config, next);
        console.log('Local hosted AI configuration', endpoint ? 'enabled.' : 'disabled.', 'Rebuild before publishing.');
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main(process.argv.slice(2)).catch(error => {
        console.error(error.message);
        process.exitCode = 1;
    });
}
