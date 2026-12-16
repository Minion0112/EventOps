/**
 * Core runtime polyfills for React Native (Hermes engine).
 *
 * Uses `require()` instead of ES module `import` so polyfills execute strictly
 * in sequence before `@livekit/react-native` (which transitively loads
 * `livekit-client` at module evaluation time) or Supabase initializes.
 */

const g = globalThis as any;

if (!g.__eventOpsPolyfillsInitialized) {
  g.__eventOpsPolyfillsInitialized = true;

  // 1. TextEncoder & TextDecoder polyfills (supports `{ fatal: true }` required by livekit-client)
  require("fast-text-encoding");

  const FastTextDecoder = g.TextDecoder;
  if (typeof FastTextDecoder === "function") {
    let supportsFatal = false;
    try {
      new FastTextDecoder("utf-8", { fatal: true });
      supportsFatal = true;
    } catch {
      supportsFatal = false;
    }

    if (!supportsFatal) {
      class CompatibleTextDecoder {
        readonly encoding: string;
        readonly fatal: boolean;
        readonly ignoreBOM: boolean;
        private readonly inner: TextDecoder;

        constructor(label?: string, options?: TextDecoderOptions) {
          const safeLabel = label || "utf-8";
          this.fatal = Boolean(options?.fatal);
          this.ignoreBOM = Boolean(options?.ignoreBOM);
          this.inner = new FastTextDecoder(safeLabel);
          this.encoding = this.inner.encoding || safeLabel;
        }

        decode(input?: ArrayBufferView | ArrayBuffer): string {
          if (!input) return "";

          const bytes =
            input instanceof Uint8Array
              ? input
              : ArrayBuffer.isView(input)
                ? new Uint8Array(
                    input.buffer,
                    input.byteOffset,
                    input.byteLength,
                  )
                : new Uint8Array(input);

          return this.inner.decode(bytes);
        }
      }

      g.TextDecoder = CompatibleTextDecoder;
    }
  }

  // 2. URL and URLSearchParams polyfill
  require("react-native-url-polyfill/auto");

  // 3. DOMException polyfill for Hermes
  if (typeof g.DOMException === "undefined") {
    class PolyfillDOMException extends Error {
      readonly code: number = 0;

      constructor(message: string = "", name: string = "Error") {
        super(message);
        this.name = name;
        this.message = message;
        Object.setPrototypeOf(this, PolyfillDOMException.prototype);
      }
    }

    g.DOMException = PolyfillDOMException;
  }

  // 4. Crypto getRandomValues & randomUUID polyfill
  const Crypto = require("expo-crypto");

  if (typeof g.crypto !== "object" || !g.crypto) {
    g.crypto = {};
  }

  if (typeof g.crypto.getRandomValues !== "function") {
    g.crypto.getRandomValues = (array: any) => Crypto.getRandomValues(array);
  }

  if (typeof g.crypto.randomUUID !== "function") {
    g.crypto.randomUUID = () => Crypto.randomUUID();
  }

  // 5. Register LiveKit WebRTC globals after all JS globals are ready
  const { registerGlobals } = require("@livekit/react-native");
  registerGlobals();
}
