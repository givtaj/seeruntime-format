/** Native documents are inert JSON. This module has no renderer, model or I/O dependency. */
export const NATIVE_PACKAGE_LIMITS = Object.freeze({
  bytes: 2097152, depth: 24, values: 200000, errors: 20,
  nodes: 64, edges: 256, flows: 64, variants: 20, phases: 40, totalPhases: 8192,
  profiles: 100, snapshots: 32,
});
const forbidden = new Set(["__proto__", "constructor", "prototype"]);
const encoder = new TextEncoder();
const child = (path, key) => `${path}/${String(key).replace(/~/g, "~0").replace(/\//g, "~1")}`;
const failure = (path, code, message) => ({ ok: false, errors: [{ path, code, message }] });
const freeze = (value) => {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
};
const text = (maxLength, empty = false) => ({ type: "string", maxLength, minLength: empty ? 0 : 1,
  pattern: `^${empty ? "" : "(?=[\\s\\S]*\\S)"}[^\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u007f\\u202a-\\u202e\\u2066-\\u2069]*(?![\\s\\S])` });
const identifier = (maxLength = 80) => ({ ...text(maxLength), pattern: `^(?!(?:__proto__|constructor|prototype)$)[A-Za-z0-9_-]{1,${maxLength}}(?![\\s\\S])` });
const id = identifier(), nodeId = identifier(60);
const costId = { ...text(120), pattern: "^(?!(?:__proto__|constructor|prototype)$)[A-Za-z0-9][A-Za-z0-9_.-]{0,119}(?![\\s\\S])" };
const digest = { type: "string", pattern: "^[a-f0-9]{64}(?![\\s\\S])" };
const color = { type: "string", pattern: "^#[a-fA-F0-9]{6}(?![\\s\\S])" };
const number = (minimum, maximum, integer = false) => ({ type: integer ? "integer" : "number", minimum, maximum });
const array = (items, maxItems, minItems = 0, uniqueItems = false) => ({ type: "array", items, minItems, maxItems, ...(uniqueItems ? { uniqueItems } : {}) });
const object = (properties, required = Object.keys(properties)) => ({ type: "object", properties, required, additionalProperties: false });
const choices = (...values) => ({ enum: values });
const version = { const: 1 }, bool = { type: "boolean" };
const point = (min = -40, max = 40) => array(number(min, max), 2, 2);
const category = choices("read", "create", "change", "process", "transfer", "delivery");
const node = object({ id: nodeId, label: text(80), subtitle: text(100), description: text(2400),
  kind: choices("source", "gateway", "api", "service", "database", "broker", "worker"),
  position: point(), size: point(0.5, 20), color });
const phase = object({ id: nodeId, label: text(160), kind: choices("request", "response", "async", "result", "wait"),
  nodes: array(nodeId, 16, 1), after: array(nodeId, 4, 0, true), status: number(100, 599, true),
  durationMs: number(100, 30000, true), outcome: choices("succeeded", "failed", "duplicate"),
  milestone: choices("computed", "input-acked", "result-acked"), category,
  state: choices("failed", "retrying", "recovered"), attempt: number(1, 9, true),
}, ["id", "label", "kind", "nodes", "after"]);
const phases = array(phase, NATIVE_PACKAGE_LIMITS.phases, 2);
const scenario = object({ id: nodeId, label: text(80), description: text(2400),
  outcome: choices("failed", "rejected", "recovered"), phases });
const variant = object({ operationId: id, category, outcome: choices("succeeded", "failed", "rejected", "recovered"),
  phases, scenarios: array(scenario, 6) }, ["phases"]);
const flow = object({ id: nodeId, label: text(80), method: choices("GET", "POST", "PATCH", "DELETE"), color,
  description: text(2400), packetLabel: text(52),
  catalog: object({ domain: text(80), execution: text(120), reference: text(1200) }),
  variants: array(variant, NATIVE_PACKAGE_LIMITS.variants, 1),
}, ["id", "label", "method", "color", "description", "variants"]);
const route = array(nodeId, 16, 2);
const graph = object({ version, title: text(120), nodes: array(node, NATIVE_PACKAGE_LIMITS.nodes, 2),
  edges: array(object({ from: nodeId, to: nodeId, kind: choices("request", "data", "service", "job", "response", "result"),
    via: array(point(), 6) }, ["from", "to", "kind"]), NATIVE_PACKAGE_LIMITS.edges, 1),
  pools: array(object({ label: text(80), nodes: array(nodeId, 8, 1, true) }), 4, 1),
  routes: array(object({ lane: number(0, 3, true), nodes: route }), 64, 1),
  traces: array(object({ label: text(80), routes: array(route, 16, 1) }), 8),
  flows: array(flow, NATIVE_PACKAGE_LIMITS.flows, 1),
  presentation: object({ style: { const: "circuit-board" }, zones: array(object({ id: nodeId, label: text(80),
    position: point(-80, 80), size: point(1, 80), color }), 10, 1) }),
  comparison: object({ group: text(80), defaultFlow: nodeId, peers: array(object({ id, label: text(80) }), 3, 3),
    strength: text(1600), tradeoff: text(1600), dbAccess: text(1600), ackRule: text(1600) }),
}, ["version", "title", "nodes", "edges", "pools", "routes", "traces"]);
const operation = object({ id, mode: choices("identity", "api", "delivery", "job", "scheduled", "scan", "file", "download", "cancel", "recovery", "review-import", "scheduled-delivery", "lookup", "ai", "ai-job"),
  label: text(160), category, read: bool, input: bool, artifact: bool, status: number(100, 599, true),
}, ["id", "mode", "label", "category"]);
const catalog = object({ id, version, name: text(120), sourceModelId: id, sourceFingerprint: digest,
  families: array(object({ id: nodeId, domain: text(80), label: text(80), packetLabel: text(52), execution: text(120),
    scope: text(2400), reference: text(1200), operations: array(operation, 20, 1) }), 64, 1),
  components: array(node, NATIVE_PACKAGE_LIMITS.nodes, 1) });
