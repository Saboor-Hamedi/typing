/**
 * Shared offline word dispenser used by every arcade typing game.
 * Supports educational domain packs (Core English, Engineering & Code,
 * Medical & Science, Finance & Law, and Adaptive Weak-Keys Coach),
 * length bounds, starting-letter filtering, and collision avoidance.
 */

import { FALLBACK_WORDS } from '../lib/words'
import type { Difficulty } from '../types'

export type TrainingPackId = 'standard' | 'code' | 'science' | 'business' | 'weak-keys'

export interface TrainingPackMeta {
  id: TrainingPackId
  label: string
  shortLabel: string
  description: string
}

export const TRAINING_PACKS: TrainingPackMeta[] = [
  {
    id: 'standard',
    label: 'Core English',
    shortLabel: 'Core',
    description: 'Balanced everyday vocabulary for speed and rhythm'
  },
  {
    id: 'code',
    label: 'Code & Dev',
    shortLabel: 'Code',
    description: 'Real engineering terms across APIs, databases, Git, and cloud'
  },
  {
    id: 'science',
    label: 'Science & Med',
    shortLabel: 'Science',
    description: 'Biology, physics, chemistry, and medical terminology'
  },
  {
    id: 'business',
    label: 'Finance & Law',
    shortLabel: 'Business',
    description: 'Corporate finance, legal, strategy, and economics vocabulary'
  },
  {
    id: 'weak-keys',
    label: 'My Weak Keys',
    shortLabel: 'Weak Keys',
    description: 'Builds waves heavy with your lowest-accuracy keys and missed words'
  }
]

const PACK_STORAGE_KEY = 'tz.trainingPack.v1'

const CODE_WORDS = [
  'api',
  'app',
  'arg',
  'array',
  'async',
  'auth',
  'await',
  'bash',
  'binary',
  'branch',
  'buffer',
  'build',
  'byte',
  'cache',
  'cargo',
  'class',
  'cli',
  'client',
  'clone',
  'cloud',
  'cluster',
  'codec',
  'commit',
  'compile',
  'config',
  'const',
  'cookie',
  'cursor',
  'daemon',
  'debug',
  'decode',
  'deploy',
  'diff',
  'docker',
  'domain',
  'driver',
  'edge',
  'encode',
  'engine',
  'enum',
  'error',
  'event',
  'export',
  'fetch',
  'field',
  'filter',
  'flags',
  'float',
  'frame',
  'future',
  'gateway',
  'git',
  'graph',
  'guard',
  'handler',
  'hash',
  'header',
  'heap',
  'hook',
  'host',
  'http',
  'image',
  'import',
  'index',
  'input',
  'insert',
  'intent',
  'json',
  'kernel',
  'key',
  'lambda',
  'layer',
  'layout',
  'ledger',
  'linter',
  'linux',
  'loader',
  'local',
  'lock',
  'logger',
  'loop',
  'macro',
  'malloc',
  'mapper',
  'matrix',
  'memory',
  'merge',
  'method',
  'metric',
  'minify',
  'mock',
  'model',
  'module',
  'mount',
  'mutex',
  'native',
  'network',
  'node',
  'null',
  'object',
  'offset',
  'option',
  'origin',
  'output',
  'packet',
  'param',
  'parse',
  'patch',
  'path',
  'payload',
  'pixel',
  'plugin',
  'pointer',
  'policy',
  'port',
  'prefix',
  'prisma',
  'probe',
  'process',
  'profile',
  'promise',
  'props',
  'proto',
  'proxy',
  'public',
  'pulse',
  'python',
  'query',
  'queue',
  'quote',
  'radix',
  'react',
  'rebase',
  'record',
  'redis',
  'reduce',
  'regex',
  'relay',
  'release',
  'remote',
  'render',
  'repo',
  'request',
  'reset',
  'result',
  'retry',
  'return',
  'route',
  'router',
  'runtime',
  'rust',
  'sandbox',
  'scalar',
  'schema',
  'scope',
  'script',
  'search',
  'secret',
  'sector',
  'select',
  'semver',
  'sender',
  'server',
  'session',
  'shader',
  'shard',
  'shell',
  'shield',
  'shift',
  'signal',
  'slice',
  'socket',
  'source',
  'spawn',
  'sprint',
  'sqlite',
  'stack',
  'stage',
  'state',
  'static',
  'status',
  'stream',
  'string',
  'struct',
  'style',
  'submit',
  'switch',
  'symbol',
  'sync',
  'syntax',
  'system',
  'table',
  'target',
  'tensor',
  'thread',
  'throw',
  'timer',
  'token',
  'trace',
  'trait',
  'tree',
  'trigger',
  'tuple',
  'type',
  'union',
  'update',
  'upload',
  'uptime',
  'usage',
  'user',
  'value',
  'vector',
  'vendor',
  'verify',
  'version',
  'vertex',
  'view',
  'virtual',
  'vite',
  'volume',
  'wasm',
  'watch',
  'webhook',
  'widget',
  'window',
  'worker',
  'yield'
]

