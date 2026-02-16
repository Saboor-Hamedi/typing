export const KEYBOARD_LAYOUT = [
  ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'Backspace'],
  ['Tab', 'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '[', ']', '\\'],
  ['Caps', 'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', "'", 'Enter'],
  ['Shift', 'z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/', 'Shift'],
  ['Space']
]

export const NUMPAD_LAYOUT = [
  ['7', '8', '9', '/'],
  ['4', '5', '6', '*'],
  ['1', '2', '3', '-'],
  ['0', '.', '+']
]

export const FINGER_MAP = {
  // Left Hand
  '`': 'l-pinky',
  1: 'l-pinky',
  q: 'l-pinky',
  a: 'l-pinky',
  z: 'l-pinky',
  2: 'l-ring',
  w: 'l-ring',
  s: 'l-ring',
  x: 'l-ring',
  3: 'l-middle',
  e: 'l-middle',
  d: 'l-middle',
  c: 'l-middle',
  4: 'l-index',
  r: 'l-index',
  f: 'l-index',
  v: 'l-index',
  5: 'l-index',
  t: 'l-index',
  g: 'l-index',
  b: 'l-index',

  // Right Hand
  6: 'r-index',
  y: 'r-index',
  h: 'r-index',
  n: 'r-index',
  7: 'r-index',
  u: 'r-index',
  j: 'r-index',
  m: 'r-index',
  8: 'r-middle',
  i: 'r-middle',
  k: 'r-middle',
  ',': 'r-middle',
  9: 'r-ring',
  o: 'r-ring',
  l: 'r-ring',
  '.': 'r-ring',
  0: 'r-pinky',
  p: 'r-pinky',
  ';': 'r-pinky',
  '/': 'r-pinky',
  '-': 'r-pinky',
  '[': 'r-pinky',
  "'": 'r-pinky',
  '=': 'r-pinky',
  ']': 'r-pinky',
  '\\': 'r-pinky'
}

export const FINGER_NAMES = {
  'l-pinky': 'Left Pinky',
  'l-ring': 'Left Ring',
  'l-middle': 'Left Middle',
  'l-index': 'Left Index',
  'r-index': 'Right Index',
  'r-middle': 'Right Middle',
  'r-ring': 'Right Ring',
  'r-pinky': 'Right Pinky'
}
