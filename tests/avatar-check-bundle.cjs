"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// tests/avatar-check.ts
var avatar_check_exports = {};
__export(avatar_check_exports, {
  CredentialStoreError: () => CredentialStoreError,
  PlatformCredentialVault: () => PlatformCredentialVault,
  loadNeteaseAvatar: () => loadNeteaseAvatar
});
module.exports = __toCommonJS(avatar_check_exports);

// src/main/platform-credential-vault.ts
var import_promises = require("node:fs/promises");
var import_node_path = require("node:path");
var CredentialStoreError = class extends Error {
};
var platforms = /* @__PURE__ */ new Set(["netease", "qq", "kugou", "spotify", "apple"]);
var PlatformCredentialVault = class {
  constructor(directory, cipher) {
    this.directory = directory;
    this.cipher = cipher;
  }
  queues = /* @__PURE__ */ new Map();
  serial(platform, operation) {
    const pending = (this.queues.get(platform) || Promise.resolve()).then(operation);
    this.queues.set(platform, pending.catch(() => {
    }));
    return pending;
  }
  path(platform) {
    return (0, import_node_path.join)(this.directory, "auth", platform + ".json");
  }
  async file(path) {
    try {
      return await (0, import_promises.readFile)(path, "utf8");
    } catch (error) {
      if (error.code === "ENOENT") return null;
      throw error;
    }
  }
  decode(raw, platform, legacy = false) {
    if (!this.cipher.isEncryptionAvailable()) throw new CredentialStoreError("\u7CFB\u7EDF\u52A0\u5BC6\u670D\u52A1\u6682\u4E0D\u53EF\u7528\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002");
    const saved = JSON.parse(raw);
    const encrypted = legacy ? saved.encryptedCookie : saved.encryptedCredential;
    if ((legacy ? saved.version !== 1 : saved.version !== 2 || saved.platform !== platform) || typeof encrypted !== "string") throw new Error("Invalid credential envelope");
    const value = this.cipher.decryptString(Buffer.from(encrypted, "base64"));
    if (!value) throw new Error("Empty credential");
    return value;
  }
  async save(platform, credential) {
    if (!this.cipher.isEncryptionAvailable()) throw new CredentialStoreError("\u7CFB\u7EDF\u52A0\u5BC6\u670D\u52A1\u6682\u4E0D\u53EF\u7528\uFF0C\u65E0\u6CD5\u4FDD\u5B58\u767B\u5F55\u72B6\u6001\u3002");
    await (0, import_promises.mkdir)((0, import_node_path.join)(this.directory, "auth"), { recursive: true, mode: 448 });
    const path = this.path(platform);
    const envelope = { version: 2, platform, encryptedCredential: this.cipher.encryptString(credential).toString("base64") };
    await (0, import_promises.writeFile)(path + ".tmp", JSON.stringify(envelope), { encoding: "utf8", mode: 384 });
    await (0, import_promises.rename)(path + ".tmp", path);
  }
  forPlatform(platform) {
    if (!platforms.has(platform)) throw new CredentialStoreError("\u97F3\u4E50\u5E73\u53F0\u65E0\u6548\u3002");
    return {
      read: () => this.serial(platform, async () => {
        try {
          const current = await this.file(this.path(platform));
          if (current !== null) return this.decode(current, platform);
          if (platform !== "netease") return null;
          const legacyPath = (0, import_node_path.join)(this.directory, "auth.json");
          const legacy = await this.file(legacyPath);
          if (legacy === null) return null;
          const credential = this.decode(legacy, platform, true);
          await this.save(platform, credential);
          await (0, import_promises.rm)(legacyPath, { force: true });
          return credential;
        } catch (error) {
          if (error instanceof CredentialStoreError) throw error;
          throw new CredentialStoreError("\u65E0\u6CD5\u8BFB\u53D6\u8BE5\u5E73\u53F0\u7684\u672C\u5730\u767B\u5F55\u72B6\u6001\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55\u3002");
        }
      }),
      write: (credential) => this.serial(platform, async () => {
        if (typeof credential !== "string" || !credential.trim()) throw new CredentialStoreError("\u767B\u5F55\u51ED\u8BC1\u4E0D\u80FD\u4E3A\u7A7A\u3002");
        try {
          await this.save(platform, credential);
        } catch (error) {
          if (error instanceof CredentialStoreError) throw error;
          throw new CredentialStoreError("\u65E0\u6CD5\u4FDD\u5B58\u8BE5\u5E73\u53F0\u7684\u767B\u5F55\u72B6\u6001\uFF0C\u8BF7\u68C0\u67E5\u5B58\u50A8\u7A7A\u95F4\u3002");
        }
      }),
      clear: () => this.serial(platform, async () => {
        try {
          await (0, import_promises.rm)(this.path(platform), { force: true });
          await (0, import_promises.rm)(this.path(platform) + ".tmp", { force: true });
          if (platform === "netease") await (0, import_promises.rm)((0, import_node_path.join)(this.directory, "auth.json"), { force: true });
        } catch {
          throw new CredentialStoreError("\u65E0\u6CD5\u6E05\u9664\u8BE5\u5E73\u53F0\u7684\u672C\u5730\u767B\u5F55\u72B6\u6001\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002");
        }
      })
    };
  }
};

// src/main/netease-avatar.ts
var allowedHost = (host) => ["music.126.net", "music.163.com"].some((domain) => host === domain || host.endsWith("." + domain));
async function loadNeteaseAvatar(source, fetch) {
  let url;
  try {
    url = new URL(source);
  } catch {
    return "";
  }
  if (!["http:", "https:"].includes(url.protocol) || !allowedHost(url.hostname) || url.username || url.password) return "";
  url.protocol = "https:";
  url.searchParams.set("param", "96y96");
  try {
    const response = await fetch(url.href, {
      responseType: "arraybuffer",
      timeout: 1e4,
      maxContentLength: 2 * 1024 * 1024,
      maxRedirects: 3,
      headers: { Referer: "https://music.163.com/" },
      beforeRedirect: (options) => {
        if (options.protocol !== "https:" || !allowedHost(options.hostname || "")) throw new Error("Unexpected avatar redirect");
        options.headers.Referer = "https://music.163.com/";
      }
    });
    const type = String(response.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase();
    const mime = type === "image/jpg" ? "image/jpeg" : type;
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(mime)) return "";
    if (!response.data.byteLength) return url.href;
    return "data:" + mime + ";base64," + Buffer.from(response.data).toString("base64");
  } catch {
    return url.href;
  }
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  CredentialStoreError,
  PlatformCredentialVault,
  loadNeteaseAvatar
});