const uuid = { type: "string", pattern: "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?![\\s\\S])" };
const topologyPin = object({ modelId: uuid, revisionId: uuid, digest });
const compositionRecipe = object({ version, projectId: id, candidateId: id, name: text(120),
  strategy: choices("direct", "writers", "api"),
  bindings: array(object({ role: nodeId, nodeIds: array(nodeId, 1, 1) }), 64),
  insertRoles: array(nodeId, 64, 0, true), additionalComponents: array(node, 64),
  writerAdapters: array(object({ familyId: nodeId, operationId: id, scenarioId: nodeId,
    commitPhaseId: nodeId, ackPhaseId: nodeId, computeRole: nodeId, databaseRole: nodeId,
    inputQueueRole: nodeId, resultQueueRole: nodeId, resultWriterRole: nodeId, scopeApiRole: nodeId }), 1280),
  readPaths: array(object({ familyId: nodeId, operationId: id, scenarioId: nodeId, phaseId: nodeId,
    computeRole: nodeId, databaseRole: nodeId }), 1280),
}, ["version", "projectId", "candidateId", "name", "strategy", "bindings", "insertRoles", "additionalComponents", "writerAdapters"]);
const composition = object({ version: choices(1, 2, 3), catalog, catalogPin: object({ id, digest }), topologyPin, recipe: compositionRecipe,
  topology: object({ modelId: id, name: text(120), fingerprint: digest, strategy: choices("direct", "writers", "api") }),
  bindings: array(object({ role: id, nodeIds: array(nodeId, NATIVE_PACKAGE_LIMITS.nodes, 1, true) }), 64, 1),
  addedComponentIds: array(nodeId, NATIVE_PACKAGE_LIMITS.nodes, 0, true),
  unavailableOperations: array(object({ id, reason: text(600) }), 1280) }, ["version", "catalog", "topology", "bindings", "addedComponentIds", "unavailableOperations"]);
const deploymentPlan = object({ version, title: text(160), summary: text(2400),
  zones: array(object({ id, label: text(160), ec2Nodes: number(1, 20, true) }), 3, 1),
  workloads: array(object({ id, label: text(160), description: text(2400), nodeIds: array(nodeId, 64, 1, true),
    replicasByZone: { type: "object", propertyNames: id, minProperties: 1, maxProperties: 3, additionalProperties: number(0, 20, true) } }), 12, 1),
  notes: array(text(1200), 12) });
const model = object({ id, name: text(12000), project: text(12000), host: text(12000, true),
  stage: choices("Idea", "Designing", "Prototype", "Source verified", "Review"), kind: choices("workers", "pipeline"),
  lanes: array(text(60), 4, 1), summary: text(12000, true), current: text(12000, true), proposal: text(12000, true),
  decision: text(12000, true), notes: text(12000, true), sources: array(object({ label: text(300, true), ref: text(1200) }), 30),
  graph, composition, deploymentPlan,
}, ["id", "name", "project", "host", "stage", "kind", "lanes", "summary", "current", "proposal", "decision", "notes", "sources"]);
const date = { ...text(40), pattern: "^\\d{4}-\\d{2}-\\d{2}(?:T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,3})?Z)?(?![\\s\\S])" };
const unit = choices("hour", "gb-month", "gb", "request", "unit-month");
const rate = object({ id: costId, label: text(200), service: text(120), unit, usd: number(0, 1e6), source: text(2000),
  publishedAt: date, maxQuantity: number(Number.MIN_VALUE, 1e12), instanceType: text(100),
  vcpus: number(Number.MIN_VALUE, 1e6), memoryGiB: number(Number.MIN_VALUE, 1e6),
}, ["id", "label", "service", "unit", "usd", "source"]);
const snapshot = object({ version, id: costId, region: { const: "us-east-1" }, currency: { const: "USD" },
  purchaseOption: { const: "on-demand" }, fetchedAt: date, effectiveDate: { anyOf: [date, { type: "null" }] },
  source: text(2000), rates: array(rate, 500, 1) });
const resource = object({ id: costId, label: text(240), category: choices("compute", "database", "queue", "storage", "network", "requests", "other"),
  nodeIds: array(nodeId, 64, 0, true), rateId: costId, unit, quantity: number(0, 1e12), quantityStatus: { const: "unknown" },
  quantityBasis: choices("fixed", "requests", "tenants", "contracts", "users", "concurrentUsers"),
  hoursPerMonth: number(0, 744), assumption: text(4000, true),
  capacity: object({ requestsPerSecondPerInstance: number(Number.MIN_VALUE, 1e9), concurrentUsersPerInstance: number(Number.MIN_VALUE, 1e9),
    targetUtilization: number(Number.MIN_VALUE, 1) }),
}, ["id", "label", "category", "nodeIds", "rateId", "unit", "quantity", "hoursPerMonth", "assumption"]);
const profile = object({ version, id: costId, name: text(240), modelId: id, modelFingerprint: digest, snapshotId: costId,
  region: { const: "us-east-1" }, currency: { const: "USD" },
  workload: object({ tenants: number(0, 1e12, true), contracts: number(0, 1e12, true), users: number(0, 1e12, true),
    concurrentUsers: number(0, 1e12, true), requestsPerSecond: number(0, 1e12), activeHoursPerMonth: number(0, 744) }),
  resources: array(resource, 120), excludedNodeIds: array(nodeId, 64, 0, true), notes: text(12000, true),
  billingReference: object({ kind: choices("historical-bill", "historical-scenario"), startDate: { ...date, maxLength: 10 },
    endDate: { ...date, maxLength: 10 }, source: text(2000) }),
}, ["version", "id", "name", "modelId", "modelFingerprint", "snapshotId", "region", "currency", "workload", "resources", "excludedNodeIds", "notes"]);

