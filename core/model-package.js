import { defineModel } from "./model.js";

export const PACKAGE_LIMITS = Object.freeze({
  bytes: 131072, modelsPerWorkspace: 20, nodes: 32, links: 64, scenarios: 12, events: 120,
});
const MAX_DEPTH = 16, MAX_ERRORS = 20, MAX_VALUES = 20000;
const forbidden = new Set(["__proto__", "constructor", "prototype"]);
const idPattern = "^(?!(?:__proto__|constructor|prototype)$)[a-z][a-z0-9_-]{0,63}(?![\\s\\S])";
const textPattern = "^(?=[\\s\\S]*\\S)[^\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u007f\\u202a-\\u202e\\u2066-\\u2069]*(?![\\s\\S])";
const freeze = (value) => {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
};
const str = (maxLength, minLength = 1) => ({ type: "string", minLength, maxLength, pattern: textPattern });
// Text drawn on one line: also no tab, line or paragraph separators.
const lineText = (maxLength) => ({ type: "string", minLength: 1, maxLength,
  pattern: "^(?=[\\s\\S]*\\S)[^\\u0000-\\u001f\\u007f\\u0085\\u2028\\u2029\\u202a-\\u202e\\u2066-\\u2069]*(?![\\s\\S])" });
const id = { type: "string", pattern: idPattern, minLength: 1, maxLength: 64 };
const color = { type: "string", pattern: "^#[0-9a-fA-F]{6}(?![\\s\\S])" };
const bool = { type: "boolean" };
const num = (minimum, maximum, integer = false) => ({ type: integer ? "integer" : "number", minimum, maximum });
const arr = (items, maxItems, minItems = 0, uniqueItems = false) => ({ type: "array", items, minItems, maxItems, ...(uniqueItems ? { uniqueItems } : {}) });
const point = (length, positive = false) => arr(num(positive ? 0.25 : -100, 100), length, length);
const obj = (properties, required = Object.keys(properties)) => ({ type: "object", properties, required, additionalProperties: false });
const map = (values, maxProperties, minProperties = 0) => ({ type: "object", propertyNames: id, additionalProperties: values, minProperties, maxProperties });
const nodeState = obj({
  active: bool, occupancy: num(0, 16, true), activeSlots: arr(num(0, 15, true), 16, 0, true), executing: bool, queued: bool,
}, []);
// `reply: true` moves from `from` to `to` back along a declared `to -> from` link.
const transfer = obj({ from: id, to: id, raised: bool, reply: bool }, ["from", "to"]);
const visual = obj({ nodes: map(nodeState, 32), cursor: id, beacon: id, transfer }, ["nodes"]);
const node = obj({ id, title: str(64), primitive: { enum: ["block", "stack", "blocks", "queue", "slots", "layers", "phase"] },
  slots: num(1, 16, true), position: point(2), color, detail: lineText(80) }, ["id", "title", "primitive", "position", "color"]);
node.allOf = [{ if: { properties: { primitive: { enum: ["queue", "slots"] } } },
  then: { required: ["slots"] }, else: { not: { required: ["slots"] } } }];
const link = obj({ id, from: id, to: id, raised: bool, color, opacity: num(0, 1), label: lineText(32) }, ["id", "from", "to"]);
const group = obj({ id, title: str(64), position: point(2), size: point(2, true), labelPosition: point(3),
  nodes: arr(id, 32, 1, true), color }, ["id", "title", "position", "size", "nodes"]);
const boundary = obj({ title: str(64), position: point(2), size: point(2, true), labelPosition: point(3), hideLabelOnNarrow: bool },
  ["title", "position", "size"]);
const camera = obj({ position: point(3), target: point(3), span: num(1, 100), minHeight: num(1, 100) }, []);
const topology = obj({ nodes: arr(node, 32, 1), links: arr(link, 64), groups: arr(group, 16),
  boundaries: arr(boundary, 16), camera }, ["nodes", "links"]);
