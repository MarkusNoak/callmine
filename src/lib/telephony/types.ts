/** Samtalets riktning sett från säljaren. */
export type CallDirection = 'inbound' | 'outbound' | 'unknown'

/**
 * Ett avslutat samtal med inspelning, översatt från operatörens format till
 * appens. Alla operatörer mappas hit innan samtalet sparas och analyseras.
 */
export interface ParsedCall {
  /** Operatörens id för samtalet eller inspelningen. Används mot dubbletter. */
  externalId: string
  recordingUrl: string
  from: string | null
  to: string | null
  direction: CallDirection
  /** ISO 8601. */
  startedAt: string | null
  durationSeconds: number | null
  agentEmail?: string | null
  agentName?: string | null
  /** Operatörsspecifika id:n som behövs för att komplettera samtalet senare. */
  meta?: Record<string, string>
}

export interface TelephonyProvider {
  id: string
  name: string
  /** Kontrollerar signatur eller delad hemlighet. rawBody är kroppen som text. */
  verify(request: Request, rawBody: string): boolean | Promise<boolean>
  /** Tolkar operatörens anrop. null betyder att anropet inte gäller en färdig inspelning. */
  parse(payload: Record<string, unknown>): ParsedCall | null
  /** Hämtar inspelningen med operatörens inloggning. Saknas den används vanlig fetch. */
  fetchRecording?(url: string): Promise<Response>
  /** Kompletterar samtalet med uppgifter som inte finns i anropet (t.ex. nummer). */
  enrich?(call: ParsedCall): Promise<ParsedCall>
  /** Listar inspelningar sedan en viss tidpunkt, för operatörer som stöder det. */
  listRecent?(since: Date): Promise<ParsedCall[]>
  /** Om operatörens nödvändiga miljövariabler är satta. */
  isConfigured(): boolean
  /**
   * Om anrop som inte kan tolkas ska kvitteras med 202 i stället för 400.
   * Operatörer som skickar många olika händelser ska inte få fel tillbaka.
   */
  ignoreUnparsed?: boolean
}
