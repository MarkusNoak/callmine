/**
 * Snabbkontroll av toTurns: mellanslag med tidsstämpel får inte sträcka ut en
 * tur över tystnaden efter den, så att en paus på 3 s finns kvar i samtalsmåtten.
 *
 *   npx tsx scripts/check-turns.ts
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { toTurns, type SttWord } from '../src/lib/turns'
import { computeVoiceMetrics } from '../src/lib/voice-metrics'

const fixture = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'stt-pause.json'), 'utf8')) as { words: SttWord[] }
const turns = toTurns(fixture.words)

assert.equal(turns.length, 2, 'två turer, en per talare')
assert.deepEqual(
  turns.map((t) => [t.speaker, t.start, t.end, t.text]),
  [
    ['speaker_0', 0, 3, 'Kan ni bestämma er den veckan.'],
    ['speaker_1', 6, 7.3, 'Ja, det kan vi.'],
  ],
)

const metrics = computeVoiceMetrics(turns)
assert.deepEqual(metrics.longPauses, [{ at: 3, seconds: 3, brokenBy: 'speaker_1' }], 'pausen på 3 s finns kvar')
assert.equal(metrics.speakers.find((s) => s.speaker === 'speaker_0')?.talkSeconds, 3, 'taltiden räknas inte över tystnaden')

console.log('toTurns: ok, pausen på 3 s finns kvar')
