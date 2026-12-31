import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { resolveRelative, FullSlug, simplifySlug } from "../util/path"

const STATUS_LABELS: Record<string, { label: string; hint: string }> = {
  confirmed: { label: "Подтверждено", hint: "основания и свидетельства" },
  hypothesis: { label: "Предположение", hint: "гипотеза, нужна проверка" },
  unknown: { label: "Не установлено", hint: "происхождение неясно" },
}

const SESSION_HINTS = ["сессии", "сессия", "sessions", "session", "отчёты", "отчеты"]
const EXCLUDED_SLUGS = new Set(["404", "tags", "index", "действующие-лица"])

function getDateValue(item: QuartzComponentProps["allFiles"][number]): number {
  return item.dates?.modified?.getTime() ?? item.dates?.published?.getTime() ?? 0
}

function isSessionNote(item: QuartzComponentProps["allFiles"][number]): boolean {
  const slug = simplifySlug(item.slug ?? ("index" as FullSlug)).toLowerCase()
  const tags = ((item.frontmatter?.tags as string[] | undefined) ?? []).map((t) => t.toLowerCase())
  const kind = String(item.frontmatter?.type ?? "").toLowerCase()

  return (
    kind === "session" ||
    tags.some((t) => SESSION_HINTS.some((h) => t.includes(h))) ||
    SESSION_HINTS.some((h) => slug.startsWith(`${h}/`) || slug.includes(`/${h}/`))
  )
}

function isRealNote(item: QuartzComponentProps["allFiles"][number]): boolean {
  const rawSlug = String(item.slug ?? "index").toLowerCase().replace(/^\/+|\/+$/g, "")
  const cleanSlug = simplifySlug(rawSlug as FullSlug)
    .toLowerCase()
    .replace(/^\/+|\/+$/g, "")

  const rawPath = String(
    (item as { filePath?: string; relativePath?: string }).filePath ??
      (item as { filePath?: string; relativePath?: string }).relativePath ??
      "",
  ).toLowerCase()

  if (EXCLUDED_SLUGS.has(cleanSlug) || cleanSlug.startsWith("tags/")) return false
  if (
    cleanSlug === "" ||
    cleanSlug === "index" ||
    cleanSlug.endsWith("/index") ||
    rawSlug === "index" ||
    rawSlug.endsWith("/index")
  ) {
    return false
  }

  // Отсекаем индексные файлы любых папок (folder/index.md или folder/_index.md)
  if (/(?:^|\/)_?index\.mdx?$/.test(rawPath)) return false

  if (item.frontmatter?.draft) return false
  return true
}

