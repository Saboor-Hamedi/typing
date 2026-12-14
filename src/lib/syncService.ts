import {
  exportAllLocalData,
  getHistory,
  getKeyStats,
  getLessonProgress,
  getLevels,
  getMissedWords,
  importAllLocalData,
  isTauri,
  loadAllSettings,
  persistAllSettings
} from './api'
import type {
  KeyStatRecord,
  LessonProgressRecord,
  LevelRecord,
  MissedWordRecord,
  Settings,
  TestResult
} from '../types'
import { DEFAULT_SETTINGS } from '../types'

/**
 * Versioned user data snapshot suitable for both local JSON backup
 * and remote cloud/GitHub sync adapters.
 */
export interface TypingSyncSnapshot {
  schemaVersion: 1
  exportedAt: string
  runtime: 'tauri' | 'web'
  settings: Partial<Settings>
  results: TestResult[]
  keyStats: KeyStatRecord[]
  missedWords: MissedWordRecord[]
  lessons: LessonProgressRecord[]
  levels: LevelRecord[]
}

export interface SyncProviderAccount {
  id: string
  provider: 'github' | 'custom'
  displayName: string
  avatarUrl?: string
}

export interface SyncPullResult {
  snapshot: TypingSyncSnapshot | null
  remoteUpdatedAt: string | null
}

export interface SyncPushResult {
  syncedAt: string
  bytes: number
}

/**
 * Pluggable cloud sync interface. Implementations (e.g., GitHub Gist/OAuth
 * or a custom REST/SQLite backend) can be registered without modifying UI code.
 */
export interface CloudSyncProvider {
  readonly id: string
  readonly name: string
  isAuthenticated: () => Promise<boolean>
  getAccount: () => Promise<SyncProviderAccount | null>
  pullSnapshot: () => Promise<SyncPullResult>
  pushSnapshot: (snapshot: TypingSyncSnapshot) => Promise<SyncPushResult>
}

let activeProvider: CloudSyncProvider | null = null

export function registerSyncProvider(provider: CloudSyncProvider | null): void {
  activeProvider = provider
}

export function getSyncProvider(): CloudSyncProvider | null {
  return activeProvider
}

export function getStorageBackendInfo(): {
  runtime: 'tauri' | 'web'
  engine: 'sqlite' | 'localStorage'
  cloudSyncConfigured: boolean
} {
  const desktop = isTauri()
  return {
    runtime: desktop ? 'tauri' : 'web',
    engine: desktop ? 'sqlite' : 'localStorage',
    cloudSyncConfigured: activeProvider !== null
  }
}

/**
 * Collects a complete, strongly-typed snapshot from the active local persistence
 * layer (Tauri SQLite in desktop mode, localStorage in browser mode).
 */
export async function buildSyncSnapshot(): Promise<TypingSyncSnapshot> {
  const [settings, results, keyStats, missedWords, lessons, levels] = await Promise.all([
    loadAllSettings().catch(() => ({})),
    getHistory(1000).catch(() => []),
    getKeyStats().catch(() => []),
    getMissedWords(200).catch(() => []),
    getLessonProgress().catch(() => []),
    getLevels().catch(() => [])
  ])

  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    runtime: isTauri() ? 'tauri' : 'web',
    settings,
    results,
    keyStats,
    missedWords,
    lessons,
    levels
  }
}

/**
 * Exports local persistence data as formatted JSON.
 */
export function exportLocalSnapshotJson(): string {
  return exportAllLocalData()
}

/**
 * Restores a previously exported local backup JSON into local storage.
 */
export function importLocalSnapshotJson(jsonText: string): { importedKeys: number } {
  return importAllLocalData(jsonText)
}

/**
 * Applies settings from an external sync snapshot safely merged with defaults.
 */
export async function applySyncedSettings(partial: Partial<Settings>): Promise<Settings> {
  const merged: Settings = { ...DEFAULT_SETTINGS, ...partial }
  await persistAllSettings(merged)
  return merged
}

/**
 * Pushes the current local snapshot to the registered cloud sync provider, if configured.
 */
export async function syncToCloud(): Promise<SyncPushResult | null> {
  if (!activeProvider) return null
  const authenticated = await activeProvider.isAuthenticated()
  if (!authenticated) return null
  const snapshot = await buildSyncSnapshot()
  return activeProvider.pushSnapshot(snapshot)
}
