# tGuide 🧭

[![npm](https://img.shields.io/npm/v/@gfargo/tguide)](https://www.npmjs.com/package/@gfargo/tguide)
[![Node.js 22+](https://img.shields.io/badge/node-%3E%3D22-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Built with Ink](https://img.shields.io/badge/built%20with-Ink-7c3aed)](https://github.com/vadimdemedes/ink)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Shows which chord your terminal band is playing and which ones go well next, built with TypeScript, React and [Ink](https://github.com/vadimdemedes/ink).

tGuide listens to the notes of [tPiano](https://github.com/gfargo/tPiano), [tSynth](https://github.com/gfargo/tSynth), [tBass](https://github.com/gfargo/tBass) and [tBand](https://github.com/gfargo/tBand), loops included. It names the chord they make together, colors every chord of the key by how well it follows, and shows where its notes are on a piano. Press a number and the app you're playing plays that chord.

![tGuide beside a piano and a bass that go round Dm, F, C and Am: the chord sounding changes, and so do the chords it suggests](media/tguide-jam.gif)

## Install

tGuide needs Node.js 22 or newer. It makes no sound of its own, so start it with other apps. [tMusic](https://github.com/gfargo/tMusic) opens them all in one window:

```bash
npx @gfargo/tmusic learn
```

`learn` is tPiano, tBass and tGuide. Add `guide` to any other jam: `tmusic drums synth guide`.

To start it on its own, beside apps running with `--sync` in other terminals:

```bash
npx @gfargo/tguide
# or
npm install --global @gfargo/tguide
tguide
```

It then hears them, but its chords only play on an app that takes turns at a controller, as tmusic sets up. Without tmusic, start that app with `--sync --midi auto:active`.

When a newer version is out, tGuide says so once a day and prints the command that updates it when you quit. `TSOUNDKIT_UPDATES=off` turns this off, and `npx @gfargo/tmusic update off` does it for good, in every app.

## The screen

![The chords of D celtic while Dm sounds: Gsus4 and Am are green, F and C blue, and Gsus4 is lit on the piano](media/tguide-main.svg)

- **Now** is the chord sounding, its notes, and the apps they come from. Once it's quiet, it's the last one.
- **The two rows** are the chords of the key: a plain one on each note of the scale and, below it, the same with a note more. Green ones go best after the chord sounding now, blue ones go well, and gray ones are a stretch. All of them are in the key, so none is wrong.
- **Next** lists the best to go to, with their notes and why: `comes home`, `keeps A and C`.
- **The piano** shows the notes of the chord you play, or of the best one next. Keys outside the key you're in have a dot.

It takes about a quarter of a second to follow a change of chord. An arpeggio with nothing under it takes a second or two.

## Keys

| Keys            | What they do                                        |
| --------------- | --------------------------------------------------- |
| `1`–`8`         | Play a chord of the top row                         |
| `Shift+1`–`8`   | Play the richer one below it                        |
| `Space`         | Play the best next, or the one you're looking at    |
| `←` `→` `↑` `↓` | Look at another chord on the piano                  |
| `H`             | Hold chords after you let go, or not                |
| `G`             | Put the jam in the key heard, or take the key off   |
| `Esc`           | Let go of the chord, hide a message, close the help |
| `?` (or `/`)    | Show or hide the help                               |
| `Ctrl+Z`        | Suspend to the shell (`fg` brings it back)          |
| `Ctrl+C`        | Quit                                                |

A chord plays on the app you're playing, in its sound, and goes into its loop while it records. In a tmusic jam that is the app picked with your controller's device or track buttons. tDrums plays no chords.

A chord sounds for as long as you hold its key in terminals that report key releases, such as kitty, Ghostty, WezTerm and iTerm2. Elsewhere the release is estimated, and `H` holds it for you.

## The key

Say which key you're in when you start:

```bash
tmusic learn --key "D celtic"
```

A handpan, a harmonica, a flute or a list of notes works too: `"C harmonica"`, `"D whistle"`, `"D E F G A C"`. Every app in the jam then keeps to those notes. Without a key, tGuide guesses one after about eight notes and says `sounds like D celtic`. `G` puts the whole jam in it, and `G` again takes it off.

`tguide chords` prints the chords of a key and exits:

```text
$ tguide chords "D celtic"
D celtic: D E F G A C

  Dm       D F A        Dm7      D F A C
  F        F A C        Fmaj7    F A C E
  Gsus4    G C D
  Am       A C E        Am7      A C E G
  C        C E G        Cadd9    C D E G
```

## MIDI controllers

A controller's pads play the same chords, as hard as you hit them. On a Novation Launchkey the top pads are `1` to `8` and the lower ones the richer chords. A Launchkey MK3 lights them up: white for the chord sounding now, green for what goes best after it, blue for what goes well, and dim for the rest. On a controller with rows of four, the first eight pads, from the lower left, are `1` to `8` and the next eight the richer ones.

In a tmusic jam tGuide has the pads before tDrums does. `--midi-pads drums` gives them back.

`--midi` picks the devices: `auto` (the default) for all of them, `off`, or part of a device's name, as in `--midi launchkey`.

## Settings

`settings.json` in tGuide's config folder (`~/Library/Application Support/tguide` on macOS, `~/.config/tguide` on Linux, `%APPDATA%\tguide` on Windows) can hold `midi`, `theme` (`auto`, `dark` or `light`) and `keys`, to move the shared keys. `tguide --help` lists them.

## Development

```bash
yarn
yarn build
yarn test
yarn lint
yarn screenshots
```

## License

[MIT](LICENSE)