/** Structure plus relational checks below comprise the native contract. */
export const NATIVE_MODEL_PACKAGE_SCHEMA = freeze({
  $schema: "https://json-schema.org/draft/2020-12/schema",
  title: "SeeRunTime native model document v1",
  ...object({ format: { const: "seeruntime-native-model" }, schemaVersion: version, model, projectId: id,
    provenance: object({ kind: choices("manual", "documentation", "code"), revision: text(120), files: array(text(1200), 64, 0, true) }, ["kind"]),
    source: object({ format: { const: "architecture-studio" }, schemaVersion: version, namespace: id,
      modelId: id, modelDigest: digest, converterVersion: text(80) }),
    dependencies: array(object({ kind: choices("model", "catalog", "topology", "rate-snapshot"), id: costId, digest }), 256),
    costs: object({ version, profiles: array(profile, NATIVE_PACKAGE_LIMITS.profiles), snapshots: array(snapshot, NATIVE_PACKAGE_LIMITS.snapshots) }),
  }, ["format", "schemaVersion", "model", "provenance"]),
});

class InputError extends Error {
  constructor(path, code, message) { super(message); this.path = path; this.code = code; }
}
function copyJson(value) {
  const ancestors = new Set();
  let values = 0, characters = 0;
  function copy(item, path, depth) {
    const fail = (code, message) => { throw new InputError(path, code, message); };
    if (depth > NATIVE_PACKAGE_LIMITS.depth) fail("depth", "Package exceeds 24 nesting levels");
    if (++values > NATIVE_PACKAGE_LIMITS.values) fail("count", "Package exceeds 200000 values");
    if (item === null || typeof item === "boolean") return item;
    if (typeof item === "string") {
      characters += item.length;
      if (characters > NATIVE_PACKAGE_LIMITS.bytes) fail("size", "Package exceeds 2097152 UTF-8 bytes");
      return item;
    }
    if (typeof item === "number" && Number.isFinite(item)) return item;
    if (typeof item !== "object" || item === null) fail("non_json", "Only finite JSON data is supported");
    const isArray = Array.isArray(item), prototype = Object.getPrototypeOf(item);
    if (prototype !== (isArray ? Array.prototype : Object.prototype) && !(prototype === null && !isArray))
      fail("non_json", "Only plain JSON objects and arrays are supported");
    if (ancestors.has(item)) fail("non_json", "Cyclic data is not supported");
    const keys = Reflect.ownKeys(item);
    if (keys.length > (isArray ? 1281 : 128)) fail("count", "Object or array contains too many entries");
    if (isArray && item.length > 1280) fail("count", "Array contains too many entries");
    const result = isArray ? [] : {};
    ancestors.add(item);
    for (const key of keys) {
      if (isArray && key === "length") continue;
      if (typeof key !== "string" || forbidden.has(key)) fail("non_json", "Unsupported JSON property");
      if (key.length > 120) fail("length", "Property name is too long");
      const descriptor = Object.getOwnPropertyDescriptor(item, key);
      if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable)
        throw new InputError(child(path, key), "non_json", "Accessors and hidden properties are not supported");
      if (isArray && (!/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= item.length))
        fail("non_json", "Only indexed array items are supported");
      result[key] = copy(descriptor.value, child(path, key), depth + 1);
    }
    if (isArray && (keys.length !== item.length + 1 || result.length !== item.length)) fail("non_json", "Sparse arrays are not supported");
    ancestors.delete(item);
    return result;
  }
  return copy(value, "", 0);
}

function check(value, schema, path, errors) {
  if (errors.length >= NATIVE_PACKAGE_LIMITS.errors) return;
  const add = (code, message) => { if (errors.length < NATIVE_PACKAGE_LIMITS.errors) errors.push({ path, code, message }); };
  if (Object.hasOwn(schema, "const") && value !== schema.const) return add("format", "Unsupported format or version");
  if (schema.enum && !schema.enum.includes(value)) return add("enum", "Unsupported value");
  if (schema.anyOf) {
    if (!schema.anyOf.some((s) => { const e = []; check(value, s, path, e); return e.length === 0; })) add("type", "Unsupported value type");
    return;
  }
  const type = schema.type;
  if (!type) return;
  const valid = type === "null" ? value === null : type === "array" ? Array.isArray(value)
    : type === "object" ? value !== null && typeof value === "object" && !Array.isArray(value)
    : type === "integer" ? Number.isSafeInteger(value) : typeof value === type;
  if (!valid) return add("type", `Expected ${type}`);
  if (type === "string") {
    if (value.length < (schema.minLength ?? 0) || value.length > (schema.maxLength ?? Infinity)) add("length", "Text length is outside the supported range");
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) add("pattern", "Text contains unsupported characters");
  } else if (type === "number" || type === "integer") {
    if (value < schema.minimum || value > schema.maximum) add("range", "Number is outside the supported range");
  } else if (type === "array") {
    if (value.length < schema.minItems || value.length > schema.maxItems) add("count", "Array length is outside the supported range");
    if (schema.uniqueItems && new Set(value.map((v) => JSON.stringify(v))).size !== value.length) add("duplicate", "Values must be unique");
    value.forEach((v, i) => check(v, schema.items, child(path, i), errors));
  } else if (type === "object") {
    const keys = Object.keys(value);
    if (keys.length < (schema.minProperties ?? 0) || keys.length > (schema.maxProperties ?? Infinity)) add("count", "Object size is outside the supported range");
    for (const key of schema.required ?? []) if (!Object.hasOwn(value, key)) {
      if (errors.length < NATIVE_PACKAGE_LIMITS.errors) errors.push({ path: child(path, key), code: "required", message: "Required field is missing" });
    }
    for (const key of keys) {
      if (schema.propertyNames) check(key, schema.propertyNames, child(path, key), errors);
      if (schema.properties && Object.hasOwn(schema.properties, key)) check(value[key], schema.properties[key], child(path, key), errors);
      else if (schema.additionalProperties && typeof schema.additionalProperties === "object") check(value[key], schema.additionalProperties, child(path, key), errors);
      else if (errors.length < NATIVE_PACKAGE_LIMITS.errors) errors.push({ path: child(path, key), code: "unknown_property", message: "Unsupported field; remove it explicitly or use a supported format" });
    }
  }
}