// Optional step caption: one teaching sentence and up to eight short labelled values.
const fact = obj({ label: str(32), value: str(48) });
const event = obj({ id, label: str(80), duration: num(0.1, 60), color, visual, caption: str(240), facts: arr(fact, 8) },
  ["id", "label", "duration", "color", "visual"]);
const scenario = obj({ title: str(80), events: arr(event, 120, 1) });
const model = obj({ id, title: str(80), subtitle: str(160), heading: str(80), context: str(40),
  legend: arr(obj({ title: str(64), color }), 12), topology, scenarios: map(scenario, 12, 1) }, ["id", "title", "topology"]);
const relativePath = { ...str(240), pattern: "^(?!/)(?!.*(?:^|/)\\.\\.?(?:/|$))(?!.*[\\\\:#?%\\u0000-\\u0020\\u007f])[A-Za-z0-9_.@+()/ -]+$" };
// No fetch occurs for references. Only explicit HTTPS links without credentials
// or ports are supported; URL parsing below checks the hostname as well.
const httpsUrl = { ...str(2048), pattern: "^https://[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?(?:[/?#][^\\u0000-\\u0020\\u007f\\\\]*)?(?![\\s\\S])" };
const reference = obj({ label: str(120), path: relativePath, url: httpsUrl }, ["label"]);
reference.anyOf = [{ required: ["path"] }, { required: ["url"] }];
const guide = obj({ summary: str(2000), assumptions: arr(str(1000), 32, 1),
  scenarios: map(obj({ summary: str(2000), notes: arr(str(1000), 32) }), 12),
  references: arr(reference, 32) }, ["summary", "assumptions"]);
const provenance = obj({ kind: { enum: ["manual", "documentation", "code"] }, revision: str(120), files: arr(relativePath, 64, 0, true) }, ["kind"]);

/** Structural schema is also published as /model-schema.json. Graph references,
 * aggregate event count, JSON byte/depth limits and URL semantics need this API. */
export const MODEL_PACKAGE_SCHEMA = freeze({
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://seeruntime.com/model-schema.json",
  title: "SeeRunTime model package v1",
  description: "Data only. Validate with parseModelPackage or the CLI for graph references, slot capacities, total events, safe URLs, depth and UTF-8 size. No code, HTML, ownership claims or arbitrary state.",
  ...obj({ format: { const: "seeruntime-model" }, schemaVersion: { const: 1 },
    mode: { enum: ["scenario", "architecture"] }, model, guide, provenance }),
  allOf: [{ if: { properties: { mode: { const: "scenario" } } },
    then: { properties: { model: { required: ["scenarios"] } } },
    else: { properties: { model: { not: { required: ["scenarios"] } }, guide: { not: { required: ["scenarios"] } } } } }],
});

const encoder = new TextEncoder();
const child = (path, key) => `${path}/${String(key).replace(/~/g, "~0").replace(/\//g, "~1")}`;
const failure = (path, code, message) => ({ ok: false, errors: [{ path, code, message }] });
class PackageInputError extends Error {
  constructor(path, code, message) { super(message); this.path = path; this.code = code; }
}

