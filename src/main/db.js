import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'path'
import fs from 'fs'

let db

/**
 * Initialize the SQLite database and run migrations/seeding
 */
export function initDatabase() {
  try {
    const dbPath = join(app.getPath('userData'), 'typingzone.db')
    console.log('Initializing database at:', dbPath)

    db = new Database(dbPath)

    // 1. Create Sentences Table
    db.exec(`
      CREATE TABLE IF NOT EXISTS sentences (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        text TEXT NOT NULL,
        difficulty TEXT NOT NULL,
        category TEXT DEFAULT 'general',
        source TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_difficulty ON sentences(difficulty);
      CREATE INDEX IF NOT EXISTS idx_category ON sentences(category);
      CREATE INDEX IF NOT EXISTS idx_created_at ON sentences(created_at);

      -- FTS5 Virtual Table for millions-scale search
      CREATE VIRTUAL TABLE IF NOT EXISTS sentences_fts USING fts5(
        text,
        content='sentences',
        content_rowid='id'
      );

      -- Triggers to keep FTS in sync
      CREATE TRIGGER IF NOT EXISTS sentences_ai AFTER INSERT ON sentences BEGIN
        INSERT INTO sentences_fts(rowid, text) VALUES (new.id, new.text);
      END;
      CREATE TRIGGER IF NOT EXISTS sentences_ad AFTER DELETE ON sentences BEGIN
        INSERT INTO sentences_fts(sentences_fts, rowid, text) VALUES('delete', old.id, old.text);
      END;
      CREATE TRIGGER IF NOT EXISTS sentences_au AFTER UPDATE ON sentences BEGIN
        INSERT INTO sentences_fts(sentences_fts, rowid, text) VALUES('delete', old.id, old.text);
        INSERT INTO sentences_fts(rowid, text) VALUES (new.id, new.text);
      END;
    `)

    // 2. Initial Seeding if empty
    const countQuery = db.prepare('SELECT COUNT(*) as count FROM sentences').get()
    const ftsCountQuery = db.prepare('SELECT COUNT(*) as count FROM sentences_fts').get()

    if (countQuery.count === 0) {
      seedInitialData()
    } else if (countQuery.count !== ftsCountQuery.count) {
      // Automatic Re-indexing if out of sync
      console.log(
        `[DB] FTS Sync Issue detected (${countQuery.count} vs ${ftsCountQuery.count}). Rebuilding index...`
      )
      db.exec(`
        DELETE FROM sentences_fts;
        INSERT INTO sentences_fts(rowid, text) SELECT id, text FROM sentences;
      `)
      console.log('[DB] FTS Index rebuilt.')
    }

    return true
  } catch (error) {
    console.error('Database initialization failed:', error)
    return false
  }
}

/**
 * Seed initial sentences from words.json
 */
function seedInitialData() {
  try {
    // We'll look for words.json in the resources or app path
    // During dev, it's in src/renderer/src/assets/words.json
    // But since this is Main Process, we can define a robust way to find it
    // For now, we'll try to resolve it relative to the executable or source

    let wordsData
    // Enhanced path resolution for both dev and production
    const searchPaths = [
      join(app.getAppPath(), 'src/renderer/src/assets/words.json'), // Source dev
      join(app.getAppPath(), 'out/renderer/assets/words.json'), // Build output
      join(process.resourcesPath, 'app.asar.unpacked/src/renderer/src/assets/words.json'), // Unpacked asar
      join(process.resourcesPath, 'src/renderer/src/assets/words.json') // Resources folder
    ]

    let finalPath = searchPaths.find((p) => fs.existsSync(p))

    if (!finalPath) {
      console.warn('Could not find words.json for seeding. Searching in:', searchPaths)
      return
    }

    try {
      const rawData = fs.readFileSync(finalPath, 'utf8')
      wordsData = JSON.parse(rawData)
    } catch (e) {
      console.error('Failed to parse words.json:', e)
      return
    }

    const insert = db.prepare(`
      INSERT INTO sentences (text, difficulty, category) 
      VALUES (@text, @difficulty, @category)
    `)

    const insertMany = db.transaction((sentences) => {
      for (const s of sentences) {
        insert.run(s)
      }
    })

    const payload = []

    // Process easy, medium, hard
    const difficulties = ['easy', 'medium', 'hard']
    difficulties.forEach((diff) => {
      if (wordsData.sentences && wordsData.sentences[diff]) {
        wordsData.sentences[diff].forEach((text) => {
          payload.push({ text, difficulty: diff, category: 'general' })
        })
      }
    })

    if (payload.length > 0) {
      insertMany(payload)
      console.log(`Seeded ${payload.length} sentences into database.`)
    }
  } catch (error) {
    console.error('Seeding failed:', error)
  }
}

