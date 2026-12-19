// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { BrandLogo } from '../BrandLogo/BrandLogo'
import { Footer } from '../Footer/Footer'
import styles from './StatusPage.module.scss'

// Day 13: the full-page layout of the error pages, so the 404 and the 500
// look like one family: the big code (the 0 is a rolling tyre), a title,
// a sentence and the buttons.
//
//   <StatusPage code="404" title="..." text="..." actions={<Link ... />} />
export function StatusPage({ code, title, text, docTitle, actions }) {
  useDocumentTitle(docTitle ?? title)
  const [first, , last] = code // "404" -> "4", "4"; "500" -> "5", "0"

  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <BrandLogo />
      </header>

      <main className={styles.main} id="main-content">
        {/* The number is decoration: the h1 below says the same in words */}
        <div className={styles.code} aria-hidden="true">
          {first}
          <span className={styles.wheel}>
            <i className="bi bi-vinyl-fill" aria-hidden="true" />
          </span>
          {last}
        </div>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.text}>{text}</p>
        <div className={styles.actions}>{actions}</div>
      </main>

      <Footer variant="compact" />
    </div>
  )
}