/** Clone plain JSON without invoking getters or retaining caller-owned objects. */
function copyJson(value) {
  const seen = new Set();
  let count = 0;
  function copy(item, path, depth) {
    const fail = (code, message) => { throw new PackageInputError(path, code, message); };
    if (depth > MAX_DEPTH) fail("depth", "Package nesting exceeds 16 levels");
    if (++count > MAX_VALUES) fail("count", "Package contains too many values");
    if (item === null || typeof item === "boolean") return item;
    if (typeof item === "string") {
      if (item.length > PACKAGE_LIMITS.bytes) fail("size", "Text exceeds the package size limit");
      return item;
    }
    if (typeof item === "number" && Number.isFinite(item)) return item;
    if (typeof item !== "object" || item === null) fail("non_json", "Only finite JSON data is supported");
    const array = Array.isArray(item), prototype = Object.getPrototypeOf(item);
    if (prototype !== (array ? Array.prototype : Object.prototype) && !(prototype === null && !array))
      fail("non_json", "Only plain JSON objects and arrays are supported");
    if (seen.has(item)) fail("non_json", "Cyclic data is not supported");
    const keys = Reflect.ownKeys(item);
    if (keys.length > (array ? 121 : 128)) fail("count", "Object or array contains too many entries");
    if (array && item.length > 120) fail("count", "Array contains too many entries");
    seen.add(item);
    const result = array ? [] : {};
    for (const key of keys) {
      if (array && key === "length") continue;
      if (typeof key !== "string" || forbidden.has(key)) fail("reserved_key", "Reserved property names are not supported");
      if (key.length > 64) fail("unknown_property", "Property name is too long");
      const descriptor = Object.getOwnPropertyDescriptor(item, key);
      if (!descriptor?.enumerable || !Object.hasOwn(descriptor, "value"))
        fail("non_json", "Accessors and hidden properties are not supported");
      if (array && (!/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= item.length))
        fail("non_json", "Arrays may contain only indexed JSON values");
      const segment = /^[A-Za-z0-9_-]+$/.test(key) ? key : "*";
      result[key] = copy(descriptor.value, child(path, segment), depth + 1);
    }
    if (array && result.length !== keys.length - 1) fail("non_json", "Sparse arrays are not supported");
    seen.delete(item);
    return result;
  }
  return copy(value, "", 0);
}

// This small evaluator supports exactly the keywords used in our owned schema.
// It is not a general JSON Schema library and never resolves remote schemas.
function checkSchema(value, schema, path, errors) {
  if (errors.length >= MAX_ERRORS) return;
  const add = (code, message, at = path) => { if (errors.length < MAX_ERRORS) errors.push({ path: at, code, message }); };
  const matches = (candidate) => { const trial = []; checkSchema(value, candidate, path, trial); return trial.length === 0; };
  if (Object.hasOwn(schema, "const") && value !== schema.const) add("format", "Value does not match the package format");
  if (schema.enum && !schema.enum.includes(value)) add("enum", "Value is not a supported option");
  const object = value !== null && typeof value === "object" && !Array.isArray(value);
  const type = schema.type;
  if (type && !(type === "object" ? object : type === "array" ? Array.isArray(value)
    : type === "integer" ? Number.isInteger(value) : type === "number" ? typeof value === "number" && Number.isFinite(value)
    : typeof value === type)) { add("type", `Expected ${type}`); return; }
  if (typeof value === "string") {
    const length = [...value].length;
    if (length < (schema.minLength ?? 0) || length > (schema.maxLength ?? Infinity)) add("length", "Text length is outside the allowed range");
    if (schema.pattern && !new RegExp(schema.pattern, "u").test(value)) add("pattern", "Text does not match the allowed format");
  }
  if (typeof value === "number" && (value < (schema.minimum ?? -Infinity) || value > (schema.maximum ?? Infinity)))
    add("range", "Number is outside the allowed range");
  if (Array.isArray(value)) {
    if (value.length < (schema.minItems ?? 0) || value.length > (schema.maxItems ?? Infinity)) add("count", "Array length is outside the allowed range");
    if (schema.uniqueItems && new Set(value.map((entry) => JSON.stringify(entry))).size !== value.length) add("duplicate", "Array entries must be unique");
    if (schema.items) value.forEach((entry, i) => checkSchema(entry, schema.items, child(path, i), errors));
  }
  if (object) {
    const keys = Object.keys(value);
    if (keys.length < (schema.minProperties ?? 0) || keys.length > (schema.maxProperties ?? Infinity)) add("count", "Object size is outside the allowed range");
    for (const key of schema.required ?? []) if (!Object.hasOwn(value, key)) add("required", "Required property is missing", child(path, key));
    for (const key of keys) {
      if (schema.propertyNames) checkSchema(key, schema.propertyNames, path, errors);
      const property = schema.properties && Object.hasOwn(schema.properties, key) ? schema.properties[key] : undefined;
      if (property) checkSchema(value[key], property, child(path, key), errors);
      else if (schema.additionalProperties === false) add("unknown_property", "Unknown properties are not supported");
      else if (typeof schema.additionalProperties === "object") checkSchema(value[key], schema.additionalProperties, child(path, key), errors);
    }
  }
  for (const rule of schema.allOf ?? []) checkSchema(value, rule, path, errors);
  if (schema.if) {
    const branch = matches(schema.if) ? schema.then : schema.else;
    if (branch) checkSchema(value, branch, path, errors);
  }
  if (schema.not && matches(schema.not)) add("mode", "Property is not allowed in this mode");
  if (schema.anyOf && !schema.anyOf.some(matches)) add("required", "A reference path or URL is required");
}