/**
 * Re-seed database from words.json (clears existing data)
 */
export function reseedFromJSON() {
  try {
    if (!db) return false

    // Clear existing sentences
    db.exec('DELETE FROM sentences')

    // Re-seed
    seedInitialData()

    return true
  } catch (error) {
    console.error('Re-seeding failed:', error)
    return false
  }
}

/**
 * Get a random sentence from the database
 * Optimized for millions of rows (Phase 3)
 * @param {string} difficulty - 'easy', 'medium' or 'hard'
 */
export function getRandomSentence(difficulty = 'medium') {
  try {
    if (!db) return null

    // SQLite ORDER BY RANDOM() is unbiased and fast enough for our dataset size
    const result = db
      .prepare(
        `
      SELECT text FROM sentences 
      WHERE difficulty = ? 
      ORDER BY RANDOM() 
      LIMIT 1
    `
      )
      .get(difficulty)

    return result ? result.text : null
  } catch (error) {
    console.error('Failed to get random sentence:', error)
    return null
  }
}

/**
 * Add a new sentence to the database
 */
export function addSentence(text, difficulty = 'medium', category = 'general') {
  try {
    if (!db) return null
    const stmt = db.prepare(`
      INSERT INTO sentences (text, difficulty, category) 
      VALUES (?, ?, ?)
    `)
    const info = stmt.run(text, difficulty, category)
    return info.lastInsertRowid
  } catch (error) {
    console.error('Failed to add sentence:', error)
    return null
  }
}

/**
 * Get multiple sentences (Optimized Phase 3)
 */
export function getSentences(difficulty = 'medium', limit = 10) {
  try {
    if (!db) return []
    // We'll use a slightly different "Skip" approach for variety at scale
    const stats = db
      .prepare('SELECT COUNT(*) as count FROM sentences WHERE difficulty = ?')
      .get(difficulty)
    if (!stats || stats.count === 0) return []

    const maxOffset = Math.max(0, stats.count - limit)
    const randomOffset = Math.floor(Math.random() * maxOffset)

    const stmt = db.prepare(`
      SELECT text FROM sentences 
      WHERE difficulty = ? 
      LIMIT ? OFFSET ?
    `)
    return stmt.all(difficulty, limit, randomOffset).map((r) => r.text)
  } catch (error) {
    console.error('Failed to get sentences:', error)
    return []
  }
}

/**
 * Search sentences using FTS5 (Phase 3)
 * @param {string} query - The search term
 */
export function searchSentences(query, limit = 20) {
  try {
    if (!db) {
      console.warn('[DB] Search attempted while database is offline.')
      return []
    }
    const trimmed = query?.trim()
    if (!trimmed) return []

    // Secret diagnostics and rebuild logic has been moved to developer tools.

    const tokens = trimmed
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length > 0)
    if (tokens.length === 0) return []

    // 1. TIER 1: High-Performance FTS5
    const ftsQuery = tokens.map((t) => `${t}*`).join(' OR ')

    try {
      const results = db
        .prepare(
          `
        SELECT s.text, s.difficulty, s.category, s.id
        FROM sentences s
        INNER JOIN sentences_fts f ON s.id = f.rowid
        WHERE sentences_fts MATCH ?
        ORDER BY rank
        LIMIT ?
      `
        )
        .all(ftsQuery, limit)

      if (results.length > 0) {
        return results
      }
    } catch (e) {
      console.warn('[DB] FTS Query Failed:', e.message)
    }

    // 2. TIER 2: Guaranteed Fallback (Multi-word LIKE scan)
    const patterns = tokens.map((t) => `%${t}%`)
    const conditions = tokens.map(() => 'text LIKE ?').join(' AND ')

    const results = db
      .prepare(
        `
        SELECT text, difficulty, category, id
        FROM sentences
        WHERE ${conditions}
        ORDER BY id DESC
        LIMIT ?
    `
      )
      .all(...patterns, limit)

    return results
  } catch (error) {
    console.error('[DB] Global Search Engine Crash:', error)
    return []
  }
}

/**
 * Get paginated sentences for management view with filtering and sorting
 */
