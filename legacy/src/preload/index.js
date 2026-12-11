/**
 * Preload Bridge
 *
 * Purpose:
 * - Safely exposes a curated API from the Electron main process to the renderer via `contextBridge`.
 *
 * Exposed Namespaces:
 * - `api.settings` / `api.data` / `api.store`: async get/set IPC handlers for settings and data stores.
 * - `api.update`: auto-updater event subscriptions and commands.
 * - `api.window`: window control commands (minimize/maximize/close).
 * - `onDeepLink` + `rendererReady`: deep-link event wiring for OAuth and protocol handling.
 * - `openExternal`: opens a URL in the system browser.
 */
import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// Custom APIs for renderer
const api = {
  settings: {
    get: (key) => ipcRenderer.invoke('settings-get', key),
    set: (key, val) => ipcRenderer.invoke('settings-set', key, val)
  },
  data: {
    get: (key) => ipcRenderer.invoke('data-get', key),
    set: (key, val) => ipcRenderer.invoke('data-set', key, val)
  },
  store: {
    get: (key) => ipcRenderer.invoke('store-get', key),
    set: (key, val) => ipcRenderer.invoke('store-set', key, val)
  },
  content: {
    get: (key) => ipcRenderer.invoke('content-get', key),
    set: (key, val) => ipcRenderer.invoke('content-set', key, val)
  },
  db: {
    getRandomSentence: (difficulty) => ipcRenderer.invoke('db-get-random-sentence', difficulty),
    getSentences: (difficulty, limit) => ipcRenderer.invoke('db-get-sentences', difficulty, limit),
    addSentence: (text, difficulty, category) =>
      ipcRenderer.invoke('db-add-sentence', text, difficulty, category),
    searchSentences: (query, limit) => ipcRenderer.invoke('db-search-sentences', query, limit),
    getPaginated: (page, limit, search, filters) =>
      ipcRenderer.invoke('db-get-paginated', page, limit, search, filters),
    getStats: () => ipcRenderer.invoke('db-get-stats'),
    updateSentence: (id, text, difficulty, category) =>
      ipcRenderer.invoke('db-update-sentence', id, text, difficulty, category),
    deleteSentence: (id) => ipcRenderer.invoke('db-delete-sentence', id),
    deleteSentences: (ids) => ipcRenderer.invoke('db-delete-sentences', ids),
    reseedFromJSON: () => ipcRenderer.invoke('db-reseed-from-json'),
    bulkImport: (sentences, skipDuplicates) =>
      ipcRenderer.invoke('db-bulk-import', sentences, skipDuplicates),
    export: () => ipcRenderer.invoke('db-export'),
    deduplicate: () => ipcRenderer.invoke('db-deduplicate'),
    deleteAll: () => ipcRenderer.invoke('db-delete-all')
  },
  getVersion: () => ipcRenderer.invoke('get-version'),
  openExternal: (url) => ipcRenderer.send('open-external', url),
  window: {
    minimize: () => ipcRenderer.send('window-minimize'),
    maximize: () => ipcRenderer.send('window-maximize'),
    close: () => ipcRenderer.send('window-close')
  },
  update: {
    checkForUpdates: () => ipcRenderer.send('check-for-updates'),
    quitAndInstall: () => ipcRenderer.send('quit-and-install'),
    onUpdateAvailable: (callback) => {
      const subscription = (_event, ...args) => callback(...args)
      ipcRenderer.on('update-available', subscription)
      return () => ipcRenderer.removeListener('update-available', subscription)
    },
    onUpdateNotAvailable: (callback) => {
      const subscription = (_event, ...args) => callback(...args)
      ipcRenderer.on('update-not-available', subscription)
      return () => ipcRenderer.removeListener('update-not-available', subscription)
    },
    onUpdateDownloaded: (callback) => {
      const subscription = (_event, ...args) => callback(...args)
      ipcRenderer.on('update-downloaded', subscription)
      return () => ipcRenderer.removeListener('update-downloaded', subscription)
    },
    onDownloadProgress: (callback) => {
      const subscription = (_event, ...args) => callback(...args)
      ipcRenderer.on('download-progress', subscription)
      return () => ipcRenderer.removeListener('download-progress', subscription)
    }
  },
  onDeepLink: (callback) => {
    const subscription = (_event, ...args) => callback(...args)
    ipcRenderer.on('deep-link', subscription)
    return () => ipcRenderer.removeListener('deep-link', subscription)
  },
  rendererReady: () => ipcRenderer.send('renderer-ready')
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  window.electron = electronAPI
  window.api = api
}
