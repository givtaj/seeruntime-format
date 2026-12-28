import { validateStepCaption } from "./step-caption.js";

/**
 * A model is data, not a renderer plugin. Units: positions in world units,
 * durations in teaching seconds. Omitted visual state means the idle state.
 * @typedef {{id:string,label:string,duration:number,color:string,visual?:object,caption?:string,facts?:{label:string,value:string|number|boolean}[]}} ModelEvent
 * @typedef {{id:string,title:string,topology:object,scenarios:Object<string,{title:string,events:ModelEvent[]}>}} RuntimeModel
 */
const finite = (value) => typeof value === "number" && Number.isFinite(value);
const point = (value, length) =>
  Array.isArray(value) && value.length === length && value.every(finite);
const demand = (condition, message) => {
  if (!condition) throw new TypeError(message);
};
// Freeze in place, including children of already-frozen containers. Shared
// children are visited once; cycles cannot represent JSON model data.
const freeze = (value, active = new WeakSet(), complete = new WeakSet()) => {
  if (!value || typeof value !== "object" || complete.has(value)) return value;
  demand(!active.has(value), "Model must not contain cyclic references");
  active.add(value);
  for (const child of Object.values(value)) freeze(child, active, complete);
  active.delete(value);
  Object.freeze(value);
  complete.add(value);
  return value;
};

/** Validate once at the boundary. Returns immutable, JSON-serializable data. */
export function defineModel(model) {
  demand(
    model && typeof model.id === "string" && model.id,
    "Model needs an id",
  );
  demand(typeof model.title === "string" && model.title, "Model needs a title");
  const topology = model.topology;
  demand(
    topology && Array.isArray(topology.nodes) && topology.nodes.length,
    "Model needs nodes",
  );
  const ids = new Set();
  for (const node of topology.nodes) {
    demand(
      typeof node.id === "string" && node.id && !ids.has(node.id),
      "Duplicate or missing node id",
    );
    ids.add(node.id);
    demand(point(node.position, 2), `Invalid position: ${node.id}`);
    demand(typeof node.primitive === "string", `Missing primitive: ${node.id}`);
    demand(
      typeof node.title === "string" && typeof node.color === "string",
      `Invalid node label/color: ${node.id}`,
    );
    if (node.slots !== undefined)
      demand(
        Number.isInteger(node.slots) && node.slots > 0,
        `Invalid slots: ${node.id}`,
      );
    if (["queue", "slots"].includes(node.primitive))
      demand(
        Number.isInteger(node.slots) && node.slots > 0,
        `Explicit slot capacity required: ${node.id}`,
      );
  }
  const edgeIds = new Set();
  for (const link of topology.links ?? []) {
    demand(link.id && !edgeIds.has(link.id), "Duplicate or missing link id");
    edgeIds.add(link.id);
    demand(ids.has(link.from) && ids.has(link.to), `Dangling link: ${link.id}`);
  }
  const groupIds = new Set();
  for (const group of topology.groups ?? []) {
    demand(
      group.id && !groupIds.has(group.id),
      "Duplicate or missing group id",
    );
    groupIds.add(group.id);
    demand(
      point(group.position, 2) &&
        point(group.size, 2) &&
        group.size.every((n) => n > 0),
      `Invalid group: ${group.id}`,
    );
    demand(
      !group.labelPosition || point(group.labelPosition, 3),
      `Invalid group label: ${group.id}`,
    );
    for (const id of group.nodes ?? [])
      demand(ids.has(id), `Dangling group node: ${id}`);
  }
  for (const boundary of topology.boundaries ?? []) {
    demand(
      point(boundary.position, 2) &&
        point(boundary.size, 2) &&
        boundary.size.every((n) => n > 0),
      "Invalid boundary",
    );
    demand(
      !boundary.labelPosition || point(boundary.labelPosition, 3),
      "Invalid boundary label",
    );
  }
  if (topology.camera) {
    const c = topology.camera;
    demand(!c.position || point(c.position, 3), "Invalid camera position");
    demand(!c.target || point(c.target, 3), "Invalid camera target");
    for (const key of ["span", "minHeight"])
      demand(
        c[key] === undefined || (finite(c[key]) && c[key] > 0),
        "Invalid camera framing",
      );
  }
  demand(
    model.scenarios && Object.keys(model.scenarios).length,
    "Model needs scenarios",
  );
  for (const [id, scenario] of Object.entries(model.scenarios)) {
    demand(
      typeof scenario.title === "string" &&
        Array.isArray(scenario.events) &&
        scenario.events.length,
      `Empty or invalid scenario: ${id}`,
    );
    const eventIds = new Set();
    for (const event of scenario.events) {
      demand(
        event.id && !eventIds.has(event.id),
        `Duplicate or missing event id: ${id}`,
      );
      eventIds.add(event.id);
      demand(
        finite(event.duration) && event.duration > 0,
        `Invalid duration: ${event.id}`,
      );
      demand(
        typeof event.label === "string" && typeof event.color === "string",
        `Invalid event label/color: ${event.id}`,
      );
      validateStepCaption(event);
      const visual = event.visual ?? {};
      for (const [nodeId, state] of Object.entries(visual.nodes ?? {})) {
        demand(ids.has(nodeId), `Unknown visual node: ${nodeId}`);
        if (state.occupancy !== undefined)
          demand(
            Number.isInteger(state.occupancy) && state.occupancy >= 0,
            `Invalid occupancy: ${nodeId}`,
          );
        if (state.activeSlots)
          demand(
            Array.isArray(state.activeSlots) &&
              state.activeSlots.every(
                (n) =>
                  Number.isInteger(n) &&
                  n >= 0 &&
                  n < (topology.nodes.find((x) => x.id === nodeId).slots ?? 0),
              ),
            `Invalid active slots: ${nodeId}`,
          );
      }
      if (visual.cursor)
        demand(ids.has(visual.cursor), `Unknown cursor: ${visual.cursor}`);
      if (visual.beacon)
        demand(ids.has(visual.beacon), `Unknown beacon: ${visual.beacon}`);
      if (visual.transfer)
        demand(
          ids.has(visual.transfer.from) && ids.has(visual.transfer.to),
          `Unknown transfer endpoint: ${event.id}`,
        );
    }
  }
  return freeze(model);
}
