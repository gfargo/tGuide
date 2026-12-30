/**
 The readme's pictures, taken by tsoundkit-shots (yarn screenshots). See
 tSoundKit's readme for what a scene can have.
 */
export const APP = 'tguide'
export const BIN = 'scripts/with-band.mjs'

export const SCENES = [
  {
    name: 'tguide-main',
    size: [80, 24],
    kitty: true,
    args: ['--key', 'D celtic', '--midi', 'off'],
    start: 1500,
    keys: [],
    wait: 300,
  },
  {
    name: 'tguide-jam.gif',
    size: [80, 24],
    kitty: true,
    args: ['--key', 'D celtic', '--midi', 'off'],
    start: 1200,
    keys: [
      ...Array.from({ length: 24 }, () => [400, 'frame:400']).flat(),
      // Play two chords from the guide.
      '+5',
      300,
      'frame:1200',
      '-5',
      '+1',
      300,
      'frame:1600',
      '-1',
    ],
  },
  {
    name: 'tguide-help',
    size: [84, 26],
    kitty: true,
    args: ['--midi', 'off'],
    keys: ['Right', 'S-/'],
    wait: 300,
  },
]
