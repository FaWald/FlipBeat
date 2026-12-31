import { defaultDesign, type Card, type CardDesign, type PrintSettings } from './model'

const palettes = {
  electric: { background: '#353ee9', ink: '#ffffff', accent: '#e1ff72' },
  dusk: { background: '#2f1f3e', ink: '#ffffff', accent: '#ffd3b4' },
  paper: { background: '#fff1d2', ink: '#17172c', accent: '#492ca0' },
  monochrome: { background: '#ffffff', ink: '#000000', accent: '#000000' },
}

function luminance(data: Uint8ClampedArray, index: number) {
  return 0.2126 * data[index] + 0.7152 * data[index + 1] + 0.0722 * data[index + 2]
}

function monochromeLogo(bitmap: ImageBitmap) {
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const context = canvas.getContext('2d')!
  context.drawImage(bitmap, 0, 0)
  const image = context.getImageData(0, 0, canvas.width, canvas.height)
  const { data } = image
  let hasDarkInk = false
  for (let i = 0; i < data.length; i += 4) {
    // Keep the source alpha so transparent backgrounds and soft edges stay intact.
    const ink = luminance(data, i) < 128 ? 0 : 255
    if (ink === 0 && data[i + 3] > 0) hasDarkInk = true
    data[i] = data[i + 1] = data[i + 2] = ink
  }
  // An all-light mark would disappear against white. Use its alpha as a silhouette.
  if (!hasDarkInk) {
    for (let i = 0; i < data.length; i += 4) data[i] = data[i + 1] = data[i + 2] = 0
  }
  context.putImageData(image, 0, 0)
  return canvas
}

export async function cardArtwork(design: CardDesign = defaultDesign, logo?: Blob, dpi = 300, text = 'FlipBeat') {
  const font = design.font === 'display' ? 'Space Grotesk Variable' : 'DM Sans Variable'
  await document.fonts.load(`700 16px '${font}'`, text)
  const bitmap = logo ? await createImageBitmap(logo) : undefined
  const monochrome = design.colors === 'monochrome'
  const logoArt = bitmap && monochrome ? monochromeLogo(bitmap) : bitmap
  const colors = palettes[design.colors]
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: monochrome })!
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

  function face(settings: PrintSettings, card?: Card) {
    const { cardWidthMm, cardHeightMm, bleedMm } = settings
    const fullWidth = cardWidthMm + 2 * bleedMm
    const fullHeight = cardHeightMm + 2 * bleedMm
    canvas.width = Math.max(1, Math.ceil(fullWidth * dpi / 25.4))
    canvas.height = Math.max(1, Math.ceil(fullHeight * dpi / 25.4))
    context.setTransform(canvas.width / fullWidth, 0, 0, canvas.height / fullHeight, 0, 0)
    context.fillStyle = colors.background
    context.fillRect(0, 0, fullWidth, fullHeight)
    context.translate(bleedMm, bleedMm)
    const base = Math.min(cardWidthMm, cardHeightMm)
    const center = cardWidthMm / 2
    if (design.layout === 'stack') {
      context.strokeStyle = colors.accent
      context.lineWidth = base * 0.05
      const inset = context.lineWidth / 2
      context.strokeRect(inset, inset, cardWidthMm - 2 * inset, cardHeightMm - 2 * inset)
    }

    function text(value: string, y: number, size: number, color = colors.ink, fit = false) {
      const width = cardWidthMm * 0.8
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.font = `700 ${size}px '${font}'`
      context.fillStyle = color
      if (fit) {
        context.fillText(value, center, y, width)
        return
      }
      const lines = ['']
      for (const { segment } of segmenter.segment(value.trim().replace(/\s+/g, ' '))) {
        const current = lines.length - 1
        if (context.measureText(lines[current] + segment).width <= width) lines[current] += segment
        else lines.push(segment.trimStart())
        if (lines.length > 2) return false
      }
      lines.forEach((line, index) => context.fillText(line.trim(), center, y + (index - (lines.length - 1) / 2) * size * 1.1, width))
      return true
    }

    if (card) {
      const stack = design.layout === 'stack'
      text(card.releaseYear.trim(), cardHeightMm * (stack ? 0.30 : 0.50), base * 0.27, colors.accent, true)
      const artist = text(card.artist, cardHeightMm * (stack ? 0.55 : 0.25), base * 0.075)
      const title = text(card.title, cardHeightMm * 0.76, base * 0.075)
      if (!artist || !title) return
    } else {
      if (logoArt) {
        const scale = Math.min(base * 0.23 / logoArt.width, base * 0.12 / logoArt.height)
        const width = logoArt.width * scale
        const height = logoArt.height * scale
        context.drawImage(logoArt, center - width / 2, cardHeightMm * 0.12 - height / 2, width, height)
      } else {
        context.strokeStyle = colors.accent
        context.lineWidth = base * 0.015
        for (const [index, length] of [0.04, 0.07, 0.10, 0.07, 0.04].entries()) {
          const x = center + (index - 2) * base * 0.024
          context.beginPath()
          context.moveTo(x, cardHeightMm * 0.12 - base * length / 2)
          context.lineTo(x, cardHeightMm * 0.12 + base * length / 2)
          context.stroke()
        }
      }
      text('FlipBeat', cardHeightMm * 0.87, base * 0.075, colors.ink, true)
    }
    if (monochrome) {
      // Some font glyphs, such as emoji, supply their own colors despite a black fillStyle.
      const image = context.getImageData(0, 0, canvas.width, canvas.height)
      const { data } = image
      let changed = false
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === data[i + 1] && data[i] === data[i + 2]) continue
        data[i] = data[i + 1] = data[i + 2] = luminance(data, i)
        changed = true
      }
      if (changed) context.putImageData(image, 0, 0)
    }
    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not render card artwork')), 'image/png')
    })
  }

  return { face, dispose: () => { bitmap?.close(); canvas.width = canvas.height = 0 } }
}
