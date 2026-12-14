/**
 * Lightweight real-time client data event bus & user profile metadata store.
 * Every mutation across tests, arcade games, levels, key stats, missed words,
 * and profile preferences broadcasts immediately so Profile, History, Games,
 * and Settings stay synchronized live without manual reloads.
 */

export type DataTopic = 'results' | 'games' | 'levels' | 'keys' | 'words' | 'profile' | 'all'

type Listener = (topic: DataTopic) => void

const listeners = new Set<Listener>()

const STORAGE_TOPIC_MAP: Record<string, DataTopic> = {
  'tz.results': 'results',
  'tz.gameScores.v1': 'games',
  'tz.levels': 'levels',
  'tz.keyStats': 'keys',
  'tz.missedWords': 'words',
  'tz.profile.v1': 'profile',
  'tz.selectedAvatarLevel': 'profile'
}

let storageBound = false

function bindStorageListener(): void {
  if (storageBound || typeof window === 'undefined') return
  storageBound = true
  window.addEventListener('storage', (event) => {
    const topic = (event.key && STORAGE_TOPIC_MAP[event.key]) || 'all'
    for (const listener of listeners) {
      listener(topic)
    }
  })
}

export function emitDataChange(topic: DataTopic): void {
  for (const listener of listeners) {
    listener(topic)
  }
}

export function subscribeDataChange(
  topics: readonly DataTopic[],
  callback: (topic: DataTopic) => void
): () => void {
  bindStorageListener()
  const filter = new Set<DataTopic>(topics)
  const handler: Listener = (incoming) => {
    if (incoming === 'all' || filter.has('all') || filter.has(incoming)) {
      callback(incoming)
    }
  }
  listeners.add(handler)
  return () => {
    listeners.delete(handler)
  }
}

/* ── User Profile Metadata ──────────────────────────────────────────────────── */

export interface UserProfile {
  displayName: string
  handle: string
  bio: string
  goalWpm: number
  coverPreset: 'desk' | 'slate' | 'amber'
  customCoverUrl: string | null
  joinedAt: string
}

const PROFILE_KEY = 'tz.profile.v1'

export function defaultUserProfile(): UserProfile {
  return {
    displayName: 'TypingZone Player',
    handle: 'typist',
    bio: 'Building speed, clean accuracy, and real-world keyboard fluency every day.',
    goalWpm: 90,
    coverPreset: 'desk',
    customCoverUrl: null,
    joinedAt: new Date().toISOString()
  }
}

export function loadUserProfile(): UserProfile {
  const base = defaultUserProfile()
  try {
    const raw = globalThis.localStorage?.getItem(PROFILE_KEY)
    if (!raw) {
      globalThis.localStorage?.setItem(PROFILE_KEY, JSON.stringify(base))
      return base
    }
    const parsed = JSON.parse(raw) as Partial<UserProfile>
    return {
      displayName:
        typeof parsed.displayName === 'string' && parsed.displayName.trim()
          ? parsed.displayName.trim().slice(0, 48)
          : base.displayName,
      handle:
        typeof parsed.handle === 'string' && parsed.handle.trim()
          ? parsed.handle
              .trim()
              .replace(/^@+/, '')
              .replace(/[^a-zA-Z0-9._-]/g, '')
              .slice(0, 24) || base.handle
          : base.handle,
      bio: typeof parsed.bio === 'string' ? parsed.bio.slice(0, 180) : base.bio,
      goalWpm:
        typeof parsed.goalWpm === 'number' && Number.isFinite(parsed.goalWpm)
          ? Math.max(20, Math.min(250, Math.round(parsed.goalWpm)))
          : base.goalWpm,
      coverPreset:
        parsed.coverPreset === 'slate' || parsed.coverPreset === 'amber'
          ? parsed.coverPreset
          : 'desk',
      customCoverUrl:
        typeof parsed.customCoverUrl === 'string' && parsed.customCoverUrl.startsWith('data:image/')
          ? parsed.customCoverUrl
          : null,
      joinedAt: typeof parsed.joinedAt === 'string' ? parsed.joinedAt : base.joinedAt
    }
  } catch {
    return base
  }
}

export function saveUserProfile(patch: Partial<UserProfile>): UserProfile {
  const current = loadUserProfile()
  const next: UserProfile = {
    ...current,
    displayName:
      patch.displayName !== undefined
        ? patch.displayName.trim().slice(0, 48) || current.displayName
        : current.displayName,
    handle:
      patch.handle !== undefined
        ? patch.handle
            .trim()
            .replace(/^@+/, '')
            .replace(/[^a-zA-Z0-9._-]/g, '')
            .slice(0, 24) || current.handle
        : current.handle,
    bio: patch.bio !== undefined ? patch.bio.trim().slice(0, 180) : current.bio,
    goalWpm:
      patch.goalWpm !== undefined && Number.isFinite(patch.goalWpm)
        ? Math.max(20, Math.min(250, Math.round(patch.goalWpm)))
        : current.goalWpm,
    coverPreset: patch.coverPreset ?? current.coverPreset,
    customCoverUrl:
      patch.customCoverUrl !== undefined ? patch.customCoverUrl : current.customCoverUrl
  }
  try {
    globalThis.localStorage?.setItem(PROFILE_KEY, JSON.stringify(next))
  } catch {
    // ignore quota errors
  }
  emitDataChange('profile')
  return next
}
