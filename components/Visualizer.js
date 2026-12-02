import AudioGraph from './AudioGraph.js'
import Timeline from '../utils/timeline.js'
import Playback from '../utils/playback.js'

const Visualizer = (() => {
  let canvas, ctx
  let analyser
  let rafId
  let idleRafId
  let freqData

  let width = 0
  let height = 0
  let dpr = 1
  let frameInterval = 1000 / 60
  let lastFrame = 0
  let frame = 0

  let COUNT = 200
  let _cachedCount = -1
  let _cachedCountKey = ''

  const particles = []
  const smooth = { bass: 0, mid: 0, treble: 0 }
  const smoothFast = { bass: 0, mid: 0, treble: 0 }

  let t = 0
  let energy = 0
  let bass = 0
  let mid = 0
  let treble = 0

  let variant = 0
  let phase = 0
  let guideCount = 3
  let guideSpeed = 0.00012
  let sparkleDensity = 28
  let particleSpeed = 0.55
  let particleAlpha = 1
  let flowTurbulence = 1
  let wrapStyle = 0
  let fieldSeed = 0
  let strokeWidthMul = 1
  let trailAlpha = '14'
  let scale = 1.75

  let field = new Float32Array(0)
  let fieldCols = 0
  let fieldRows = 0
  let fieldSpacing = 48
  let fieldDirty = true

  let isMobile = false
  let isLowEnd = false
  let isVisible = true

  const config = {
    sensitivity: 1,
    particleSpeedMul: 1,
    particleDensityMul: 1,
    trailLengthMul: 1,
    sparkleMul: 1,
    guideAlphaMul: 1,
    bassReactivity: 1,
    midReactivity: 1,
    trebleReactivity: 1,
    speedVariance: 0.45,
    directionVariance: 0.6,
    bassSpeedBoost: 2.4,
    midTurbulence: 2.2,
    trebleSparkle: 1,
    bassWidthBoost: 1.6,
    lifeVariance: 0.5,
    smoothAttack: 0.18,
    smoothFastAttack: 0.42,
    energyMix: { bass: 0.55, mid: 0.3, treble: 0.15 },
    quality: 'auto'
  }

  const variants = [
    { count: 200, guideCount: 3, guideSpeed: 0.00012, sparkleDensity: 28, particleSpeed: 0.55, particleAlpha: 1, flowTurbulence: 1, wrapStyle: 0, strokeWidthMul: 1, trailAlpha: '14' },
    { count: 120, guideCount: 5, guideSpeed: 0.00008, sparkleDensity: 14, particleSpeed: 0.35, particleAlpha: 0.8, flowTurbulence: 1.6, wrapStyle: 1, strokeWidthMul: 0.7, trailAlpha: '10' },
    { count: 320, guideCount: 2, guideSpeed: 0.00018, sparkleDensity: 48, particleSpeed: 0.8, particleAlpha: 1, flowTurbulence: 0.7, wrapStyle: 2, strokeWidthMul: 1.4, trailAlpha: '18' },
    { count: 160, guideCount: 4, guideSpeed: 0.00015, sparkleDensity: 20, particleSpeed: 0.45, particleAlpha: 0.9, flowTurbulence: 1.3, wrapStyle: 3, strokeWidthMul: 0.9, trailAlpha: '12' }
  ]

  const alphaBuckets = [0.12, 0.22, 0.34, 0.48, 0.64, 0.82]
  const widthBuckets = [0.85, 1.2, 1.6]
  const paths = Array.from({ length: 18 }, () => null)

  function hash(x, y, seed) {
    const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453
    return s - Math.floor(s)
  }

  function noise2(x, y, seed) {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const xf = x - xi
    const yf = y - yi
    const u = xf * xf * (3 - 2 * xf)
    const v = yf * yf * (3 - 2 * yf)

    const a = hash(xi, yi, seed)
    const b = hash(xi + 1, yi, seed)
    const c = hash(xi, yi + 1, seed)
    const d = hash(xi + 1, yi + 1, seed)

    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v
  }

  function resize() {
    const rect = canvas.getBoundingClientRect()

    width = Math.max(1, rect.width)
    height = Math.max(1, rect.height)

    const coarsePointer = window.matchMedia('(pointer: coarse)').matches
    const cores = navigator.hardwareConcurrency || 4

    isMobile = coarsePointer || width <= 768
    isLowEnd = cores <= 4

    let maxDpr
    if (config.quality === 'low') maxDpr = 1
    else if (config.quality === 'high') maxDpr = 3
    else maxDpr = isLowEnd ? 1.25 : isMobile ? 1.5 : 2

    dpr = Math.min(window.devicePixelRatio || 1, maxDpr)

    const pixelWidth = Math.max(1, Math.round(width * dpr))
    const pixelHeight = Math.max(1, Math.round(height * dpr))

    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth
      canvas.height = pixelHeight
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const diag = Math.hypot(width, height)
    scale = Math.min(3.2, Math.max(0.9, diag / 800))

    fieldSpacing = isLowEnd ? 64 : isMobile ? 52 : 40
    frameInterval = 1000 / (isLowEnd ? 30 : isMobile ? 45 : 60)

    fieldDirty = true
    _cachedCountKey = ''
  }

  function resetParticle(p, w, h) {
    p.x = Math.random() * w
    p.y = Math.random() * h
    p.px = p.x
    p.py = p.y
    p.life = 0
    p.maxLife = 360 + Math.random() * 220
    p.width = 0.8 + Math.random() * 0.9
    p.hue = Math.random() < 0.5 ? 76 : 88

    const sv = config.speedVariance
    p.speedMul = 1 + (Math.random() * 2 - 1) * sv
    p.dirOffset = (Math.random() * 2 - 1) * config.directionVariance
    p.wobblePhase = Math.random() * Math.PI * 2
    p.wobbleFreq = 0.008 + Math.random() * 0.022
    p.wobbleAmp = 0.4 + Math.random() * 1.2
    p.lifeMul = 1 + (Math.random() * 2 - 1) * config.lifeVariance

    if (wrapStyle === 1) {
      const ang = Math.random() * Math.PI * 2
      const r = Math.max(w, h) * (0.3 + Math.random() * 0.4)
      p.x = w / 2 + Math.cos(ang) * r
      p.y = h / 2 + Math.sin(ang) * r
    } else if (wrapStyle === 2) {
      const edge = Math.floor(Math.random() * 4)

      if (edge === 0) {
        p.x = 0
        p.y = Math.random() * h
      } else if (edge === 1) {
        p.x = w
        p.y = Math.random() * h
      } else if (edge === 2) {
        p.x = Math.random() * w
        p.y = 0
      } else {
        p.x = Math.random() * w
        p.y = h
      }
    } else if (wrapStyle === 3) {
      const ang = Math.random() * Math.PI * 2
      const r = Math.max(w, h) * 0.1 * Math.random()
      p.x = w / 2 + Math.cos(ang) * r
      p.y = h / 2 + Math.sin(ang) * r
    }

    p.px = p.x
    p.py = p.y
  }

  function effectiveCount() {
    const area = width * height
    const areaFactor = Math.sqrt(area / 640000)
    const deviceFactor = isLowEnd ? 0.72 : 1
    const mobileLimit = isLowEnd ? 85 : 125
    const maxCount = isMobile ? mobileLimit : 300

    const base = COUNT * config.particleDensityMul

    const key = [
      Math.round(base),
      Math.round(area),
      deviceFactor,
      maxCount
    ].join('|')

    if (key === _cachedCountKey) return _cachedCount

    _cachedCount = Math.max(
      55,
      Math.min(maxCount, Math.round(base * Math.max(0.65, Math.min(1.35, areaFactor)) * deviceFactor))
    )

    _cachedCountKey = key
    return _cachedCount
  }

  function initParticles(w, h) {
    particles.length = 0

    for (let i = 0; i < effectiveCount(); i++) {
      const p = {}
      resetParticle(p, w, h)
      p.life = Math.random() * p.maxLife
      particles.push(p)
    }
  }

  function buildFlowField() {
    fieldCols = Math.ceil(width / fieldSpacing) + 2
    fieldRows = Math.ceil(height / fieldSpacing) + 2

    field = new Float32Array(fieldCols * fieldRows * 2)

    const midBoost = smooth.mid * config.midTurbulence
    const bassBoost = smooth.bass * config.bassReactivity

    for (let y = 0; y < fieldRows; y++) {
      for (let x = 0; x < fieldCols; x++) {
        const px = x * fieldSpacing
        const py = y * fieldSpacing

        const nx = px * 0.0022
        const ny = py * 0.0022

        const n1 = noise2(
          nx + t * 0.00035,
          ny + t * 0.00022,
          fieldSeed
        )

        const n2 = noise2(
          nx * 2.1 - t * 0.00018,
          ny * 2.1 + t * 0.00029,
          fieldSeed + 1
        )

        const n3 = noise2(
          nx * 4.3 + t * 0.00012,
          ny * 4.3 - t * 0.00016,
          fieldSeed + 2
        )

        const curl = (n1 - 0.5) * 2 + (n2 - 0.5) * 1.2 + (n3 - 0.5) * 0.6

        const angle =
          curl * Math.PI * (1.2 + midBoost) * flowTurbulence +
          bassBoost * Math.PI * 1.6 +
          Math.sin(t * 0.001 + phase) * 0.4

        const index = (y * fieldCols + x) * 2

        field[index] = Math.cos(angle)
        field[index + 1] = Math.sin(angle)
      }
    }

    fieldDirty = false
  }

  function sampleFlow(x, y) {
    const gx = Math.max(0, Math.min(fieldCols - 1.001, x / fieldSpacing))
    const gy = Math.max(0, Math.min(fieldRows - 1.001, y / fieldSpacing))

    const x0 = Math.floor(gx)
    const y0 = Math.floor(gy)
    const x1 = x0 + 1
    const y1 = y0 + 1

    const fx = gx - x0
    const fy = gy - y0

    const i00 = (y0 * fieldCols + x0) * 2
    const i10 = (y0 * fieldCols + x1) * 2
    const i01 = (y1 * fieldCols + x0) * 2
    const i11 = (y1 * fieldCols + x1) * 2

    const topX = field[i00] + (field[i10] - field[i00]) * fx
    const topY = field[i00 + 1] + (field[i10 + 1] - field[i00 + 1]) * fx

    const bottomX = field[i01] + (field[i11] - field[i01]) * fx
    const bottomY = field[i01 + 1] + (field[i11 + 1] - field[i01 + 1]) * fx

    return [
      topX + (bottomX - topX) * fy,
      topY + (bottomY - topY) * fy
    ]
  }

  function readBands() {
    if (!analyser || !freqData) return

    analyser.getByteFrequencyData(freqData)

    const n = freqData.length
    const bassEnd = Math.max(1, Math.floor(n * 0.08))
    const midEnd = Math.max(bassEnd + 1, Math.floor(n * 0.38))

    let b = 0
    let m = 0
    let h = 0

    for (let i = 0; i < bassEnd; i++) b += freqData[i]
    for (let i = bassEnd; i < midEnd; i++) m += freqData[i]
    for (let i = midEnd; i < n; i++) h += freqData[i]

    const s = config.sensitivity
    bass = Math.min(1, (b / (bassEnd * 255)) * s * config.bassReactivity)
    mid = Math.min(1, (m / ((midEnd - bassEnd) * 255)) * s * config.midReactivity)
    treble = Math.min(1, (h / ((n - midEnd) * 255)) * s * config.trebleReactivity)
  }

  function smoothBands() {
    const a = config.smoothAttack
    const af = config.smoothFastAttack

    smooth.bass += (bass - smooth.bass) * a
    smooth.mid += (mid - smooth.mid) * a
    smooth.treble += (treble - smooth.treble) * a

    smoothFast.bass += (bass - smoothFast.bass) * af
    smoothFast.mid += (mid - smoothFast.mid) * af
    smoothFast.treble += (treble - smoothFast.treble) * af

    const em = config.energyMix
    energy =
      smooth.bass * em.bass +
      smooth.mid * em.mid +
      smooth.treble * em.treble
  }

  function updateCycleBands() {
    const cell = Timeline.getActiveCell()
    if (!cell) return

    cell.style.setProperty('--bass', Math.max(0.06, smooth.bass).toFixed(3))
    cell.style.setProperty('--mid', Math.max(0.06, smooth.mid).toFixed(3))
    cell.style.setProperty('--treble', Math.max(0.06, smooth.treble).toFixed(3))
  }

  function drawParticles(w, h, speedScale, alphaScale, additive) {
    const groupCount = alphaBuckets.length * widthBuckets.length

    for (let i = 0; i < groupCount; i++) {
      paths[i] = null
    }

    const baseVelocity = speedScale * particleSpeed * config.particleSpeedMul *
      (0.6 + energy * config.bassSpeedBoost) * Math.sqrt(scale)
    const bassWidth = 1 + smooth.bass * config.bassWidthBoost * 1.6
    const wobbleStrength = smooth.mid * 1.8 + smooth.treble * 0.8

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i]

      const flow = sampleFlow(p.x, p.y)

      const wobble = Math.sin(t * p.wobbleFreq + p.wobblePhase) * p.wobbleAmp * wobbleStrength
      const cosW = Math.cos(p.dirOffset + wobble * 0.15)
      const sinW = Math.sin(p.dirOffset + wobble * 0.15)

      const fwX = flow[0] * cosW - flow[1] * sinW
      const fwY = flow[0] * sinW + flow[1] * cosW

      p.px = p.x
      p.py = p.y

      const v = baseVelocity * p.speedMul * (1 + smoothFast.bass * 0.9)
      p.x += fwX * v
      p.y += fwY * v
      p.life++

      if (
        p.x < -10 ||
        p.x > w + 10 ||
        p.y < -10 ||
        p.y > h + 10 ||
        p.life > p.maxLife * p.lifeMul
      ) {
        resetParticle(p, w, h)
        continue
      }

      const lifeRatio = p.life / (p.maxLife * p.lifeMul)
      const fade = Math.sin(lifeRatio * Math.PI)
      const alpha =
        (0.05 + smoothFast.bass * 0.4 + smoothFast.mid * 0.22 + smoothFast.treble * 0.1) *
        fade *
        alphaScale *
        particleAlpha

      const alphaIndex = Math.min(
        alphaBuckets.length - 1,
        Math.floor(alpha * alphaBuckets.length * 1.2)
      )

      const widthValue = p.width * strokeWidthMul * scale * bassWidth

      const widthIndex = widthValue < 1.2 ? 0 : widthValue < 1.9 ? 1 : 2
      const groupIndex = alphaIndex * widthBuckets.length + widthIndex

      if (!paths[groupIndex]) paths[groupIndex] = []

      paths[groupIndex].push(
        p.px, p.py, p.x, p.y
      )
    }

    ctx.globalCompositeOperation = additive ? 'lighter' : 'source-over'

    for (let i = 0; i < groupCount; i++) {
      const segments = paths[i]
      if (!segments || !segments.length) continue

      const alphaIndex = Math.floor(i / widthBuckets.length)
      const widthIndex = i % widthBuckets.length

      ctx.beginPath()

      for (let j = 0; j < segments.length; j += 4) {
        ctx.moveTo(segments[j], segments[j + 1])
        ctx.lineTo(segments[j + 2], segments[j + 3])
      }

      ctx.strokeStyle = `rgba(196,209,138,${alphaBuckets[alphaIndex]})`
      ctx.lineWidth = widthBuckets[widthIndex] * strokeWidthMul * scale * bassWidth
      ctx.stroke()
    }
  }

  function drawSparkle(w, h) {
    if (smooth.treble < 0.06) return

    ctx.globalCompositeOperation = 'lighter'

    const n = Math.floor(
      smooth.treble * sparkleDensity * config.sparkleMul * config.trebleSparkle * (isLowEnd ? 0.7 : 1)
    )

    const a = 0.15 + smooth.treble * 0.75

    ctx.fillStyle = `rgba(209,217,161,${a})`

    for (let i = 0; i < n; i++) {
      let x
      let y

      if (variant % 2 === 0) {
        x = Math.random() * w
        y = Math.random() * h
      } else {
        const ang = Math.random() * Math.PI * 2
        const r = Math.random() * Math.max(w, h) * 0.5

        x = w / 2 + Math.cos(ang) * r
        y = h / 2 + Math.sin(ang) * r
      }

      const s = (
        0.5 +
        Math.random() * 1.3 * (variant % 3 === 0 ? 1.5 : 1)
      ) * scale * (1 + smoothFast.treble * 1.2)

      ctx.fillRect(x, y, s, s)
    }
  }

  function drawGuide(w, h) {
    ctx.globalCompositeOperation = 'source-over'
    const guideAlpha = (0.02 + smoothFast.bass * 0.06) * config.guideAlphaMul
    ctx.strokeStyle = `rgba(135,150,90,${guideAlpha})`
    ctx.lineWidth = 0.6

    ctx.beginPath()

    for (let b = 0; b < guideCount; b++) {
      let r
      let cx
      let cy

      if (variant % 2 === 0) {
        r = (
          (t * guideSpeed * (b + 1) + b * 0.33) % 1
        ) * Math.max(w, h) * 0.55

        cx = w / 2
        cy = h / 2
      } else {
        const off = Math.sin(t * 0.0003 + b) * w * 0.1

        r = (
          (t * guideSpeed * (b + 1) + b * 0.25) % 1
        ) * Math.max(w, h) * 0.4

        cx = w / 2 + off
        cy = h / 2 + Math.cos(t * 0.0002 + b) * h * 0.08
      }

      ctx.moveTo(cx + r, cy)
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
    }

    ctx.stroke()
  }

  function drawFrame(w, h, speedScale, alphaScale) {
    if (fieldDirty || frame % (isLowEnd ? 5 : isMobile ? 4 : 3) === 0) {
      buildFlowField()
    }

    ctx.globalCompositeOperation = 'source-over'

    const trailBase = parseInt(trailAlpha, 16)
    const trailMul = config.trailLengthMul
    const trailVal = Math.max(4, Math.min(30, Math.round(trailBase / trailMul)))
    const trailHex = trailVal.toString(16).padStart(2, '0')

    ctx.fillStyle = `#1d201c${trailHex}`
    ctx.fillRect(0, 0, w, h)

    drawGuide(w, h)
    drawParticles(w, h, speedScale, alphaScale, true)
    drawSparkle(w, h)

    t++
    frame++
  }

  function scheduleActive(audio) {
    rafId = requestAnimationFrame(timestamp => render(audio, timestamp))
  }

  function render(audio, timestamp = 0) {
    if (!isVisible) return

    if (timestamp - lastFrame < frameInterval) {
      scheduleActive(audio)
      return
    }

    lastFrame = timestamp

    const active = analyser && audio && !audio.paused

    if (active) {
      readBands()
    } else {
      bass = 0.08 + Math.sin(t * 0.004) * 0.04
      mid = 0.06 + Math.sin(t * 0.0027 + 1.5) * 0.03
      treble = 0.04 + Math.sin(t * 0.0053 + 3) * 0.02
    }

    smoothBands()
    drawFrame(width, height, 1, 1)

    if (active) {
      updateCycleBands()
      scheduleActive(audio)
    }
  }

  function startIdleLoop(timestamp = 0) {
    if (!isVisible) return

    if (timestamp - lastFrame < 1000 / 24) {
      idleRafId = requestAnimationFrame(startIdleLoop)
      return
    }

    lastFrame = timestamp

    bass = 0.08 + Math.sin(t * 0.004) * 0.04
    mid = 0.06 + Math.sin(t * 0.0027 + 1.5) * 0.03
    treble = 0.04 + Math.sin(t * 0.0053 + 3) * 0.02

    smoothBands()
    drawFrame(width, height, 0.35, 0.75)

    idleRafId = requestAnimationFrame(startIdleLoop)
  }

  function startIdle() {
    cancelAnimationFrame(idleRafId)
    cancelAnimationFrame(rafId)

    if (!particles.length) {
      initParticles(width, height)
    }

    lastFrame = 0
    startIdleLoop()
  }

  function start(audio) {
    cancelAnimationFrame(idleRafId)
    cancelAnimationFrame(rafId)

    if (analyser && !freqData) {
      freqData = new Uint8Array(analyser.frequencyBinCount)
    }

    lastFrame = 0
    render(audio)
  }

  function stop() {
    cancelAnimationFrame(rafId)

    const cell = Timeline.getActiveCell()

    if (cell) {
      cell.style.setProperty('--bass', 0)
      cell.style.setProperty('--mid', 0)
      cell.style.setProperty('--treble', 0)
    }

    startIdle()
  }

  function setConfig(partial) {
    Object.assign(config, partial)
    _cachedCountKey = ''
    fieldDirty = true

    if (partial.quality) resize()

    const audio = Playback.getAudio()
    if (audio && !audio.paused) start(audio)
    else startIdle()
  }

  function getConfig() {
    return { ...config }
  }

  function attach(el) {
    canvas = el
    ctx = canvas.getContext('2d', {
      alpha: false,
      desynchronized: true
    })

    const { analyser: a } = AudioGraph.get()
    analyser = a

    if (analyser) {
      freqData = new Uint8Array(analyser.frequencyBinCount)
    }

    resize()
    initParticles(width, height)
    startIdle()

    const onTap = event => {
      if (event.cancelable) event.preventDefault()

      variant = (variant + 1) % variants.length

      const v = variants[variant]

      COUNT = v.count
      guideCount = v.guideCount
      guideSpeed = v.guideSpeed
      sparkleDensity = v.sparkleDensity
      particleSpeed = v.particleSpeed
      particleAlpha = v.particleAlpha
      flowTurbulence = v.flowTurbulence
      wrapStyle = v.wrapStyle
      strokeWidthMul = v.strokeWidthMul
      trailAlpha = v.trailAlpha

      fieldSeed = Math.random() * 100
      phase = Math.random() * Math.PI * 2

      fieldDirty = true
      _cachedCountKey = ''

      initParticles(width, height)
    }

    canvas.addEventListener('click', onTap)

    document.addEventListener('visibilitychange', () => {
      isVisible = !document.hidden

      cancelAnimationFrame(rafId)
      cancelAnimationFrame(idleRafId)

      if (!isVisible) return

      lastFrame = 0

      const audio = Playback.getAudio()

      if (audio && !audio.paused) start(audio)
      else startIdle()
    })
  }

  function setAnalyser(a) {
    analyser = a
    freqData = new Uint8Array(a ? a.frequencyBinCount : 128)
  }

  function handleResize() {
    resize()
    initParticles(width, height)

    const audio = Playback.getAudio()

    if (audio && !audio.paused) start(audio)
    else startIdle()
  }

  return {
    attach,
    setAnalyser,
    start,
    stop,
    handleResize,
    setConfig,
    getConfig
  }
})()

export default Visualizer