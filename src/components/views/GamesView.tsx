/**
 * Full-Screen Responsive Arcade Games Hub.
 * Lists all 16 endless offline typing games with visual thumbnails, theme-aware
 * subtle elevation, Profile Avatar unlock progress, and 1-click return to
 * Classic Typing.
 */

import { useEffect, useLayoutEffect, useRef, useState, type ComponentType } from 'react'
import {
  Anchor,
  ArrowDownToLine,
  Building2,
  Car,
  Check,
  Crosshair,
  Droplets,
  Eye,
  Flame,
  Footprints,
  Gamepad2,
  Gauge,
  GraduationCap,
  Grid2x2,
  Keyboard,
  Link2,
  Orbit,
  Play,
  Radio,
  Shield,
  Skull,
  Star,
  Swords,
  Target,
  Terminal,
  Trophy,
  Zap
} from 'lucide-react'
import { useLevelProgress } from '../../context/LevelProgressContext'
import {
  TRAINING_PACKS,
  getActiveTrainingPack,
  getArcadeLevelRequirement,
  getDetectedWeakKeys,
  loadDailyChallenges,
  loadGameScores,
  setActiveTrainingPack,
  syncGameScoresFromDb,
  syncWeakKeysCache,
  toggleFavoriteGameInDb,
  type GameId,
  type TrainingPackId
} from '../../engine'
import { getKeyStats, getMissedWords } from '../../lib/api'
import { subscribeDataChange } from '../../lib/dataBus'
import { LEVEL_COUNT } from '../../lib/levels'
import { cn } from '../../lib/utils'
import LevelArt from '../levels/LevelArt'
import GameThumbnail from '../games/GameThumbnail'
import AnagramBurstGame from '../games/anagram-burst/AnagramBurstGame'
import BossRaidGame from '../games/boss-raid/BossRaidGame'
import BrickBreakerGame from '../games/brick-breaker/BrickBreakerGame'
import CodeTerminalGame from '../games/code-terminal/CodeTerminalGame'
import CoreDefenseGame from '../games/core-defense/CoreDefenseGame'
import CyberDuelGame from '../games/cyber-duel/CyberDuelGame'
import DodgeStormGame from '../games/dodge-storm/DodgeStormGame'
import FallingWordsGame from '../games/falling-words/FallingWordsGame'
import FlameJumperGame from '../games/flame-jumper/FlameJumperGame'
import MemoryFlashGame from '../games/memory-flash/MemoryFlashGame'
import MirrorMindGame from '../games/mirror-mind/MirrorMindGame'
import NeonSnakeGame from '../games/neon-snake/NeonSnakeGame'
import PulseCadenceGame from '../games/pulse-cadence/PulseCadenceGame'
import RaindropsGame from '../games/raindrops/RaindropsGame'
import RooftopRunnerGame from '../games/rooftop-runner/RooftopRunnerGame'
import SkyTowerGame from '../games/sky-tower/SkyTowerGame'
import SpeedBlitzGame from '../games/speed-blitz/SpeedBlitzGame'
import StreetRacerGame from '../games/street-racer/StreetRacerGame'
import TrackRunnerGame from '../games/track-runner/TrackRunnerGame'
import WordChainGame from '../games/word-chain/WordChainGame'
import { GAMES } from '../games/registry'

const GAME_COMPONENTS: Record<GameId, ComponentType<{ onBack: () => void }>> = {
  'flame-jumper': FlameJumperGame,
  'neon-snake': NeonSnakeGame,
  'brick-breaker': BrickBreakerGame,
  'dodge-storm': DodgeStormGame,
  raindrops: RaindropsGame,
  'street-racer': StreetRacerGame,
  'cyber-duel': CyberDuelGame,
  'rooftop-runner': RooftopRunnerGame,
  'sky-tower': SkyTowerGame,
  'code-terminal': CodeTerminalGame,
  'falling-words': FallingWordsGame,
  'speed-blitz': SpeedBlitzGame,
  'memory-flash': MemoryFlashGame,
  'core-defense': CoreDefenseGame,
  'anagram-burst': AnagramBurstGame,
  'word-chain': WordChainGame,
  'track-runner': TrackRunnerGame,
  'boss-raid': BossRaidGame,
  'mirror-mind': MirrorMindGame,
  'pulse-cadence': PulseCadenceGame
}

