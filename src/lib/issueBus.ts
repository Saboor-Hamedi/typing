export type IssueLevel = 'error' | 'warning' | 'info'

export interface IssuePayload {
  level: IssueLevel
  message: string
  detail?: string
  source?: string
}

export function emitIssue(payload: IssuePayload): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<IssuePayload>('tz:issue', { detail: payload }))
}
