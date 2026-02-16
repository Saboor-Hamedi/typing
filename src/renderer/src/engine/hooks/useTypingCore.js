import { useState, useRef, useCallback } from 'react'

export function useTypingCore() {
  const [userInput, setUserInput] = useState('')
  const [caretPos, setCaretPos] = useState(null)

  const keystrokesRef = useRef([])
  const inputRef = useRef(null)
  const caretRef = useRef(null)
  const keyLatenciesRef = useRef({})
  const latestUserInputRef = useRef('')

  const handleUserInput = useCallback((newValue) => {
    setUserInput(newValue)
    latestUserInputRef.current = newValue
  }, [])

  const resetTyping = useCallback(() => {
    setUserInput('')
    latestUserInputRef.current = ''
    setCaretPos(null)
    keystrokesRef.current = []
    keyLatenciesRef.current = {}
    if (inputRef.current) {
      inputRef.current.value = ''
      inputRef.current.focus()
    }
  }, [])

  return {
    userInput,
    caretPos,
    setCaretPos,
    handleUserInput,
    keystrokesRef,
    keyLatenciesRef,
    inputRef,
    caretRef,
    latestUserInputRef,
    resetTyping
  }
}
