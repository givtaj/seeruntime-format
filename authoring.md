# Make a SeeRunTime model

Follow [Model one request](./model-one-request.html) to preview a working example, generate a model from a README and inspect it in your browser.

Create a data-only `system.seeruntime.json` file with Codex, Claude or a text editor. This file-authoring workflow does not contact your agent, execute your repository, or fetch the source references in a package. You choose what to give your agent and what to import. Where enabled, the separate [scoped Agent API](./agent-api.md) lets an explicitly authorized agent read, validate and update existing models in selected projects; agent validation sends the candidate to the server.

Start with [Pipeline](./examples/pipeline.seeruntime.json) for playback or [Service map](./examples/architecture.seeruntime.json) for a static architecture. The [v1 JSON Schema](./model-schema.json) documents the structural fields. Import the file in SeeRunTime Library for final validation, including graph references, slot capacity, safe links and aggregate limits. Contributors with a SeeRunTime checkout can also use the optional CLI below; a checkout is not required to create or import a model. If your machine can reach GitHub but not this site, the same guide, schema, examples and validator are mirrored at [github.com/givtaj/seeruntime-format](https://github.com/givtaj/seeruntime-format).

## Request sketch

Open [Sketch a request](./#sketch) from Studio to draw one simulated POST and its response. Start with the example order or change the names, insert components and move them along the path. Keep the client first and at least one worker. The path accepts two to six components. Each component after the client can wait up to three seconds. Choose a response, then play, step or scrub to see the return path.

Drag an illustration from the palette to insert a component or drag one on the path to move it. On a keyboard, focus a palette item or a movable component, use the arrow keys to preview a position, then press Enter or Space to place it. Escape cancels placement. You can also select a component and use the insert and move buttons.

Choose **Set baseline** to keep a reference before editing. **Worker +1 s** and **HTTP 503** automatically capture the starting sketch if needed. Try **Worker +1 s** on the order example and choose **Play both**. Select **+1,000 ms wait** to jump into the extra second. At 3.4 seconds the baseline has left the worker while the edited request is still in its 1,600 ms wait. Choose **Restore baseline**, then **HTTP 503** to change the response alone. Playback time includes animated travel. Waits and responses are programmed examples. The comparison measures no live latency.

**Download model** exports a native `.seeruntime.json` file. **Review in Library** opens the local preview and **Edit sketch** returns to the editor. An unchanged sketch export can be imported and edited again. Documents with other content continue to use the native viewer. The editor does not send a request to a server or record real traffic.

The file contains the current request only. **Saved in tab** means this browser tab holds a local copy of the sketch and its comparison baseline that expires 24 hours after the last edit. Reload the editor and choose **Restore** or **Discard**. Each workspace keeps its own copy. Signing in moves a guest copy to your account. Signing out or the end of your sign-in session removes your account's copies. Imported files and private Library records are excluded. If **Unsaved** appears, download the model before leaving. Download a copy before closing the tab or changing devices.

Where an account service is available, signing in from review temporarily stages the validated model in the same tab for up to ten minutes. Saving to the selected workspace requires an explicit save.

## Native architecture documents

Use the native format for richer architecture diagrams, worker/pipeline lanes and authored request journeys in an environment with Atlas support. The v1 instructions below remain valid for teaching packages. Hosted native saving requires the corresponding application, migrations and private storage; this guide is not a release announcement.

Start with [Example request](./examples/native-request.seeruntime.json), an importable, independently authored native document with two components and one request/response journey. Its timing and behavior are illustrative. It contains no company source, external dependency or observed runtime data. Import it through **Library → Import file** to inspect the diagram and authored playback before saving.

The format is `seeruntime-native-model`, `schemaVersion: 1`. Its authoritative structural schema is `NATIVE_MODEL_PACKAGE_SCHEMA` in [native-model-package.js](./core/native-model-package.js); the same module also enforces relationships between fields. The [shared Library validator](./core/library-package.js) dispatches both native and v1 files. The v1 `model-schema.json` does not describe native documents. Do not rename a v1 format field to convert it.

Give your agent the example and native contract, then use this prompt with approved inputs:

> Create a data-only `system.seeruntime.json` using the `seeruntime-native-model` version-1 contract. Read the native example and `NATIVE_MODEL_PACKAGE_SCHEMA` plus its relational checks first. Use only the source files I approve; do not execute the source repository, fetch references, call services or upload anything. Preserve stable model/component identifiers when updating an existing file. Record supported findings, assumptions and missing evidence in the model descriptions, notes and source labels. References are inert labels, not proof that a teammate can access the source. Include no credentials, personal data or unapproved internal identifiers.
>
> Prefer a static graph with `graph.flows` omitted when the source does not support execution order. Add request phases only as a clearly described authored scenario; never claim measured timing or a live trace. Keep the example's required model fields, use `kind: "workers"` for a graph, and validate all node paths, dependencies and responses. Do not invent source digests, catalog pins or deployment facts. Return the JSON and a separate summary of assumptions for my review. I will import and explicitly save it myself.

Native input is limited to 2,097,152 UTF-8 bytes. Other structural and relationship limits are enforced by the native validator; workspace and retained-history limits apply separately. A valid file does not prove model accuracy or permission to share it.

For local validation from a SeeRunTime checkout, use Node.js 22.13 or newer and the same parser as Library:

```sh
node --input-type=module - system.seeruntime.json <<'NODE'
import { open } from 'node:fs/promises';
import { LIBRARY_LIMITS, parseLibraryPackage } from './dist/core/library-package.js';
const file = await open(process.argv[2], 'r');
try {
  const bytes = new Uint8Array(LIBRARY_LIMITS.bytes + 1);
  let size = 0;
  while (size < bytes.length) {
    const part = await file.read(bytes, size, bytes.length - size, size);
    if (!part.bytesRead) break;
    size += part.bytesRead;
  }
  if (size > LIBRARY_LIMITS.bytes) throw new Error('File exceeds the Library input limit');
  const result = parseLibraryPackage(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, size)));
  if (!result.ok) { console.error(result.errors); process.exitCode = 1; }
  else console.log(`Valid ${result.kind} document (${result.bytes} canonical bytes).`);
} finally { await file.close(); }
NODE
```

The shorter `scripts/validate-model.mjs` command below validates v1 only. Native validation does not need an account or upload. A public schema file separate from the authoritative native module is not provided.

## Check a file in the browser

You do not need a SeeRunTime checkout to check a file. Open **Library → Import file**, then choose the file or paste its JSON into **Or paste model JSON** and press **Check**. Library runs the same validator as the server, in the page, and lists each problem with its JSON path (up to 12 at a time). A valid file shows its title and **Preview**. Nothing is uploaded until you press **Save**.

An agent that drives a browser can use the paste box instead of the system file picker. It can also call the validator directly from the SeeRunTime page:

```js
const { parseLibraryPackage } = await import("/core/library-package.js");
const result = parseLibraryPackage(jsonText); // { ok, kind, errors: [{ path, code, message }] }
```

This runs locally in the page and sends nothing.

## Save and update a native model

1. Select the intended Personal or team workspace. Import the file (or paste its JSON), inspect its diagram and notes, and check every assumption. File selection/preview stays local; **Save** uploads to the displayed workspace.
2. Reopen the saved model and use **History** or its exact-revision link to share with current workspace members. A link does not grant membership.
3. For a later change, export the revision you intend to update and give that file to your agent with the approved changes. Choose the saved model's **Update**, select the candidate and inspect it before saving. Importing normally or choosing **Save as new** creates another logical model.
4. If someone saved a newer revision, retain your candidate and use **Review latest**. Reconcile the changes explicitly before retrying, or choose **Save as new**. An update never silently replaces historical revisions. **Restore** appends a copy of an earlier revision.
5. Where enabled, **Review** and **Evidence** belong to the selected exact revision. A new revision starts Draft with its own discussion/evidence; an accepted older revision does not approve the update. Model, evidence and review exports are separate and do not provide complete project backup/restore. Manage optional scoped credentials through **Agent access**; initial imports, project assignment and pinned composition updates remain human workflows.

## Before sharing source material

Choose only code, README files and Markdown documentation you are authorized to use. Review the files for credentials, personal information, internal hostnames, customer data and confidential business details before providing them to an agent. Do not upload `.env` files, keys, tokens, authentication data, production exports or unrelated files. Do not run the repository or contact its services to create the model. A filename or revision can also be confidential: review the finished package before importing, saving or sharing it.

## Prompt for Codex or Claude

> Create `system.seeruntime.json` for SeeRunTime v1 using only the code, README and Markdown files I explicitly approve. Read the schema and both examples first. Do not execute repository commands or code, install packages, call external services, upload credentials, or fetch referenced documents without my approval. Produce JSON data only: no JavaScript, HTML, scripts, plugins or arbitrary state.
>
> Prefer `mode: "architecture"` when the evidence establishes components and relationships but does not establish an execution order. Architecture packages omit `model.scenarios` and `guide.scenarios`; do not invent playback events. Use `mode: "scenario"` only for a clearly identified authored example. Every event contains a complete visual snapshot: omitted nodes or fields reset to idle, never inherit the previous event.
>
> Use short node and event labels. Give each event an optional `caption`: one plain sentence saying what happens at that step and why, written for a newcomer. Add `facts` only for values your evidence or authored example supports, as short text labels and values, and keep the same labels across a scenario so changes stand out. Explain assumptions in `guide.summary`, `guide.assumptions`, and optional per-scenario notes. Prefix evidence statements with `Declared:` when directly supported by an approved source and `Inferred:` for your teaching choices or interpretation. State uncertainty and missing evidence. Do not claim a live trace, measured timings, observed traffic, tested performance or ownership. Durations are teaching seconds.
>
> Set `provenance.kind` to `manual`, `documentation` or `code`, matching the material used. Add a revision only if known and approved; use repository-relative file paths, never machine paths. Source references need a label and a relative path or safe public HTTPS URL. References are evidence labels, not imports. Include no private identifiers, account IDs, tokens or personal contact information.
>
> Keep within the schema and limits below. Summarize what you included, what you omitted and which claims are inferred, outside the JSON. Ask me to review the package's content before I import or share it. If I authorize local validation, run `node scripts/validate-model.mjs system.seeruntime.json` from the SeeRunTime checkout; validation is not permission to run the source repository or publish anything.

## Envelope

```json
{
  "format": "seeruntime-model",
  "schemaVersion": 1,
  "mode": "architecture",
  "model": {
    "id": "my-system",
    "title": "My system",
    "topology": {
      "nodes": [
        { "id": "service", "title": "Service", "primitive": "block", "position": [0, 0], "color": "#b4f5cf" }
      ],
      "links": []
    }
  },
  "guide": {
    "summary": "A static authored architecture.",
    "assumptions": ["Declared: one service is shown; behavior is not modeled."]
  },
  "provenance": { "kind": "manual" }
}
```

Use only the named fields. In particular, v1 has no `state`, `owner`, custom extensions, executable expressions, textures or remote model dependencies. `guide.scenarios` maps an existing scenario ID to `{ "summary": "...", "notes": ["..."] }`. `guide.references` holds `{ "label": "...", "path": "docs/example.md" }` or `{ "label": "...", "url": "https://example.com/docs" }`; both path and URL may be supplied. Notes and labels are plain text, not rendered HTML or Markdown. Link labels and node details must fit on one line: no tabs or line breaks.

## Visual vocabulary

- Primitives: `block`, `stack`, `blocks`, `queue`, `slots`, `layers`, `phase`.
- Nodes need `id`, `title`, `primitive`, `position: [x, z]` and `color`. `queue` and `slots` also require a capacity of 1–16; other primitives do not accept `slots`. Optional `detail` is one line of up to 80 characters ("Validates orders and writes them in one transaction"). It is not drawn in the scene: a dot on the node's label shows it has detail, and selecting the label shows it. Library's Notes view lists all details.
- Links need a unique `id` and distinct existing `from`/`to` nodes. Optional `label` is a few words of up to 32 characters ("POST /orders", "SQL insert") drawn beside the link on wider screens. Labels that cannot sit near their link, and all labels on narrow screens, are hidden, so keep the meaning in titles and notes too. They are directed. A transfer follows a declared link in its drawn direction, or travels back along it as a reply (below); you do not need a second link to show a response.
- Each scenario needs a title and nonempty events. Each event needs `id`, `label`, `duration`, `color` and `visual: { "nodes": {} }`.
- All primitives support the boolean `active` state. `queue` supports integer `occupancy` up to its capacity; `slots` supports unique zero-based `activeSlots`; `stack` supports boolean `executing`; `phase` supports boolean `queued`.
- Events may add `caption`, one sentence of up to 240 characters shown under the scene for that step, and `facts`, up to eight `{ "label": "Queue", "value": "2" }` pairs. Labels are up to 32 characters and unique within an event; values are text up to 48 characters. Studio highlights a fact whose value differs from the previous event's fact with the same label, so reuse labels across a scenario. Captions and facts are plain text and must not claim measured or observed behavior.
- `visual.cursor` and `visual.beacon` name existing nodes. Optional `visual.transfer` is `{ "from": "a", "to": "b", "raised": true }` and needs a link `a → b`. To show a reply moving back along that same link, write `{ "from": "b", "to": "a", "reply": true }`: `from`/`to` are always the direction of travel, and `reply` says the link was drawn the other way. A reply follows its link's own curve, so it does not accept `raised`. Do not use a transfer to imply an operation unsupported by your evidence.

## Limits and validation

Maximum file size: **131,072 UTF-8 bytes**, including whitespace. A package contains at most 32 nodes, 64 links, 12 scenarios and **120 events across all scenarios**. It can also contain at most 16 groups, 16 boundaries, 12 legend items, 32 assumptions, 32 notes per scenario, 32 references and 64 provenance file paths. A Personal workspace holds at most 20 saved models and a team workspace at most 50; the account service enforces these quotas, not the file. Library shows the limit for the selected workspace once it has loaded.

IDs use lowercase ASCII letters, digits, `_` and `-`, start with a letter and are at most 64 characters. Labels are bounded: link labels 32, node details 80, node/group/boundary/legend titles 64, model/scenario/event titles 80, subtitles 160, context 40, summaries 2,000 and individual notes/assumptions 1,000 characters. Colors are exactly `#RRGGBB`. Geometry uses finite coordinates from -100 to 100, group/boundary dimensions 0.25–100 and camera span/minimum height 1–100. Event durations are 0.1–60 teaching seconds. Unknown and reserved properties, controls and bidi overrides are rejected; JSON depth is limited to 16.

References allow repository-relative ASCII paths without traversal, absolute paths, spaces, URL syntax or percent escapes. URLs must use HTTPS and a public DNS hostname without credentials or a port; localhost, local/internal/test/invalid hosts and IP-address literals are rejected. References are never fetched by validation.

In a SeeRunTime checkout with Node.js 22.13 or newer:

```sh
node scripts/validate-model.mjs system.seeruntime.json
node scripts/validate-model.mjs dist/examples/pipeline.seeruntime.json
node scripts/validate-model.mjs dist/examples/architecture.seeruntime.json
```

Exit code `0` means accepted, `1` means invalid or unreadable, and `2` means incorrect command usage. Errors identify a JSON path and a short reason. Validation checks structure and renderer safety; it does not verify that a teaching claim is true or that private content is safe to disclose. Review both before importing or sharing.
