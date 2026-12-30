#!/usr/bin/env node
/**
Runs tGuide with a tPiano and a tBass that aren't there, for the readme's pictures:
 they join the scene's own link and say they sound four chords, over and over.
 A chord played from tGuide sounds on that tPiano.
 */
import { joinSync } from '@gfargo/tsoundkit/sync'

const CHORD_MS = 2400
const CHORDS = [
  [50, 57, 62, 65],
  [53, 57, 60, 65],
  [48, 55, 60, 64],
  [45, 57, 60, 64],
]

const piano = await joinSync({ app: 'tpiano', tempo: 100 })
piano.jam.offer({ first: true })
const bass = await joinSync({ app: 'tbass', tempo: 100 })
let at = 0
let played = []
const share = () => {
  const [low, ...upper] = CHORDS[at % CHORDS.length]
  piano.jam.shareNotes(played.length > 0 ? played : upper)
  bass.jam.shareNotes(played.length > 0 ? [] : [low - 12])
}

piano.jam.onPlay(({ notes }) => {
  played = notes
  share()
})
setInterval(() => {
  at++
  share()
}, CHORD_MS).unref()
share()

await import('../dist/bin.js')