export function getPaginatedSentences(page = 1, limit = 50, search = '', filters = {}) {
  try {
    if (!db) {
      console.warn('[DB] getPaginatedSentences: Database not initialized')
      return { data: [], total: 0 }
    }

    const { difficulty, category, sortBy = 'id', sortDir = 'DESC', searchScope = 'all' } = filters
    const offset = (page - 1) * limit
    const terms = search ? search.trim().split(/\s+/) : []

    let query = 'SELECT * FROM sentences'
    let countQuery = 'SELECT COUNT(*) as count FROM sentences'
    let whereClauses = []
    let params = []

    // 1. Search Terms with Granular Scope
    if (terms.length > 0) {
      let searchConditions
      if (searchScope === 'text') {
        searchConditions = terms.map(() => 'text LIKE ?').join(' AND ')
        terms.forEach((term) => params.push(`%${term}%`))
      } else if (searchScope === 'category') {
        searchConditions = terms.map(() => 'category LIKE ?').join(' AND ')
        terms.forEach((term) => params.push(`%${term}%`))
      } else if (searchScope === 'id') {
        searchConditions = terms.map(() => 'id LIKE ?').join(' AND ')
        terms.forEach((term) => params.push(`%${term}%`))
      } else {
        // 'all' scope
        searchConditions = terms
          .map(() => '(text LIKE ? OR category LIKE ? OR difficulty LIKE ?)')
          .join(' AND ')
        terms.forEach((term) => {
          const likeTerm = `%${term}%`
          params.push(likeTerm, likeTerm, likeTerm)
        })
      }
      whereClauses.push(`(${searchConditions})`)
    }

    // 2. Difficulty Filter
    if (difficulty && difficulty !== 'all') {
      whereClauses.push('difficulty = ?')
      params.push(difficulty)
    }

    // 3. Category Filter
    if (category && category !== 'all') {
      whereClauses.push('category = ?')
      params.push(category)
    }

    if (whereClauses.length > 0) {
      const whereString = ` WHERE ${whereClauses.join(' AND ')}`
      query += whereString
      countQuery += whereString
    }

    // White-list sorting to prevent SQL injection
    const allowedSortCols = ['id', 'text', 'difficulty', 'category', 'created_at']
    const safeSortBy = allowedSortCols.includes(sortBy) ? sortBy : 'id'
    const safeSortDir = sortDir.toUpperCase() === 'ASC' ? 'ASC' : 'DESC'

    // Logical sorting for difficulty
    if (safeSortBy === 'difficulty') {
      const orderDir = safeSortDir === 'ASC' ? 'ASC' : 'DESC'
      query += ` ORDER BY CASE 
        WHEN difficulty LIKE '%asy%' THEN 1 
        WHEN difficulty LIKE '%edium%' THEN 2 
        WHEN difficulty LIKE '%ard%' THEN 3 
        ELSE 4 END ${orderDir}, id ASC LIMIT ? OFFSET ?`
    } else {
      query += ` ORDER BY ${safeSortBy} ${safeSortDir} LIMIT ? OFFSET ?`
    }
    const finalParams = [...params, limit, offset]

    const data = db.prepare(query).all(...finalParams)
    const total = db.prepare(countQuery).get(...params).count

    return { data, total }
  } catch (error) {
    console.error('Failed to get paginated sentences:', error)
    return { data: [], total: 0 }
  }
}

/**
 * Update an existing sentence
 */
export function updateSentence(id, text, difficulty, category) {
  try {
    if (!db) return false
    const stmt = db.prepare(`
      UPDATE sentences 
      SET text = ?, difficulty = ?, category = ?
      WHERE id = ?
    `)
    const info = stmt.run(text, difficulty, category, id)
    return info.changes > 0
  } catch (error) {
    console.error('Failed to update sentence:', error)
    return false
  }
}

/**
 * Delete a sentence
 */
export function deleteSentence(id) {
  try {
    if (!db) return false
    const stmt = db.prepare('DELETE FROM sentences WHERE id = ?')
    const info = stmt.run(id)
    return info.changes > 0
  } catch (error) {
    console.error('Failed to delete sentence:', error)
    return false
  }
}

/**
 * Delete multiple sentences
 * @param {Array<number>} ids
 */
export function deleteSentences(ids) {
  try {
    if (!db || !Array.isArray(ids) || ids.length === 0) return false
    const stmt = db.prepare('DELETE FROM sentences WHERE id = ?')
    const deleteMany = db.transaction((idList) => {
      let count = 0
      for (const id of idList) {
        const info = stmt.run(id)
        if (info.changes > 0) count++
      }
      return count
    })
    const deletedCount = deleteMany(ids)
    return deletedCount > 0
  } catch (error) {
    console.error('Failed to delete sentences:', error)
    return false
  }
}

