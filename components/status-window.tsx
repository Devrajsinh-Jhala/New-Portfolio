"use client"

import { useEffect, useRef, type CSSProperties } from "react"
import Link from "next/link"

type StatusBar = {
  slug: string
  title: string
  registry: string
  downloads: number
}

type StatusWindowProps = {
  packages: number
  /** e.g. "1 npm · 3 PyPI" */
  registries: string
  downloadsAllTime: number
  downloadsLastMonth: number
  releases: number
  /** e.g. "Mar 2026" */
  since: string
  bars: StatusBar[]
  daily: { date: string; downloads: number }[]
}

const chartWidth = 900
const chartHeight = 56

function format(value: number) {
  return value.toLocaleString("en")
}

/** "2026-10-19" becomes "19 Oct". */
function shortDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`))
}

/** The line through the daily counts, and the area under it. */
function chartPaths(values: number[]) {
  const top = Math.max(1, ...values)
  const step = chartWidth / Math.max(1, values.length - 1)
  const points = values.map(
    (value, index) =>
      `${(index * step).toFixed(1)} ${(chartHeight - 2 - (value / top) * (chartHeight - 6)).toFixed(1)}`
  )
  const line = `M${points.join(" L")}`

  return {
    line,
    area: `${line} L${chartWidth} ${chartHeight} L0 ${chartHeight} Z`,
  }
}

/**
 * The open-source packages added up, as a status window. When it scrolls
 * into view the numbers count up and each package's bar fills, like the XP
 * bar on the levels.
 */
function StatusWindow({
  packages,
  registries,
  downloadsAllTime,
  downloadsLastMonth,
  releases,
  since,
  bars,
  daily,
}: StatusWindowProps) {
  const root = useRef<HTMLDivElement>(null)
  const numbers = useRef<(HTMLElement | null)[]>([])
  const stats = [
    { label: "packages", value: packages, note: registries },
    { label: "downloads", value: downloadsAllTime, note: "all time" },
    { label: "this month", value: downloadsLastMonth, note: "last 30 days" },
    { label: "releases", value: releases, note: `shipped since ${since}` },
  ]
  const top = Math.max(1, ...bars.map((bar) => bar.downloads))
  const total = bars.reduce((sum, bar) => sum + bar.downloads, 0)
  const peak = daily.reduce(
    (best, day) => (day.downloads > best.downloads ? day : best),
    daily[0] ?? { date: "", downloads: 0 }
  )
  const chart = chartPaths(daily.map((day) => day.downloads))
  const values = stats.map((stat) => stat.value)

  useEffect(() => {
    const element = root.current
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    let frame = 0

    if (!element) {
      return
    }

    if (reduce) {
      element.removeAttribute("data-armed")
      return
    }

    numbers.current.forEach((number) => {
      if (number) {
        number.textContent = "0"
      }
    })

    function countUp() {
      const start = performance.now()

      function tick(now: number) {
        const t = Math.min(1, (now - start) / 1300)
        const eased = 1 - Math.pow(1 - t, 3)

        numbers.current.forEach((number, index) => {
          if (number) {
            number.textContent = format(Math.round(values[index] * eased))
          }
        })

        if (t < 1) {
          frame = requestAnimationFrame(tick)
        }
      }

      frame = requestAnimationFrame(tick)
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) {
          return
        }

        observer.disconnect()
        element.removeAttribute("data-armed")
        countUp()
      },
      // Starts once the top of the window is a fifth of the way up the
      // screen, however tall the window is next to the screen.
      { rootMargin: "0px 0px -20% 0px" }
    )

    observer.observe(element)

    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
    // The numbers come from the server and do not change on the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="status" ref={root} data-armed>
      <div className="status-head">
        <span className="tag">status</span>
        <span className="mono">read from npm and PyPI · updated daily</span>
      </div>

      <div className="status-body">
        <dl className="status-stats">
          {stats.map((stat, index) => (
            <div key={stat.label}>
              <dt>{stat.label}</dt>
              <dd>
                <b
                  aria-hidden="true"
                  className={stat.label === "downloads" ? "hi" : undefined}
                  ref={(element) => {
                    numbers.current[index] = element
                  }}
                >
                  {format(stat.value)}
                </b>
                <span className="vh">{format(stat.value)}</span>
                <span className="note">{stat.note}</span>
              </dd>
            </div>
          ))}
        </dl>

        <div className="status-share">
          <p className="label">share of all downloads</p>
          <ul>
            {bars.map((bar) => (
              <li key={bar.slug}>
                <span>
                  <Link href={`/projects/${bar.slug}`}>{bar.title}</Link>{" "}
                  <span className="mono">{bar.registry}</span>
                </span>
                <span className="mono">
                  <b>{format(bar.downloads)}</b> ·{" "}
                  {Math.round((bar.downloads / Math.max(1, total)) * 100)}%
                </span>
                <span className="meter" aria-hidden="true">
                  <i style={{ "--w": bar.downloads / top } as CSSProperties} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {daily.length ? (
        <figure>
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            preserveAspectRatio="none"
            role="img"
            aria-label={`Daily downloads across all packages over the last 90 days, peaking at ${format(peak.downloads)} on ${shortDate(peak.date)}`}
          >
            <path className="area" d={chart.area} />
            <path className="line" d={chart.line} />
          </svg>
          <figcaption className="mono">
            daily downloads, last 90 days · peak {format(peak.downloads)} on{" "}
            {shortDate(peak.date)}
          </figcaption>
        </figure>
      ) : null}

      <noscript>
        <style>{`.status[data-armed] .meter i{transform:scaleX(var(--w))}`}</style>
      </noscript>
    </div>
  )
}

export { StatusWindow }