const SCIENCE_WORDS = [
  'acid',
  'allele',
  'alpha',
  'amino',
  'ampere',
  'anatomy',
  'anion',
  'aorta',
  'apex',
  'artery',
  'atom',
  'atrium',
  'aurora',
  'axon',
  'base',
  'beta',
  'biome',
  'blood',
  'bond',
  'bone',
  'boson',
  'brain',
  'calcium',
  'caloric',
  'carbon',
  'cardiac',
  'cell',
  'celsius',
  'charge',
  'chiral',
  'chrome',
  'cilia',
  'clone',
  'cobalt',
  'codon',
  'comet',
  'copper',
  'core',
  'cornea',
  'corona',
  'cortex',
  'cosmic',
  'crater',
  'crust',
  'crystal',
  'current',
  'cycle',
  'decay',
  'delta',
  'density',
  'dermal',
  'diode',
  'dipole',
  'dna',
  'doppler',
  'dose',
  'duct',
  'eclipse',
  'ecology',
  'eddy',
  'egg',
  'elastic',
  'electron',
  'element',
  'embryo',
  'energy',
  'entropy',
  'enzyme',
  'epoch',
  'equator',
  'erosion',
  'ether',
  'fission',
  'flora',
  'fluid',
  'flux',
  'focus',
  'force',
  'fossil',
  'fungi',
  'fusion',
  'galaxy',
  'gamete',
  'gamma',
  'gas',
  'gene',
  'genome',
  'genus',
  'geode',
  'gland',
  'glial',
  'glucose',
  'gravity',
  'helium',
  'helix',
  'heme',
  'hertz',
  'hormone',
  'host',
  'hybrid',
  'hydro',
  'immune',
  'impulse',
  'inertia',
  'ion',
  'iris',
  'iron',
  'isomer',
  'isotope',
  'joule',
  'kelvin',
  'kidney',
  'kinetic',
  'laser',
  'lava',
  'lens',
  'lepton',
  'lichen',
  'ligand',
  'light',
  'lipid',
  'liquid',
  'lithium',
  'liver',
  'lobe',
  'lunar',
  'lung',
  'lymph',
  'magma',
  'magnet',
  'mantle',
  'marrow',
  'mass',
  'matter',
  'meiosis',
  'memory',
  'mercury',
  'meson',
  'metal',
  'meteor',
  'metric',
  'microbe',
  'mineral',
  'mitosis',
  'molar',
  'mole',
  'moon',
  'motor',
  'muscle',
  'mutant',
  'myelin',
  'nebula',
  'nerve',
  'neuron',
  'neutral',
  'neutron',
  'newton',
  'nickel',
  'nitrate',
  'node',
  'nuclear',
  'nuclei',
  'nucleus',
  'ohm',
  'optic',
  'orbit',
  'organ',
  'osmosis',
  'ovary',
  'oxide',
  'oxygen',
  'ozone',
  'particle',
  'pascal',
  'pelvis',
  'peptide',
  'period',
  'petal',
  'pharynx',
  'phase',
  'phenol',
  'phloem',
  'photon',
  'phylum',
  'physics',
  'planet',
  'plasma',
  'plate',
  'polar',
  'pollen',
  'polymer',
  'pore',
  'prism',
  'protein',
  'proton',
  'pulsar',
  'pulse',
  'pupil',
  'quantum',
  'quark',
  'quartz',
  'quasar',
  'radar',
  'radial',
  'radian',
  'radio',
  'radium',
  'radius',
  'react',
  'reef',
  'reflex',
  'renal',
  'resin',
  'retina',
  'ribose',
  'rna',
  'root',
  'rotor',
  'saline',
  'salt',
  'sample',
  'scalar',
  'scale',
  'seed',
  'seismic',
  'sensor',
  'serum',
  'signal',
  'silica',
  'silicon',
  'sine',
  'sinus',
  'skull',
  'sodium',
  'solar',
  'solid',
  'solute',
  'solvent',
  'sonar',
  'sonic',
  'species',
  'spectra',
  'sphere',
  'spin',
  'spinal',
  'spore',
  'star',
  'static',
  'stem',
  'steroid',
  'stoma',
  'strata',
  'sulfur',
  'synapse',
  'tectonic',
  'tendon',
  'tesla',
  'thermal',
  'thorax',
  'thyroid',
  'tidal',
  'tissue',
  'titan',
  'torque',
  'toxin',
  'trachea',
  'trait',
  'trophic',
  'tumor',
  'ulna',
  'umbra',
  'uranium',
  'urea',
  'vaccine',
  'vacuole',
  'vacuum',
  'valence',
  'valve',
  'vapor',
  'vector',
  'vein',
  'venom',
  'venous',
  'ventral',
  'vernal',
  'vertex',
  'vesicle',
  'vessel',
  'villus',
  'viral',
  'virus',
  'vision',
  'vital',
  'vitamin',
  'volt',
  'volume',
  'vortex',
  'watt',
  'wave',
  'xylem',
  'yeast',
  'zenith',
  'zinc',
  'zygote'
]

