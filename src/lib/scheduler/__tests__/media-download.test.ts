import { describe, expect, it, vi } from "vitest";
import {
  downloadPublicMedia,
  isPublicMediaAddress,
  type MediaDownloadTransport,
  type PinnedMediaResponse,
} from "../media-download.server";

function reply(
  status: number,
  bytes: number[],
  contentLength: string | null = null,
): PinnedMediaResponse {
  const response = new Response(new Uint8Array(bytes));
  return {
    status,
    contentLength,
    body: response.body as ReadableStream<Uint8Array>,
    cancel: async () => {
      await response.body?.cancel().catch(() => undefined);
    },
  };
}

function transport(
  options: {
    addresses?: Array<{ address: string; family: 4 | 6 }>;
    response?: PinnedMediaResponse;
    resolve?: MediaDownloadTransport["resolve"];
    request?: MediaDownloadTransport["request"];
  } = {},
): MediaDownloadTransport {
  return {
    resolve:
      options.resolve ??
      vi.fn(async () => options.addresses ?? [{ address: "93.184.216.34", family: 4 as const }]),
    request: options.request ?? vi.fn(async () => options.response ?? reply(200, [1, 2, 3])),
  };
}

describe("public media DNS/IP pinning", () => {
  it("connects only to the resolved public IP and preserves the bounded HTTPS download", async () => {
    const network = transport();
    const bytes = await downloadPublicMedia(
      "https://cdn.example.com/video.mp4",
      { maxBytes: 10 },
      network,
    );

    expect([...bytes]).toEqual([1, 2, 3]);
    expect(network.resolve).toHaveBeenCalledWith("cdn.example.com");
    expect(network.request).toHaveBeenCalledWith(
      new URL("https://cdn.example.com/video.mp4"),
      { address: "93.184.216.34", family: 4 },
      expect.any(AbortSignal),
    );
  });

  it.each([
    ["0.0.0.0", 4],
    ["10.0.0.1", 4],
    ["100.64.0.1", 4],
    ["127.0.0.1", 4],
    ["169.254.169.254", 4],
    ["172.16.2.3", 4],
    ["192.168.1.1", 4],
    ["198.18.0.1", 4],
    ["203.0.113.8", 4],
    ["224.0.0.1", 4],
    ["::1", 6],
    ["fc00::1", 6],
    ["fe80::1", 6],
    ["2001:db8::1", 6],
    ["2002::1", 6],
    ["::ffff:127.0.0.1", 6],
  ])("rejects non-public address %s", (address, family) => {
    expect(isPublicMediaAddress(address, family)).toBe(false);
  });

  it.each([
    ["8.8.8.8", 4],
    ["93.184.216.34", 4],
    ["2001:4860:4860::8888", 6],
  ])("recognizes global address %s", (address, family) => {
    expect(isPublicMediaAddress(address, family)).toBe(true);
  });

  it("rejects DNS answers that resolve to private or mixed public/private ranges before connecting", async () => {
    const privateOnly = transport({ addresses: [{ address: "127.0.0.1", family: 4 }] });
    await expect(
      downloadPublicMedia("https://127.0.0.1/video.mp4", { maxBytes: 100 }, privateOnly),
    ).rejects.toThrow(/hostname público/i);
    await expect(
      downloadPublicMedia("https://cdn.example.com/video.mp4", { maxBytes: 100 }, privateOnly),
    ).rejects.toThrow(/rede não pública/i);

    const mixed = transport({
      addresses: [
        { address: "93.184.216.34", family: 4 },
        { address: "169.254.169.254", family: 4 },
      ],
    });
    await expect(
      downloadPublicMedia("https://cdn.example.com/video.mp4", { maxBytes: 100 }, mixed),
    ).rejects.toThrow(/rede não pública/i);
    expect(privateOnly.request).not.toHaveBeenCalled();
    expect(mixed.request).not.toHaveBeenCalled();
  });

  it("rejects redirects without following them", async () => {
    const network = transport({ response: reply(302, [], null) });
    await expect(
      downloadPublicMedia("https://cdn.example.com/video.mp4", { maxBytes: 100 }, network),
    ).rejects.toThrow(/redirecionou/i);
    expect(network.request).toHaveBeenCalledTimes(1);
  });

  it("rejects oversized Content-Length before reading the body", async () => {
    const network = transport({ response: reply(200, [1, 2, 3], "1024") });
    await expect(
      downloadPublicMedia("https://cdn.example.com/video.mp4", { maxBytes: 10 }, network),
    ).rejects.toThrow(/excede o limite/i);
  });

  it("enforces the byte limit while streaming when Content-Length is absent", async () => {
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(6));
        controller.enqueue(new Uint8Array(6));
      },
    });
    const network = transport({
      response: { status: 200, contentLength: null, body, cancel: async () => body.cancel() },
    });
    await expect(
      downloadPublicMedia("https://cdn.example.com/video.mp4", { maxBytes: 10 }, network),
    ).rejects.toThrow(/excede o limite/i);
  });

  it("rejects unreasonable timeout and bounds DNS resolution", async () => {
    const invalid = transport();
    await expect(
      downloadPublicMedia(
        "https://cdn.example.com/video.mp4",
        { maxBytes: 1, timeoutMs: 0 },
        invalid,
      ),
    ).rejects.toThrow(/limite de tempo inválido/i);

    const unresolved = transport({ resolve: () => new Promise(() => undefined) });
    await expect(
      downloadPublicMedia(
        "https://cdn.example.com/video.mp4",
        { maxBytes: 1, timeoutMs: 5 },
        unresolved,
      ),
    ).rejects.toThrow(/tempo limite/i);
    expect(unresolved.request).not.toHaveBeenCalled();
  });
});
