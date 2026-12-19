// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useEffect } from 'react'

export const APP_NAME = 'Hamraah'
export const DEFAULT_TITLE = 'Hamraah – AI Road Companion'

// "My requests" -> "My requests · Hamraah"; no title -> the landing title
export const formatTitle = (title) => (title ? `${title} · ${APP_NAME}` : DEFAULT_TITLE)

// Day 13: custom hook that sets the browser tab's title for a page.
// A single-page app never loads a new HTML file, so without this every tab,
// bookmark and history entry would say the same thing. Screen readers also
// read the title when the page changes.
//
//   useDocumentTitle('My requests')
//
// The title is set in an EFFECT (after render), because changing
// document.title is a side effect outside React.
export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = formatTitle(title)
  }, [title])
}
