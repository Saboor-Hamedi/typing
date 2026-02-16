import { useEffect } from 'react'
import { STORAGE_KEYS } from '../constants'

/**
 * useGlobalShortcuts
 *
 * Centralizes all global keyboard shortcut logic for the AppLayout.
 * Handles priority toggles, modal cleanup, and navigation shortcuts.
 */
export function useGlobalShortcuts({
  isOverlayActive,
  isProfileMenuOpen,
  activeTab,
  isThemeModalOpen,
  isLoginModalOpen,
  isLogoutModalOpen,
  isClearDataModalOpen,
  isShortcutsModalOpen,
  isCommandPaletteOpen,
  engine,
  togglePause,
  resetGame,
  setActiveTab,
  setPaletteInitialQuery,
  setIsThemeModalOpen,
  setIsLoginModalOpen,
  setIsLogoutModalOpen,
  setIsClearDataModalOpen,
  setIsShortcutsModalOpen,
  setIsCommandPaletteOpen,
  setIsProfileMenuOpen,
  setIsCapsLockOn
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Update Caps Lock state on any key interaction
      if (typeof e.getModifierState === 'function') {
        setIsCapsLockOn(e.getModifierState('CapsLock'))
      }

      const active = document.activeElement
      const isInput = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')
      const isOurInput = engine?.inputRef?.current && active === engine.inputRef.current

      const isTextInput =
        isInput &&
        (active.type === 'text' ||
          active.type === 'password' ||
          active.tagName === 'TEXTAREA' ||
          active.isContentEditable)

      // Block all shortcuts if typing in a REAL text field (except our game input)
      if (isTextInput && !isOurInput) return

      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0
      const ctrlKey = isMac ? e.metaKey : e.ctrlKey
      const shiftKey = e.shiftKey
      const key = e.key.toLowerCase()

      // --- 1. PRIORITY TOGGLES (Work even if modals are open) ---

      // Ctrl+Shift+D: Toggle Documentation
      if (ctrlKey && shiftKey && key === 'd') {
        e.preventDefault()
        setActiveTab((prev) => (prev === 'docs' ? 'typing' : 'docs'))
        return
      }

      // Ctrl+P / Ctrl+Shift+P: Command Palette
      if (ctrlKey && key === 'p') {
        e.preventDefault()
        setPaletteInitialQuery(shiftKey ? '>' : '')
        setIsCommandPaletteOpen(true)
        return
      }

      // Ctrl+T: Themes
      if (ctrlKey && key === 't' && !shiftKey) {
        e.preventDefault()
        setIsThemeModalOpen((prev) => !prev)
        return
      }

      // Ctrl+\: Profile Menu
      if (ctrlKey && (e.key === '\\' || e.key === '|')) {
        e.preventDefault()
        setIsProfileMenuOpen((prev) => !prev)
        return
      }

      // --- 2. OVERLAY / MODAL CLEANUP (Escape) ---
      if (e.key === 'Escape') {
        if (isOverlayActive) {
          setIsThemeModalOpen(false)
          setIsLoginModalOpen(false)
          setIsLogoutModalOpen(false)
          setIsClearDataModalOpen(false)
          setIsShortcutsModalOpen(false)
          setIsCommandPaletteOpen(false)
          setIsProfileMenuOpen(false)
          return
        }
        if (activeTab !== 'typing') {
          setActiveTab('typing')
          return
        }
      }

      // --- 3. MODAL BLOCKER (Remaining shortcuts restricted when modal is open) ---
      if (isOverlayActive && !isShortcutsModalOpen && !isCommandPaletteOpen) return

      // --- 4. NAVIGATION & SYSTEM ---

      // Ctrl+Shift+R: Reload
      if (ctrlKey && shiftKey && key === 'r') {
        e.preventDefault()
        window.location.reload()
        return
      }

      // Ctrl+,: Settings
      if (ctrlKey && e.key === ',') {
        e.preventDefault()
        setActiveTab('settings')
        return
      }

      // ?: Shortcuts
      if (e.key === '?' && !isInput) {
        e.preventDefault()
        setIsShortcutsModalOpen(true)
        return
      }

      // Ctrl+Shift+Enter: Pause
      if (ctrlKey && shiftKey && e.key === 'Enter') {
        e.preventDefault()
        togglePause()
        return
      }
    }

    const handleKeyUp = (e) => {
      if (typeof e.getModifierState === 'function') {
        setIsCapsLockOn(e.getModifierState('CapsLock'))
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [
    isOverlayActive,
    isProfileMenuOpen,
    activeTab,
    isThemeModalOpen,
    isLoginModalOpen,
    isLogoutModalOpen,
    isClearDataModalOpen,
    isShortcutsModalOpen,
    isCommandPaletteOpen,
    engine,
    togglePause,
    resetGame,
    setActiveTab,
    setPaletteInitialQuery,
    setIsThemeModalOpen,
    setIsLoginModalOpen,
    setIsLogoutModalOpen,
    setIsClearDataModalOpen,
    setIsShortcutsModalOpen,
    setIsCommandPaletteOpen,
    setIsProfileMenuOpen,
    setIsCapsLockOn
  ])
}
