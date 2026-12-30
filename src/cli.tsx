#!/usr/bin/env node
import process from 'node:process'
import { checkTerminal, readFlags } from '@gfargo/tsoundkit/cli'
import {
  boundKeysHelp,
  keyReleaseHelpText,
  keysHelpText,
  settingsHelpText,
} from '@gfargo/tsoundkit/help-text'
import { applyKeysSetting } from '@gfargo/tsoundkit/keymap'
import { openMidiInput } from '@gfargo/tsoundkit/midi-input'
import { keyReason, parseScale, startInKey } from '@gfargo/tsoundkit/scales'
import { renderApp } from '@gfargo/tsoundkit/start'
import { joinSync, SyncFollower, syncMessages } from '@gfargo/tsoundkit/sync'
import { runUntilExit } from '@gfargo/tsoundkit/terminal'
import { applyTheme } from '@gfargo/tsoundkit/theme'
import { remindOfUpdate } from '@gfargo/tsoundkit/updates'
import meow from 'meow'
import React from 'react'
import { chordsText } from './chords-command.js'
import { FLAGS, LAUNCH } from './flags.js'
import { Guide } from './guide.js'
import { APP_KEYS, KEYS } from './keys.js'
import { padColors } from './pads.js'
import {
  defaultSettingsPath,
  midiProblem,
  midiWanted,
  readSettings,
} from './settings.js'
import App from './ui/app.js'
import { helpSections } from './ui/help.js'

/**
What it joins the other apps as.
*/
const SYNC_APP = 'tguide'

/**
How often what sounds is weighed.
*/
const TICK_MS = 50

/**
The --help text. Built only for --help, once the keys setting is applied,
so it lists the keys as the user bound them.
*/
const helpText = (): string => `
  Usage
    $ tguide                   Show the chord your other apps are playing and
                               which ones go well next
    $ tguide chords <key>      Print the chords of a key and their notes, such
                               as tguide chords "D celtic"

  Options
    --key            The key the jam plays in: a scale such as "D celtic" or
                     "Am", an instrument such as "C harmonica" or
                     "D whistle", or its notes, as in "D E F G A C". Without
                     it, the key is guessed from what is played
    --midi           Which controllers' pads play the chords: auto (default:
                     every one plugged in, now or later), off, or part of a
                     device's name, such as --midi launchkey. Only pads are
                     listened to, as in auto:pads
    --no-sync        Don't join the other apps. Then tGuide hears nothing
    --output, --stream and --latency are taken and do nothing: tGuide makes
    no sound of its own

  Hearing the jam
    tPiano, tSynth, tBass and tBand tell tGuide which notes they sound, their
    loops too, when they run with --sync. tmusic does all of that for you:
    tmusic piano bass guide.

  Playing a chord
    1 to 8 play the chords of the key, from its first note up, and Shift with
    them a richer one. They sound on the app you are playing, picked with the
    device or track buttons of your controller in a tmusic jam, and go into
    its loop while it records. H holds a chord after you let go of its key.

  MIDI controllers
    The pads play the same chords. On a Launchkey MK3 the top pads are 1 to 8
    and the lower ones are the richer chords, and they light up: white for the
    chord sounding now, green for what goes best after it, blue for what goes
    well, and dim for the rest.

${settingsHelpText({
  boundKeys: true,
  file: defaultSettingsPath(),
  flags: ['midi'],
  keysExample: { action: 'help', key: 'n' },
})}

${keyReleaseHelpText(
  'Holding chords',
  'A chord sounds for as long as you hold its key in',
  'H holds it for you anywhere.'
)}

  Colors
    tGuide asks the terminal for its background and draws in dark or light
    colors to suit; "theme": "dark" or "light" in the settings file picks
    one. Set NO_COLOR to draw without colors.
${keysHelpText(helpSections())}
`

const cli = readFlags(
  (_argv, help = '') => meow(help, { importMeta: import.meta, flags: FLAGS }),
  {
    ...LAUNCH,
    help: boundKeysHelp(
      KEYS,
      { file: defaultSettingsPath(), own: APP_KEYS, app: 'tGuide' },
      helpText
    ),
  }
)

const fail = (message: string): never => {
  console.error(message)
  process.exit(1)
}

const flagProblem = midiProblem(cli.flags.midi) ?? startInKey(cli.flags.key)
if (flagProblem !== undefined) {
  fail(flagProblem)
}

if (cli.input[0] === 'chords') {
  const typed = cli.input.slice(1).join(' ')
  const text = typed === '' ? (cli.flags.key ?? '') : typed
  if (text === '') {
    fail('Name a key: tguide chords "D celtic"')
  }

  const scale = parseScale(text)
  if (scale === undefined) {
    fail(`"${text}" isn't a key tGuide knows: it ${keyReason(text)!}`)
  }

  console.log(chordsText(scale!))
  process.exit(0)
} else if (cli.input.length > 0) {
  fail(`Unknown command "${cli.input[0]}". Run tguide --help.`)
}

checkTerminal(LAUNCH)

const { values: settings, problems } = readSettings()
problems.push(
  ...applyKeysSetting(KEYS, settings.keys, {
    own: APP_KEYS,
    app: 'tGuide',
    source: defaultSettingsPath(),
  })
)

const [link, midi] = await Promise.all([
  cli.flags.sync
    ? joinSync({ app: SYNC_APP, tempo: 120 }).catch(() => {
        problems.push(syncMessages.unreachable('tGuide'))
        return undefined
      })
    : undefined,
  openMidiInput({
    want: midiWanted(settings, cli.flags.midi),
    only: ['pads'],
  }),
])
if (midi.problem !== undefined) {
  problems.push(midi.problem)
}

const guide = new Guide({ jam: link?.jam })
for (const problem of problems) {
  guide.messages.problem(problem)
}

// It plays nothing in time, so any tempo is fine and none is its own.
let tempo = link?.grid.tempo ?? 120
const follower =
  link === undefined
    ? undefined
    : new SyncFollower(link, {
        self: SYNC_APP,
        name: 'tGuide',
        appTempo: () => tempo,
        setTempo(next) {
          tempo = next
        },
        range: { min: 1, max: 1000 },
        messages: guide.messages,
        // A tempo change is for the apps that play.
        say: () => undefined,
        changed() {
          guide.changed()
        },
      })

const lightPads = () => {
  midi.input?.show({
    pads: padColors(
      ({ row, column }) =>
        guide.chords.find(
          ({ place }) => place.row === row && place.column === column
        )?.light
    ),
  })
}

lightPads()
guide.listen(lightPads)
link?.jam.onChange((change) => {
  if (change.type === 'stop') {
    guide.silence()
  }

  // The app the chords play on may be another one now.
  guide.changed()
})
const timer = setInterval(() => {
  guide.tick()
}, TICK_MS)

await applyTheme(settings.theme)

const statusText = follower && ((room: number) => follower.status(room))

const app = renderApp(
  <App guide={guide} syncText={statusText} midi={midi.input} />
)

const shutDown = (): boolean => {
  clearInterval(timer)
  guide.close()
  // An open device would keep the process alive.
  midi.input?.close()
  follower?.close()
  link?.close()
  return true
}

// Looked up in the background, once a day, and quiet when there's nothing new.
void remindOfUpdate({
  app: 'tGuide',
  from: import.meta.url,
  say(text) {
    guide.say(text)
  },
})

await runUntilExit(app, shutDown)