function checkReferences(envelope, errors) {
  const add = (path, code, message) => { if (errors.length < MAX_ERRORS) errors.push({ path, code, message }); };
  const topology = envelope.model.topology, nodes = new Map();
  const unique = (items, path) => {
    const ids = new Set();
    items.forEach((item, i) => {
      if (ids.has(item.id)) add(`${path}/${i}/id`, "duplicate", "IDs must be unique within this collection");
      ids.add(item.id);
    });
  };
  unique(topology.nodes, "/model/topology/nodes");
  topology.nodes.forEach((node) => nodes.set(node.id, node));
  unique(topology.links, "/model/topology/links");
  unique(topology.groups ?? [], "/model/topology/groups");
  const endpoints = (edge, path) => {
    for (const key of ["from", "to"]) if (!nodes.has(edge[key])) add(`${path}/${key}`, "reference", "Node reference does not exist");
    if (edge.from === edge.to) add(path, "reference", "A connection must join different nodes");
  };
  topology.links.forEach((edge, i) => endpoints(edge, `/model/topology/links/${i}`));
  topology.groups?.forEach((group, i) => group.nodes.forEach((id, j) => {
    if (!nodes.has(id)) add(`/model/topology/groups/${i}/nodes/${j}`, "reference", "Node reference does not exist");
  }));
  if (topology.camera?.position) {
    const target = topology.camera.target ?? [0, 0, 0];
    if (topology.camera.position.every((n, i) => n === target[i]))
      add("/model/topology/camera/position", "geometry", "Camera position must differ from its target");
  }
  const scenarios = envelope.model.scenarios ?? {};
  let total = 0;
  for (const [scenarioId, scenario] of Object.entries(scenarios)) {
    const path = `/model/scenarios/${scenarioId}/events`;
    total += scenario.events.length;
    unique(scenario.events, path);
    scenario.events.forEach((event, i) => {
      const labels = new Set();
      event.facts?.forEach((fact, j) => {
        if (labels.has(fact.label)) add(`${path}/${i}/facts/${j}/label`, "duplicate", "Fact labels must be unique within an event");
        labels.add(fact.label);
      });
      const at = `${path}/${i}/visual`, visual = event.visual;
      for (const [id, state] of Object.entries(visual.nodes)) {
        const node = nodes.get(id), statePath = `${at}/nodes/${id}`;
        if (!node) { add(statePath, "reference", "Visual node reference does not exist"); continue; }
        if (state.occupancy !== undefined && (node.primitive !== "queue" || state.occupancy > node.slots))
          add(`${statePath}/occupancy`, "capacity", "Occupancy must fit a queue's declared slots");
        if (state.activeSlots !== undefined && (node.primitive !== "slots" || state.activeSlots.some((slot) => slot >= node.slots)))
          add(`${statePath}/activeSlots`, "capacity", "Active slots must fit a slots primitive's capacity");
        if (state.executing !== undefined && node.primitive !== "stack") add(`${statePath}/executing`, "primitive", "Executing is supported only by stack nodes");
        if (state.queued !== undefined && node.primitive !== "phase") add(`${statePath}/queued`, "primitive", "Queued is supported only by phase nodes");
      }
      for (const key of ["cursor", "beacon"]) if (visual[key] && !nodes.has(visual[key]))
        add(`${at}/${key}`, "reference", "Visual node reference does not exist");
      if (visual.transfer) {
        const { from, to, reply, raised } = visual.transfer;
        endpoints(visual.transfer, `${at}/transfer`);
        if (reply) {
          if (raised !== undefined) add(`${at}/transfer/raised`, "reply", "A reply follows its link's own curve; remove raised");
          if (!topology.links.some((link) => link.from === to && link.to === from))
            add(`${at}/transfer`, "reference", "Reply requires a declared link from its target to its source (to -> from)");
        } else if (!topology.links.some((link) => link.from === from && link.to === to))
          add(`${at}/transfer`, "reference", "Transfer requires a declared link from -> to; to move back along a link, set reply: true");
      }
    });
  }
  if (total > PACKAGE_LIMITS.events) add("/model/scenarios", "count", "Package exceeds 120 total events");
  for (const id of Object.keys(envelope.guide.scenarios ?? {})) if (!Object.hasOwn(scenarios, id))
    add(`/guide/scenarios/${id}`, "reference", "Guide scenario reference does not exist");
  envelope.guide.references?.forEach((reference, i) => {
    if (!reference.url) return;
    try {
      const url = new URL(reference.url), host = url.hostname;
      if (url.protocol !== "https:" || url.username || url.password || url.port
        || !host.includes(".") || /^[0-9.]+$/.test(host) || /(?:^|\.)(?:localhost|local|internal|test|invalid)$/.test(host)
        || host.split(".").some((part) => !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(part)))
        throw new TypeError();
    } catch { add(`/guide/references/${i}/url`, "url", "Use an HTTPS public hostname without credentials or a port"); }
  });
}

