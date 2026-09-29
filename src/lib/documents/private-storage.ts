import { getCloudflareContext } from "@opennextjs/cloudflare";
import { prisma } from "@/lib/db";

type PrivateObject = { text(): Promise<string> };
type PrivateDocumentBucket = {
  put(key: string, value: Uint8Array, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string): Promise<PrivateObject | null>;
  delete(key: string): Promise<void>;
};

function assertSafeStorageKey(storageKey: string) {
  if (!storageKey || storageKey.startsWith("/") || storageKey.includes("\\") || storageKey.split("/").includes("..")) {
    throw new Error("Invalid private document storage key.");
  }
}

async function r2Bucket() {
  if (process.env.VANSCHOLAR_STORAGE_BACKEND !== "r2") return null;
  const context = await getCloudflareContext({ async: true });
  const bucket = (context.env as typeof context.env & { DOCUMENTS_BUCKET?: PrivateDocumentBucket }).DOCUMENTS_BUCKET;
  if (!bucket) throw new Error("Cloudflare R2 private document storage is not configured.");
  return bucket;
}

function usesDatabaseBlobStore() {
  return process.env.VANSCHOLAR_STORAGE_BACKEND === "database";
}

async function localPath(storageKey: string) {
  const [{ join }, { resolve }] = await Promise.all([import("node:path"), import("node:path")]);
  const root = resolve(process.cwd(), "uploads");
  const destination = resolve(join(root, storageKey));
  if (!destination.startsWith(`${root}\\`) && destination !== root) throw new Error("Invalid private document storage key.");
  return destination;
}

export async function storePrivateDocument(storageKey: string, bytes: Uint8Array, contentType: string) {
  assertSafeStorageKey(storageKey);
  const bucket = await r2Bucket();
  if (bucket) {
    await bucket.put(storageKey, bytes, { httpMetadata: { contentType } });
    return;
  }
  if (usesDatabaseBlobStore()) {
    await prisma.privateDocumentBlob.create({ data: { storageKey, data: Uint8Array.from(bytes), contentType } });
    return;
  }
  const [{ mkdir, writeFile }, { dirname }] = await Promise.all([import("node:fs/promises"), import("node:path")]);
  const destination = await localPath(storageKey);
  await mkdir(dirname(destination), { recursive: true });
  await writeFile(destination, bytes, { flag: "wx" });
}

export async function readPrivateDocumentText(storageKey: string) {
  assertSafeStorageKey(storageKey);
  const bucket = await r2Bucket();
  if (bucket) return (await bucket.get(storageKey))?.text() ?? "";
  if (usesDatabaseBlobStore()) {
    const document = await prisma.privateDocumentBlob.findUnique({ where: { storageKey }, select: { data: true } });
    return document ? new TextDecoder().decode(document.data) : "";
  }
  try {
    const { readFile } = await import("node:fs/promises");
    return new TextDecoder().decode(await readFile(await localPath(storageKey)));
  } catch {
    return "";
  }
}

export async function deletePrivateDocument(storageKey: string) {
  assertSafeStorageKey(storageKey);
  const bucket = await r2Bucket();
  if (bucket) {
    await bucket.delete(storageKey);
    return;
  }
  if (usesDatabaseBlobStore()) {
    await prisma.privateDocumentBlob.deleteMany({ where: { storageKey } });
    return;
  }
  const { unlink } = await import("node:fs/promises");
  await unlink(await localPath(storageKey)).catch(() => undefined);
}

export async function sha256Hex(input: Uint8Array | string) {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  const digest = await crypto.subtle.digest("SHA-256", bytes as unknown as BufferSource);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
