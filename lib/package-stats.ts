import "server-only"

import { cache } from "react"

type PackageRegistry = "PyPI" | "npm"

type PackageDefinition = {
  projectSlug: string
  name: string
  registry: PackageRegistry
  registryUrl: string
  /** Shown when a registry cannot be reached. Read from the registries on 6 Dec 2026. */
  fallback: {
    version: string
    downloadsLastMonth: number
    downloadsAllTime: number
    releases: number
    firstPublished: string
  }
}

/**
 * Downloads are counted the way npm counts them: every download, mirrors
 * included. For PyPI that means pypistats' "with mirrors" figures and
 * pepy.tech's all-time total, which counts the same way.
 */
type PackageStats = {
  projectSlug: string
  name: string
  registry: PackageRegistry
  registryUrl: string
  version: string
  /** Downloads over the last 30 days the registry has counted. */
  downloadsLastMonth: number
  /** Every download since the first release. */
  downloadsAllTime: number
  /** Versions published. */
  releases: number
  /** The day of the first release, e.g. "2026-03-16". */
  firstPublished: string
  /** Downloads per day, keyed by date, for recent months. */
  daily: Record<string, number>
  /** The newest day in `daily`. Missing when the daily counts could not be read. */
  countedUntil?: string
}

type DailyDownloads = {
  date: string
  downloads: number
}

/** The packages added up, for the status window on the home page. */
type OpenSourceSummary = {
  packages: number
  /** How many packages each registry holds, e.g. npm 1, PyPI 3. */
  registries: { registry: PackageRegistry; count: number }[]
  downloadsAllTime: number
  downloadsLastMonth: number
  releases: number
  /** The day of the first release of any package. */
  since: string
  /** The last 90 days every registry has counted. Empty if one could not be read. */
  daily: DailyDownloads[]
}

type PyPIMetadataResponse = {
  info: {
    version?: string
  }
  releases: Record<
    string,
    Array<{
      upload_time_iso_8601?: string
    }>
  >
}

type PyPIDailyResponse = {
  data?: Array<{
    category?: string
    date?: string
    downloads?: number
  }>
}

type NpmMetadataResponse = {
  "dist-tags"?: {
    latest?: string
  }
  time?: Record<string, string>
  versions?: Record<string, unknown>
}

type NpmDownloadsResponse = {
  downloads?: number
  /** The newest day npm has counted. */
  end?: string
}

type NpmRangeResponse = {
  downloads?: Array<{
    day?: string
    downloads?: number
  }>
}

const revalidateSeconds = 86_400
const dayMs = 86_400_000

const packageDefinitions: PackageDefinition[] = [
  {
    projectSlug: "conseqax",
    name: "consequa-x",
    registry: "PyPI",
    registryUrl: "https://pypi.org/project/consequa-x/",
    fallback: {
      version: "2.1.2",
      downloadsLastMonth: 741,
      downloadsAllTime: 4359,
      releases: 9,
      firstPublished: "2026-10-14",
    },
  },
  {
    projectSlug: "custom-dl-optimizer",
    name: "custom-dl-optimizer",
    registry: "PyPI",
    registryUrl: "https://pypi.org/project/custom-dl-optimizer/",
    fallback: {
      version: "3.0.0",
      downloadsLastMonth: 402,
      downloadsAllTime: 5269,
      releases: 7,
      firstPublished: "2026-03-16",
    },
  },
  {
    projectSlug: "researchplot-venues",
    name: "researchplot-venues",
    registry: "PyPI",
    registryUrl: "https://pypi.org/project/researchplot-venues/",
    fallback: {
      version: "2.0.1",
      downloadsLastMonth: 234,
      downloadsAllTime: 2811,
      releases: 5,
      firstPublished: "2026-08-02",
    },
  },
  {
    projectSlug: "npx-vibe",
    name: "npx-vibe",
    registry: "npm",
    registryUrl: "https://www.npmjs.com/package/npx-vibe",
    fallback: {
      version: "3.0.0",
      downloadsLastMonth: 393,
      downloadsAllTime: 4352,
      releases: 17,
      firstPublished: "2026-06-23",
    },
  },
]