/** Validate untrusted JSON values; never execute code, fetch references or mutate input. */
export function validateModelPackage(value) {
  let envelope;
  try {
    envelope = copyJson(value);
  } catch (error) {
    return error instanceof PackageInputError ? failure(error.path, error.code, error.message)
      : failure("", "non_json", "Only plain JSON data is supported");
  }
  if (encoder.encode(JSON.stringify(envelope)).byteLength > PACKAGE_LIMITS.bytes)
    return failure("", "size", "Package exceeds 131072 UTF-8 bytes");
  const errors = [];
  checkSchema(envelope, MODEL_PACKAGE_SCHEMA, "", errors);
  if (errors.length) return { ok: false, errors };
  checkReferences(envelope, errors);
  if (errors.length) return { ok: false, errors };
  const runtime = envelope.mode === "architecture" ? {
    ...envelope.model,
    scenarios: { overview: { title: "Static overview", events: [{
      id: "overview", label: "Static overview", duration: 1, color: "#b4f5cf", visual: { nodes: {} },
    }] } },
  } : envelope.model;
  try {
    return freeze({ ok: true, package: freeze(envelope), model: defineModel(runtime) });
  } catch {
    return failure("/model", "model", "Model cannot be represented by the runtime");
  }
}

/** Prefer this text boundary for imports; the original UTF-8 file must fit the limit. */
export function parseModelPackage(text) {
  if (typeof text !== "string") return failure("", "type", "Package input must be JSON text");
  if (text.length > PACKAGE_LIMITS.bytes || encoder.encode(text).byteLength > PACKAGE_LIMITS.bytes)
    return failure("", "size", "Package exceeds 131072 UTF-8 bytes");
  let value;
  try { value = JSON.parse(text); } catch { return failure("", "json", "Package is not valid JSON"); }
  return validateModelPackage(value);
}
