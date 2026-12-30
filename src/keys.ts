import {
  actionFor,
  formatBinding,
  keyMap,
  type ActionKeys,
  type KeyMap,
  type SharedAction,
} from '@gfargo/tsoundkit/keymap'
import type { KeyPress } from '@gfargo/tsoundkit/keys'

/**
The keys tGuide shares with the other apps. It records nothing and keeps no
time, so it has none of the keys for a loop.
*/
export const KEYS = keyMap({
  record: undefined,
  playStop: { label: 'play the best next, or the one looked at' },
  takeBackNote: undefined,
  takeBackLayer: undefined,
  bringBack: undefined,
  clear: undefined,
  tempoDown: undefined,
  tempoUp: undefined,
  tapTempo: undefined,
  click: undefined,
  quantize: undefined,
  snapLoop: undefined,
  exportMidi: undefined,
  sampleSets: undefined,
  help: { label: 'this help' },
  silence: { label: 'let go of the chord, or close help' },
  suspend: { label: 'suspend (fg comes back)' },
  quit: { label: 'quit' },
})

const chars = (text: string) => [...text].map((char) => ({ char }))

/**
The keys only tGuide has, for checking that none lands on a shared one.
*/
export const APP_KEYS: Record<string, ActionKeys> = {
  chords: { keys: chars('12345678'), label: 'play a chord' },
  hold: { keys: chars('h'), label: 'hold chords on / off' },
  key: { keys: chars('g'), label: 'play in the key heard' },
  look: {
    keys: [
      { name: 'left' },
      { name: 'right' },
      { name: 'up' },
      { name: 'down' },
    ],
    label: 'look at a chord',
  },
}

/**
The shared action a key press stands for, if any.
*/
export const sharedAction = (press: KeyPress): SharedAction | undefined =>
  actionFor(KEYS, press)

/**
How the help writes a shared action's keys: `?`, `Esc`.
*/
export const keysFor = (action: keyof KeyMap): string =>
  (KEYS[action]?.keys ?? []).map((binding) => formatBinding(binding)).join(', ')
