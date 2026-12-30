import { MIDI_AUTO, midiReason } from '@gfargo/tsoundkit/midi-input'
import {
  loadSettings,
  oneOfCheck,
  settingsPath,
  sharedSettings,
  type SettingChecks,
  type SettingValues,
} from '@gfargo/tsoundkit/settings'
import { THEME_SETTINGS } from '@gfargo/tsoundkit/theme'

/**
What `settings.json` can hold: the keys, which MIDI controllers' pads play
the chords, and the color theme.
*/
const shared = sharedSettings(['keys', 'midi'])

export const SETTINGS = { ...shared.schema, theme: 'string' } as const

export type Settings = SettingValues<typeof SETTINGS>

export const defaultSettingsPath = (): string => settingsPath('tguide')

const checks: SettingChecks<typeof SETTINGS> = {
  ...shared.checks,
  theme: oneOfCheck(THEME_SETTINGS),
}

/**
The settings file, read with any problems as lines to show.
*/
export const readSettings = (
  file: string = defaultSettingsPath()
): { values: Settings; problems: string[] } => {
  const { values, problems } = loadSettings(file, SETTINGS, {
    checks,
    app: 'tGuide',
  })
  return { values, problems }
}

/**
Which controllers to listen to: the flag over the file, and all of them
without either.
*/
export const midiWanted = (settings: Settings, flag?: string): string =>
  flag ?? settings.midi ?? MIDI_AUTO

/**
Why `--midi` can't be used, or undefined.
*/
export const midiProblem = (value: string | undefined): string | undefined => {
  const reason = midiReason(value)
  return reason === undefined ? undefined : `--midi ${reason}`
}