function requestFlowReferences(flows, nodes, edges, basePath, errors) {
  const add = (path, code, message) => { if (errors.length < NATIVE_PACKAGE_LIMITS.errors) errors.push({ path, code, message }); };
  const unique = (items, path) => {
    const seen = new Set();
    items.forEach((item, i) => { if (seen.has(item.id)) add(`${path}/${i}/id`, "duplicate", "Identifier must be unique"); seen.add(item.id); });
  };
  const nodeRefs = (ids, path) => ids.forEach((id, i) => { if (!nodes.has(id)) add(`${path}/${i}`, "reference", "Component role does not exist"); });
  const pathRefs = (ids, path) => {
    nodeRefs(ids, path);
    for (let i = 1; i < ids.length; i++) {
      if (ids[i - 1] === ids[i]) add(`${path}/${i}`, "reference", "Adjacent path roles must differ");
      else if (edges && !edges.has(`${ids[i - 1]}:${ids[i]}`)) add(`${path}/${i}`, "reference", "Path requires a declared directed edge");
    }
  };
    let totalPhases = 0;
    function phaseRefs(list, path) {
      totalPhases += list.length;
      unique(list, path);
      const previous = new Set();
      list.forEach((p, i) => {
        const at = `${path}/${i}`;
        if (p.kind === "wait") {
          nodeRefs(p.nodes, `${at}/nodes`);
          if (p.nodes.length !== 1 || p.durationMs === undefined) add(at, "mode", "Wait phases require one node and a duration");
        } else {
          pathRefs(p.nodes, `${at}/nodes`);
          if (p.nodes.length < 2 || p.durationMs !== undefined) add(at, "mode", "Moving phases require a path and have no wait duration");
        }
        p.after.forEach((id, j) => { if (!previous.has(id)) add(`${at}/after/${j}`, "reference", "Dependency must reference an earlier phase"); });
        if (p.kind === "response") {
          if (p.status === undefined || nodes.get(p.nodes.at(-1))?.kind !== "source") add(at, "mode", "Responses require a status and end at a source");
        } else if (p.status !== undefined) add(`${at}/status`, "mode", "Only responses have HTTP status");
        if (p.outcome !== undefined && !((p.kind === "result" && ["succeeded", "failed"].includes(p.outcome)) || (p.kind === "async" && p.outcome === "duplicate")))
          add(`${at}/outcome`, "mode", "Outcome does not match the phase kind");
        if (!p.after.length && (p.kind !== "request" || nodes.get(p.nodes[0])?.kind !== "source")) add(at, "mode", "Root phase must request from a source");
        previous.add(p.id);
      });
      if (list.filter((p) => !p.after.length).length !== 1 || !list.some((p) => p.kind === "response")) add(path, "mode", "A phase list needs one request root and a response");
    }
    unique(flows, basePath);
    flows.forEach((f, i) => {
      const path = `${basePath}/${i}`;
      if (f.id === "mixed") add(`${path}/id`, "reserved", "Flow identifier is reserved");
      f.variants.forEach((v, j) => {
        const at = `${path}/variants/${j}`;
        phaseRefs(v.phases, `${at}/phases`);
        unique(v.scenarios ?? [], `${at}/scenarios`);
        v.scenarios?.forEach((s, k) => {
          if (["success", "mixed-outcomes"].includes(s.id)) add(`${at}/scenarios/${k}/id`, "reserved", "Scenario identifier is reserved");
          phaseRefs(s.phases, `${at}/scenarios/${k}/phases`);
        });
      });
    });
    if (totalPhases > NATIVE_PACKAGE_LIMITS.totalPhases) add(basePath, "count", "Package exceeds 8192 total phases");
}

