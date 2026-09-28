export const maximumUploadBytes = 5 * 1024 * 1024;
export const supportedUploadTypes = new Set(["application/pdf", "image/jpeg", "image/png"]);

export function hasValidUploadSignature(contentType: string, bytes: Uint8Array) {
  if (contentType === "application/pdf") return new TextDecoder().decode(bytes.subarray(0, 5)) === "%PDF-";
  if (contentType === "image/png") return [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte);
  if (contentType === "image/jpeg") return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  return false;
}

export function isAllowedUpload(contentType: string, sizeBytes: number, bytes: Uint8Array) {
  return supportedUploadTypes.has(contentType) && sizeBytes > 0 && sizeBytes <= maximumUploadBytes && hasValidUploadSignature(contentType, bytes);
}
