import { createPortal } from 'react-dom'
import React, { useState, useEffect, useCallback, useRef } from 'react'
import {
  Plus,
  Search as SearchIcon,
  Trash2,
  Edit2,
  ChevronLeft,
  ChevronRight,
  Save,
  Upload,
  Download,
  X,
  RefreshCw,
  Terminal,
  BookOpen,
  Quote,
  BarChart2
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import './DatabaseView.css'
import ConfirmationModal from '../Modals/ConfirmationModal'
import DatabaseModal from './DatabaseModal'
import { HighlightedText } from '../Common'
import Tooltip from '../Common/Tooltip'

const SkeletonRow = () => (
  <div className="db-row skeleton">
    <div className="db-col id">
      <div className="skeleton-pulse" style={{ width: '20px', height: '14px' }} />
    </div>
    <div className="db-col text">
      <div className="skeleton-pulse" style={{ width: '100%', height: '14px' }} />
    </div>
    <div className="db-col difficulty">
      <div
        className="skeleton-pulse"
        style={{ width: '60px', height: '20px', borderRadius: '4px' }}
      />
    </div>
    <div className="db-col category">
      <div className="skeleton-pulse" style={{ width: '70px', height: '14px' }} />
    </div>
    <div className="db-col actions">
      <div
        className="skeleton-pulse"
        style={{ width: '60px', height: '28px', borderRadius: '14px' }}
      />
    </div>
  </div>
)

const DatabaseView = ({ addToast }) => {
  const [sentences, setSentences] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [difficultyFilter, setDifficultyFilter] = useState('all')
  const [sort, setSort] = useState({ sortBy: 'id', sortDir: 'DESC' })
  const [searchScope, setSearchScope] = useState('all')
  const [selectedIds, setSelectedIds] = useState([])
  const [dbStats, setDbStats] = useState({ total: 0, easy: 0, medium: 0, hard: 0 })
  const searchRef = useRef(null)
  const listRef = useRef(null)
  const [limit, setLimit] = useState(50)

  // Reset scroll on page/search change
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTo({ top: 0, behavior: 'instant' })
    }
  }, [page, debouncedSearch, difficultyFilter])

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search)
    }, 300) // 300ms debounce
    return () => clearTimeout(timer)
  }, [search])

  // Global shortcut for focusing search
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [showDeleteAllModal, setShowDeleteAllModal] = useState(false)
  const [deleteConfirmId, setDeleteConfirmId] = useState(null)
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false)

  // ... (keep existing loadData, cleanup, handlers)
  const loadData = useCallback(async () => {
    if (!window.api?.db?.getPaginated) return
    setIsLoading(true)
    try {
      const [result, stats] = await Promise.all([
        window.api.db.getPaginated(page, limit, debouncedSearch, {
          difficulty: difficultyFilter,
          sortBy: sort.sortBy,
          sortDir: sort.sortDir,
          searchScope
        }),
        window.api.db.getStats
          ? window.api.db.getStats()
          : Promise.resolve({ total: 0, easy: 0, medium: 0, hard: 0 })
      ])

      if (result) {
        setSentences(result.data || [])
        setTotal(result.total || 0)
        setTotalPages(Math.ceil((result.total || 0) / limit))
      }
      if (stats) {
        setDbStats(stats)
      }
      setSelectedIds([])
    } catch (error) {
      console.error('[DatabaseView] Load failed:', error)
      addToast('Failed to load data', 'error')
    } finally {
      setIsLoading(false)
    }
  }, [page, limit, debouncedSearch, difficultyFilter, sort, searchScope, addToast])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleSearch = (e) => {
    setSearch(e.target.value)
    setIsLoading(true)
    setPage(1)
  }

  const toggleSort = (column) => {
    setSort((prev) => ({
      sortBy: column,
      sortDir: prev.sortBy === column && prev.sortDir === 'DESC' ? 'ASC' : 'DESC'
    }))
    setPage(1)
  }

  const toggleDifficultyFilter = (diff) => {
    setDifficultyFilter((prev) => (prev === diff ? 'all' : diff))
    setPage(1)
  }

  const handleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]))
  }

  const handleSelectAll = () => {
    if (selectedIds.length === sentences.length) {
      setSelectedIds([])
    } else {
      setSelectedIds(sentences.map((s) => s.id))
    }
  }

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return
    setShowBulkDeleteConfirm(true)
  }

  const confirmBulkDelete = async () => {
    setIsLoading(true)
    try {
      const success = await window.api.db.deleteSentences(selectedIds)
      if (success) {
        addToast(`${selectedIds.length} sentences deleted`, 'success')
        loadData()
        setSelectedIds([])
      } else {
        addToast('Bulk delete failed', 'error')
      }
    } catch (error) {
      addToast('Error during bulk delete', 'error')
    } finally {
      setIsLoading(false)
      setShowBulkDeleteConfirm(false)
    }
  }

  const handleDelete = (id) => {
    setDeleteConfirmId(id)
  }

  const confirmSingleDelete = async () => {
    if (!deleteConfirmId) return
    try {
      const success = await window.api.db.deleteSentence(deleteConfirmId)
      if (success) {
        addToast('Sentence deleted', 'success')
        loadData()
      } else {
        addToast('Failed to delete', 'error')
      }
    } catch (error) {
      addToast('Error deleting sentence', 'error')
    } finally {
      setDeleteConfirmId(null)
    }
  }

  const handleEdit = (item) => {
    setEditingItem(item)
    setIsModalOpen(true)
  }

  const handleAdd = () => {
    setEditingItem(null)
    setIsModalOpen(true)
  }

  const handleModalSave = () => {
    loadData()
  }

  const handleExport = async () => {
    try {
      const data = await window.api.db.export()
      if (data) {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `sentences-export-${new Date().toISOString().split('T')[0]}.json`
        a.click()
        URL.revokeObjectURL(url)
        addToast(`Exported ${data.count} sentences`, 'success')
      } else {
        addToast('No data to export', 'error')
      }
    } catch (error) {
      console.error('Export error:', error)
      addToast(`Export failed: ${error.message}`, 'error')
    }
  }

  const handleImport = () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json'
    input.onchange = async (e) => {
      const file = e.target.files[0]
      if (!file) return

      try {
        const text = await file.text()
        const data = JSON.parse(text)

        // Validate format
        let sentences = []
        if (Array.isArray(data)) {
          sentences = data
        } else if (data.sentences && Array.isArray(data.sentences)) {
          sentences = data.sentences
        } else {
          throw new Error('Invalid format')
        }

        setIsLoading(true)
        const result = await window.api.db.bulkImport(sentences, true)

        if (result.success) {
          addToast(
            `Imported ${result.imported} sentences (${result.skipped} duplicates skipped)`,
            'success'
          )
          loadData()
        } else {
          addToast(result.error || 'Import failed', 'error')
        }
      } catch (error) {
        addToast('Invalid JSON file', 'error')
      } finally {
        setIsLoading(false)
      }
    }
    input.click()
  }

  const handleDeduplicate = async () => {
    setIsLoading(true)
    try {
      const result = await window.api.db.deduplicate()
      if (result.success) {
        addToast(`Deduplication complete. Removed ${result.removed} duplicates.`, 'success')
        loadData()
      } else {
        addToast(result.error || 'Deduplication failed', 'error')
      }
    } catch (error) {
      addToast('Error during deduplication', 'error')
    } finally {
      setIsLoading(false)
    }
  }

  const handleDeleteAll = async () => {
    try {
      const success = await window.api.db.deleteAll()
      if (success) {
        addToast('All sentences deleted', 'success')
        loadData()
      } else {
        addToast('Failed to delete sentences', 'error')
      }
    } catch (error) {
      console.error('Delete all error:', error)
      addToast(`Delete failed: ${error.message}`, 'error')
    }
  }

  return (
    <div className="database-view">
      {/* Sidebar */}
      <div className="db-sidebar">
        <div className="db-dashboard-header">
          <div className="db-title">
            <h1>Content Manager</h1>
            <p>Database Overview</p>
          </div>
        </div>

        {/* Actions Section */}
        <div className="db-sidebar-actions">
          <Tooltip content="Reload database" direction="bottom" fullWidth>
            <button className="db-sidebar-btn" onClick={loadData}>
              <RefreshCw size={14} className={isLoading ? 'spin' : ''} />
              <span>Refresh</span>
            </button>
          </Tooltip>
          <Tooltip content="Create new sentence" direction="bottom" fullWidth>
            <button className="db-sidebar-btn primary" onClick={handleAdd}>
              <Plus size={14} />
              <span>Add Sentence</span>
            </button>
          </Tooltip>
        </div>

        {/* Stats Cards */}
        <div className="db-sidebar-actions">
          <Tooltip content="Refresh database and stats" direction="bottom">
            <button className="db-sidebar-btn" onClick={loadData}>
              <RefreshCw size={20} className={isLoading ? 'spin' : ''} />
              <span>Refresh</span>
            </button>
          </Tooltip>
        </div>

        <div className="db-stats-grid">
          <Tooltip content="Show all sentences" direction="top" fullWidth>
            <div
              className={`stat-card ${difficultyFilter === 'all' ? 'active' : ''}`}
              onClick={() => setDifficultyFilter('all')}
            >
              <div className="stat-value">{dbStats.total}</div>
              <div className="stat-label">Total</div>
            </div>
          </Tooltip>
          <Tooltip content="Filter by Easy difficulty" direction="top" fullWidth>
            <div
              className={`stat-card easy ${difficultyFilter === 'easy' ? 'active' : ''}`}
              onClick={() => toggleDifficultyFilter('easy')}
            >
              <div className="stat-value">{dbStats.easy}</div>
              <div className="stat-label">Easy</div>
            </div>
          </Tooltip>
          <Tooltip content="Filter by Medium difficulty" direction="top" fullWidth>
            <div
              className={`stat-card medium ${difficultyFilter === 'medium' ? 'active' : ''}`}
              onClick={() => toggleDifficultyFilter('medium')}
            >
              <div className="stat-value">{dbStats.medium}</div>
              <div className="stat-label">Medium</div>
            </div>
          </Tooltip>
          <Tooltip content="Filter by Hard difficulty" direction="top" fullWidth>
            <div
              className={`stat-card hard ${difficultyFilter === 'hard' ? 'active' : ''}`}
              onClick={() => toggleDifficultyFilter('hard')}
            >
              <div className="stat-value">{dbStats.hard}</div>
              <div className="stat-label">Hard</div>
            </div>
          </Tooltip>
        </div>

        {/* Import/Export Section */}
        <div className="db-import-export-section">
          <Tooltip content="Upload sentences in bulk from a JSON file" direction="right">
            <div className="import-export-card">
              <div className="card-header">
                <Upload size={16} />
                <span>Import</span>
              </div>
              <p>Bulk import from JSON</p>
              <button className="action-btn-large" onClick={handleImport}>
                <Upload size={14} />
                Choose File
              </button>
            </div>
          </Tooltip>

          <Tooltip content="Save all your sentences to a local JSON file" direction="right">
            <div className="import-export-card">
              <div className="card-header">
                <Download size={16} />
                <span>Export</span>
              </div>
              <p>Download as JSON</p>
              <button className="action-btn-large" onClick={handleExport}>
                <Download size={14} />
                Download
              </button>
            </div>
          </Tooltip>

          <Tooltip
            content="Clean database by removing identical duplicate entries"
            direction="right"
          >
            <div className="import-export-card maintenance-card">
              <div className="card-header">
                <Save size={16} />
                <span>Maintenance</span>
              </div>
              <p>Remove duplicate entries</p>
              <button className="action-btn-large" onClick={handleDeduplicate}>
                <RefreshCw size={14} className={isLoading ? 'spin' : ''} />
                Deduplicate
              </button>
            </div>
          </Tooltip>

          <Tooltip content="Warning: This action cannot be undone" direction="right">
            <div className="import-export-card danger-card">
              <div className="card-header">
                <Trash2 size={16} />
                <span>Danger Zone</span>
              </div>
              <p>Clear entire database permanently</p>
              <button
                className="action-btn-large danger"
                onClick={() => setShowDeleteAllModal(true)}
              >
                <Trash2 size={14} />
                Delete All
              </button>
            </div>
          </Tooltip>
        </div>
      </div>

      {/* Main Content */}
      <div className="db-main-content">
        {/* Table Controls */}
        <div className="db-table-controls">
          {isLoading && <div className="db-loading-bar" />}
          <div className="db-search-wrapper">
            <div className="db-search-left-icon">
              <SearchIcon size={16} />
            </div>
            <select
              className="db-search-scope"
              value={searchScope}
              onChange={(e) => setSearchScope(e.target.value)}
            >
              <option value="all">All</option>
              <option value="text">Text</option>
              <option value="category">Category</option>
              <option value="id">ID</option>
            </select>
            <input
              ref={searchRef}
              type="text"
              className="db-search"
              placeholder="Search sentences... (Ctrl+K)"
              value={search}
              onChange={handleSearch}
              spellCheck={false}
            />
            <AnimatePresence mode="wait">
              {isLoading ? (
                <motion.div
                  key="loader"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.15 }}
                  className="db-search-status-icon loader spin"
                >
                  <RefreshCw size={14} strokeWidth={2.5} />
                </motion.div>
              ) : search ? (
                <motion.button
                  key="clear"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.15 }}
                  className="db-search-status-icon clear-btn"
                  onClick={() => {
                    setSearch('')
                    setPage(1)
                    searchRef.current?.focus()
                  }}
                  title="Clear Search"
                >
                  <X size={14} />
                </motion.button>
              ) : null}
            </AnimatePresence>
          </div>
        </div>

        <div className="db-table-container">
          <AnimatePresence>
            {selectedIds.length > 0 && (
              <motion.div
                className="db-bulk-actions"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
              >
                <div className="bulk-info">
                  <span className="count">{selectedIds.length}</span> items selected
                </div>
                <div className="bulk-btns">
                  <button className="bulk-btn cancel" onClick={() => setSelectedIds([])}>
                    Cancel
                  </button>
                  <button className="bulk-btn delete" onClick={handleBulkDelete}>
                    <Trash2 size={14} />
                    Delete Selected
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="db-table-header">
            <div className="db-col select">
              <input
                type="checkbox"
                className="db-checkbox"
                checked={selectedIds.length === sentences.length && sentences.length > 0}
                onChange={handleSelectAll}
              />
            </div>
            <div
              className={`db-col id sortable ${sort.sortBy === 'id' ? 'active-sort' : ''}`}
              onClick={() => toggleSort('id')}
            >
              ID{' '}
              {sort.sortBy === 'id' && (
                <span className="sort-arrow">{sort.sortDir === 'ASC' ? '▲' : '▼'}</span>
              )}
            </div>
            <div
              className={`db-col text sortable ${sort.sortBy === 'text' ? 'active-sort' : ''}`}
              onClick={() => toggleSort('text')}
            >
              Content{' '}
              {sort.sortBy === 'text' && (
                <span className="sort-arrow">{sort.sortDir === 'ASC' ? '▲' : '▼'}</span>
              )}
            </div>
            <div
              className={`db-col difficulty sortable ${
                sort.sortBy === 'difficulty' ? 'active-sort' : ''
              }`}
              onClick={() => toggleSort('difficulty')}
            >
              Difficulty{' '}
              {sort.sortBy === 'difficulty' && (
                <span className="sort-arrow">{sort.sortDir === 'ASC' ? '▲' : '▼'}</span>
              )}
            </div>
            <div
              className={`db-col category sortable ${
                sort.sortBy === 'category' ? 'active-sort' : ''
              }`}
              onClick={() => toggleSort('category')}
            >
              Category{' '}
              {sort.sortBy === 'category' && (
                <span className="sort-arrow">{sort.sortDir === 'ASC' ? '▲' : '▼'}</span>
              )}
            </div>
            <div className="db-col actions">Actions</div>
          </div>

          <div className="db-list" ref={listRef}>
            <AnimatePresence mode="popLayout">
              {isLoading ? (
                Array.from({ length: 10 }).map((_, i) => <SkeletonRow key={`skeleton-${i}`} />)
              ) : sentences.length === 0 ? (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="db-empty-state"
                >
                  <BookOpen
                    size={48}
                    strokeWidth={1.5}
                    style={{ opacity: 0.3, marginBottom: '16px' }}
                  />
                  <h3
                    style={{ margin: '0 0 8px 0', fontSize: '1.1rem', color: 'var(--text-color)' }}
                  >
                    {search ? 'No matching sentences found' : 'Loading sentences...'}
                  </h3>
                  <p style={{ margin: 0, color: 'var(--sub-color)', fontSize: '0.9rem' }}>
                    {search
                      ? 'Try a different search term or add a new custom sentence'
                      : 'The database is being initialized with default sentences'}
                  </p>
                </motion.div>
              ) : (
                sentences.map((item) => (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className={`db-row ${selectedIds.includes(item.id) ? 'selected' : ''}`}
                    onClick={() => handleSelect(item.id)}
                  >
                    <div className="db-col select" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        className="db-checkbox"
                        checked={selectedIds.includes(item.id)}
                        onChange={() => handleSelect(item.id)}
                      />
                    </div>
                    <div className="db-col id">
                      #<HighlightedText text={item.id} query={search} />
                    </div>
                    <div className="db-col text" title={item.text}>
                      <HighlightedText text={item.text} query={search} />
                    </div>
                    <div className="db-col difficulty">
                      <span
                        className={`db-badge ${item.difficulty}`}
                        onClick={(e) => {
                          e.stopPropagation()
                          toggleDifficultyFilter(item.difficulty)
                        }}
                        style={{ cursor: 'pointer' }}
                      >
                        {item.difficulty}
                      </span>
                    </div>
                    <div
                      className="db-col category"
                      onClick={(e) => {
                        e.stopPropagation()
                        setSearch(item.category)
                        setSearchScope('category')
                        setPage(1)
                      }}
                      style={{ cursor: 'pointer' }}
                    >
                      <HighlightedText text={item.category} query={search} />
                    </div>
                    <div className="db-col actions">
                      <button className="action-btn" onClick={() => handleEdit(item)}>
                        <Edit2 size={14} />
                      </button>
                      <button className="action-btn delete" onClick={() => handleDelete(item.id)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </div>

          <div className="db-pagination">
            <div className="pagination-left">
              <span className="page-label">Rows per page:</span>
              <select
                className="limit-select"
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value))
                  setPage(1)
                }}
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={200}>200</option>
              </select>
            </div>

            <div className="pagination-center">
              <button
                className="page-btn"
                disabled={page === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={16} />
              </button>
              <span className="page-info">
                Page {page} of {totalPages || 1}
              </span>
              <button
                className="page-btn"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <div className="pagination-right">
              <span className="page-label">Jump to:</span>
              <div className="jump-group">
                <input
                  type="number"
                  className="jump-input"
                  min={1}
                  max={totalPages}
                  placeholder=""
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const val = parseInt(e.target.value)
                      if (val >= 1 && val <= totalPages) {
                        setPage(val)
                        e.target.value = ''
                        e.target.blur()
                      }
                    }
                  }}
                />
                <button
                  className="jump-go-btn"
                  onClick={(e) => {
                    const input = e.currentTarget.parentNode.querySelector('.jump-input')
                    const val = parseInt(input.value)
                    if (val >= 1 && val <= totalPages) {
                      setPage(val)
                      input.value = ''
                      input.blur()
                    }
                  }}
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <DatabaseModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        editingItem={editingItem}
        onSave={handleModalSave}
        addToast={addToast}
      />

      {createPortal(
        <>
          <ConfirmationModal
            isOpen={showDeleteAllModal}
            onClose={() => setShowDeleteAllModal(false)}
            onConfirm={handleDeleteAll}
            title="Delete All Sentences?"
            message="This will permanently delete all sentences from the database. This action cannot be undone."
            confirmText="Delete All"
          />
          <ConfirmationModal
            isOpen={!!deleteConfirmId}
            onClose={() => setDeleteConfirmId(null)}
            onConfirm={confirmSingleDelete}
            title="Delete Sentence?"
            message="Are you sure you want to delete this sentence permanently?"
            confirmText="Delete"
          />
          <ConfirmationModal
            isOpen={showBulkDeleteConfirm}
            onClose={() => setShowBulkDeleteConfirm(false)}
            onConfirm={confirmBulkDelete}
            title="Delete Multiple Sentences?"
            message={`Are you sure you want to delete ${selectedIds.length} selected sentences?`}
            confirmText="Delete Selected"
          />
        </>,
        document.body
      )}
    </div>
  )
}

export default DatabaseView