const BUSINESS_WORDS = [
  'account',
  'accrual',
  'acquire',
  'action',
  'actuary',
  'agency',
  'agenda',
  'agent',
  'align',
  'allot',
  'alpha',
  'amend',
  'analyst',
  'annual',
  'annuity',
  'appeal',
  'arbiter',
  'asset',
  'assign',
  'audit',
  'award',
  'backup',
  'balance',
  'ballot',
  'bank',
  'banking',
  'bargain',
  'barrier',
  'basis',
  'bearing',
  'benefit',
  'beta',
  'bidder',
  'billing',
  'board',
  'bond',
  'bonus',
  'book',
  'brand',
  'breach',
  'brief',
  'broker',
  'budget',
  'bullish',
  'bundle',
  'bureau',
  'buyer',
  'bylaw',
  'cadence',
  'capital',
  'capex',
  'carrier',
  'cartel',
  'cash',
  'ceiling',
  'channel',
  'charter',
  'check',
  'churn',
  'claim',
  'clause',
  'clear',
  'client',
  'closing',
  'cohort',
  'commerce',
  'commit',
  'company',
  'comply',
  'consent',
  'consul',
  'contract',
  'control',
  'convert',
  'costing',
  'counsel',
  'coupon',
  'court',
  'covenant',
  'credit',
  'crisis',
  'currency',
  'custody',
  'custom',
  'cycle',
  'damages',
  'dealer',
  'debit',
  'debt',
  'debtor',
  'decree',
  'deed',
  'default',
  'defense',
  'deficit',
  'deliver',
  'demand',
  'deposit',
  'deputy',
  'derive',
  'direct',
  'dispute',
  'dividend',
  'docket',
  'dollar',
  'draft',
  'duties',
  'earning',
  'economy',
  'edifice',
  'edition',
  'endorse',
  'entity',
  'equity',
  'escrow',
  'estate',
  'ethics',
  'euro',
  'evict',
  'exchange',
  'excise',
  'execute',
  'exempt',
  'expense',
  'export',
  'factor',
  'fair',
  'federal',
  'fee',
  'felony',
  'fiat',
  'filing',
  'finance',
  'finding',
  'firm',
  'fiscal',
  'fixed',
  'float',
  'floor',
  'flow',
  'focus',
  'forfeit',
  'format',
  'forum',
  'founder',
  'fraud',
  'freight',
  'fund',
  'funding',
  'future',
  'gain',
  'goods',
  'govern',
  'grant',
  'gross',
  'growth',
  'guaranty',
  'guild',
  'hedge',
  'heir',
  'holding',
  'import',
  'income',
  'index',
  'indict',
  'inflow',
  'inquest',
  'insure',
  'interest',
  'interim',
  'invoice',
  'issue',
  'issuer',
  'item',
  'joint',
  'journal',
  'judge',
  'juror',
  'jury',
  'justice',
  'labor',
  'law',
  'lawful',
  'lawsuit',
  'lawyer',
  'lease',
  'ledger',
  'legacy',
  'legal',
  'lender',
  'lessee',
  'lessor',
  'letter',
  'levy',
  'liable',
  'license',
  'lien',
  'limit',
  'liquid',
  'listing',
  'loan',
  'lobby',
  'loss',
  'lump',
  'macro',
  'margin',
  'market',
  'markup',
  'mature',
  'mediate',
  'memo',
  'mentor',
  'merger',
  'metric',
  'micro',
  'mint',
  'mission',
  'model',
  'money',
  'monopoly',
  'motion',
  'mutual',
  'net',
  'nexus',
  'nominee',
  'notary',
  'note',
  'notice',
  'offer',
  'office',
  'offset',
  'onboard',
  'opex',
  'option',
  'order',
  'output',
  'owner',
  'package',
  'pact',
  'paid',
  'panel',
  'parity',
  'partner',
  'patent',
  'pay',
  'payable',
  'payee',
  'payment',
  'payroll',
  'penalty',
  'pension',
  'permit',
  'pledge',
  'policy',
  'pool',
  'port',
  'premium',
  'price',
  'pricing',
  'prime',
  'prior',
  'private',
  'probate',
  'proceed',
  'product',
  'profit',
  'project',
  'promise',
  'proof',
  'proxy',
  'public',
  'quarter',
  'quorum',
  'quota',
  'quote',
  'rally',
  'rate',
  'rating',
  'ratio',
  'rebate',
  'receipt',
  'record',
  'recoup',
  'redeem',
  'refund',
  'regime',
  'region',
  'remit',
  'renewal',
  'rent',
  'rental',
  'report',
  'reserve',
  'retail',
  'retain',
  'return',
  'revenue',
  'review',
  'revoke',
  'rider',
  'rights',
  'risk',
  'roster',
  'royalty',
  'ruling',
  'salary',
  'sale',
  'sales',
  'sample',
  'sanction',
  'saving',
  'scale',
  'scheme',
  'scope',
  'scrip',
  'seal',
  'sector',
  'secure',
  'seller',
  'senior',
  'series',
  'service',
  'settle',
  'share',
  'shift',
  'short',
  'signer',
  'sinking',
  'slate',
  'solvency',
  'source',
  'sovereign',
  'specie',
  'spend',
  'split',
  'sponsor',
  'spot',
  'spread',
  'staff',
  'stake',
  'stamp',
  'status',
  'statute',
  'stock',
  'store',
  'stripe',
  'sublet',
  'submit',
  'subsidy',
  'sue',
  'suit',
  'sum',
  'summons',
  'supply',
  'surety',
  'surplus',
  'survey',
  'swap',
  'syndic',
  'synergy',
  'target',
  'tariff',
  'tax',
  'taxable',
  'teller',
  'tenant',
  'tender',
  'tenure',
  'term',
  'terms',
  'testify',
  'thrift',
  'ticker',
  'tier',
  'title',
  'token',
  'toll',
  'tort',
  'total',
  'trade',
  'trader',
  'tranche',
  'transit',
  'treaty',
  'trend',
  'trial',
  'tribute',
  'trust',
  'trustee',
  'turn',
  'under',
  'union',
  'unit',
  'unpaid',
  'upside',
  'usage',
  'usury',
  'utility',
  'valid',
  'value',
  'vendor',
  'venture',
  'venue',
  'verdict',
  'vest',
  'vesting',
  'veto',
  'viable',
  'visa',
  'volume',
  'voucher',
  'wage',
  'waiver',
  'warrant',
  'wealth',
  'weight',
  'welfare',
  'whole',
  'will',
  'wire',
  'witness',
  'work',
  'worth',
  'writ',
  'yield'
]

