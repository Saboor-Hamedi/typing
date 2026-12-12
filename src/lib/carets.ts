import type { CaretStyle } from '../types'

export interface CaretMeta {
  id: CaretStyle
  label: string
  hint: string
}

export const CARET_STYLES: CaretMeta[] = [
  { id: 'line', label: 'Beam', hint: 'Crisp vertical bar' },
  { id: 'block', label: 'Block', hint: 'Tinted full cell' },
  { id: 'outline', label: 'Box', hint: 'Precision hollow frame' },
  { id: 'underline', label: 'Rail', hint: 'Glowing bottom rail' },
  { id: 'pill', label: 'Capsule', hint: 'Soft rounded aura' },
  { id: 'comet', label: 'Kinetic', hint: 'Tapered speed beam' }
]
