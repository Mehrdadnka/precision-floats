import Visualizer from './Visualizer.js'
import GlyphField from './glyphField.js'

const VizControl = (() => {
  let fab, panel, closeBtn, resetBtn, body
  let isOpen = false

  const vizSchema = [
    {
      group: 'Reactivity',
      items: [
        { key: 'sensitivity', label: 'Sensitivity', min: 0.2, max: 3, step: 0.05, def: 1, fmt: v => v.toFixed(2) + 'x' },
        { key: 'bassReactivity', label: 'Bass response', min: 0.2, max: 3, step: 0.05, def: 1, fmt: v => v.toFixed(2) + 'x' },
        { key: 'midReactivity', label: 'Mid response', min: 0.2, max: 3, step: 0.05, def: 1, fmt: v => v.toFixed(2) + 'x' },
        { key: 'trebleReactivity', label: 'Treble response', min: 0.2, max: 3, step: 0.05, def: 1, fmt: v => v.toFixed(2) + 'x' },
        { key: 'bassSpeedBoost', label: 'Bass speed boost', min: 0.5, max: 5, step: 0.1, def: 2.4, fmt: v => v.toFixed(1) + 'x' }
      ]
    },
    {
      group: 'Particles',
      items: [
        { key: 'particleDensityMul', label: 'Density', min: 0.3, max: 2, step: 0.05, def: 1, fmt: v => v.toFixed(2) + 'x' },
        { key: 'particleSpeedMul', label: 'Speed', min: 0.2, max: 2.5, step: 0.05, def: 1, fmt: v => v.toFixed(2) + 'x' },
        { key: 'speedVariance', label: 'Speed variance', min: 0, max: 1, step: 0.02, def: 0.45, fmt: v => Math.round(v * 100) + '%' },
        { key: 'directionVariance', label: 'Direction variance', min: 0, max: 1.5, step: 0.02, def: 0.6, fmt: v => Math.round(v * 100) + '%' },
        { key: 'lifeVariance', label: 'Life variance', min: 0, max: 1, step: 0.02, def: 0.5, fmt: v => Math.round(v * 100) + '%' }
      ]
    },
    {
      group: 'Graphics',
      items: [
        { key: 'trailLengthMul', label: 'Trail length', min: 0.4, max: 2.5, step: 0.05, def: 1, fmt: v => v.toFixed(2) + 'x' },
        { key: 'sparkleMul', label: 'Sparkle amount', min: 0, max: 2.5, step: 0.05, def: 1, fmt: v => v.toFixed(2) + 'x' },
        { key: 'trebleSparkle', label: 'Treble sparkle', min: 0, max: 2.5, step: 0.05, def: 1, fmt: v => v.toFixed(2) + 'x' },
        { key: 'guideAlphaMul', label: 'Guide rings', min: 0, max: 2.5, step: 0.05, def: 1, fmt: v => v.toFixed(2) + 'x' },
        { key: 'bassWidthBoost', label: 'Bass width', min: 0.3, max: 3, step: 0.05, def: 1.6, fmt: v => v.toFixed(2) + 'x' }
      ]
    },
    {
      group: 'Flow',
      items: [
        { key: 'midTurbulence', label: 'Mid turbulence', min: 0.3, max: 4, step: 0.05, def: 2.2, fmt: v => v.toFixed(2) + 'x' },
        { key: 'smoothAttack', label: 'Smoothing', min: 0.04, max: 0.6, step: 0.01, def: 0.18, fmt: v => v.toFixed(2) },
        { key: 'smoothFastAttack', label: 'Fast attack', min: 0.1, max: 0.9, step: 0.01, def: 0.42, fmt: v => v.toFixed(2) }
      ]
    },
    {
      group: 'Quality',
      items: [
        { key: 'quality', label: 'Render quality', type: 'select', def: 'auto', options: [
          { value: 'auto', label: 'Auto' },
          { value: 'low', label: 'Low (performance)' },
          { value: 'high', label: 'High (sharp)' }
        ] }
      ]
    }
  ]

  const glyphSchema = [
    {
      group: 'Reactivity',
      items: [
        { key: 'sensitivity', label: 'Sensitivity', min: 0.2, max: 3, step: 0.05, def: 1, fmt: v => v.toFixed(2) + 'x' },
        { key: 'bassReactivity', label: 'Bass response', min: 0.2, max: 3, step: 0.05, def: 1, fmt: v => v.toFixed(2) + 'x' },
        { key: 'midReactivity', label: 'Mid response', min: 0.2, max: 3, step: 0.05, def: 1, fmt: v => v.toFixed(2) + 'x' },
        { key: 'trebleReactivity', label: 'Treble response', min: 0.2, max: 3, step: 0.05, def: 1, fmt: v => v.toFixed(2) + 'x' }
      ]
    },
    {
      group: 'Appearance',
      items: [
        { key: 'glyphDensity', label: 'Glyph density', min: 0.3, max: 2, step: 0.05, def: 1, fmt: v => v.toFixed(2) + 'x' },
        { key: 'glyphAlpha', label: 'Brightness', min: 0.3, max: 2, step: 0.05, def: 1, fmt: v => v.toFixed(2) + 'x' },
        { key: 'motionAmount', label: 'Motion', min: 0, max: 2.5, step: 0.05, def: 1, fmt: v => v.toFixed(2) + 'x' },
        { key: 'rotationAmount', label: 'Rotation', min: 0, max: 3, step: 0.05, def: 1, fmt: v => v.toFixed(2) + 'x' }
      ]
    },
    {
      group: 'Envelope',
      items: [
        { key: 'smoothing', label: 'Smoothing', min: 0.04, max: 0.6, step: 0.01, def: 0.14, fmt: v => v.toFixed(2) },
        { key: 'idleEnergy', label: 'Idle energy', min: 0.2, max: 2, step: 0.05, def: 1, fmt: v => v.toFixed(2) + 'x' }
      ]
    }
  ]

  function buildDefaults(schema) {
    const o = {}
    schema.forEach(g => g.items.forEach(i => { o[i.key] = i.def }))
    return o
  }

  const vizDefaults = buildDefaults(vizSchema)
  const glyphDefaults = buildDefaults(glyphSchema)

  function applyViz(partial) {
    Visualizer.setConfig(partial)
  }

  function applyGlyph(partial) {
    GlyphField.setConfig(partial)
  }

  function buildSection(title, schema, defaults, apply) {
    const section = document.createElement('div')
    section.className = 'viz-section'

    const sTitle = document.createElement('div')
    sTitle.className = 'viz-section-title'
    sTitle.textContent = title
    section.appendChild(sTitle)

    schema.forEach(group => {
      const gEl = document.createElement('div')
      gEl.className = 'viz-group'

      const t = document.createElement('div')
      t.className = 'viz-group-title'
      t.textContent = group.group
      gEl.appendChild(t)

      group.items.forEach(item => {
        const row = document.createElement('div')
        row.className = 'viz-row'

        const head = document.createElement('div')
        head.className = 'viz-row-head'

        const label = document.createElement('span')
        label.className = 'viz-row-label'
        label.textContent = item.label
        head.appendChild(label)

        if (item.type === 'select') {
          const sel = document.createElement('select')
          sel.className = 'viz-select'
          item.options.forEach(opt => {
            const o = document.createElement('option')
            o.value = opt.value
            o.textContent = opt.label
            sel.appendChild(o)
          })
          sel.value = defaults[item.key]
          sel.addEventListener('change', () => apply({ [item.key]: sel.value }))
          row.appendChild(head)
          row.appendChild(sel)
          gEl.appendChild(row)
          return
        }

        const val = document.createElement('span')
        val.className = 'viz-row-val'
        val.textContent = item.fmt(defaults[item.key])
        head.appendChild(val)

        const slider = document.createElement('input')
        slider.type = 'range'
        slider.className = 'viz-slider'
        slider.min = item.min
        slider.max = item.max
        slider.step = item.step
        slider.value = defaults[item.key]
        slider.dataset.key = item.key

        slider.addEventListener('input', () => {
          const v = parseFloat(slider.value)
          val.textContent = item.fmt(v)
          apply({ [item.key]: v })
        })

        row.appendChild(head)
        row.appendChild(slider)
        gEl.appendChild(row)
      })

      section.appendChild(gEl)
    })

    return section
  }

  function buildControls() {
    body.innerHTML = ''

    const tabs = document.createElement('div')
    tabs.className = 'viz-tabs'

    const tabViz = document.createElement('button')
    tabViz.className = 'viz-tab active'
    tabViz.textContent = 'Visualizer'

    const tabGlyph = document.createElement('button')
    tabGlyph.className = 'viz-tab'
    tabGlyph.textContent = 'Glyphs'

    tabs.appendChild(tabViz)
    tabs.appendChild(tabGlyph)
    body.appendChild(tabs)

    const paneViz = document.createElement('div')
    paneViz.className = 'viz-pane active'
    paneViz.appendChild(buildSection('', vizSchema, vizDefaults, applyViz))

    const paneGlyph = document.createElement('div')
    paneGlyph.className = 'viz-pane'
    paneGlyph.appendChild(buildSection('', glyphSchema, glyphDefaults, applyGlyph))

    body.appendChild(paneViz)
    body.appendChild(paneGlyph)

    const setTab = (which) => {
      tabViz.classList.toggle('active', which === 'viz')
      tabGlyph.classList.toggle('active', which === 'glyph')
      paneViz.classList.toggle('active', which === 'viz')
      paneGlyph.classList.toggle('active', which === 'glyph')
    }

    tabViz.addEventListener('click', () => setTab('viz'))
    tabGlyph.addEventListener('click', () => setTab('glyph'))
  }

  function reset() {
    Visualizer.setConfig({ ...vizDefaults })
    GlyphField.resetConfig()
    buildControls()
  }

  function setOpen(open) {
    isOpen = open
    panel.classList.toggle('open', open)
    fab.setAttribute('aria-expanded', String(open))
  }

  function updateFabVisibility() {
    const experienceView = document.getElementById('experience')
    const isExperienceActive = experienceView?.classList.contains('active')
    fab.style.display = isExperienceActive ? '' : 'none'
  }

  function init() {
    fab = document.getElementById('vizFab')
    panel = document.getElementById('vizPanel')
    if (!fab || !panel) return

    closeBtn = document.getElementById('vizClose')
    resetBtn = document.getElementById('vizReset')
    body = document.getElementById('vizBody')

    buildControls()

    fab.addEventListener('click', () => setOpen(!isOpen))
    closeBtn.addEventListener('click', () => setOpen(false))
    resetBtn.addEventListener('click', reset)

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && isOpen) { e.stopPropagation(); setOpen(false) }
    }, true)

    document.addEventListener('click', e => {
      if (!isOpen) return
      if (panel.contains(e.target) || fab.contains(e.target)) return
      setOpen(false)
    })

    updateFabVisibility()

    document.querySelectorAll('.view').forEach(view => {
      new MutationObserver(updateFabVisibility).observe(view, {
        attributes: true,
        attributeFilter: ['class']
      })
    })
  }

  return { init }
})()

export default VizControl