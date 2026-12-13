/**
 * Arcade Games Hub — Lists all 10 endless offline typing games and shows
 * how every game run contributes to unlocking your next Profile Avatar level.
 */

import { useEffect, useState, type ComponentType } from 'react'
import {
  ArrowDownToLine,
  Building2,
  Car,
  Droplets,
  Eye,
  FlipHorizontal2,
  Footprints,
  Gauge,
  Keyboard,
  Link2,
  Play,
  Radio,
  Shield,
  Shuffle,
  Skull,
  Swords,
  Target,
  Trophy,
  Zap
} from 'lucide-react'
import { useLevelProgress } from '../../context/LevelProgressContext'
import {
  getArcadeLevelRequirement,
  loadGameScores,
  syncGameScoresFromDb,
  type GameId
} from '../../engine'
import { LEVEL_COUNT } from '../../lib/levels'
import LevelArt from '../levels/LevelArt'
import GameThumbnail from '../games/GameThumbnail'
import AnagramBurstGame from '../games/anagram-burst/AnagramBurstGame'
import BossRaidGame from '../games/boss-raid/BossRaidGame'
import CoreDefenseGame from '../games/core-defense/CoreDefenseGame'
import CyberDuelGame from '../games/cyber-duel/CyberDuelGame'
import FallingWordsGame from '../games/falling-words/FallingWordsGame'
import MemoryFlashGame from '../games/memory-flash/MemoryFlashGame'
import MirrorMindGame from '../games/mirror-mind/MirrorMindGame'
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
  raindrops: RaindropsGame,
  'street-racer': StreetRacerGame,
  'cyber-duel': CyberDuelGame,
  'rooftop-runner': RooftopRunnerGame,
  'sky-tower': SkyTowerGame,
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
  raindrops: Droplets,
  'street-racer': Car,
  'cyber-duel': Swords,
  'rooftop-runner': Footprints,
  'sky-tower': Building2,
  'falling-words': ArrowDownToLine,
  'speed-blitz': Zap,
  'memory-flash': Eye,
  'core-defense': Shield,
  'anagram-burst': Shuffle,
  'word-chain': Link2,
  'track-runner': Gauge,
  'boss-raid': Skull,
  'mirror-mind': FlipHorizontal2,
  'pulse-cadence': Radio
}

export default function GamesView({ onOpenClassic }: { onOpenClassic: () => void }) {
  const { currentLevel, completedCount, remainingCount } = useLevelProgress()
  const [activeGame, setActiveGame] = useState<GameId | null>(null)
  const [scores, setScores] = useState(() => loadGameScores())

  useEffect(() => {
    void syncGameScoresFromDb().then(setScores)
  }, [])

  const closeGame = () => {
    setActiveGame(null)
    setScores(loadGameScores())
    void syncGameScoresFromDb().then(setScores)
  }

  const requirement = getArcadeLevelRequirement(currentLevel.level)

  if (activeGame) {
    const ActiveComponent = GAME_COMPONENTS[activeGame]
    return <ActiveComponent onBack={closeGame} />
  }

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-[1160px] flex-col overflow-y-auto pb-8">
      <div className="fade-up flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">
            arcade · {GAMES.length} endless games
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-text sm:text-3xl">
            Typing Games
          </h1>
          <p className="mt-1.5 text-sm text-sub">
            All offline, all endless, powered by one shared engine. Every game unlocks your next
            Profile Avatar level.
          </p>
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

      {/* Profile Avatar Level Progress Banner */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line/60 bg-surface/80 p-4">
        <div className="flex items-center gap-3.5">
          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl ring-1 ring-accent/45">
            <LevelArt level={currentLevel} eager />
          </div>
          <div>
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em]">
              <span className="text-accent">
                {remainingCount === 0
                  ? 'All avatars unlocked'
                  : `Profile Avatar · Level ${currentLevel.level}/${LEVEL_COUNT}`}
              </span>
              <span className="rounded-full bg-elevated px-2 py-0.5 text-[9px] text-sub">
                {requirement.tierLabel}
              </span>
            </div>
            <div className="mt-0.5 text-sm font-semibold text-text">
              {currentLevel.name} ({completedCount}/{LEVEL_COUNT} unlocked)
            </div>
          </div>
        </div>

        {remainingCount > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-sub">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent-soft px-3 py-1 font-medium text-accent">
              <Target size={12} /> Next unlock: {requirement.minWpm} WPM · {requirement.minAccuracy}%
              acc · {requirement.minWords} words
              {requirement.minCombo > 0 ? ` · ${requirement.minCombo}× combo` : ''}
            </span>
          </div>
        )}
      </div>

      {/* 10-Game Grid */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {GAMES.map((game) => {
          const Icon = GAME_ICONS[game.id]
          const record = scores[game.id]
          return (
            <div
              key={game.id}
              className="group flex flex-col justify-between rounded-2xl border border-line/60 bg-surface/80 p-5 transition-all duration-150 hover:border-accent/45 hover:bg-surface"
            >
              <div>
                {/* Visual thumbnail preview */}
                <GameThumbnail gameId={game.id} />

                <div className="mt-3.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent">
                      <Icon size={14} />
                    </span>
                    <h2 className="text-sm font-semibold text-text">{game.title}</h2>
                  </div>
                  <span className="rounded-full border border-line/60 bg-elevated/40 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-sub">
                    {game.accentBadge}
                  </span>
                </div>

                <p className="mt-1.5 text-xs font-medium text-accent/90">{game.tagline}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-sub">{game.description}</p>
              </div>

              <div className="mt-5">
                <div className="mb-3.5 grid grid-cols-3 gap-2 rounded-xl border border-line/45 bg-elevated/25 p-2 text-center">
                  <div>
                    <div className="tnum flex items-center justify-center gap-1 text-xs font-semibold text-accent">
                      <Trophy size={11} />
                      {record.bestScore.toLocaleString()}
                    </div>
                    <div className="mt-0.5 text-[9px] uppercase tracking-[0.12em] text-faint">
                      Best
                    </div>
                  </div>
                  <div>
                    <div className="tnum text-xs font-semibold text-text">{record.bestWpm}</div>
                    <div className="mt-0.5 text-[9px] uppercase tracking-[0.12em] text-faint">
                      WPM
                    </div>
                  </div>
                  <div>
                    <div className="tnum text-xs font-semibold text-text">{record.plays}</div>
                    <div className="mt-0.5 text-[9px] uppercase tracking-[0.12em] text-faint">
                      Runs
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveGame(game.id)}
                  className="btn btn-accent w-full justify-center"
                >
                  <Play size={14} /> Play {game.title}
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
