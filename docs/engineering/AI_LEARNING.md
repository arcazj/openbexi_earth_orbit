# Learning Assistant setup

The assistant starts offline unless it finds an active saved connection. Lessons, camera controls, quizzes and the tour work without a provider. The assistant supports on-device inference and an optional hosted service.

The [Hubble demonstration](../../index.html?scene=ai-assistant) contains a recorded response from Qwen2.5-0.5B-Instruct running locally. Opening a gallery link never submits a question. If a provider request fails, the panel labels the fallback as an offline explanation. Model output can be wrong. In one test the small model confused partial shadow with total shadow, so check the lighting state and the lesson before drawing a conclusion.

## Try it locally

1. Run `npm run serve` and `npm run ai:local` in separate terminals. Both listeners bind to loopback.
2. Open [Starlink V3](http://127.0.0.1:8000/index.html?scene=starlink-v3). Select a question, change level and try a named camera action. Open **Catalog and object information** to return to the list.
3. To use a local model without a provider key, start one of the [local chat servers](#local-chat-servers) and choose its name in **Connect an AI model**. Click **Connect**, select a model and try a suggested question.
4. For a hosted provider, review the service hostname before entering a personal key. Connect lists available models. Select a text model suited to the task. Account permissions, API support and cost vary. **Ask AI** sends the request. A suggested question alone does not start a billable completion.

The local listener accepts the app at localhost or 127.0.0.1 on port 8000 and the test origin at 127.0.0.1 on port 4173. Set `LEARNING_ORIGINS` to a comma-separated list of exact local origins to change this. Keep the listener private. The local limit is 20 requests per minute across tabs.

## Live connection checks

Start both local services and open [the Chandra connection test](http://127.0.0.1:8000/index.html?scene=chandra&checkAI=1) in the browser profile that saved the key. The page checks `/ai/status` without sending a key or question. Older bridges can support model discovery and questions even when this route returns HTTP 404. In this case, **Test one reply** opens MEV-1 and asks one station-keeping question. Usage may be unavailable. On the current bridge **Run live checks** starts the full series. Both tests require a click before any billable question.

The test visits Chandra, MEV-1, MEV-2, the Moon, the ISS, Starlink V3 and Hubble through the regular viewer. It submits up to seven billable questions and shows the number of replies and reported tokens. The test stops on a failed response, missing usage, a model change or a running total above 7,500 tokens. **Stop checks** prevents further questions. The current request can still incur a charge. Token totals do not enforce a currency or account credit limit. Use provider billing controls for spending limits.

A green badge requires a nonempty answer. The service maps upstream errors to a fixed list of codes and discards raw provider diagnostics. A failed question stays editable. Model-generated suggestions arrive with the answer, so navigation and switching expertise levels require no extra model calls.

## Local chat servers

- For [llama.cpp](https://github.com/ggml-org/llama.cpp/tree/b13597/tools/server), use a chat model in GGUF format. One example is [Qwen2.5-0.5B-Instruct Q4_K_M](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF). Run `llama-server -m /path/to/model.gguf --alias qwen2.5-0.5b-instruct --host 127.0.0.1 --port 8089 -c 4096 --parallel 1 --no-webui` with the actual model path. Choose **llama.cpp on this device**. The app supplies a relevant lesson and chooses available demonstrations locally. Small models can still give incorrect answers.
- For [Ollama](https://docs.ollama.com/api/chat), install a local chat model, start Ollama on port 11434 and choose **Ollama on this device**. Select a locally running model to keep requests on the machine.

The bridge uses fixed loopback addresses for these providers. The public service rejects both. The static package excludes model weights and inference binaries. A saved local model reconnects through the bridge. Opening a gallery view can check the model list but never starts a completion.

## Saved connections

After a successful provider model lookup, the [bridge or Worker](../../services/learning/worker.mjs) can return an encrypted credential bound to the browser origin, service origin and provider. The [browser](../../js/learning/savedConnection.js) encrypts that credential and model preference again using a non-extractable Web Crypto key in IndexedDB. Local storage contains only an active or paused flag. The raw provider key never goes into persistent browser storage. A saved connection is sensitive. Anyone with access to the unlocked profile or script execution on this origin could submit billable requests. Use a trusted profile and an isolated site origin.

The [local bridge](../../services/learning/localVault.mjs) creates its encryption key outside the repository in the user's home directory. On Windows, [CurrentUser protection](https://learn.microsoft.com/en-us/dotnet/api/system.security.cryptography.dataprotectionscope) protects `.openbexi/learning.dpapi`. Other systems use `.openbexi/learning.key` with owner-only file permissions. Keep this file private. Removing or replacing it invalidates saved connections. Browser AI and sponsored access codes are session-only.

When the loopback bridge cannot issue a sealed credential, the browser encrypts the validated provider key in the same IndexedDB record using its non-extractable key. This local compatibility mode has no additional OS protection. The next successful login to an upgraded bridge replaces it with a sealed credential. Hosted deployments never use this fallback. If IndexedDB or Web Crypto is unavailable the app uses the current session only.

On a hosted Worker, configure `AI_VAULT_KEY` through the Worker secret manager with a fresh random 32-byte key in standard Base64. Keep it out of source control, Pages files and build logs. Rotate it to invalidate all saved credentials for that deployment. Without it, personal keys work for the current session only. The hosted site still needs a reviewed HTTPS endpoint. Use a dedicated origin before enabling persistent connections on a site shared with other projects.

**Disconnect** pauses automatic sign-in and clears the active conversation. **Change API key** validates a replacement. **Forget credentials** deletes this browser’s saved connection. For a lost device, revoke the API key at the provider. A page reload never restores the conversation. Blocked browser storage leaves the current connection usable.

## Public activation

The public viewer can run **In this browser** on a secure origin when a compatible browser exposes a usable `LanguageModel`. The visitor explicitly connects before any download or answer. Each question uses a fresh model context with a short scene description and up to two recent exchanges. The app destroys that context after use. The offline guide remains available when the browser cannot run a model. Neither mode needs a Worker or a provider key.

Hosted answers require a separately deployed [Worker](../../services/learning/worker.mjs). The [Pages](https://docs.github.com/en/pages/getting-started-with-github-pages) artifact excludes that code, the local bridge and the database schema. The repository defaults to an empty hosted endpoint and zero sponsorship. Deploying a Worker and publishing the Pages artifact are separate operator actions.

1. Review [wrangler.toml](../../services/learning/wrangler.toml) and the account that will host the service. The allowed browser origin is `https://arcazj.github.io`. All projects under this origin share its trust boundary. Use a dedicated origin if other publishers could change scripts on it. Update both the Worker allowlist and the [activation check](../../scripts/activate-learning.mjs) for another site. An origin check cannot authenticate clients. Restrict publishing access and keep body logging and third-party analytics off.
2. Validate the bundle locally. After deployment approval, authenticate Wrangler to the intended account and deploy. Omit the deploy command if a trusted Worker is already available.

   ```sh
   npx wrangler@4.176.2 deploy --config services/learning/wrangler.toml --dry-run
   npx wrangler@4.176.2 login
   npx wrangler@4.176.2 deploy --config services/learning/wrangler.toml
   ```

3. Replace the example host below with the reviewed HTTPS Worker hostname. Keep the exact `/ai` path and use no keys or codes in the URL. Activation checks service identity and version, token limit, allowed origin, preflight, cache policy, a denied origin, rejection of an empty credential and the expected sponsorship mode. It refuses redirects and sends no completions. A passing check updates only [config.js](../../js/learning/config.js). Verify the host independently before trusting it with credentials.

   ```sh
   npm run ai:activate -- https://learning.example.org/ai
   npm run ai:verify
   npm run check
   ```

4. Review the config diff, then publish the approved static build through the Pages workflow. On the deployed site, open a gallery scene and confirm the guide works without an account. Check the displayed service address. With a preapproved test account, verify that a reload restores the chosen model without submitting a question. Confirm that Disconnect pauses automatic sign-in and Forget credentials removes the local record. Never include personal keys in the build.
5. For immediate hosted shutdown, set `AI_DISABLED` to `"1"` in the deployed Worker configuration. Use `npm run ai:activate -- --disable` to clear the local hosted configuration, then rebuild and republish. An older page may retain its connection until the Worker is disabled.

### Cost controls

There is no per-connection question allowance. Personal keys are billed by the provider. Use account-level limits. [Usage reporting](../../services/learning/usage.mjs) displays tokens when reported. For USD estimates, configure the optional service environment variable `AI_PRICES_USD_PER_MILLION` as a JSON object keyed by `provider/model`. Each value has numeric `input`, `output` and optionally `cached` rates per million tokens. Supply prices from your current provider contract. A missing rate omits the estimate. Provider charges can differ because of caching, pricing tiers or extra services.

The Worker [rate limiter](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) is configured for 12 requests per minute per client IP at a location across model lists and answers. Use a dedicated namespace. Provider prompts are limited to 16 KiB of serialized request data. `MAX_OUTPUT_TOKENS` defaults to 768 and accepts 128 through 1,100. A missing rate limiter or invalid output limit stops service. Hosting and database costs need independent monitoring.

### Optional sponsored pilot

Keep sponsorship disabled without explicit budget approval. Use these steps for a restricted pilot.

1. Create a dedicated D1 database and initialize it with [budget.sql](../../services/learning/budget.sql). Add a `[[d1_databases]]` binding named `BUDGET` with the approved database name and ID. For an existing daily-count table, pause sponsorship and run `ALTER TABLE requests ADD COLUMN reserved_cents INTEGER NOT NULL DEFAULT 0 CHECK (reserved_cents >= 0);` once. Backfill the current UTC month with conservative reservations for prior usage before enabling the service. Alternatively, wait until a new UTC month. Retain all current-month rows.
2. Pin one approved OpenAI model in `SPONSOR_MODEL`. Configure `SPONSOR_KEY` and a separate private `SPONSOR_CODE` using [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/). The visitor cannot change the sponsored model. Use provider-side spending controls, alerts and a separate project. A shared code is suitable only for a trusted pilot.
3. Configure all five positive whole-number limits below. A zero, invalid or missing value prevents sponsored generation. Reassess the reservation whenever model pricing, token limits or prompt sizes change.
4. Test the database and provider on staging, deploy the approved configuration and use `npm run ai:activate -- https://learning.example.org/ai --sponsored`. Verify and publish as above. A readiness probe checks configuration without spending a reservation. It does not prove that D1 can write or that a provider accepts the key.

| Setting | What it controls |
| --- | --- |
| `DAILY_REQUEST_LIMIT` | Total sponsored attempts in a UTC day |
| `MONTHLY_REQUEST_LIMIT` | Total sponsored attempts in a UTC calendar month |
| `SPONSOR_REQUEST_CENTS` | Conservative whole-cent upper estimate for a single bounded answer, including input, output and any additional model charges |
| `DAILY_BUDGET_CENTS` | Maximum daily total of reserved US cents |
| `MONTHLY_BUDGET_CENTS` | Maximum monthly total of reserved US cents |

A single database statement checks both periods and records the reservation before the provider call. Exhaustion returns HTTP 429. A database failure blocks generation. Errors, timeouts and canceled requests may be billed, so reservations stay consumed. The ledger stores only the UTC day, count and reserved cents. Its totals are estimates. Actual charges depend on provider pricing and usage. If the maximum per-request cost is unknown, keep sponsorship at zero.

## Data and safeguards

- The password field clears when connecting. The service receives credentials over HTTPS or loopback, uses provider authentication headers and rejects redirects. A saved connection sends the sealed credential for subsequent requests. The service never echoes a raw key or forwards credentials as part of the prompt.
- The service accepts JSON POST requests to `/ai/models` and `/ai/ask`. It limits bodies to 32 KiB, questions to 1,200 characters and supplied history to three exchanges. It sends only the selected provider a bounded scene summary, question, learning level, named action options and recent conversation about the same displayed subject. A comparison can include the pinned object name and the displayed positions at a shared simulation instant. No screenshot, whole document or catalog is uploaded. Avoid personal information. Consult provider retention terms.
- Responses are plain text with an optional action identifier. Only a visitor click can trigger an available local control or a catalog scene. Text cannot supply executable code, URLs or arbitrary camera coordinates. Session history retains up to 16 turns in memory. Clear removes the conversation. Disconnect clears the credential from the page and pauses any saved connection. The optional bookmark stores only a scene ID.
- Provider interfaces use [OpenAI Responses](https://developers.openai.com/api/docs/quickstart), [Anthropic Messages](https://platform.claude.com/docs/en/api/messages/create), [Gemini generateContent](https://ai.google.dev/api/generate-content) and local Ollama or llama.cpp. The OpenAI adapter requests `store: false`. Availability of specific model IDs and structured output depends on the account and model.

## Validation and maintenance

Run `npm run test:unit` for provider and activation tests and `npm run test:python` for SQLite concurrency and quota tests. Run `npx playwright test tests_browser/learning.spec.js tests_browser/publicLearning.spec.js --project=chromium --project=mobile-chromium` for the UI. Browser tests intercept model requests. They do not verify production authorization, provider availability, billing or answer quality.

The [scene catalog](../../js/learning/scenes.js) controls navigation, presets, title links, alternative text and lessons. Use `npm run build`, then `npm run screenshots` or `npm run screenshots -- hubble starlink-v3` to capture selected scenes. Use `npm run screenshots:update-readme` to synchronize the marked README section and static file list. Build again, then run `npm run screenshots:validate -- --browser`. The validation server serves the local artifact, checks dimensions and opens the scenes in Chromium. Fixed UTC examples depend on packaged orbital data. Clock-driven views may differ on another day.