const WEAK_CACHE_KEY = 'tz.weakKeysCache.v1'

let cachedWeakKeys: string[] = []
let cachedMissedWords: string[] = []

export function syncWeakKeysCache(
  keyStats: Array<{ key: string; hits: number; misses: number; accuracy?: number }>,
  missedWords: Array<{ word: string; misses: number }> = []
): string[] {
  const rankedKeys = keyStats
    .filter((entry) => /^[a-z]$/.test(entry.key.toLowerCase()) && entry.misses > 0)
    .map((entry) => {
      const total = Math.max(1, entry.hits + entry.misses)
      const acc = entry.accuracy !== undefined ? entry.accuracy : (entry.hits / total) * 100
      return { key: entry.key.toLowerCase(), acc, misses: entry.misses }
    })
    .sort((a, b) => a.acc - b.acc || b.misses - a.misses)
    .slice(0, 6)
    .map((entry) => entry.key)

  const rankedWords = missedWords
    .slice()
    .sort((a, b) => b.misses - a.misses)
    .map((entry) => entry.word.toLowerCase())
    .filter((w) => /^[a-z]{3,14}$/.test(w))
    .slice(0, 30)

  cachedWeakKeys = rankedKeys
  if (rankedWords.length > 0) cachedMissedWords = rankedWords

  try {
    globalThis.localStorage?.setItem(
      WEAK_CACHE_KEY,
      JSON.stringify({ keys: rankedKeys, words: rankedWords })
    )
  } catch {
    // ignore storage errors
  }

  return rankedKeys
}

