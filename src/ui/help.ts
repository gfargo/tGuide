import type { HelpSection } from '@gfargo/tsoundkit/ink'
import type { SharedAction } from '@gfargo/tsoundkit/keymap'
import { KEYS, keysFor } from '../keys.js'
import { COLORS } from './theme.js'

const shared = (action: SharedAction): [string, string] => [
  keysFor(action),
  KEYS[action]?.label ?? '',
]

/**
The help's sections, with the shared keys as the keys setting left them.
*/
export const helpSections = (): HelpSection[] => [
  [
    'Chords',
    [
      ['1 to 8', 'play a chord of the top row'],
      ['Shift+1 to 8', 'play the one below it'],
      ['← → ↑ ↓', 'look at another chord'],
      shared('playStop'),
      ['H', 'hold chords on / off'],
      ['G', 'play in the key heard, or in any'],
    ],
  ],
  [
    'App',
    [shared('silence'), shared('help'), shared('suspend'), shared('quit')],
  ],
]

/**
The notes under the keys, and the MIDI controllers whose pads play (`midi`).
*/
export const helpNotesText = (midi: readonly string[] = []): string[] => [
  'Green chords go best after the one sounding now, blue ones go well, and gray ones are a stretch. All of them are in the key, so none is wrong.',
  'A chord plays on the app you are playing, in its sound, and goes into its loop while it records.',
  ...(midi.length > 0
    ? [
        `MIDI: the pads of ${midi.join(', ')} play the chords. On a Launchkey they light up in the same colors, with the top row on the top pads.`,
      ]
    : []),
]

export const HELP = { keyColor: COLORS.brand } as const