function references(envelope, errors) {
  const add = (path, code, message) => { if (errors.length < NATIVE_PACKAGE_LIMITS.errors) errors.push({ path, code, message }); };
  const unique = (items, path, key = "id") => {
    const ids = new Set();
    items.forEach((item, i) => {
      if (ids.has(item[key])) add(child(child(path, i), key), "duplicate", "Identifier must be unique");
      ids.add(item[key]);
    });
  };
  const m = envelope.model, g = m.graph;
  if (envelope.source && envelope.source.modelId !== m.id) add("/source/modelId", "reference", "Source identity must match the preserved model identity");
  const dependencies = new Set();
  envelope.dependencies?.forEach((pin, i) => {
    const key = `${pin.kind}:${pin.id}`;
    if (dependencies.has(key)) add(`/dependencies/${i}`, "duplicate", "Dependency identity must be unique");
    dependencies.add(key);
  });
  const nodes = new Map((g?.nodes ?? []).map((n) => [n.id, n]));
  const nodeRefs = (ids, path) => ids.forEach((id, i) => {
    if (!nodes.has(id)) add(child(path, i), "reference", "Node reference does not exist");
  });
  if (g) {
    if (m.kind !== "workers") add("/model/kind", "mode", "Graphs require worker-pool semantics");
    unique(g.nodes, "/model/graph/nodes");
    const edges = new Set();
    g.edges.forEach((edge, i) => {
      const path = `/model/graph/edges/${i}`, key = `${edge.from}:${edge.to}`;
      for (const field of ["from", "to"]) if (!nodes.has(edge[field])) add(`${path}/${field}`, "reference", "Node reference does not exist");
      if (edge.from === edge.to) add(path, "reference", "An edge must join different nodes");
      if (edges.has(key)) add(path, "duplicate", "Directed edges must be unique");
      edges.add(key);
    });
    const pathRefs = (ids, path) => {
      nodeRefs(ids, path);
      for (let i = 1; i < ids.length; i++) if (!edges.has(`${ids[i - 1]}:${ids[i]}`)) add(child(path, i), "reference", "Path requires a declared directed edge");
    };
    if (g.pools.length !== m.lanes.length) add("/model/graph/pools", "count", "Each lane requires one pool");
    const assigned = new Set();
    g.pools.forEach((pool, i) => pool.nodes.forEach((id, j) => {
      const path = `/model/graph/pools/${i}/nodes/${j}`;
      if (nodes.get(id)?.kind !== "worker") add(path, "reference", "Pools contain worker nodes only");
      if (assigned.has(id)) add(path, "duplicate", "A worker belongs to one pool");
      assigned.add(id);
    }));
    g.routes.forEach((r, i) => {
      pathRefs(r.nodes, `/model/graph/routes/${i}/nodes`);
      if (!g.pools[r.lane]?.nodes.includes(r.nodes.at(-1))) add(`/model/graph/routes/${i}`, "reference", "Route must end in its lane's pool");
    });
    m.lanes.forEach((_, i) => { if (!g.routes.some((r) => r.lane === i)) add("/model/graph/routes", "reference", "Each lane requires a route"); });
    g.traces.forEach((t, i) => t.routes.forEach((r, j) => pathRefs(r, `/model/graph/traces/${i}/routes/${j}`)));
    if (g.presentation) {
      unique(g.presentation.zones, "/model/graph/presentation/zones");
      g.presentation.zones.forEach((z, i) => {
        if (z.position.some((n, j) => Math.abs(n) + z.size[j] / 2 > 80)) add(`/model/graph/presentation/zones/${i}`, "geometry", "Zone footprint exceeds supported bounds");
      });
    }
    requestFlowReferences(g.flows ?? [], nodes, edges, "/model/graph/flows", errors);
    if (g.comparison) {
      unique(g.comparison.peers, "/model/graph/comparison/peers");
      if (!g.flows?.some((f) => f.id === g.comparison.defaultFlow)) add("/model/graph/comparison/defaultFlow", "reference", "Default flow does not exist");
    }
  }
  const c = m.composition;
  if (c) {
    if (c.version >= 2 && (!c.catalogPin || c.catalogPin.id !== c.catalog.id))
      add("/model/composition/catalogPin", "catalog_pin_required", "A reusable composition requires its exact catalog generation pin");
    if (c.version === 1 && c.catalogPin)
      add("/model/composition/catalogPin", "version", "Catalog generation pins require composition version 2 or later");
    if (c.version === 3) {
      if (!c.topologyPin || !c.recipe) add("/model/composition", "composition_inputs_required", "A generated composition requires its exact topology pin and recipe");
      if (c.recipe) {
        const recipeCheck = validateCompositionRecipe(c.recipe);
        if (!recipeCheck.ok) for (const e of recipeCheck.errors) add(`/model/composition/recipe${e.path}`, e.code, e.message);
        if (c.recipe.candidateId !== m.id || c.recipe.projectId !== m.project || c.recipe.projectId !== envelope.projectId || c.recipe.name !== m.name || c.recipe.strategy !== c.topology.strategy)
          add("/model/composition/recipe", "composition_identity", "Composition identity and strategy must match the recipe");
        if (c.recipe.candidateId === c.catalog.sourceModelId || c.recipe.candidateId === c.topology.modelId)
          add("/model/composition/recipe/candidateId", "source_identity", "A candidate must preserve source model identities");
      }
    } else if (c.topologyPin || c.recipe) add("/model/composition", "version", "Topology pins and recipes require composition version 3");
    if (!g?.flows) add("/model/composition", "mode", "Composition requires graph flows");
    unique(c.catalog.families, "/model/composition/catalog/families");
    unique(c.catalog.components, "/model/composition/catalog/components");
    unique(c.bindings, "/model/composition/bindings", "role");
    const bound = new Set(), operations = new Map(), covered = new Set();
    c.bindings.forEach((b, i) => { nodeRefs(b.nodeIds, `/model/composition/bindings/${i}/nodeIds`); b.nodeIds.forEach((id) => bound.add(id)); });
    c.catalog.families.forEach((f, i) => {
      if (f.id === "mixed") add(`/model/composition/catalog/families/${i}/id`, "reserved", "Family identifier is reserved");
      f.operations.forEach((o, j) => {
        if (operations.has(o.id)) add(`/model/composition/catalog/families/${i}/operations/${j}/id`, "duplicate", "Operation identity must be unique across families");
        operations.set(o.id, { family: f.id, category: o.category });
      });
    });
    c.addedComponentIds.forEach((id, i) => {
      const role = c.version === 3 ? c.recipe?.bindings.find((b) => b.nodeIds[0] === id)?.role : id;
      const templates = [...c.catalog.components, ...(c.recipe?.additionalComponents ?? [])];
      if (!nodes.has(id) || !templates.some((n) => n.id === role)
        || c.version === 3 && !c.recipe?.insertRoles.includes(role)) add(`/model/composition/addedComponentIds/${i}`, "reference", "Added component requires an explicitly selected template and graph node");
    });
    c.unavailableOperations.forEach((o, i) => {
      if (!operations.has(o.id) || covered.has(o.id)) add(`/model/composition/unavailableOperations/${i}/id`, "reference", "Operation must exist and be accounted for once");
      covered.add(o.id);
    });
    g?.flows?.forEach((f, i) => f.variants.forEach((v, j) => {
      const op = operations.get(v.operationId), path = `/model/graph/flows/${i}/variants/${j}`;
      if (!op || op.family !== f.id || op.category !== v.category || covered.has(v.operationId)) add(`${path}/operationId`, "reference", "Compiled operation must match its catalog family and category exactly once");
      covered.add(v.operationId);
      for (const list of [v.phases, ...(v.scenarios ?? []).map((s) => s.phases)]) if (list.some((p) => p.nodes.some((id) => !bound.has(id))))
        add(path, "reference", "Every compiled path node requires a binding");
    }));
    if ([...operations.keys()].some((id) => !covered.has(id))) add("/model/composition", "reference", "Every catalog operation must be compiled or explicitly unavailable");
  }
  const plan = m.deploymentPlan;
  if (plan) {
    if (!g) add("/model/deploymentPlan", "mode", "Deployment plans require a graph");
    unique(plan.zones, "/model/deploymentPlan/zones");
    unique(plan.workloads, "/model/deploymentPlan/workloads");
    const zones = new Set(plan.zones.map((z) => z.id)), mapped = new Set();
    plan.workloads.forEach((w, i) => {
      const path = `/model/deploymentPlan/workloads/${i}`;
      nodeRefs(w.nodeIds, `${path}/nodeIds`);
      w.nodeIds.forEach((id) => { if (mapped.has(id)) add(`${path}/nodeIds`, "duplicate", "A node belongs to one deployment workload"); mapped.add(id); });
      const keys = Object.keys(w.replicasByZone);
      if (keys.length !== zones.size || keys.some((id) => !zones.has(id)) || !Object.values(w.replicasByZone).some((n) => n > 0))
        add(`${path}/replicasByZone`, "reference", "Replicas must cover every zone and include a positive count");
    });
  }
  if (envelope.costs) {
    const { profiles, snapshots } = envelope.costs;
    unique(profiles, "/costs/profiles");
    unique(snapshots, "/costs/snapshots");
    const dateCheck = (value, path) => {
      if (value !== null && (!Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value.slice(0, 10))) add(path, "date", "Date must be a real calendar date");
    };
    snapshots.forEach((s, i) => {
      const path = `/costs/snapshots/${i}`;
      dateCheck(s.fetchedAt, `${path}/fetchedAt`); dateCheck(s.effectiveDate, `${path}/effectiveDate`);
      unique(s.rates, `${path}/rates`);
      s.rates.forEach((r, j) => { if (r.publishedAt) dateCheck(r.publishedAt, `${path}/rates/${j}/publishedAt`); });
    });
    profiles.forEach((p, i) => {
      const path = `/costs/profiles/${i}`, deployed = new Set(), associated = new Set();
      if (p.modelId !== m.id) add(`${path}/modelId`, "reference", "Cost profile must belong to this model");
      if (!snapshots.some((s) => s.id === p.snapshotId)) add(`${path}/snapshotId`, "reference", "Cost profile requires its price snapshot");
      unique(p.resources, `${path}/resources`);
      nodeRefs(p.excludedNodeIds, `${path}/excludedNodeIds`);
      if (p.billingReference) {
        const b = p.billingReference;
        dateCheck(b.startDate, `${path}/billingReference/startDate`); dateCheck(b.endDate, `${path}/billingReference/endDate`);
        if (b.endDate < b.startDate || (Date.parse(b.endDate) - Date.parse(b.startDate)) / 86400000 >= 366)
          add(`${path}/billingReference`, "range", "Billing period must be ordered and at most 366 days inclusive");
      }
      p.resources.forEach((r, j) => {
        const at = `${path}/resources/${j}`;
        nodeRefs(r.nodeIds, `${at}/nodeIds`);
        r.nodeIds.forEach((id) => associated.add(id));
        if (["compute", "database", "queue"].includes(r.category)) {
          if ((r.quantityBasis ?? "fixed") !== "fixed" || r.unit !== "hour" || !Number.isSafeInteger(r.quantity)) add(at, "mode", "Deployed resources require fixed whole replicas and hourly units");
          r.nodeIds.forEach((id) => { if (deployed.has(id)) add(`${at}/nodeIds`, "duplicate", "Node is assigned to multiple compute deployments"); deployed.add(id); });
        }
        if (r.capacity && r.category !== "compute") add(`${at}/capacity`, "mode", "Capacity applies only to compute resources");
      });
      if (p.excludedNodeIds.some((id) => associated.has(id))) add(`${path}/excludedNodeIds`, "reference", "An associated node cannot also be excluded");
    });
  }
}