export function getDetectedWeakKeys(limit = 6): string[] {
  if (cachedWeakKeys.length > 0) return cachedWeakKeys.slice(0, limit)
  try {
    const keysRaw = globalThis.localStorage?.getItem('tz.keyStats')
    if (keysRaw) {
      const keyMap = JSON.parse(keysRaw) as Record<string, { hits: number; misses: number }>
      const weak = Object.entries(keyMap)
        .filter(([k, v]) => /^[a-z]$/.test(k) && v.misses > 0)
        .map(([k, v]) => ({
          key: k,
          acc: v.hits / Math.max(1, v.hits + v.misses),
          misses: v.misses
        }))
        .sort((a, b) => a.acc - b.acc || b.misses - a.misses)
        .slice(0, limit)
        .map((entry) => entry.key)
      if (weak.length > 0) return weak
    }

    const cacheRaw = globalThis.localStorage?.getItem(WEAK_CACHE_KEY)
    if (cacheRaw) {
      const parsed = JSON.parse(cacheRaw) as { keys?: string[] }
      if (Array.isArray(parsed.keys) && parsed.keys.length > 0) {
        return parsed.keys.slice(0, limit)
      }
    }
  } catch {
    // ignore storage errors
  }
  return []
}

function getDetectedMissedWords(): string[] {
  if (cachedMissedWords.length > 0) return cachedMissedWords
  try {
    const missedRaw = globalThis.localStorage?.getItem('tz.missedWords')
    if (missedRaw) {
      const missedMap = JSON.parse(missedRaw) as Record<string, { word: string; misses: number }>
      const missed = Object.values(missedMap)
        .sort((a, b) => b.misses - a.misses)
        .map((entry) => entry.word.toLowerCase())
        .filter((w) => /^[a-z]{3,14}$/.test(w))
      if (missed.length > 0) return missed
    }

    const cacheRaw = globalThis.localStorage?.getItem(WEAK_CACHE_KEY)
    if (cacheRaw) {
      const parsed = JSON.parse(cacheRaw) as { words?: string[] }
      if (Array.isArray(parsed.words) && parsed.words.length > 0) {
        return parsed.words
      }
    }
  } catch {
    // ignore storage errors
  }
  return []
}

export function getActiveTrainingPack(): TrainingPackId {
  try {
    const raw = globalThis.localStorage?.getItem(PACK_STORAGE_KEY)
    if (
      raw === 'standard' ||
      raw === 'code' ||
      raw === 'science' ||
      raw === 'business' ||
      raw === 'weak-keys'
    ) {
      return raw
    }
  } catch {
    // ignore storage errors
  }
  return 'standard'
}

export function setActiveTrainingPack(pack: TrainingPackId): void {
  try {
    globalThis.localStorage?.setItem(PACK_STORAGE_KEY, pack)
  } catch {
    // ignore storage errors
  }
}

function buildAdaptiveWeakPool(base: string[]): string[] {
  const missed = getDetectedMissedWords()
  const weakKeys = getDetectedWeakKeys(6)

  if (missed.length === 0 && weakKeys.length === 0) {
    return base
  }

  // Broad dictionary across standard + curated packs ensures multi-hit words even for rare keys (q, z, x, j)
  const candidates = Array.from(
    new Set([...base, ...CODE_WORDS, ...SCIENCE_WORDS, ...BUSINESS_WORDS])
  )

  const keyWeight = new Map<string, number>()
  weakKeys.forEach((k, idx) => {
    keyWeight.set(k, Math.max(1, 6 - idx))
  })

  const doubleHitWords: string[] = []
  const singleHitWords: string[] = []

  if (weakKeys.length > 0) {
    const scored = candidates
      .map((word) => {
        let hits = 0
        let weight = 0
        for (const ch of word) {
          const w = keyWeight.get(ch)
          if (w) {
            hits += 1
            weight += w
          }
        }
        return { word, hits, weight }
      })
      .filter((entry) => entry.hits > 0)
      .sort((a, b) => b.hits - a.hits || b.weight - a.weight)

    for (const entry of scored) {
      if (entry.hits >= 2) doubleHitWords.push(entry.word)
      else singleHitWords.push(entry.word)
    }
  }

  // Prioritize missed words and dense 2+ weak-key words first
  const prioritized = Array.from(
    new Set([
      ...missed.slice(0, 24),
      ...doubleHitWords.slice(0, 90),
      ...singleHitWords.slice(0, 70)
    ])
  )

  return prioritized.length >= 18 ? prioritized : base
}