const GAME_ICONS: Record<GameId, typeof Zap> = {
  'flame-jumper': Flame,
  'neon-snake': Gamepad2,
  'brick-breaker': Grid2x2,
  'dodge-storm': Orbit,
  raindrops: Droplets,
  'street-racer': Car,
  'cyber-duel': Swords,
  'rooftop-runner': Footprints,
  'sky-tower': Building2,
  'code-terminal': Terminal,
  'falling-words': ArrowDownToLine,
  'speed-blitz': Zap,
  'memory-flash': Eye,
  'core-defense': Shield,
  'anagram-burst': Anchor,
  'word-chain': Link2,
  'track-runner': Gauge,
  'boss-raid': Skull,
  'mirror-mind': Crosshair,
  'pulse-cadence': Radio
}

type ArcadeFilter = 'all' | 'action' | 'education' | 'favorites'

const ACTION_BADGES = new Set([
  'Action',
  'Arcade',
  'Survival',
  'Animated',
  'Racing',
  'Fighting',
  'Parkour',
  'Builder',
  'Defense',
  'Runner',
  'Combat',
  'Adventure',
  'Shooter',
  'Stealth',
  'RPG',
  'Naval'
])
const EDUCATION_BADGES = new Set([
  'Dev CLI',
  'Tempo',
  'Recall',
  'Puzzle',
  'Flow',
  'Reflex',
  'Rhythm',
  'Fantasy',
  'Optical'
])

let persistedGamesScrollTop = 0
let persistedGamesFilter: ArcadeFilter = 'all'