async function fetchFromRegistry(url: string) {
  const response = await fetch(url, {
    next: {
      revalidate: revalidateSeconds,
    },
  })

  if (!response.ok) {
    throw new Error(`Package data request failed with ${response.status}`)
  }

  return response
}

async function fetchJson<T>(url: string) {
  return (await (await fetchFromRegistry(url)).json()) as T
}

function fulfilled<T>(result: PromiseSettledResult<T>) {
  return result.status === "fulfilled" ? result.value : undefined
}

/** "2026-12-05" moved by a number of days. */
function addDays(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * dayMs)
    .toISOString()
    .slice(0, 10)
}

/** The downloads of the `days` days up to and including `until`. */
function sumDays(daily: Record<string, number>, until: string, days: number) {
  let total = 0

  for (let back = 0; back < days; back += 1) {
    total += daily[addDays(until, -back)] ?? 0
  }

  return total
}

/**
 * pepy.tech has the all-time total for a PyPI package. Its badge needs no
 * key, so the number is read from the badge.
 */
async function getPepyTotal(name: string) {
  const badge = await (
    await fetchFromRegistry(
      `https://static.pepy.tech/personalized-badge/${name}?period=total&units=none&left_text=downloads`
    )
  ).text()
  const total = Number(
    [...badge.matchAll(/<text[^>]*>([\d,]+)<\/text>/g)]
      .at(-1)?.[1]
      .replaceAll(",", "")
  )

  if (!Number.isInteger(total)) {
    throw new Error(`No download total in the badge for ${name}`)
  }

  return total
}

async function getPyPIStats(
  definition: PackageDefinition
): Promise<PackageStats> {
  const [metadataResult, dailyResult, totalResult] = await Promise.allSettled([
    fetchJson<PyPIMetadataResponse>(
      `https://pypi.org/pypi/${definition.name}/json`
    ),
    fetchJson<PyPIDailyResponse>(
      `https://pypistats.org/api/packages/${definition.name}/overall?mirrors=true`
    ),
    getPepyTotal(definition.name),
  ])
  const metadata = fulfilled(metadataResult)
  const uploads = Object.values(metadata?.releases ?? {}).filter(
    (files) => files.length > 0
  )
  const firstUpload = uploads
    .flatMap((files) => files.map((file) => file.upload_time_iso_8601 ?? ""))
    .filter(Boolean)
    .sort()[0]
  const daily: Record<string, number> = {}

  for (const row of fulfilled(dailyResult)?.data ?? []) {
    if (row.category === "with_mirrors" && row.date) {
      daily[row.date] = row.downloads ?? 0
    }
  }

  const countedUntil = Object.keys(daily).sort().at(-1)
  const lastMonth = countedUntil ? sumDays(daily, countedUntil, 30) : undefined
  const recentTotal = Object.values(daily).reduce(
    (sum, value) => sum + value,
    0
  )
  const total = fulfilled(totalResult)

  return {
    projectSlug: definition.projectSlug,
    name: definition.name,
    registry: definition.registry,
    registryUrl: definition.registryUrl,
    version: metadata?.info.version ?? definition.fallback.version,
    downloadsLastMonth: lastMonth ?? definition.fallback.downloadsLastMonth,
    // pepy can trail pypistats by a day or two, so the total never drops
    // below what the recent months alone add up to.
    downloadsAllTime:
      total === undefined
        ? Math.max(definition.fallback.downloadsAllTime, recentTotal)
        : Math.max(total, recentTotal),
    releases: uploads.length || definition.fallback.releases,
    firstPublished:
      firstUpload?.slice(0, 10) ?? definition.fallback.firstPublished,
    daily,
    countedUntil,
  }
}

/**
 * npm only answers for up to 18 months at a time, so the total is added up
 * from year-long windows starting at the first release.
 */
async function getNpmAllTimeDownloads(name: string, created: string) {
  const end = Date.now()
  const windows: string[] = []

  for (let start = Date.parse(created); start <= end; start += 365 * dayMs) {
    const from = new Date(start).toISOString().slice(0, 10)
    const to = new Date(Math.min(end, start + 364 * dayMs))
      .toISOString()
      .slice(0, 10)

    windows.push(`${from}:${to}`)
  }

  const results = await Promise.all(
    windows.map((range) =>
      fetchJson<NpmDownloadsResponse>(
        `https://api.npmjs.org/downloads/point/${range}/${name}`
      )
    )
  )

  return results.reduce((total, result) => total + (result.downloads ?? 0), 0)
}

