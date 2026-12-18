import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { Readable } from "node:stream";
import { request as httpsRequest } from "node:https";
import { checkServerIdentity } from "node:tls";
import { isFetchableUrl } from "./media";

export class MediaDownloadError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = "MediaDownloadError";
  }
}

const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_TIMEOUT_MS = 120_000;

type AddressFamily = 4 | 6;
export interface ResolvedMediaAddress {
  address: string;
  family: AddressFamily;
}
export interface PinnedMediaResponse {
  status: number;
  contentLength: string | null;
  body: ReadableStream<Uint8Array> | null;
  cancel(): Promise<void>;
}
export interface MediaDownloadTransport {
  resolve(hostname: string): Promise<ResolvedMediaAddress[]>;
  request(
    url: URL,
    address: ResolvedMediaAddress,
    signal: AbortSignal,
  ): Promise<PinnedMediaResponse>;
}

function inCidr(address: bigint, network: bigint, prefix: number, bits: number): boolean {
  const shift = BigInt(bits - prefix);
  return address >> shift === network >> shift;
}

function parseIpv4(address: string): bigint | null {
  if (isIP(address) !== 4) return null;
  const parts = address.split(".").map(Number);
  if (
    parts.length !== 4 ||
    parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
  ) {
    return null;
  }
  return parts.reduce((value, part) => (value << 8n) | BigInt(part), 0n);
}

function ipv4IsPublic(address: string): boolean {
  const value = parseIpv4(address);
  if (value === null) return false;
  const blocked: Array<[string, number]> = [
    ["0.0.0.0", 8],
    ["10.0.0.0", 8],
    ["100.64.0.0", 10],
    ["127.0.0.0", 8],
    ["169.254.0.0", 16],
    ["172.16.0.0", 12],
    ["192.0.0.0", 24],
    ["192.0.2.0", 24],
    ["192.88.99.0", 24],
    ["192.168.0.0", 16],
    ["198.18.0.0", 15],
    ["198.51.100.0", 24],
    ["203.0.113.0", 24],
    ["224.0.0.0", 4],
    ["240.0.0.0", 4],
  ];
  return !blocked.some(([network, prefix]) => {
    const parsed = parseIpv4(network);
    return parsed !== null && inCidr(value, parsed, prefix, 32);
  });
}

function parseIpv6(address: string): bigint | null {
  if (isIP(address) !== 6 || address.includes("%")) return null;
  let normalized = address.toLowerCase();
  const embeddedIpv4 = normalized.match(/(?:^|:)(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (embeddedIpv4) {
    const v4 = parseIpv4(embeddedIpv4[1]);
    if (v4 === null) return null;
    const high = Number((v4 >> 16n) & 0xffffn).toString(16);
    const low = Number(v4 & 0xffffn).toString(16);
    normalized = normalized.replace(embeddedIpv4[1], `${high}:${low}`);
  }

  const halves = normalized.split("::");
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - left.length - right.length;
  if ((halves.length === 1 && missing !== 0) || (halves.length === 2 && missing < 1)) return null;
  const groups = [...left, ...Array(missing).fill("0"), ...right];
  if (groups.length !== 8 || groups.some((group) => !/^[0-9a-f]{1,4}$/.test(group))) return null;
  return groups.reduce((value, group) => (value << 16n) | BigInt(`0x${group}`), 0n);
}

function ipv6IsPublic(address: string): boolean {
  const value = parseIpv6(address);
  if (value === null) return false;
  // Only globally allocated unicast 2000::/3 is eligible. The additional
  // blocks exclude special-purpose, transition and documentation prefixes.
  if (!inCidr(value, 0x20000000000000000000000000000000n, 3, 128)) return false;
  const blocked: Array<[bigint, number]> = [
    [0x20010000000000000000000000000000n, 23], // protocol assignments/special purpose
    [0x20010db8000000000000000000000000n, 32], // documentation
    [0x20020000000000000000000000000000n, 16], // 6to4
    [0x3fff0000000000000000000000000000n, 20], // documentation
  ];
  return !blocked.some(([network, prefix]) => inCidr(value, network, prefix, 128));
}

/** Only routable global unicast addresses are eligible for the pinned socket. */
export function isPublicMediaAddress(address: string, family: number): address is string {
  if (family === 4) return ipv4IsPublic(address);
  if (family === 6) return ipv6IsPublic(address);
  return false;
}

function withAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new Error("aborted"));
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new Error("aborted"));
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", onAbort));
  });
}

const defaultTransport: MediaDownloadTransport = {
  async resolve(hostname) {
    const records = await lookup(hostname, { all: true, verbatim: true });
    return records.map(({ address, family }) => ({ address, family: family as AddressFamily }));
  },
  request(url, address, signal) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const req = httpsRequest(
        {
          protocol: "https:",
          hostname: address.address,
          family: address.family,
          port: 443,
          method: "GET",
          path: `${url.pathname}${url.search}`,
          headers: { host: url.hostname, accept: "*/*", connection: "close" },
          servername: url.hostname,
          checkServerIdentity: (_hostname, certificate) =>
            checkServerIdentity(url.hostname, certificate),
          agent: false,
          signal,
        },
        (incoming) => {
          settled = true;
          resolve({
            status: incoming.statusCode ?? 0,
            contentLength:
              typeof incoming.headers["content-length"] === "string"
                ? incoming.headers["content-length"]
                : null,
            body: Readable.toWeb(incoming) as ReadableStream<Uint8Array>,
            cancel: async () => {
              incoming.destroy();
            },
          });
        },
      );
      req.once("error", (error) => {
        if (!settled) reject(error);
      });
      req.end();
    });
  },
};