/** Canonical object keys; array order, numbers and text are preserved. Call after validation. */
export function canonicalPackageString(value) {
  const sort = (item) => {
    if (Array.isArray(item)) return item.map(sort);
    if (item && typeof item === "object") return Object.fromEntries(Object.keys(item).sort().map((key) => [key, sort(item[key])]));
    return item;
  };
  return JSON.stringify(sort(value));
}

/** A declarative recipe is inert JSON; source-specific bindings never become compiler defaults. */
export function validateCompositionRecipe(value) {
  let recipe;
  try { recipe = copyJson(value); }
  catch (e) { return e instanceof InputError ? failure(e.path, e.code, e.message) : failure("", "non_json", "Only plain JSON data is supported"); }
  const serialized = canonicalPackageString(recipe), bytes = encoder.encode(serialized).byteLength;
  if (bytes > NATIVE_PACKAGE_LIMITS.bytes) return failure("", "size", "Recipe exceeds 2097152 UTF-8 bytes");
  const errors = [];
  check(recipe, compositionRecipe, "", errors);
  if (errors.length) return { ok: false, errors };
  const roles = new Set(), nodes = new Set(), templates = new Set(), adapters = new Set(), reads = new Set();
  const add = (path, code, message) => { if (errors.length < NATIVE_PACKAGE_LIMITS.errors) errors.push({ path, code, message }); };
  recipe.bindings.forEach((b, i) => {
    if (roles.has(b.role)) add(`/bindings/${i}/role`, "duplicate", "Each role has one explicit binding");
    if (nodes.has(b.nodeIds[0])) add(`/bindings/${i}/nodeIds`, "alias", "Distinct roles require distinct components");
    roles.add(b.role); nodes.add(b.nodeIds[0]);
  });
  recipe.additionalComponents.forEach((n, i) => {
    if (templates.has(n.id)) add(`/additionalComponents/${i}/id`, "duplicate", "Additional component templates require unique roles");
    templates.add(n.id);
  });
  recipe.insertRoles.forEach((role, i) => { if (!roles.has(role)) add(`/insertRoles/${i}`, "reference", "Inserted roles require explicit bindings"); });
  recipe.writerAdapters.forEach((a, i) => {
    const key = [a.familyId, a.operationId, a.scenarioId, a.commitPhaseId].join(":");
    if (adapters.has(key)) add(`/writerAdapters/${i}`, "duplicate", "A commit boundary may be adapted only once");
    adapters.add(key);
  });
  (recipe.readPaths ?? []).forEach((p, i) => {
    const key = [p.familyId, p.operationId, p.scenarioId, p.phaseId, p.computeRole, p.databaseRole].join(":");
    if (reads.has(key)) add(`/readPaths/${i}`, "duplicate", "A read path may be declared only once");
    reads.add(key);
  });
  if (recipe.strategy === "direct" && recipe.writerAdapters.length) add("/writerAdapters", "strategy", "Direct composition does not use writer adapters");
  if (recipe.strategy === "direct" && recipe.readPaths?.length) add("/readPaths", "strategy", "Direct composition does not use writer read declarations");
  return errors.length ? { ok: false, errors } : freeze({ ok: true, value: recipe, serialized, bytes });
}