export default function GamesView({ onOpenClassic }: { onOpenClassic: () => void }) {
  const { currentLevel, completedCount, remainingCount } = useLevelProgress()
  const [activeGame, setActiveGame] = useState<GameId | null>(null)
  const [filter, setFilterState] = useState<ArcadeFilter>(persistedGamesFilter)
  const [trainingPack, setTrainingPack] = useState<TrainingPackId>(() => getActiveTrainingPack())
  const [scores, setScores] = useState(() => loadGameScores())
  const [daily, setDaily] = useState(() => loadDailyChallenges())
  const [weakKeys, setWeakKeys] = useState<string[]>(() => getDetectedWeakKeys(6))
  const scrollRef = useRef<HTMLDivElement>(null)
  const savedScrollTopRef = useRef(persistedGamesScrollTop)

  const setFilter = (next: ArcadeFilter) => {
    persistedGamesFilter = next
    setFilterState(next)
  }

  useEffect(() => {
    const syncAdaptiveKeys = () => {
      void Promise.all([getKeyStats(), getMissedWords(30)])
        .then(([ks, mw]) => {
          setWeakKeys(syncWeakKeysCache(ks, mw))
        })
        .catch(() => {
          setWeakKeys(getDetectedWeakKeys(6))
        })
    }

    void syncGameScoresFromDb().then(setScores)
    setDaily(loadDailyChallenges())
    setTrainingPack(getActiveTrainingPack())
    syncAdaptiveKeys()

    return subscribeDataChange(['games', 'keys', 'words', 'results'], () => {
      setScores(loadGameScores())
      setDaily(loadDailyChallenges())
      syncAdaptiveKeys()
    })
  }, [])

  // Restore exact scroll offset before paint whenever returning from a game or re-entering GamesView
  useLayoutEffect(() => {
    if (activeGame !== null) return
    const el = scrollRef.current
    if (!el) return
    const target = savedScrollTopRef.current
    el.scrollTop = target
    const raf = window.requestAnimationFrame(() => {
      if (scrollRef.current) scrollRef.current.scrollTop = target
    })
    return () => window.cancelAnimationFrame(raf)
  }, [activeGame])

  const openGame = (gameId: GameId) => {
    const currentScroll = scrollRef.current?.scrollTop ?? savedScrollTopRef.current
    savedScrollTopRef.current = currentScroll
    persistedGamesScrollTop = currentScroll
    setActiveGame(gameId)
  }

  const closeGame = () => {
    setActiveGame(null)
    setScores(loadGameScores())
    setDaily(loadDailyChallenges())
    setTrainingPack(getActiveTrainingPack())
    void syncGameScoresFromDb().then(setScores)
  }

  const handleSelectPack = (pack: TrainingPackId) => {
    setActiveTrainingPack(pack)
    setTrainingPack(pack)
  }

  const handleToggleFavorite = (gameId: GameId) => {
    void toggleFavoriteGameInDb(gameId).then(() => {
      setScores(loadGameScores())
    })
  }

  const requirement = getArcadeLevelRequirement(currentLevel.level)
  const favoriteCount = GAMES.filter((g) => scores[g.id]?.isFavorite).length

  // Keep card order stable when toggling favorites (never jump cards upward)
  const visibleGames =
    filter === 'favorites'
      ? GAMES.filter((g) => Boolean(scores[g.id]?.isFavorite))
      : filter === 'action'
        ? GAMES.filter((g) => ACTION_BADGES.has(g.accentBadge))
        : filter === 'education'
          ? GAMES.filter((g) => EDUCATION_BADGES.has(g.accentBadge))
          : GAMES

  if (activeGame) {
    const ActiveComponent = GAME_COMPONENTS[activeGame]
    return <ActiveComponent onBack={closeGame} />
  }

  return (
    <div
      ref={scrollRef}
      onScroll={(e) => {
        const top = e.currentTarget.scrollTop
        savedScrollTopRef.current = top
        persistedGamesScrollTop = top
      }}
      className="flex h-full min-h-0 w-full flex-col overflow-y-auto px-1 pb-6"
    >
      {/* Subtle Full-Width Top Bar */}
      <div className="fade-up flex flex-wrap items-center justify-between gap-4 border-b border-line/60 pb-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">
            arcade · {GAMES.length} offline games
          </p>
          <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-text sm:text-2xl">
            Typing Games
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Category Filter */}
          <div className="seg" role="tablist" aria-label="Filter games">
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'all'}
              data-active={filter === 'all'}
              onClick={() => setFilter('all')}
              className="pill !px-3 !py-1 !text-[11px] whitespace-nowrap"
            >
              All ({GAMES.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'action'}
              data-active={filter === 'action'}
              onClick={() => setFilter('action')}
              className="pill !px-3 !py-1 !text-[11px] whitespace-nowrap"
            >
              Action & Arcade
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'education'}
              data-active={filter === 'education'}
              onClick={() => setFilter('education')}
              className="pill !px-3 !py-1 !text-[11px] whitespace-nowrap"
            >
              Brain & Code
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'favorites'}
              data-active={filter === 'favorites'}
              onClick={() => setFilter('favorites')}
              className="pill !px-3 !py-1 !text-[11px] whitespace-nowrap"
            >
              <Star size={11} className={cn(filter === 'favorites' && 'fill-current')} />
              Favorites ({favoriteCount})
            </button>
          </div>

          {/* Compact Profile Avatar Progress Pill */}
          <div className="flex items-center gap-2.5 rounded-xl border border-line/70 bg-surface px-3 py-1.5 shadow-[0_6px_18px_-12px_var(--c-shadow-soft)]">
            <div className="h-8 w-8 shrink-0 overflow-hidden rounded-lg ring-1 ring-accent/40">
              <LevelArt level={currentLevel} eager />
            </div>
            <div className="text-left leading-tight">
              <div className="text-[10px] font-semibold text-text">
                Lvl {currentLevel.level}/{LEVEL_COUNT} · {currentLevel.name}
              </div>
              <div className="tnum flex items-center gap-1 text-[10px] text-sub">
                {remainingCount > 0 ? (
                  <>
                    <Target size={10} className="text-accent" />
                    <span>
                      {requirement.tierLabel}: {requirement.minWpm}wpm · {requirement.minAccuracy}%
                      · {requirement.minWords}w
                      {requirement.minCombo > 0 ? ` · ${requirement.minCombo}×` : ''}
                    </span>
                  </>
                ) : (
                  <span>All {completedCount} avatars unlocked</span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenClassic}
            className="btn !px-3.5 !py-2 !text-xs"
            title="Return to your default Classic Typing game"
          >
            <Keyboard size={14} /> Classic Typing
          </button>
        </div>
      </div>

      {/* Educational Training Pack Bar */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line/55 bg-surface/65 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <GraduationCap size={15} className="shrink-0 text-accent" />
          <span className="font-semibold text-text">Curriculum Pack:</span>
          {trainingPack === 'weak-keys' ? (
            <span className="text-sub">
              {weakKeys.length > 0 ? (
                <>
                  Targeting{' '}
                  <span className="font-mono font-semibold text-accent">
                    {weakKeys.map((k) => k.toUpperCase()).join(' · ')}
                  </span>
                </>
              ) : (
                'Complete a typing test to detect weak keys (using balanced words for now)'
              )}
            </span>
          ) : (
            <span className="hidden text-sub md:inline">
              {TRAINING_PACKS.find((p) => p.id === trainingPack)?.description}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {TRAINING_PACKS.map((pack) => {
            const active = pack.id === trainingPack
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => handleSelectPack(pack.id)}
                title={pack.description}
                className={cn(
                  'whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors',
                  active
                    ? 'bg-accent-soft text-accent'
                    : 'text-sub hover:bg-elevated/60 hover:text-text'
                )}
              >
                {pack.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Subtle Daily Bounties Strip */}
      <div className="mt-3 rounded-xl border border-line/50 bg-surface/50 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/35 pb-2">
          <div className="flex items-center gap-2 text-xs">
            <Trophy size={13} className="shrink-0 text-accent" />
            <span className="font-semibold text-text">Daily Bounties</span>
            <span className="tnum text-[11px] text-sub">
              {daily.completedCount}/{daily.totalCount} complete
            </span>
          </div>
          <div className="tnum flex items-center gap-3 text-[11px] text-faint">
            {daily.streakDays > 0 && (
              <span className="font-medium text-accent">{daily.streakDays}d bounty streak</span>
            )}
            <span>Resets daily · {daily.dateKey}</span>
          </div>
        </div>
        <div className="mt-2.5 grid gap-3 sm:grid-cols-3">
          {daily.challenges.map((item) => {
            const pct = Math.min(100, Math.round((item.progress / Math.max(1, item.target)) * 100))
            return (
              <div key={item.id} className="min-w-0">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span
                    className={cn(
                      'inline-flex min-w-0 items-center gap-1.5 truncate font-medium',
                      item.completed ? 'text-accent' : 'text-text'
                    )}
                  >
                    {item.completed && <Check size={11} className="shrink-0 text-accent" />}
                    <span className="truncate">{item.title}</span>
                  </span>
                  <span className="tnum shrink-0 text-[10px] text-sub">
                    {item.progress}/{item.target}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[10px] text-sub">{item.detail}</p>
                <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-elevated/80">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-300',
                      item.completed ? 'bg-accent' : 'bg-accent/70'
                    )}
                    style={{ width: `${Math.max(item.progress > 0 ? 6 : 0, pct)}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Full-Screen Responsive Card Grid */}
      {visibleGames.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center rounded-2xl border border-line/60 bg-surface/60 p-10 text-center">
          <Star size={24} className="text-faint" />
          <p className="mt-3 text-sm font-medium text-text">No favorite games yet</p>
          <p className="mt-1 text-xs text-sub">
            Click the star icon on any game card to pin it here for quick access.
          </p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="btn mt-4 !px-4 !py-2 !text-xs"
          >
            Browse all {GAMES.length} games
          </button>
        </div>
      ) : (
        <div className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {visibleGames.map((game) => {
            const Icon = GAME_ICONS[game.id]
            const record = scores[game.id]
            const fav = Boolean(record?.isFavorite)
            return (
              <div
                key={game.id}
                className={cn(
                  'group relative flex flex-col justify-between rounded-2xl border bg-surface p-4 transition-colors duration-150 hover:border-accent/40',
                  fav ? 'border-accent/45' : 'border-line/70'
                )}
              >
                <div>
                  <div className="relative">
                    <GameThumbnail gameId={game.id} />
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(game.id)}
                      title={fav ? 'Remove from favorites' : 'Pin as favorite'}
                      aria-label={fav ? `Unfavorite ${game.title}` : `Favorite ${game.title}`}
                      aria-pressed={fav}
                      className={cn(
                        'absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-lg border backdrop-blur transition-all',
                        fav
                          ? 'border-accent/60 bg-surface/95 text-accent'
                          : 'border-line/70 bg-surface/80 text-sub opacity-80 hover:border-accent/50 hover:text-accent group-hover:opacity-100'
                      )}
                    >
                      <Star size={13} className={cn(fav && 'fill-accent')} />
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                        <Icon size={14} />
                      </span>
                      <h2 className="truncate text-sm font-semibold text-text">{game.title}</h2>
                    </div>
                    <span className="shrink-0 rounded-full border border-line/70 bg-elevated/60 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-sub">
                      {game.accentBadge}
                    </span>
                  </div>

                  <p className="mt-1.5 text-[11px] font-medium text-accent">{game.tagline}</p>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-sub">
                    {game.description}
                  </p>
                </div>

                <div className="mt-4">
                  <div className="mb-3 grid grid-cols-3 gap-1.5 rounded-xl border border-line/55 bg-elevated/40 p-2 text-center">
                    <div>
                      <div className="tnum flex items-center justify-center gap-1 text-[11px] font-semibold text-accent">
                        <Trophy size={10} />
                        {record.bestScore.toLocaleString()}
                      </div>
                      <div className="mt-0.5 text-[8px] uppercase tracking-[0.12em] text-faint">
                        Best
                      </div>
                    </div>
                    <div>
                      <div className="tnum text-[11px] font-semibold text-text">
                        {record.bestWpm}
                      </div>
                      <div className="mt-0.5 text-[8px] uppercase tracking-[0.12em] text-faint">
                        WPM
                      </div>
                    </div>
                    <div>
                      <div className="tnum text-[11px] font-semibold text-text">{record.plays}</div>
                      <div className="mt-0.5 text-[8px] uppercase tracking-[0.12em] text-faint">
                        Runs
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openGame(game.id)}
                    className="btn btn-accent w-full justify-center !py-2 !text-xs"
                  >
                    <Play size={13} /> Play
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
