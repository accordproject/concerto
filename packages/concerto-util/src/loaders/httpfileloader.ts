/*
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import type { FileLoader } from './fileloader';
import createDebug from 'debug';

const debug = createDebug('concerto:HTTPFileLoader');

const DEFAULT_TIMEOUT_MS = 15000;
const DEFAULT_MAX_RESPONSE_BYTES = 10 * 1024 * 1024;

interface FetchResponseBodyReader {
    read(): Promise<{ done: boolean; value?: Uint8Array }>;
    cancel(reason?: unknown): Promise<void>;
}

interface FetchResponseBody {
    getReader?(): FetchResponseBodyReader;
    cancel?(reason?: unknown): Promise<void>;
}

interface FetchResponse {
    ok: boolean;
    status: number;
    headers?: { get(name: string): string | null };
    body?: FetchResponseBody | null;
    text(): Promise<string>;
}

// Ensure fetch is recognized if not in global types
declare const fetch: (input: string | URL, init?: RequestInit) => Promise<FetchResponse>;

/**
 * Options for {@link HTTPFileLoader#load}.
 */
export interface HTTPFileLoaderOptions extends RequestInit {
    /**
     * Request timeout in milliseconds (defaults to 15000).
     */
    timeoutMs?: number;
    /**
     * Maximum allowed response body size in bytes (defaults to 10 MiB).
     */
    maxBytes?: number;
}

/**
 * Reads a fetch response body as UTF-8 text while enforcing a byte size limit.
 * @param response - the fetch response
 * @param maxBytes - maximum allowed response size in bytes
 * @returns the decoded response text
 */
async function readResponseText(response: FetchResponse, maxBytes: number): Promise<string> {
    const contentLength = response.headers?.get('content-length');
    if (contentLength && Number(contentLength) > maxBytes) {
        await response.body?.cancel?.();
        throw new Error(`Response size ${contentLength} bytes exceeds maximum allowed size of ${maxBytes} bytes`);
    }

    if (typeof response.body?.getReader === 'function') {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let totalBytes = 0;
        let text = '';

        // eslint-disable-next-line no-constant-condition
        while (true) {
            const { done, value } = await reader.read();
            if (done) {
                break;
            }
            const chunk = value!;
            totalBytes += chunk.byteLength;
            if (totalBytes > maxBytes) {
                await reader.cancel();
                throw new Error(`Response size exceeds maximum allowed size of ${maxBytes} bytes`);
            }
            text += decoder.decode(chunk, { stream: true });
        }

        text += decoder.decode();
        return text;
    }

    const text = await response.text();
    if (new TextEncoder().encode(text).byteLength > maxBytes) {
        throw new Error(`Response size exceeds maximum allowed size of ${maxBytes} bytes`);
    }
    return text;
}

/**
 * Loads Files from an HTTP(S) URL using fetch.
 * @class
 * @private
 * @memberof module:concerto-util
 */
class HTTPFileLoader<T> implements FileLoader<T> {
    public processFile: (name: string, text: string) => T;

    /**
     * Create the HTTPFileLoader.
     * @param processFile - a function to apply to the content of the file
     */
    constructor(processFile: (name: string, text: string) => T) {
        this.processFile = processFile;
    }

    /**
     * Returns true if this ModelLoader can process the URL
     * @param url - the URL
     * @return true if this ModelLoader accepts the URL
     * @abstract
     */
    accepts(url: string): boolean {
        return url.startsWith('http://') || url.startsWith('https://');
    }

    /**
     * Load a text File from a URL and return it
     * @param requestUrl - the url to get
     * @param options - additional options including optional timeoutMs and maxBytes
     * @return a promise to the File
     */
    async load(requestUrl: string, options?: HTTPFileLoaderOptions): Promise<T> {
        const { timeoutMs = DEFAULT_TIMEOUT_MS, maxBytes = DEFAULT_MAX_RESPONSE_BYTES, ...requestInit } = options ?? {};
        const fetchOptions: RequestInit = {
            method: 'GET',
            headers: {
                'Content-Type': 'text/plain',
            },
            ...requestInit,
        };

        const controller = new AbortController();
        const externalSignal = fetchOptions.signal;
        let timedOut = false;

        const onExternalAbort = () => controller.abort(externalSignal?.reason);
        if (externalSignal) {
            if (externalSignal.aborted) {
                controller.abort(externalSignal.reason);
            } else {
                externalSignal.addEventListener('abort', onExternalAbort, { once: true });
            }
        }

        const timer = setTimeout(() => {
            timedOut = true;
            controller.abort();
        }, timeoutMs);
        fetchOptions.signal = controller.signal;

        debug('loading', requestUrl);
        try {
            const response = await fetch(requestUrl, fetchOptions);
            if (!response.ok) {
                throw new Error(`HTTP request failed with status: ${response.status}`);
            }
            const text = await readResponseText(response, maxBytes);
            const url = new URL(requestUrl);
            // external Files have a name that starts with '@'
            // (so that they are identified as external when an archive is read back in)
            const name = '@' + (url.host + url.pathname).replace(/\//g, '.');
            return this.processFile(name, text);
        } catch (error) {
            if (timedOut) {
                throw new Error(`HTTP request timed out after ${timeoutMs}ms`);
            }
            throw error;
        } finally {
            clearTimeout(timer);
            externalSignal?.removeEventListener('abort', onExternalAbort);
        }
    }
}

export { HTTPFileLoader };
export default HTTPFileLoader;