const CodexRightCards: QuartzComponent = ({ fileData, allFiles }: QuartzComponentProps) => {
  const currentSlug = simplifySlug(fileData.slug ?? ("index" as FullSlug))
  const isHome = currentSlug === "index"

  const world = (fileData.frontmatter?.world as string | undefined)?.trim()
  const rawStatus = (fileData.frontmatter?.status as string | undefined)?.trim()?.toLowerCase()
  const statusInfo = rawStatus ? STATUS_LABELS[rawStatus] : undefined

  const publishedFiles = [...allFiles].filter(isRealNote)

  const recentFiles = [...publishedFiles]
    .sort((a, b) => getDateValue(b) - getDateValue(a))
    .slice(0, isHome ? 5 : 3)

  const sessionFiles = [...publishedFiles]
    .filter(isSessionNote)
    .sort((a, b) => getDateValue(b) - getDateValue(a))
    .slice(0, 4)

  const tags = ((fileData.frontmatter?.tags as string[] | undefined) ?? []).slice(0, 6)
  const relatedByWorld = world
    ? publishedFiles
        .filter((f) => simplifySlug(f.slug ?? ("index" as FullSlug)) !== currentSlug)
        .filter(
          (f) => String(f.frontmatter?.world ?? "").trim().toLowerCase() === world.toLowerCase(),
        )
        .sort((a, b) => getDateValue(b) - getDateValue(a))
        .slice(0, 3)
    : []

  return (
    <div className="codex-right-stack">
      {!isHome && (
        <section className="codex-side-card codex-side-card--passport">
          <div className="codex-side-card__eyebrow">Паспорт записи</div>
          <h3 className="codex-side-card__title">Достоверность</h3>

          <div className="codex-passport-meta">
            <div className="codex-passport-row">
              <span className="codex-passport-key">Мир</span>
              <strong className="codex-passport-val">{world || "Не указан"}</strong>
            </div>
            {statusInfo && (
              <div className="codex-passport-row">
                <span className="codex-passport-key">Статус</span>
                <strong className={`codex-passport-val is-${rawStatus}`}>{statusInfo.label}</strong>
              </div>
            )}
          </div>

          <ul className="codex-legend-list">
            <li>
              <span className="dot dot--confirmed" />
              <div className="codex-legend-copy">
                <strong>Подтверждено</strong>
                <small>основания и свидетельства</small>
              </div>
            </li>
            <li>
              <span className="dot dot--hypothesis" />
              <div className="codex-legend-copy">
                <strong>Предположение</strong>
                <small>гипотеза, нужна проверка</small>
              </div>
            </li>
            <li>
              <span className="dot dot--unknown" />
              <div className="codex-legend-copy">
                <strong>Не установлено</strong>
                <small>происхождение неясно</small>
              </div>
            </li>
          </ul>
        </section>
      )}

      <section className="codex-side-card">
        <div className="codex-side-card__eyebrow">Хроника</div>
        <h3 className="codex-side-card__title">Свежие правки</h3>

        {recentFiles.length > 0 ? (
          <ul className="codex-recent-list">
            {recentFiles.map((item) => {
              const target = item.slug ?? ("index" as FullSlug)
              const href = resolveRelative(fileData.slug!, target)
              const itemWorld = (item.frontmatter?.world as string | undefined)?.trim()
              return (
                <li key={target}>
                  <a href={href}>{item.frontmatter?.title ?? target}</a>
                  {itemWorld && <span className="codex-recent-world">{itemWorld}</span>}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="codex-side-card__text">Пока нет заметок для ленты.</p>
        )}
      </section>

      {isHome ? (
        <section className="codex-side-card">
          <div className="codex-side-card__eyebrow">Журнал игр</div>
          <h3 className="codex-side-card__title">Указатель сессий</h3>

          {sessionFiles.length > 0 ? (
            <ul className="codex-recent-list">
              {sessionFiles.map((item) => {
                const target = item.slug ?? ("index" as FullSlug)
                const href = resolveRelative(fileData.slug!, target)
                const itemWorld = (item.frontmatter?.world as string | undefined)?.trim()
                return (
                  <li key={target}>
                    <a href={href}>{item.frontmatter?.title ?? target}</a>
                    {itemWorld && <span className="codex-recent-world">{itemWorld}</span>}
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="codex-side-card__text">
              Добавьте тег <code>сессия</code> или <code>type: session</code> в отчёты игр — они
              появятся здесь.
            </p>
          )}
        </section>
      ) : (
        <section className="codex-side-card">
          <div className="codex-side-card__eyebrow">Перекрёстки</div>
          <h3 className="codex-side-card__title">Связанный блок</h3>

          {tags.length > 0 && (
            <div className="codex-tag-chips">
              {tags.map((tag) => (
                <span key={tag} className="codex-tag-chip">
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {relatedByWorld.length > 0 ? (
            <ul className="codex-recent-list">
              {relatedByWorld.map((item) => {
                const target = item.slug ?? ("index" as FullSlug)
                const href = resolveRelative(fileData.slug!, target)
                return (
                  <li key={target}>
                    <a href={href}>{item.frontmatter?.title ?? target}</a>
                  </li>
                )
              })}
            </ul>
          ) : (
            tags.length === 0 && (
              <p className="codex-side-card__text">
                Укажите <code>world</code> или <code>tags</code> в заметке, чтобы собрать связи.
              </p>
            )
          )}
        </section>
      )}
    </div>
  )
}

CodexRightCards.css = `
.codex-right-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 4px 2px 16px;
}

.codex-side-card {
  background: color-mix(in srgb, var(--light) 92%, var(--secondary) 8%);
  border: 1px solid var(--lightgray);
  border-radius: 12px;
  padding: 14px 16px;
}

.codex-side-card__eyebrow {
  font-size: 0.72rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--gray);
  margin-bottom: 4px;
}

.codex-side-card__title {
  margin: 0 0 12px;
  font-size: 1.05rem;
  line-height: 1.3;
  color: var(--dark);
}

.codex-passport-meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--lightgray);
}

.codex-passport-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 10px;
  font-size: 0.88rem;
}

.codex-passport-key {
  color: var(--gray);
  flex-shrink: 0;
}

.codex-passport-val {
  color: var(--dark);
  text-align: right;
  word-break: break-word;
}

.codex-legend-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.codex-legend-list li {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.codex-legend-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.codex-legend-copy strong {
  font-size: 0.88rem;
  line-height: 1.25;
  color: var(--dark);
}

.codex-legend-copy small {
  font-size: 0.78rem;
  line-height: 1.35;
  color: var(--gray);
}

.codex-right-stack .dot {
  width: 9px;
  height: 9px;
  border-radius: 999px;
  margin-top: 5px;
  flex-shrink: 0;
  background: var(--gray);
}

.codex-right-stack .dot--confirmed {
  background: #68b684;
}

.codex-right-stack .dot--hypothesis {
  background: #d4a359;
}

.codex-right-stack .dot--unknown {
  background: #8c7ae6;
}

.codex-recent-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.codex-recent-list li {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-bottom: 8px;
  border-bottom: 1px solid color-mix(in srgb, var(--lightgray) 60%, transparent);
}

.codex-recent-list li:last-child {
  padding-bottom: 0;
  border-bottom: none;
}

.codex-recent-list a {
  font-size: 0.9rem;
  line-height: 1.35;
}

.codex-recent-world {
  font-size: 0.75rem;
  color: var(--gray);
}

.codex-tag-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}

.codex-tag-chip {
  font-size: 0.76rem;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid var(--lightgray);
  color: var(--secondary);
}

.codex-side-card__text {
  margin: 0;
  font-size: 0.84rem;
  line-height: 1.45;
  color: var(--gray);
}
`

export default (() => CodexRightCards) satisfies QuartzComponentConstructor