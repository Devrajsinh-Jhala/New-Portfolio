"use client"

import { useEffect, useState } from "react"

// Abacus, a free public counter. Its first hit creates the counter, and it
// stays as long as it is read at least once every six months.
const COUNTER = "https://abacus.jasoncameron.dev"
const NAME = "devraj.pro/visitors"

// The counter this site used before was shut down by its owner on a reading
// of 241, so the count carries on from there.
const CARRIED_OVER = 241

// Set once a visit has been counted, so reloads and other pages in the same
// visit are not counted again.
const COUNTED = "visit-counted"

/** 1 becomes "1st", 22 "22nd", 1013 "1,013th". */
function ordinal(value: number) {
  const lastTwo = value % 100
  const suffix =
    lastTwo >= 11 && lastTwo <= 13
      ? "th"
      : (["th", "st", "nd", "rd"][value % 10] ?? "th")

  return `${value.toLocaleString("en")}${suffix}`
}

function alreadyCounted() {
  try {
    return sessionStorage.getItem(COUNTED) === "1"
  } catch {
    return false
  }
}

function markCounted() {
  try {
    sessionStorage.setItem(COUNTED, "1")
  } catch {
    // Private windows may refuse storage. The visit is still counted once here.
  }
}

/**
 * Which visitor this is, counted once per visit across the whole site.
 * Stays empty if the count cannot be fetched.
 */
function VisitorCount() {
  const [visitors, setVisitors] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      // A dev server only reads the count, so working on the site adds nothing.
      const count = process.env.NODE_ENV === "production" && !alreadyCounted()
      const response = await fetch(
        `${COUNTER}/${count ? "hit" : "get"}/${NAME}`,
        { cache: "no-store" }
      )

      if (count && response.ok) {
        markCounted()
      }

      // Before the first visit is counted the counter does not exist yet.
      const data: { value?: number } | null = response.ok
        ? await response.json()
        : response.status === 404
          ? { value: 0 }
          : null
      const value = Number(data?.value)

      if (!cancelled && Number.isInteger(value) && value >= 0) {
        setVisitors(CARRIED_OVER + value)
      }
    }

    load().catch(() => {})

    return () => {
      cancelled = true
    }
  }, [])

  if (visitors === null) {
    return <p className="visits" aria-hidden="true" />
  }

  return (
    <p className="visits">
      You are the <b>{ordinal(visitors)}</b> visitor.
    </p>
  )
}

export { VisitorCount }