export function validateNativeModelPackage(value) {
  let envelope;
  try { envelope = copyJson(value); }
  catch (e) { return e instanceof InputError ? failure(e.path, e.code, e.message) : failure("", "non_json", "Only plain JSON data is supported"); }
  const serialized = canonicalPackageString(envelope), bytes = encoder.encode(serialized).byteLength;
  if (bytes > NATIVE_PACKAGE_LIMITS.bytes) return failure("", "size", "Package exceeds 2097152 UTF-8 bytes");
  const errors = [];
  check(envelope, NATIVE_MODEL_PACKAGE_SCHEMA, "", errors);
  if (errors.length) return { ok: false, errors };
  references(envelope, errors);
  if (errors.length) return { ok: false, errors };
  return freeze({ ok: true, package: envelope, kind: "native", format: envelope.format,
    title: envelope.model.name, summary: envelope.model.summary, serialized, bytes });
}

export function parseNativeModelPackage(text) {
  if (typeof text !== "string") return failure("", "type", "Package input must be JSON text");
  if (text.length > NATIVE_PACKAGE_LIMITS.bytes || encoder.encode(text).byteLength > NATIVE_PACKAGE_LIMITS.bytes)
    return failure("", "size", "Package exceeds 2097152 UTF-8 bytes");
  let value;
  try { value = JSON.parse(text); } catch { return failure("", "json", "Package is not valid JSON"); }
  return validateNativeModelPackage(value);
}


/** Independent imported records share this exact schema, never a permissive source validator.
 * Cross-record associations are checked again in the complete native model envelope. */
