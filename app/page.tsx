import Link from "next/link"

import { AnimeBanner } from "@/components/anime-banner"
import { Bookcase } from "@/components/bookcase"
import { HomeSides } from "@/components/home-sides"
import { Levels } from "@/components/levels"
import { NoteBox } from "@/components/note-box"
import { Page, Shared } from "@/components/page"
import { PostLink } from "@/components/post-list"
import { Skills } from "@/components/skills"
import { StatusWindow } from "@/components/status-window"
import { anime } from "@/lib/anime"
import { getPosts, toSummary } from "@/lib/blog"
import { getBooks, toSpine } from "@/lib/books"
import { education, levels } from "@/lib/experience"
import {
  getPackageStats,
  getPackageStatsForProject,
  summarisePackages,
} from "@/lib/package-stats"
import { countWord, formatDate } from "@/lib/post-format"
import { getOpenSourceProjects } from "@/lib/projects"
import { getResearchWorks, getResearchYear } from "@/lib/research"

/** 16791 becomes "16.8k". */
function compact(value: number) {
  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  })
    .format(value)
    .toLowerCase()
}

export default async function HomePage() {
  const packageStats = await getPackageStats()
  const openSource = getOpenSourceProjects().map((project) => ({
    project,
    stats: getPackageStatsForProject(packageStats, project.slug),
  }))
  const summary = summarisePackages(packageStats)
  const shares = openSource
    .flatMap(({ project, stats }) =>
      stats
        ? [
            {
              slug: project.slug,
              title: project.title,
              registry: stats.registry,
              downloads: stats.downloadsAllTime,
            },
          ]
        : []
    )
    .sort((first, second) => second.downloads - first.downloads)
  const papers = getResearchWorks()
  const posts = getPosts().slice(0, 3).map(toSummary)
  const books = getBooks().map(toSpine)

  return (
    <Page>
      <HomeSides
        glance={
          <p className="glance">
            <span>
              <b>{summary.packages}</b> open-source packages
            </span>
            <span>
              <b className="hi">{compact(summary.downloadsAllTime)}</b>{" "}
              downloads
            </span>
            <span>
              <b>{compact(summary.downloadsLastMonth)}</b> this month
            </span>
            <span>
              <b>{papers.length}</b> papers
            </span>
          </p>
        }
        pro={
          <>
            <section className="sec tight">
              <h2 className="h">Open source</h2>
              <p className="sub">
                {countWord(summary.packages, true)} packages I build and
                maintain on npm and PyPI.
              </p>
              <StatusWindow
                packages={summary.packages}
                registries={summary.registries
                  .map((item) => `${item.count} ${item.registry}`)
                  .join(" · ")}
                downloadsAllTime={summary.downloadsAllTime}
                downloadsLastMonth={summary.downloadsLastMonth}
                releases={summary.releases}
                since={formatDate(summary.since, "month")}
                bars={shares}
                daily={summary.daily}
              />
            </section>

            <Levels levels={levels} />
            <Skills />

            <section className="sec tight">
              <div className="duo">
                <div>
                  <h2 className="h">Projects</h2>
                  <ul className="rows">
                    {openSource.map(({ project, stats }) => (
                      <li key={project.slug}>
                        <span className="mono">{stats?.registry ?? "web"}</span>
                        <span className="t">
                          <Shared name={`project-${project.slug}`}>
                            <Link
                              className="shared"
                              href={`/projects/${project.slug}`}
                            >
                              {project.title}
                            </Link>
                          </Shared>
                          <span className="mono m">
                            {project.tagline}
                            {stats
                              ? ` ${stats.downloadsLastMonth.toLocaleString("en")} downloads in 30 days.`
                              : ""}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Link className="more lk" href="/projects">
                    all projects →
                  </Link>
                </div>
                <div>
                  <h2 className="h">Research</h2>
                  <ul className="rows">
                    {papers.map((paper) => (
                      <li key={paper.slug}>
                        <span className="mono">{getResearchYear(paper)}</span>
                        <span className="t">
                          <Shared name={`paper-${paper.slug}`}>
                            <Link
                              className="shared"
                              href={`/research/${paper.slug}`}
                            >
                              {paper.title}
                            </Link>
                          </Shared>
                          <span className="mono m">{paper.category}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Link className="more lk" href="/research">
                    all {countWord(papers.length)} papers →
                  </Link>
                </div>
              </div>
            </section>

            <section className="sec flush">
              <h2 className="h">Education and awards</h2>
              <ul className="rows cols">
                {education.map((row) => (
                  <li key={row.what}>
                    <span className="mono">{row.when}</span>
                    <span className="t">
                      {row.what}
                      <span className="mono m">{row.where}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <Link className="more lk" href="/about">
                more about me →
              </Link>
            </section>
          </>
        }
        personal={
          <>
            <section className="sec tight">
              <div className="duo">
                <div>
                  <h2 className="h">Latest writing</h2>
                  <ul className="rows">
                    {posts.map((post) => (
                      <li key={post.slug}>
                        <span className="mono">
                          {formatDate(post.date, "month")}
                        </span>
                        <span className="t">
                          <PostLink post={post} />
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Link className="more lk" href="/blog">
                    the whole blog →
                  </Link>
                </div>
                <div>
                  <h2 className="h">On the shelf</h2>
                  <Bookcase books={books} />
                  <Link className="more lk" href="/books">
                    all books and notes →
                  </Link>
                </div>
              </div>
            </section>

            <section className="sec flush">
              <h2 className="h">Anime I go back to</h2>
              <AnimeBanner anime={anime} titles="reel" />
            </section>

            <section className="sec flush">
              <h2 className="h">Leave a note</h2>
              <p className="sub">
                Tell me what you’re reading or building. Send opens your mail
                app with the note addressed to me.
              </p>
              <NoteBox />
            </section>
          </>
        }
      />
    </Page>
  )
}