/**
 * Bulk import sentences from JSON array
 * @param {Array} sentences - Array of {text, difficulty, category}
 * @param {boolean} skipDuplicates - Skip existing sentences
 */
export function bulkImportSentences(sentences, skipDuplicates = true) {
  try {
    if (!db) return { success: false, error: 'Database not initialized' }
    if (!Array.isArray(sentences)) return { success: false, error: 'Invalid data format' }

    let imported = 0
    let skipped = 0
    let errors = []

    const insert = db.prepare(`
      INSERT INTO sentences (text, difficulty, category) 
      VALUES (@text, @difficulty, @category)
    `)

    const checkDuplicate = db.prepare('SELECT id FROM sentences WHERE text = ?')

    const importTransaction = db.transaction((items) => {
      for (const item of items) {
        try {
          // Validate
          if (!item.text || typeof item.text !== 'string') {
            errors.push(`Invalid text: ${JSON.stringify(item)}`)
            continue
          }

          const text = item.text.trim()
          const difficulty = item.difficulty || 'medium'
          const category = item.category || 'general'

          // Check duplicate
          if (skipDuplicates && checkDuplicate.get(text)) {
            skipped++
            continue
          }

          insert.run({ text, difficulty, category })
          imported++
        } catch (err) {
          errors.push(`Error importing: ${err.message}`)
        }
      }
    })

    importTransaction(sentences)

    return {
      success: true,
      imported,
      skipped,
      errors: errors.length > 0 ? errors : null,
      total: sentences.length
    }
  } catch (error) {
    console.error('Bulk import failed:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Export all sentences to JSON format
 */
export function exportSentences() {
  try {
    if (!db) return null

    const sentences = db
      .prepare('SELECT text, difficulty, category FROM sentences ORDER BY id')
      .all()

    return {
      exportDate: new Date().toISOString(),
      version: '1.0',
      count: sentences.length,
      sentences
    }
  } catch (error) {
    console.error('Export failed:', error)
    return null
  }
}

/**
 * Get database statistics (total and by difficulty)
 */
export function getDbStats() {
  try {
    if (!db) {
      console.warn('[DB] getDbStats: Database not initialized')
      return { total: 0, easy: 0, medium: 0, hard: 0 }
    }

    const query = `
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN difficulty = 'easy' THEN 1 ELSE 0 END) as easy,
        SUM(CASE WHEN difficulty = 'medium' THEN 1 ELSE 0 END) as medium,
        SUM(CASE WHEN difficulty = 'hard' THEN 1 ELSE 0 END) as hard
      FROM sentences
    `
    const stats = db.prepare(query).get()

    const result = {
      total: stats.total || 0,
      easy: stats.easy || 0,
      medium: stats.medium || 0,
      hard: stats.hard || 0
    }
    return result
  } catch (error) {
    console.error('Failed to get database stats:', error)
    return { total: 0, easy: 0, medium: 0, hard: 0 }
  }
}

/**
 * Deduplicate sentences (remove duplicate text entries)
 */
export function deduplicateSentences() {
  try {
    if (!db) return { success: false, error: 'Database not initialized' }

    const totalBefore = db.prepare('SELECT COUNT(*) as count FROM sentences').get().count

    // We'll use a transaction for safety
    const performCleanup = db.transaction(() => {
      // 1. Find the lowest ID for each unique text
      // 2. Delete all other IDs
      const info = db
        .prepare(
          `
        DELETE FROM sentences 
        WHERE id NOT IN (
          SELECT MIN(id) 
          FROM sentences 
          GROUP BY text
        )
      `
        )
        .run()
      return info
    })

    const info = performCleanup()
    const totalAfter = db.prepare('SELECT COUNT(*) as count FROM sentences').get().count
    const removed = totalBefore - totalAfter

    console.log(`[DB] Deduplication complete. Removed ${removed} duplicates.`)
    return {
      success: true,
      removed,
      changes: info.changes
    }
  } catch (error) {
    console.error('Deduplication failed:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Delete all sentences from database
 */
export function deleteAllSentences() {
  try {
    if (!db) return false
    db.exec('DELETE FROM sentences')
    console.log('[DB] Deleted all sentences')
    return true
  } catch (error) {
    console.error('Delete all failed:', error)
    return false
  }
}