export function validateNativeLibraryComponent(kind, value) {
  const schemas = { catalog, "cost-profile": profile, "rate-snapshot": snapshot, topology: model };
  if (!Object.hasOwn(schemas, kind)) return failure("", "kind", "Unsupported native component kind");
  if (kind === "topology") {
    const result = validateNativeModelPackage({ format: "seeruntime-native-model", schemaVersion: 1,
      model: value, provenance: { kind: "manual" } });
    return result.ok ? freeze({ ok: true, value: result.package.model,
      serialized: canonicalPackageString(result.package.model), bytes: encoder.encode(canonicalPackageString(result.package.model)).byteLength }) : result;
  }
  let component;
  try { component = copyJson(value); }
  catch (e) { return e instanceof InputError ? failure(e.path, e.code, e.message) : failure("", "non_json", "Only plain JSON data is supported"); }
  const serialized = canonicalPackageString(component), bytes = encoder.encode(serialized).byteLength;
  if (bytes > NATIVE_PACKAGE_LIMITS.bytes) return failure("", "size", "Component exceeds 2097152 UTF-8 bytes");
  const errors = [];
  check(component, schemas[kind], "", errors);
  if (errors.length) return { ok: false, errors };
  const add = (path, code, message) => { if (errors.length < NATIVE_PACKAGE_LIMITS.errors) errors.push({ path, code, message }); };
  const unique = (values, path) => {
    const seen = new Set();
    values.forEach((item, index) => { if (seen.has(item.id)) add(`${path}/${index}/id`, "duplicate", "Identifier must be unique"); seen.add(item.id); });
  };
  const dateCheck = (value, path) => {
    if (value !== null && (!Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value.slice(0, 10)))
      add(path, "date", "Date must be a real calendar date");
  };
  if (kind === "catalog") {
    unique(component.families, "/families"); unique(component.components, "/components");
    const operations = new Set();
    component.families.forEach((family, i) => {
      if (family.id === "mixed") add(`/families/${i}/id`, "reserved", "Family identifier is reserved");
      family.operations.forEach((operation, j) => {
        if (operations.has(operation.id)) add(`/families/${i}/operations/${j}/id`, "duplicate", "Operation identity must be unique across families");
        operations.add(operation.id);
      });
    });
  } else if (kind === "rate-snapshot") {
    dateCheck(component.fetchedAt, "/fetchedAt"); dateCheck(component.effectiveDate, "/effectiveDate");
    unique(component.rates, "/rates");
    component.rates.forEach((rate, i) => { if (rate.publishedAt) dateCheck(rate.publishedAt, `/rates/${i}/publishedAt`); });
  } else {
    unique(component.resources, "/resources");
    const deployed = new Set(), associated = new Set();
    component.resources.forEach((resource, i) => {
      resource.nodeIds.forEach((id) => associated.add(id));
      if (["compute", "database", "queue"].includes(resource.category)) {
        if ((resource.quantityBasis ?? "fixed") !== "fixed" || resource.unit !== "hour" || !Number.isSafeInteger(resource.quantity))
          add(`/resources/${i}`, "mode", "Deployed resources require fixed whole replicas and hourly units");
        resource.nodeIds.forEach((id) => { if (deployed.has(id)) add(`/resources/${i}/nodeIds`, "duplicate", "Node is assigned to multiple compute deployments"); deployed.add(id); });
      }
      if (resource.capacity && resource.category !== "compute") add(`/resources/${i}/capacity`, "mode", "Capacity applies only to compute resources");
    });
    if (component.excludedNodeIds.some((id) => associated.has(id))) add("/excludedNodeIds", "reference", "An associated node cannot also be excluded");
    if (component.billingReference) {
      const billing = component.billingReference;
      dateCheck(billing.startDate, "/billingReference/startDate"); dateCheck(billing.endDate, "/billingReference/endDate");
      if (billing.endDate < billing.startDate || (Date.parse(billing.endDate) - Date.parse(billing.startDate)) / 86400000 >= 366)
        add("/billingReference", "range", "Billing period must be ordered and at most 366 days inclusive");
    }
  }
  return errors.length ? { ok: false, errors } : freeze({ ok: true, value: component, serialized, bytes });
}


/** Complete reusable authored role paths, independent of any saved topology.
 * Structural schema and relational checks both apply. Hash every alternative.
 */
export const REQUEST_CATALOG_PACKAGE_SCHEMA = freeze(object({
  format: { const: "seeruntime-request-catalog" }, schemaVersion: version,
  catalog, flows: array(flow, NATIVE_PACKAGE_LIMITS.flows, 1),
}));
export function validateRequestCatalogPackage(value) {
  let envelope;
  try { envelope = copyJson(value); }
  catch (e) { return e instanceof InputError ? failure(e.path, e.code, e.message) : failure("", "non_json", "Only plain JSON data is supported"); }
  const serialized = canonicalPackageString(envelope), bytes = encoder.encode(serialized).byteLength;
  if (bytes > NATIVE_PACKAGE_LIMITS.bytes) return failure("", "size", "Catalog exceeds 2097152 UTF-8 bytes");
  const errors = [];
  check(envelope, REQUEST_CATALOG_PACKAGE_SCHEMA, "", errors);
  if (errors.length) return { ok: false, errors };
  const checked = validateNativeLibraryComponent("catalog", envelope.catalog);
  if (!checked.ok) return { ok: false, errors: checked.errors.map(e => ({ ...e, path: "/catalog" + e.path })) };
  requestFlowReferences(envelope.flows, new Map(envelope.catalog.components.map(n => [n.id, n])), null, "/flows", errors);
  const operations = new Map(envelope.catalog.families.flatMap(f => f.operations.map(o => [o.id, { family: f.id, category: o.category }])));
  const covered = new Set();
  const add = (path, code, message) => { if (errors.length < NATIVE_PACKAGE_LIMITS.errors) errors.push({ path, code, message }); };
  for (const [i, f] of envelope.flows.entries()) {
    if (!envelope.catalog.families.some(family => family.id === f.id)) add(`/flows/${i}/id`, "reference", "Flow family is absent from the catalog");
    for (const [j, v] of f.variants.entries()) {
      const op = operations.get(v.operationId);
      if (!op || op.family !== f.id || op.category !== v.category || covered.has(v.operationId))
        add(`/flows/${i}/variants/${j}/operationId`, "reference", "Every operation requires exactly one matching authored variant");
      covered.add(v.operationId);
    }
  }
  if ([...operations.keys()].some(id => !covered.has(id))) add("/flows", "reference", "Required catalog operations have no authored paths");
  return errors.length ? { ok: false, errors } : freeze({ ok: true, package: envelope, serialized, bytes });
}