function resolvePackWords(difficulty: Difficulty, pack: TrainingPackId): string[] {
  const standard = FALLBACK_WORDS[difficulty]?.length
    ? FALLBACK_WORDS[difficulty]
    : FALLBACK_WORDS.mixed
  if (pack === 'code') return CODE_WORDS
  if (pack === 'science') return SCIENCE_WORDS
  if (pack === 'business') return BUSINESS_WORDS
  if (pack === 'weak-keys') return buildAdaptiveWeakPool(standard)
  return standard
}

export interface WordPickOptions {
  minLength?: number
  maxLength?: number
  startsWith?: string
  excludeFirstLetters?: Iterable<string>
  excludeWords?: Iterable<string>
}

export interface WordDispenser {
  next: (options?: WordPickOptions) => string
  reset: () => void
}

export function createWordDispenser(
  difficulty: Difficulty = 'mixed',
  pack: TrainingPackId = 'standard'
): WordDispenser {
  const source = resolvePackWords(difficulty, pack)
  // Maintain a bounded O(1) recent window to avoid rebuilding Sets on every spawn.
  const recentQueue: string[] = []
  const recentSet = new Set<string>()
  const RECENT_LIMIT = 24

  const next = (options: WordPickOptions = {}): string => {
    const minLength = options.minLength ?? 3
    const maxLength = options.maxLength ?? 12
    const requiredStart = options.startsWith?.toLowerCase()

    let blockedLetters: Set<string> | null = null
    if (options.excludeFirstLetters) {
      for (const ch of options.excludeFirstLetters) {
        if (!blockedLetters) blockedLetters = new Set<string>()
        blockedLetters.add(ch.toLowerCase())
      }
    }

    let blockedWords: Set<string> | null = null
    if (options.excludeWords) {
      for (const w of options.excludeWords) {
        if (!blockedWords) blockedWords = new Set<string>()
        blockedWords.add(w.toLowerCase())
      }
    }

    // Single-pass tier classification avoids 4 intermediate array filters per word draw.
    const strictMatches: string[] = []
    const fallbackMatches: string[] = []
    const lengthMatches: string[] = []
    const startMatches: string[] = []

    for (let i = 0; i < source.length; i += 1) {
      const word = source[i]
      const startsOk = !requiredStart || word.startsWith(requiredStart)
      if (!startsOk) continue
      if (requiredStart) startMatches.push(word)

      if (word.length < minLength || word.length > maxLength) continue
      lengthMatches.push(word)

      const isBlockedWord = blockedWords !== null && blockedWords.has(word)
      const isBlockedLetter = blockedLetters !== null && blockedLetters.has(word[0] ?? '')
      if (isBlockedWord || isBlockedLetter) continue

      fallbackMatches.push(word)
      if (!recentSet.has(word)) {
        strictMatches.push(word)
      }
    }

    let finalPool: string[]
    if (strictMatches.length > 0) {
      finalPool = strictMatches
    } else if (fallbackMatches.length > 0) {
      finalPool = fallbackMatches
    } else if (lengthMatches.length > 0) {
      finalPool = lengthMatches
    } else if (startMatches.length > 0) {
      finalPool = startMatches
    } else {
      finalPool = source
    }

    const pick = finalPool[Math.floor(Math.random() * finalPool.length)] ?? 'focus'

    if (!recentSet.has(pick)) {
      recentQueue.push(pick)
      recentSet.add(pick)
      if (recentQueue.length > RECENT_LIMIT) {
        const evicted = recentQueue.shift()
        if (evicted !== undefined) recentSet.delete(evicted)
      }
    }
    return pick
  }

  const reset = () => {
    recentQueue.length = 0
    recentSet.clear()
  }

  return { next, reset }
}
