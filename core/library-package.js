import { PACKAGE_LIMITS, validateModelPackage, parseModelPackage } from "./model-package.js";
import { NATIVE_PACKAGE_LIMITS, validateNativeModelPackage, parseNativeModelPackage, canonicalPackageString } from "./native-model-package.js";

export const LIBRARY_LIMITS = Object.freeze({ bytes: NATIVE_PACKAGE_LIMITS.bytes,
  nativeBytes: NATIVE_PACKAGE_LIMITS.bytes, v1Bytes: PACKAGE_LIMITS.bytes,
  modelsPerWorkspace: PACKAGE_LIMITS.modelsPerWorkspace });
const fail = (code, message) => ({ ok: false, errors: [{ path: "", code, message }] });
const encoder = new TextEncoder();
function metadata(result) {
  if (!result.ok) return result;
  const serialized = canonicalPackageString(result.package);
  return Object.freeze({ ...result, kind: "v1", format: result.package.format,
    title: result.package.model.title, summary: result.package.guide.summary,
    serialized, bytes: encoder.encode(serialized).byteLength });
}
function format(value) {
  // Dispatch never evaluates an accessor. Validators own all remaining JSON checks.
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const property = Object.getOwnPropertyDescriptor(value, "format");
    return property && Object.hasOwn(property, "value") ? property.value : null;
  } catch { return null; }
}
export function validateLibraryPackage(value) {
  const detected = format(value);
  if (detected === "seeruntime-native-model") return validateNativeModelPackage(value);
  if (detected === "seeruntime-model") return metadata(validateModelPackage(value));
  return fail("format", "Expected a SeeRunTime v1 package or native model document");
}
export function parseLibraryPackage(text) {
  if (typeof text !== "string") return fail("type", "Package input must be JSON text");
  if (text.length > LIBRARY_LIMITS.bytes || encoder.encode(text).byteLength > LIBRARY_LIMITS.bytes)
    return fail("size", "Package exceeds 2097152 UTF-8 bytes");
  let value;
  try { value = JSON.parse(text); } catch { return fail("json", "Package is not valid JSON"); }
  const detected = format(value);
  if (detected === "seeruntime-model") return metadata(parseModelPackage(text));
  if (detected === "seeruntime-native-model") return parseNativeModelPackage(text);
  return validateLibraryPackage(value);
}
/** Export accepted documents compactly so a document at its byte limit can reimport. */
export function serializeLibraryPackage(value) {
  const result = validateLibraryPackage(value);
  if (!result.ok) {
    const error = new TypeError("Cannot serialize an invalid Library document");
    error.errors = result.errors;
    throw error;
  }
  return result.serialized;
}
