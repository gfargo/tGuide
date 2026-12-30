import { color, ink } from '@gfargo/tsoundkit/theme'
import type { Light } from '../pads.js'

/**
The colors tGuide draws with, in the theme picked at start. Read at draw
time, so the theme can be set before the first frame. Under NO_COLOR each is
undefined.
*/
export const COLORS = {
  get brand() {
    return ink('greenBright')
  },
  get now() {
    return color('text')
  },
  get accent() {
    return color('accent')
  },
}

/**
A chord's color, the same as its pad's.
*/
export const lightColor = (light: Light): string | undefined => {
  switch (light) {
    case 'now': {
      return color('text')
    }

    case 'best': {
      return ink('greenBright')
    }

    case 'good': {
      return ink('blueBright')
    }

    case 'fair': {
      return color('dim')
    }
  }
}
