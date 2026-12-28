# SeeRunTime model format kit

Generated from SeeRunTime 0.5.0. Do not edit here; changes are made in the SeeRunTime source and published automatically.

This folder holds everything an agent or person needs to write a SeeRunTime model file without reaching seeruntime.com:

- [authoring.md](authoring.md): how to write a model, the prompt for Codex or Claude, limits and validation.
- [model-schema.json](model-schema.json): JSON Schema for v1 `seeruntime-model` packages.
- [examples/](examples/): importable example files (architecture.seeruntime.json, native-request.seeruntime.json, pipeline.seeruntime.json, team-pilot.seeruntime.json).
- [agent-api.md](agent-api.md): the scoped Agent API for updating saved models.
- [validate.mjs](validate.mjs) and [core/](core/): the validator Library uses, for both v1 and native files. It reads only the file you name and makes no network requests.

Check a file:

```sh
node validate.mjs system.seeruntime.json
```

Exit code 0 means valid; errors list a JSON path and a short reason. Import the file in SeeRunTime Library to preview and save it.