/** npm lists a day it has not counted yet as 0, so the range ends on the last counted day. */
async function getNpmDaily(name: string, countedUntil: string) {
  const range = await fetchJson<NpmRangeResponse>(
    `https://api.npmjs.org/downloads/range/${addDays(countedUntil, -89)}:${countedUntil}/${name}`
  )
  const daily: Record<string, number> = {}

  for (const row of range.downloads ?? []) {
    if (row.day) {
      daily[row.day] = row.downloads ?? 0
    }
  }

  return daily
}

async function getNpmStats(
  definition: PackageDefinition
): Promise<PackageStats> {
  const [metadataResult, lastMonthResult] = await Promise.allSettled([
    fetchJson<NpmMetadataResponse>(
      `https://registry.npmjs.org/${definition.name}`
    ),
    fetchJson<NpmDownloadsResponse>(
      `https://api.npmjs.org/downloads/point/last-month/${definition.name}`
    ),
  ])
  const metadata = fulfilled(metadataResult)
  const lastMonth = fulfilled(lastMonthResult)
  const created = metadata?.time?.created?.slice(0, 10)
  const [allTimeResult, dailyResult] = await Promise.allSettled([
    created
      ? getNpmAllTimeDownloads(definition.name, created)
      : Promise.reject(new Error("No release date")),
    lastMonth?.end
      ? getNpmDaily(definition.name, lastMonth.end)
      : Promise.reject(new Error("No counted day")),
  ])
  const daily = fulfilled(dailyResult)

  return {
    projectSlug: definition.projectSlug,
    name: definition.name,
    registry: definition.registry,
    registryUrl: definition.registryUrl,
    version: metadata?.["dist-tags"]?.latest ?? definition.fallback.version,
    downloadsLastMonth:
      lastMonth?.downloads ?? definition.fallback.downloadsLastMonth,
    downloadsAllTime:
      fulfilled(allTimeResult) || definition.fallback.downloadsAllTime,
    releases:
      Object.keys(metadata?.versions ?? {}).length ||
      definition.fallback.releases,
    firstPublished: created ?? definition.fallback.firstPublished,
    daily: daily ?? {},
    countedUntil: daily ? lastMonth?.end : undefined,
  }
}

const getPackageStats = cache(async () => {
  return Promise.all(
    packageDefinitions.map((definition) =>
      definition.registry === "PyPI"
        ? getPyPIStats(definition)
        : getNpmStats(definition)
    )
  )
})

function getPackageStatsForProject(
  packageStats: PackageStats[],
  projectSlug: string
) {
  return packageStats.find((item) => item.projectSlug === projectSlug) ?? null
}

function summarisePackages(packageStats: PackageStats[]): OpenSourceSummary {
  const sum = (pick: (item: PackageStats) => number) =>
    packageStats.reduce((total, item) => total + pick(item), 0)
  const registries = (["npm", "PyPI"] as const)
    .map((registry) => ({
      registry,
      count: packageStats.filter((item) => item.registry === registry).length,
    }))
    .filter((item) => item.count > 0)
  const counted = packageStats.map((item) => item.countedUntil)
  // The chart ends on the newest day that every registry has counted.
  const until = counted.every(Boolean)
    ? (counted as string[]).sort()[0]
    : undefined
  const daily = until
    ? Array.from({ length: 90 }, (_, index) => {
        const date = addDays(until, index - 89)

        return {
          date,
          downloads: packageStats.reduce(
            (total, item) => total + (item.daily[date] ?? 0),
            0
          ),
        }
      })
    : []

  return {
    packages: packageStats.length,
    registries,
    downloadsAllTime: sum((item) => item.downloadsAllTime),
    downloadsLastMonth: sum((item) => item.downloadsLastMonth),
    releases: sum((item) => item.releases),
    since: packageStats.map((item) => item.firstPublished).sort()[0] ?? "",
    daily,
  }
}

export { getPackageStats, getPackageStatsForProject, summarisePackages }
export type { DailyDownloads, OpenSourceSummary, PackageRegistry, PackageStats }
