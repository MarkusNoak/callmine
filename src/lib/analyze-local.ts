import 'server-only'
import { z } from 'zod'

/**
 * Analys med en egen, öppen modell bakom ett OpenAI-kompatibelt
 * chat completions-API, det som llama.cpp server, Ollama och vLLM har.
 * Vanlig fetch, ingen SDK. Av som standard: ANALYZE_PROVIDER=local slår på den.
 *
 *   LOCAL_LLM_URL    API:ts bas, t.ex. http://127.0.0.1:8080/v1 (eller hela .../chat/completions)
 *   LOCAL_LLM_MODEL  modellens namn hos servern
 *   LOCAL_LLM_KEY    valfri nyckel, skickas som Authorization: Bearer
 *
 * Svaret ska vara JSON enligt analysens zod-schema. I första hand begärs det
 * med response_format json_schema, annars json_object och sist bara med
 * instruktioner i prompten. Svaret valideras med zod; är det ogiltigt körs ett
 * nytt försök med valideringsfelet, och blir det fel igen kastas ett tydligt fel.
 */

type Mode = 'json_schema' | 'json_object' | 'prompt'
const MODES: Mode[] = ['json_schema', 'json_object', 'prompt']

const DEFAULT_TIMEOUT_MS = 10 * 60 * 1000
const DEFAULT_MAX_TOKENS = 4096
const ATTEMPTS = 2

type Message = { role: 'system' | 'user' | 'assistant'; content: string }

export interface LocalModelConfig {
  endpoint: string
  model: string
  key?: string
  timeoutMs: number
  maxTokens: number
  temperature: number
  /** Tvinga ett sätt att begära JSON. Annars provas de i ordning. */
  mode?: Mode
}

export function localModelConfig(env: NodeJS.ProcessEnv = process.env): LocalModelConfig {
  const url = env.LOCAL_LLM_URL?.trim()
  const model = env.LOCAL_LLM_MODEL?.trim()
  if (!url) throw new Error('LOCAL_LLM_URL saknas (ANALYZE_PROVIDER=local)')
  if (!model) throw new Error('LOCAL_LLM_MODEL saknas (ANALYZE_PROVIDER=local)')
  const base = url.replace(/\/+$/, '')
  const mode = env.LOCAL_LLM_JSON_MODE?.trim() as Mode | undefined
  if (mode && !MODES.includes(mode)) throw new Error(`Okänt LOCAL_LLM_JSON_MODE: ${mode}`)
  return {
    endpoint: base.endsWith('/chat/completions') ? base : `${base}/chat/completions`,
    model,
    key: env.LOCAL_LLM_KEY?.trim() || undefined,
    timeoutMs: Number(env.LOCAL_LLM_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS,
    maxTokens: Number(env.LOCAL_LLM_MAX_TOKENS) || DEFAULT_MAX_TOKENS,
    temperature: env.LOCAL_LLM_TEMPERATURE ? Number(env.LOCAL_LLM_TEMPERATURE) : 0.2,
    mode,
  }
}

// Det sätt som servern senast klarade, så att varje analys inte provar om från början.
let workingMode: Mode | null = null

/** JSON-schemat för response_format och prompten, utan $schema-raden. */
function jsonSchema(schema: z.ZodType) {
  const out = { ...(z.toJSONSchema(schema) as Record<string, unknown>) }
  delete out.$schema
  return out
}

function responseFormat(mode: Mode, name: string, schema: Record<string, unknown>) {
  if (mode === 'json_schema') return { type: 'json_schema', json_schema: { name, schema, strict: true } }
  // Schemat i json_object förstås av llama.cpp-servrar och ignoreras av de flesta andra.
  if (mode === 'json_object') return { type: 'json_object', schema }
  return undefined
}

/** Ser felet ut som att servern inte kan response_format? Då provas nästa sätt. */
const unsupported = (status: number, body: string) =>
  [400, 404, 415, 422, 500, 501].includes(status) &&
  /response_format|json_schema|json_object|schema|grammar|not supported|unsupported|extra inputs/i.test(body)

interface ChatResult {
  content: string
  finishReason: string | null
}

async function chat(config: LocalModelConfig, messages: Message[], format: { name: string; schema: Record<string, unknown> }): Promise<ChatResult> {
  const order = config.mode ? [config.mode] : MODES.slice(MODES.indexOf(workingMode ?? 'json_schema'))
  let lastError = ''
  for (const mode of order) {
    let res: Response
    try {
      res = await fetch(config.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(config.key ? { Authorization: `Bearer ${config.key}` } : {}),
        },
        body: JSON.stringify({
          model: config.model,
          messages,
          temperature: config.temperature,
          max_tokens: config.maxTokens,
          stream: false,
          ...(responseFormat(mode, format.name, format.schema) ? { response_format: responseFormat(mode, format.name, format.schema) } : {}),
        }),
        signal: AbortSignal.timeout(config.timeoutMs),
      })
    } catch (err) {
      const reason = err instanceof Error ? (err.name === 'TimeoutError' ? `inget svar på ${config.timeoutMs / 1000} s` : err.message) : String(err)
      throw new Error(`Kunde inte nå den lokala modellen på ${config.endpoint}: ${reason}`)
    }
    const body = await res.text()
    if (!res.ok) {
      lastError = `${res.status}: ${body.slice(0, 300)}`
      if (!config.mode && mode !== 'prompt' && unsupported(res.status, body)) continue
      throw new Error(`Den lokala modellen svarade ${lastError}`)
    }
    workingMode = mode
    let data: { choices?: { message?: { content?: string | null }; finish_reason?: string | null }[] }
    try {
      data = JSON.parse(body)
    } catch {
      throw new Error(`Den lokala modellen gav inget giltigt API-svar: ${body.slice(0, 200)}`)
    }
    const choice = data.choices?.[0]
    return { content: choice?.message?.content ?? '', finishReason: choice?.finish_reason ?? null }
  }
  throw new Error(`Den lokala modellen tog inte emot någon begäran: ${lastError}`)
}

