# Scoped model updates

Use this API to read, validate and update existing SeeRunTime models in the projects explicitly selected for your credential. A person first imports the model in Library (choosing the file or pasting its JSON under **Import file**) and assigns its hosted project. An authored `projectId` inside a package does not grant project access.

## Get access

In Library, select the intended workspace and open **Agent access**. An owner or editor chooses a name, explicit projects, optional **Unassigned**, read or read-and-update access, and an expiry. Read access includes preview. Copy the secret once into your agent's local secret mechanism. SeeRunTime stores only its hash; it cannot show it again. If the response or secret is lost, revoke that credential and create a replacement.

Use the deployment's HTTPS origin. Send `Authorization: Bearer <secret>` only to `/api/agent/v1/…`. Do not send browser cookies, put the secret in a URL, embed it in a package or commit it to a repository. Human account, membership, review and Library management routes do not accept these credentials. For local testing, use a disposable local fixture and synthetic data.

## Routes

| Method | Path after `/api/agent/v1` | Result |
| --- | --- | --- |
| GET | `/context` | Current credential scope and permissions |
| GET | `/models` | Bounded metadata for models currently in scope |
| GET | `/models/{modelId}` | Current model metadata and package |
| GET | `/models/{modelId}?revision={revisionId}` | Exact saved revision and package |
| GET | `/models/{modelId}/revisions` | Revision metadata; follow `nextCursor` with `?cursor=…` |
| POST | `/models/{modelId}/preview` | Validate a proposed update without saving |
| POST | `/models/{modelId}/revisions` | Save one immutable revision with update permission |

Both POST bodies are `{ "package": <complete package>, "baseRevisionId": "<observed current revision UUID>" }`, with `Content-Type: application/json`. Revision writes also require `Idempotency-Key: <new UUID>`. Keep the same key, package and base when retrying an uncertain write. A successful first save returns 201. For 24 hours, a retry of it with the same credential returns 200 with the same model/revision identity. After that, or with another credential, a retry counts as a new save. A changed body needs a new key.

Ordinary native graph, worker and pipeline packages and legacy v1 packages use the same schema, size, revision and workspace limits as human saves. Agent updates of pinned composition v2/v3 packages are unsupported in this version. Use the human composition workflow for those updates. Existing scoped compositions can be read without traversing unrelated dependency records.

## Example: preview, then explicitly save

The following Node.js script uses a local `candidate.json` and environment variables supplied through your secret manager. It never prints the secret or package. Set `SEERUNTIME_ORIGIN`, `SEERUNTIME_AGENT_TOKEN` and `SEERUNTIME_MODEL_ID`. First run without `APPLY`; review the preview summary and resulting candidate file. To save, retain that observed base and choose a UUID `SEERUNTIME_REQUEST_KEY`, then set `APPLY=1` and `SEERUNTIME_BASE_REVISION` to that base. Persist the key and base with your local operation record until the outcome is known.

```js
import { readFile } from 'node:fs/promises';

const origin = new URL(process.env.SEERUNTIME_ORIGIN);
if (origin.protocol !== 'https:' || origin.pathname !== '/' || origin.search || origin.hash)
  throw new Error('Use the deployment HTTPS origin');
const secret = process.env.SEERUNTIME_AGENT_TOKEN;
const modelId = process.env.SEERUNTIME_MODEL_ID;
if (!secret || !/^[0-9a-f-]{36}$/i.test(modelId ?? '')) throw new Error('Missing local access configuration');
const path = '/api/agent/v1/models/' + modelId;
const candidate = JSON.parse(await readFile('candidate.json', 'utf8'));
async function call(suffix, body, key) {
  const response = await fetch(new URL(path + suffix, origin), {
    method: body ? 'POST' : 'GET', redirect: 'error', credentials: 'omit',
    headers: { Authorization: 'Bearer ' + secret,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(key ? { 'Idempotency-Key': key } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(`${response.status}: ${result.error ?? 'request_failed'}`);
  return result;
}
if (process.env.APPLY !== '1') {
  const current = await call('');
  const body = { package: candidate, baseRevisionId: current.model.revisionId };
  const { preview } = await call('/preview', body);
  console.log(JSON.stringify(preview, null, 2));
} else {
  const baseRevisionId = process.env.SEERUNTIME_BASE_REVISION;
  const key = process.env.SEERUNTIME_REQUEST_KEY;
  if (!baseRevisionId || !key) throw new Error('Retain the reviewed base and a UUID request key');
  const { model } = await call('/revisions', { package: candidate, baseRevisionId }, key);
  console.log(JSON.stringify({ modelId: model.id, revisionId: model.revisionId, revision: model.revision }));
}
```

Preview reports the candidate digest, size, title, summary, changed flag and expected base. It is advisory validation, not a transferable approval token: a save revalidates the full package and current access. Do not replace a stale base automatically. Read the latest revision, reconcile the change, preview again and deliberately submit with a new key. After an uncertain response, retry the original operation before preparing a different one.

## Recovery and limits

- **401/403:** access is unavailable, expired, revoked or insufficient. Stop and obtain fresh authorization from a person. Issuer removal, downgrade to viewer, account disablement and authentication-generation changes invalidate access; restoring the role does not reactivate a revoked credential.
- **404:** the target is unavailable in the credential's current project scope. Project moves take effect immediately, including for historical revisions.
- **409:** handle a revision or idempotency conflict explicitly. `revision_conflict` means that your base is not the current revision. Read the revision saved right after your base and compare it by value, because packages come back with sorted keys. If it holds your change, an earlier try saved it. Otherwise, reread and reconcile the current revision and use a new key. `idempotency_conflict` means that this key saved another package or base. `agent_dependency_unsupported` means the candidate or current model is a pinned composition; use the human composition workflow.
- **413/422:** correct size or schema errors before resubmitting.
- **429:** respect the bounded rate/capacity limit. Authenticated rate windows allow 60 requests and 10 write attempts per minute per credential; workspace totals allow 120 requests and 20 write attempts. Denied target/action attempts count. For `agent_rate_limit`, wait for `Retry-After`. A new key does not bypass these limits.
- **503:** retain the key, body and expected base; retry the same operation after service recovery. Do not infer failure to commit from a lost response.

Credentials expire within 30 days and cannot be broadened or extended. Rotate by creating a replacement and explicitly revoking the old credential. Each workspace permits 20 active and 100 retained credentials. A credential selects at most ten projects and/or an explicit Unassigned scope. There is no wildcard project grant. Owners see all workspace credentials; editors see their own.

Agent writes appear in revision history with limited attribution. They create a new Draft revision; old review decisions, comments and evidence stay attached to their original revision. Agents cannot accept a revision, add evidence, create/delete/move/restore models, manage people, publish content, scan repositories or change billing. The manual file-generation and import workflow remains available independently.
