# API Endpoints & Request/Response Structure — YuiHime Cortex

Generated: 2026-12-24

## POST /api/cortex/think

**Description:** Server-side cognitive processing (NeuralInterface → Cortex.think).

### Request Body (req.body)
| Field | Type | Required | Default |
|---|---|---|---|
| `input` | string | Yes | — |
| `userName` | string | No | — |
| `context_id` / `x-yui-context-id` | string | No | `live_stream` |
| `chat_type` / `x-chat-type` | string | No | `web` |
| `attachments` | array | No | `[]` |
| `provider` / `model` | object | No | — |

Example payload:
```json
{
  "input": "Siapa kamu?",
  "userName": "Yui",
  "contextId": "tg_1798043873600-33d5b83f7b9e47d088d78b1d89dfbe52",
  "chat_type": "chat"
}
```

### Response (200 OK)
```json
{
  "success": true,
  "result": {
    "text": "...",
    "mood": { "joy": 10, "anger": 0, ... },
    "emotion": { "arousal": 30, "valence": 50, ... },
    "relation": { "trust": 50, "affection": 10, "reputation": 50, ... },
    "systemHealth": { "latency": 0, "successRate": 1.0, "tasksCompleted": 0 },
    "speech": "...",
    "animations": ["TALK", "SMILE"],
    "tool_calls": [],
    "response": "...",
    "sentiment": 0.5,
    "moodImpact": {},
    "fallbackTriggered": false
  }
}
```

SSE streams may be emitted during processing when `stream: true`.

### Sender Name Resolution
Default changed to `"chat"` when no header or field provides a value:
`(req.headers['x-yui-user-name'] || req.headers['x-user-name'] || req.headers['x-yui-user'] || req.body.user || userName || 'chat')`

---

## POST /api/cortex/chat-summary/daily

**Description:** Daily summary generation via ChatSummaryEngine.

### Request
- GET `/api/cortex/chat-summary/daily?date=...`
- POST `/api/cortex/chat-summary/daily` — body `{ date?: string }`

### Response (GET)
```json
{ "success": true, "date": "...", "summary": "..." }
```
400 if no daily summary found.

---

## POST /api/cortex/audit-logs/clear

**Request:** none.

### Response
```json
{ "success": true }
```

---

## POST /api/cortex/llm-logs/clear

**Request:** none.

### Response
```json
{ "success": true, "logs": [] }
```

---

## Storage Router (dreams)

### GET /api/storage/dreams
Returns all rows of the `dreams` table.

### POST /api/storage/dreams
Creates / updates a dream row. Body fields include `concept`, `abstractions`, `strength`, `lastReinforced`, `underlyingMemories`, `tags`, `activeContext`, `traits`, etc.

### Response (POST)
```json
{ "id": <int>, "concept": "...", "abstractions": [], "strength": 0.5, ..., "underlyingMemories": [] }
```

`underlyingMemories` must be a valid JSON array. Earlier rows contained plain strings
(e.g. `chat-agent-1798043873600-33d5b83f7b9e47d088d78b1d89dfbe52`) which caused
`JSON.parse` failures in `NeuralInterface.processNeuralInputWithMeta`.
Fixed by re-wrapping those two rows (`dream_1798061262986`, `dream_1798068906287`).

---

## Identities Router

### GET /api/identities/:perceivedName
Resolves identity by perceivedName or linkedAccounts tag.

### POST /api/pair/claim
Pairs Telegram identity (`tg_<num>/usr_<num>`).

### GET /api/telegram/resolve
Resolves telegram user ID from context.

---

## Stream Chat Webhook

### POST /api/stream/chat
Body fields: `message`, `sender`, `context`, `channel`, `platform`, `user`, `username`, `speaker`, `chat`, `comment`.

### Response
```json
{ "success": true, "processed": true, "response": "..." }
```

---

## System Routers (examples)

`/api/addons`, `/api/workflow`, `/api/pending-messages`, `/api/queue/forgetfulness`, `/api/queue/hold`, `/api/queue/retry`, `/api/system/markdown/:filename`, `/api/system/personas`, `/api/system/personas/:id`, `/api/telegram/send`, `/api/telegram/restart`, `/api/cron/:id/trigger`, `/api/cron/:id`, `/api/env`, `/api/backup`, `/api/backup/restore`, `/api/cortex-modules`, `/api/cortex-modules/:id`, `/api/tools/*`, `/v1/chat/completions`, `/api/v1/chat/completions`, `/v1/models`, `/api/v1/models`.

---

*End of document.*