function timeoutSignal(timeoutMs: number) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  return { controller, timeout };
}

/**
 * Downloads an HTTPS URL with bounded time and memory use. DNS is resolved
 * once, every returned address must be public, and the TLS socket connects to
 * one of those exact IPs while retaining the original hostname for SNI and
 * certificate verification. Redirects are rejected; no second DNS lookup is
 * used by the socket, closing the DNS-rebinding gap.
 */
export async function downloadPublicMedia(
  rawUrl: string,
  options: { maxBytes: number; timeoutMs?: number },
  transport: MediaDownloadTransport = defaultTransport,
): Promise<Uint8Array<ArrayBuffer>> {
  if (!isFetchableUrl(rawUrl)) {
    throw new MediaDownloadError("A mídia precisa usar HTTPS e um hostname público válido.", false);
  }
  if (!Number.isSafeInteger(options.maxBytes) || options.maxBytes < 1) {
    throw new MediaDownloadError("Limite de tamanho inválido para a mídia.", false);
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > MAX_TIMEOUT_MS) {
    throw new MediaDownloadError("Limite de tempo inválido para o download da mídia.", false);
  }
  const url = new URL(rawUrl);
  const { controller, timeout } = timeoutSignal(timeoutMs);

  try {
    let addresses: ResolvedMediaAddress[];
    try {
      addresses = await withAbort(transport.resolve(url.hostname), controller.signal);
    } catch {
      if (controller.signal.aborted) {
        throw new MediaDownloadError(
          "A resolução ou o download da mídia excedeu o tempo limite.",
          true,
        );
      }
      throw new MediaDownloadError("Não foi possível resolver o endereço da mídia.", true);
    }

    const unique = [
      ...new Map(addresses.map((entry) => [`${entry.family}:${entry.address}`, entry])).values(),
    ];
    if (
      unique.length === 0 ||
      unique.some(({ address, family }) => !isPublicMediaAddress(address, family))
    ) {
      throw new MediaDownloadError("O endereço da mídia resolve para uma rede não pública.", false);
    }

    let lastConnectError: unknown;
    for (const address of unique) {
      if (controller.signal.aborted) {
        throw new MediaDownloadError("O download da mídia excedeu o tempo limite.", true);
      }

      let response: PinnedMediaResponse;
      try {
        response = await withAbort(
          transport.request(url, address, controller.signal),
          controller.signal,
        );
      } catch (error) {
        if (controller.signal.aborted) {
          throw new MediaDownloadError("O download da mídia excedeu o tempo limite.", true);
        }
        lastConnectError = error;
        continue;
      }

      if (response.status >= 300 && response.status < 400) {
        await response.cancel();
        throw new MediaDownloadError(
          "A URL de mídia redirecionou; redirecionamentos não são aceitos.",
          false,
        );
      }
      if (response.status < 200 || response.status >= 300) {
        await response.cancel();
        throw new MediaDownloadError(
          `O servidor de mídia respondeu com HTTP ${response.status}.`,
          response.status >= 500 || response.status === 429,
        );
      }

      const contentLength = Number(response.contentLength);
      if (Number.isFinite(contentLength) && contentLength > options.maxBytes) {
        await response.cancel();
        throw new MediaDownloadError("O arquivo de mídia excede o limite permitido.", false);
      }
      if (!response.body) {
        throw new MediaDownloadError("O servidor de mídia não retornou um arquivo.", false);
      }

      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      try {
        while (true) {
          if (controller.signal.aborted) {
            throw new MediaDownloadError("O download da mídia excedeu o tempo limite.", true);
          }
          const { done, value } = await reader.read();
          if (done) break;
          total += value.byteLength;
          if (total > options.maxBytes) {
            await reader.cancel();
            throw new MediaDownloadError("O arquivo de mídia excede o limite permitido.", false);
          }
          chunks.push(value);
        }
      } finally {
        reader.releaseLock();
      }

      const bytes = new Uint8Array(new ArrayBuffer(total));
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
      }
      return bytes;
    }
    if (controller.signal.aborted) {
      throw new MediaDownloadError("O download da mídia excedeu o tempo limite.", true);
    }
    throw new MediaDownloadError(
      lastConnectError
        ? "Não foi possível conectar ao endereço público da mídia."
        : "Download da mídia indisponível.",
      true,
    );
  } catch (error) {
    if (error instanceof MediaDownloadError) throw error;
    if (controller.signal.aborted) {
      throw new MediaDownloadError("O download da mídia excedeu o tempo limite.", true);
    }
    throw new MediaDownloadError("Não foi possível baixar a mídia do endereço informado.", true);
  } finally {
    clearTimeout(timeout);
  }
}