/** Plockar ut JSON-objektet ur svaret: utan tankekedja, kodstaket eller text runt omkring. */
export function extractJson(text: string): unknown {
  const cleaned = text.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/```(?:json)?/gi, '')
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('svaret innehöll inget JSON-objekt')
  try {
    return JSON.parse(cleaned.slice(start, end + 1))
  } catch (err) {
    throw new Error(`svaret var inte giltig JSON (${err instanceof Error ? err.message : err})`)
  }
}

/**
 * Kör prompten mot den lokala modellen och returnerar ett objekt som följer `schema`.
 * Ett nytt försök med valideringsfelet om första svaret är ogiltigt.
 */
export async function completeJsonLocally<T>(
  system: string,
  user: string,
  schema: z.ZodType<T>,
  name = 'analysis',
  config: LocalModelConfig = localModelConfig(),
): Promise<T> {
  const format = { name, schema: jsonSchema(schema) }
  const messages: Message[] = [
    {
      role: 'system',
      content: `${system}\n\nSvara med enbart ett JSON-objekt som följer JSON-schemat nedan: inga förklaringar, ingen markdown, alla fält med.\n<schema>\n${JSON.stringify(format.schema)}\n</schema>`,
    },
    { role: 'user', content: user },
  ]

  let problem = ''
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const { content, finishReason } = await chat(config, messages, format)
    if (finishReason === 'length') {
      throw new Error(`Den lokala modellens svar blev avklippt vid ${config.maxTokens} token. Höj LOCAL_LLM_MAX_TOKENS eller serverns kontext.`)
    }
    try {
      const parsed = schema.safeParse(extractJson(content))
      if (parsed.success) return parsed.data
      problem = z.prettifyError(parsed.error)
    } catch (err) {
      problem = err instanceof Error ? err.message : String(err)
    }
    messages.push(
      { role: 'assistant', content },
      {
        role: 'user',
        content: `Svaret följde inte schemat:\n${problem}\n\nSvara igen med hela JSON-objektet, rättat, och inget annat.`,
      },
    )
  }
  throw new Error(`Den lokala modellen (${config.model}) gav ingen giltig analys efter ${ATTEMPTS} försök: ${problem.slice(0, 500)}`)
}
