import AudioGraph from './AudioGraph.js'
import Timeline from '../utils/timeline.js'
import Playback from '../utils/playback.js'

const Visualizer = (() => {
  let canvas, ctx
  let analyser
  let rafId
  let idleRafId
  let data
  let freqData

  let COUNT = 200
  let _cachedCount = -1
  let _cachedCountKey = ''
  const particles = []
  let t = 0
  let energy = 0
  let bass = 0
  let mid = 0
  let treble = 0
  const smooth = { bass: 0, mid: 0, treble: 0 }

  let variant = 0
  let phase = 0
  let guideCount = 3
  let guideSpeed = 0.00012
  let sparkleDensity = 28
  let particleSpeed = 0.55
  let particleAlpha = 1.0
  let flowTurbulence = 1.0
  let wrapStyle = 0
  let fieldSeed = 0
  let strokeWidthMul = 1.0
  let trailAlpha = '44'
  let scale = 1.75

  const variants = [
    { count: 200, guideCount: 3, guideSpeed: 0.00012, sparkleDensity: 28, particleSpeed: 0.55, particleAlpha: 1.0, flowTurbulence: 1.0, wrapStyle: 0, strokeWidthMul: 1.0, trailAlpha: '14' },
    { count: 120, guideCount: 5, guideSpeed: 0.00008, sparkleDensity: 14, particleSpeed: 0.35, particleAlpha: 0.8, flowTurbulence: 1.6, wrapStyle: 1, strokeWidthMul: 0.7, trailAlpha: '10' },
    { count: 320, guideCount: 2, guideSpeed: 0.00018, sparkleDensity: 48, particleSpeed: 0.8, particleAlpha: 1.0, flowTurbulence: 0.7, wrapStyle: 2, strokeWidthMul: 1.4, trailAlpha: '18' },
    { count: 160, guideCount: 4, guideSpeed: 0.00015, sparkleDensity: 20, particleSpeed: 0.45, particleAlpha: 0.9, flowTurbulence: 1.3, wrapStyle: 3, strokeWidthMul: 0.9, trailAlpha: '12' },
  ]

  function hash(x, y, seed) {
    const s = Math.sin(x * 127.1 + y * 311.7 + (seed || 0) * 74.7) * 43758.5453
    return s - Math.floor(s)
  }
  function noise2(x, y, seed) {
    const xi = Math.floor(x), yi = Math.floor(y)
    const xf = x - xi, yf = y - yi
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
    const ratio = window.devicePixelRatio || 1
    canvas.width = Math.max(1, Math.floor(rect.width * ratio))
    canvas.height = Math.max(1, Math.floor(rect.height * ratio))
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    const ref = 800
    const diag = Math.hypot(rect.width, rect.height)
    scale = Math.min(4.0, Math.max(0.9, diag / ref))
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
    if (wrapStyle === 1) {
      const ang = Math.random() * Math.PI * 2
      const r = Math.max(w, h) * (0.3 + Math.random() * 0.4)
      p.x = w / 2 + Math.cos(ang) * r
      p.y = h / 2 + Math.sin(ang) * r
      p.px = p.x
      p.py = p.y
    } else if (wrapStyle === 2) {
      const edge = Math.floor(Math.random() * 4)
      if (edge === 0) { p.x = 0; p.y = Math.random() * h }
      else if (edge === 1) { p.x = w; p.y = Math.random() * h }
      else if (edge === 2) { p.x = Math.random() * w; p.y = 0 }
      else { p.x = Math.random() * w; p.y = h }
      p.px = p.x
      p.py = p.y
    } else if (wrapStyle === 3) {
      const ang = Math.random() * Math.PI * 2
      const r = Math.max(w, h) * 0.1 * Math.random()
      p.x = w / 2 + Math.cos(ang) * r
      p.y = h / 2 + Math.sin(ang) * r
      p.px = p.x
      p.py = p.y
    }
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

  function flowAngle(x, y) {
    const nx = x * 0.0022
    const ny = y * 0.0022
    const n1 = noise2(nx + t * 0.00035, ny + t * 0.00022, fieldSeed)
    const n2 = noise2(nx * 2.1 - t * 0.00018, ny * 2.1 + t * 0.00029, fieldSeed + 1)
    const curl = (n1 - 0.5) * 2 + (n2 - 0.5)
    return curl * Math.PI * (1.2 + mid * 2.2) * flowTurbulence + bass * Math.PI * 1.6 + Math.sin(t * 0.001 + phase) * 0.4
  }

  function readBands() {
    if (!analyser || !freqData) return
    analyser.getByteFrequencyData(freqData)
    const n = freqData.length
    const bassEnd = Math.max(1, Math.floor(n * 0.08))
    const midEnd = Math.max(bassEnd + 1, Math.floor(n * 0.38))
    let b = 0, m = 0, h = 0
    for (let i = 0; i < bassEnd; i++) b += freqData[i]
    for (let i = bassEnd; i < midEnd; i++) m += freqData[i]
    for (let i = midEnd; i < n; i++) h += freqData[i]
    bass = b / (bassEnd * 255)
    mid = m / ((midEnd - bassEnd) * 255)
    treble = h / ((n - midEnd) * 255)
  }

  function smoothBands() {
    smooth.bass += (bass - smooth.bass) * 0.18
    smooth.mid += (mid - smooth.mid) * 0.18
    smooth.treble += (treble - smooth.treble) * 0.18
    energy = smooth.bass * 0.55 + smooth.mid * 0.3 + smooth.treble * 0.15
  }

  function updateCycleBands() {
    const cell = Timeline.getActiveCell()
    if (!cell) return
    const floor = 0.06
    cell.style.setProperty('--bass', Math.max(floor, smooth.bass).toFixed(3))
    cell.style.setProperty('--mid', Math.max(floor, smooth.mid).toFixed(3))
    cell.style.setProperty('--treble', Math.max(floor, smooth.treble).toFixed(3))
  }
  
  function effectiveCount() {
    const key = COUNT + '|' + scale.toFixed(3)
    if (key === _cachedCountKey) return _cachedCount
    const densityFactor = Math.min(6.0, Math.max(0.5, scale * scale * 0.9))
    _cachedCount = Math.round(COUNT * densityFactor)
    _cachedCountKey = key
    return _cachedCount
  }

  function drawParticles(w, h, speedScale, alphaScale, additive) {
    ctx.globalCompositeOperation = additive ? 'lighter' : 'source-over'
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i]
      const ang = flowAngle(p.x, p.y)
      const v = speedScale * particleSpeed * (0.6 + energy * 2.4) * Math.sqrt(scale)
      p.px = p.x
      p.py = p.y
      p.x += Math.cos(ang) * v
      p.y += Math.sin(ang) * v
      p.life++

      if (p.x < -10 || p.x > w + 10 || p.y < -10 || p.y > h + 10 || p.life > p.maxLife) {
        resetParticle(p, w, h)
        continue
      }

      const fade = Math.sin((p.life / p.maxLife) * Math.PI)
      const a = (0.05 + smooth.bass * 0.35 + smooth.mid * 0.2) * fade * alphaScale
      ctx.strokeStyle = `rgba(196,209,138,${Math.min(0.9, a)})`
      ctx.lineWidth = p.width * strokeWidthMul * scale * (1 + smooth.bass * 1.6)
      ctx.beginPath()
      ctx.moveTo(p.px, p.py)
      ctx.lineTo(p.x, p.y)
      ctx.stroke()
    }
  }

  function drawSparkle(w, h) {
    if (smooth.treble < 0.08) return
    ctx.globalCompositeOperation = 'lighter'
    const n = Math.floor(smooth.treble * sparkleDensity)
    for (let i = 0; i < n; i++) {
      let x, y
      if (variant % 2 === 0) {
        x = Math.random() * w
        y = Math.random() * h
      } else {
        const ang = Math.random() * Math.PI * 2
        const r = Math.random() * Math.max(w, h) * 0.5
        x = w / 2 + Math.cos(ang) * r
        y = h / 2 + Math.sin(ang) * r
      }
      const s = (0.5 + Math.random() * 1.3 * (variant % 3 === 0 ? 1.5 : 1)) * scale
      const a = 0.15 + smooth.treble * 0.7
      ctx.fillStyle = `rgba(209,217,161,${a})`
      ctx.fillRect(x, y, s, s)
    }
  }

  function drawGuide(w, h) {
    ctx.globalCompositeOperation = 'source-over'
    for (let b = 0; b < guideCount; b++) {
      let r, cx, cy
      if (variant % 2 === 0) {
        r = ((t * guideSpeed * (b + 1) + b * 0.33) % 1) * Math.max(w, h) * 0.55
        cx = w / 2
        cy = h / 2
      } else {
        const off = Math.sin(t * 0.0003 + b) * w * 0.1
        r = ((t * guideSpeed * (b + 1) + b * 0.25) % 1) * Math.max(w, h) * 0.4
        cx = w / 2 + off
        cy = h / 2 + Math.cos(t * 0.0002 + b) * h * 0.08
      }
      const a = 0.02 + smooth.bass * 0.05
      ctx.strokeStyle = `rgba(135,150,90,${a})`
      ctx.lineWidth = 0.6
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.stroke()
    }
  }

  function render(audio) {
    const rect = canvas.getBoundingClientRect()
    const w = rect.width
    const h = rect.height

    if (particles.length !== effectiveCount()) initParticles(w, h)

    const active = analyser && audio && !audio.paused
    if (active) {
      readBands()
    } else {
      bass = 0.08 + Math.sin(t * 0.004) * 0.04
      mid = 0.06 + Math.sin(t * 0.0027 + 1.5) * 0.03
      treble = 0.04 + Math.sin(t * 0.0053 + 3.0) * 0.02
    }
    smoothBands()

    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = `#1d201c${trailAlpha}`
    ctx.fillRect(0, 0, w, h)

    drawGuide(w, h)
    drawParticles(w, h, 1.0, 1.0, true)
    drawSparkle(w, h)

    t++

    if (active) {
      updateCycleBands()
      rafId = requestAnimationFrame(() => render(audio))
    }
  }

  function startIdleLoop() {
    const rect = canvas.getBoundingClientRect()
    const w = rect.width
    const h = rect.height
    if (particles.length !== effectiveCount()) initParticles(w, h)

    bass = 0.08 + Math.sin(t * 0.004) * 0.04
    mid = 0.06 + Math.sin(t * 0.0027 + 1.5) * 0.03
    treble = 0.04 + Math.sin(t * 0.0053 + 3.0) * 0.02
    smoothBands()

    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = `#1d201c50`
    ctx.fillRect(0, 0, w, h)

    drawGuide(w, h)
    drawParticles(w, h, 0.35, 0.75, true)
    drawSparkle(w, h)

    t++
    idleRafId = requestAnimationFrame(startIdleLoop)
  }

  function startIdle() {
    cancelAnimationFrame(idleRafId)
    cancelAnimationFrame(rafId)
    if (!particles.length) {
      const rect = canvas.getBoundingClientRect()
      initParticles(rect.width, rect.height)
    }
    startIdleLoop()
  }

  function start(audio) {
    cancelAnimationFrame(idleRafId)
    cancelAnimationFrame(rafId)
    if (analyser && !freqData) freqData = new Uint8Array(analyser.frequencyBinCount)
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

  function attach(el) {
    canvas = el
    ctx = canvas.getContext('2d')
    const { analyser: a } = AudioGraph.get()
    analyser = a
    if (analyser) freqData = new Uint8Array(analyser.frequencyBinCount)
    resize()
    const rect = canvas.getBoundingClientRect()
    initParticles(rect.width, rect.height)
    startIdle()

    const onTap = (e) => {
      e.preventDefault()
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
      const r = canvas.getBoundingClientRect()
      initParticles(r.width, r.height)
    }
    canvas.addEventListener('click', onTap)
    canvas.addEventListener('touchend', onTap, { passive: false })
  }

  function setAnalyser(a) {
    analyser = a
    freqData = new Uint8Array(a ? a.frequencyBinCount : 128)
  }

  function handleResize() {
    resize()
    const rect = canvas.getBoundingClientRect()
    for (const p of particles) {
      p.x = Math.random() * rect.width
      p.y = Math.random() * rect.height
    }
    const audio = Playback.getAudio()
    if (audio && !audio.paused) start(audio)
    else startIdle()
  }

  return { attach, setAnalyser, start, stop, handleResize }
})()

export default Visualizer