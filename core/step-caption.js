/**
 * Step captions: one teaching sentence per event plus the labelled state
 * values it shows. Pure functions; no DOM, Three.js or concrete model imports.
 * @typedef {{label:string,value:string|number|boolean}} StepFact
 * @typedef {{label:string,value:string,changed:boolean,previous:string|null}} RenderedFact
 */
export const CAPTION_LIMITS = Object.freeze({ caption: 240, facts: 8, label: 32, value: 48 });

const text = (value) => typeof value === "string" ? value : String(value);

/** Throws a TypeError naming the event when its caption or facts break the contract. */
export function validateStepCaption(event) {
  const fail = (message) => { throw new TypeError(`${message}: ${event.id}`); };
  if (event.caption !== undefined) {
    if (typeof event.caption !== "string" || !event.caption.trim()) fail("Invalid caption");
    if (event.caption.length > CAPTION_LIMITS.caption) fail("Caption too long");
  }
  if (event.facts === undefined) return;
  if (!Array.isArray(event.facts) || event.facts.length > CAPTION_LIMITS.facts) fail("Invalid facts");
  const labels = new Set();
  for (const fact of event.facts) {
    if (!fact || typeof fact.label !== "string" || !fact.label || fact.label.length > CAPTION_LIMITS.label) fail("Invalid fact label");
    if (labels.has(fact.label)) fail("Duplicate fact label");
    labels.add(fact.label);
    const { value } = fact;
    const valid = typeof value === "boolean" || (typeof value === "number" && Number.isFinite(value))
      || (typeof value === "string" && value.length > 0 && value.length <= CAPTION_LIMITS.value);
    if (!valid) fail("Invalid fact value");
  }
}

/**
 * Return scenarios with `caption` set on every event from `captions[scenarioId][eventId]`.
 * Unknown ids and uncaptioned events in a captioned scenario are authoring errors.
 */
export function attachCaptions(scenarios, captions) {
  for (const id of Object.keys(captions))
    if (!Object.hasOwn(scenarios, id)) throw new RangeError(`Caption for unknown scenario: ${id}`);
  return Object.fromEntries(Object.entries(scenarios).map(([id, scenario]) => {
    const lines = captions[id];
    if (!lines) return [id, scenario];
    const known = new Set(scenario.events.map((event) => event.id));
    for (const eventId of Object.keys(lines))
      if (!known.has(eventId)) throw new RangeError(`Caption for unknown event: ${id}/${eventId}`);
    const events = scenario.events.map((event) => {
      if (typeof lines[event.id] !== "string") throw new RangeError(`Missing caption: ${id}/${event.id}`);
      return { ...event, caption: lines[event.id] };
    });
    return [id, { ...scenario, events }];
  }));
}

/** True when any event in the scenario carries a caption. */
export const hasStepCaptions = (scenario) => scenario.events.some((event) => event.caption);

/**
 * Describe the step at `index` (-1 before the first step). Facts are compared by
 * label with the previous event, so seeking to any step gives the same result.
 * Returns null for scenarios without captions.
 */
export function stepCaption(scenario, index) {
  if (!hasStepCaptions(scenario)) return null;
  const total = scenario.events.length;
  if (!Number.isInteger(index) || index < -1 || index >= total) throw new RangeError("Invalid step index");
  if (index < 0) return Object.freeze({ step: 0, total, label: null, caption: null, facts: Object.freeze([]) });
  const event = scenario.events[index];
  const before = new Map(index > 0 ? (scenario.events[index - 1].facts ?? []).map((fact) => [fact.label, text(fact.value)]) : []);
  const facts = (event.facts ?? []).map(({ label, value }) => {
    const current = text(value), previous = before.get(label) ?? null;
    return Object.freeze({ label, value: current, changed: index > 0 && previous !== current, previous });
  });
  return Object.freeze({ step: index + 1, total, label: event.label, caption: event.caption ?? null, facts: Object.freeze(facts) });
}
