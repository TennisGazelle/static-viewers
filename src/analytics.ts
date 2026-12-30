type AnalyticsValue = string | number | boolean | null | undefined
type AnalyticsData = Record<string, AnalyticsValue>

type Umami = {
  track: (eventName?: string, data?: AnalyticsData) => void
}

declare global {
  interface Window {
    umami?: Umami
  }
}

function cleanLabel(value: string | null | undefined) {
  return value?.replace(/\s+/g, ' ').trim().slice(0, 120) || undefined
}

function labelFor(element: HTMLElement) {
  const text = element.tagName === 'TR' ? element.querySelector('th')?.textContent : element.textContent
  return cleanLabel(
    element.dataset.analyticsLabel ||
      element.getAttribute('aria-label') ||
      element.getAttribute('title') ||
      element.getAttribute('name') ||
      element.getAttribute('placeholder') ||
      text,
  )
}

function controlType(element: HTMLElement) {
  if (element instanceof HTMLInputElement) return element.type || 'input'
  return element.tagName.toLowerCase()
}

function linkPath(element: HTMLElement) {
  if (!(element instanceof HTMLAnchorElement)) return undefined
  try {
    const url = new URL(element.href)
    return url.origin + url.pathname
  } catch {
    return undefined
  }
}

export function track(eventName: string, data: AnalyticsData = {}) {
  if (typeof window === 'undefined' || typeof window.umami?.track !== 'function') return
  try {
    window.umami.track(eventName, data)
  } catch {
    // Analytics must never affect the application.
  }
}

function trackClick(target: HTMLElement) {
  const tag = target.tagName.toLowerCase()
  const eventName =
    target.dataset.analyticsEvent ||
    (tag === 'a' ? 'link_click' : tag === 'canvas' ? 'canvas_click' : 'button_click')

  track(eventName, {
    control_type: controlType(target),
    label: labelFor(target),
    path: linkPath(target),
    role: target.getAttribute('role') || undefined,
  })
}

function trackChange(target: HTMLElement) {
  const type = controlType(target)
  const isTextEntry =
    target instanceof HTMLInputElement && ['text', 'search', 'email', 'url'].includes(target.type)
  const data: AnalyticsData = {
    control_type: type,
    label: labelFor(target),
  }

  if (target instanceof HTMLInputElement) {
    data.checked = ['checkbox', 'radio'].includes(target.type) ? target.checked : undefined
    data.value = isTextEntry ? undefined : cleanLabel(target.value)
  } else if (target instanceof HTMLSelectElement) {
    data.value = cleanLabel(target.value)
  }

  const eventName =
    target.dataset.analyticsEvent || (type === 'checkbox' ? 'filter_change' : 'control_change')
  track(eventName, data)
}

export function installInteractionTracking() {
  const onClick = (event: MouseEvent) => {
    const target =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>(
            '[data-analytics-event],a,button,canvas,[role="button"],tr[tabindex]',
          )
        : null
    if (target) trackClick(target)
  }

  const onChange = (event: Event) => {
    const target =
      event.target instanceof HTMLElement
        ? event.target.closest<HTMLElement>(
            'input,select,textarea,[role="checkbox"],[role="radio"]',
          )
        : null
    if (target) trackChange(target)
  }

  const onMedia = (event: Event) => {
    const target = event.target
    if (!(target instanceof HTMLMediaElement)) return
    const eventName =
      event.type === 'play'
        ? 'media_play'
        : event.type === 'pause'
          ? 'media_pause'
          : 'media_complete'
    track(eventName, {
      media_type: target.tagName.toLowerCase(),
      label: cleanLabel(target.getAttribute('aria-label') || target.dataset.analyticsLabel),
    })
  }

  document.addEventListener('click', onClick, true)
  document.addEventListener('change', onChange, true)
  document.addEventListener('play', onMedia, true)
  document.addEventListener('pause', onMedia, true)
  document.addEventListener('ended', onMedia, true)

  return () => {
    document.removeEventListener('click', onClick, true)
    document.removeEventListener('change', onChange, true)
    document.removeEventListener('play', onMedia, true)
    document.removeEventListener('pause', onMedia, true)
    document.removeEventListener('ended', onMedia, true)
  }
}
