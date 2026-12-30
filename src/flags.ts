/**
The command-line flags, as meow reads them. `bin.ts` gives the same list to
the launch check, so a yes/no flag such as `--sync` is never taken to need
the word after it.
*/
export const FLAGS = {
  // The guide is about the other apps, so it joins them unless told not to.
  sync: { type: 'boolean', default: true },
  midi: { type: 'string' },
  key: { type: 'string' },
  // These do nothing, as tGuide makes no sound of its own. Tmusic gives what comes after its `--`
  // to every app, so the flags they share for sound are taken and left alone.
  output: { type: 'string' },
  stream: { type: 'string' },
  latency: { type: 'number' },
} as const

/**
What the launch check needs: `chords` prints a list and exits, so it works in
a script.
*/
export const LAUNCH = {
  name: 'tguide',
  plainCommands: ['chords'],
  flags: FLAGS,
} as const
