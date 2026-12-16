// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { getErrorMessage } from '../../../api/errors'
import { requestsApi } from '../../../api/requestsApi'
import { LoadingButton } from '../../../components/LoadingButton/LoadingButton'
import { RatingInput, Stars } from '../../../components/RatingInput/RatingInput'
import { useLocalStorage } from '../../../hooks/useLocalStorage'
import { useToast } from '../../../hooks/useToast'
import { Panel } from './RequestCards'

const COMMENT_MAX = 500 // CreateReviewDto: @MaxLength(500)

// "Rate your provider" after a COMPLETED and fully paid job.
// POST /api/requests/:id/review { rating, comment? } works ONCE per request.
// The backend has no "did I review this?" endpoint, so the browser remembers
// the review it sent (localStorage), and a 409 "already reviewed" from
// another device also counts as done.
export function ReviewPanel({ requestId, providerName }) {
  const toast = useToast()
  const [saved, setSaved] = useLocalStorage(`hamraah.reviewed.${requestId}`, null)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  if (saved) {
    return (
      <Panel title="Your review" icon="bi-star-fill">
        {saved.rating ? (
          <>
            <Stars value={saved.rating} />
            {saved.comment && <p className="mb-0 mt-2 small">“{saved.comment}”</p>}
          </>
        ) : (
          <p className="small text-muted-hm mb-0">You have already reviewed this job. Thank you!</p>
        )}
      </Panel>
    )
  }

  const submit = async (event) => {
    event.preventDefault()
    if (rating < 1) {
      setError('Choose 1 to 5 stars.')
      return
    }
    setError('')
    setSending(true)
    try {
      const { review } = await requestsApi.review(requestId, { rating, comment: comment.trim() || undefined })
      setSaved({ rating: review.rating, comment: review.comment })
      toast.success(`Thanks! ${providerName ?? 'Your provider'} will see your rating.`, 'Review sent')
    } catch (failure) {
      const message = getErrorMessage(failure)
      if (failure?.response?.status === 409 && /already/i.test(message)) {
        setSaved({ rating: null, comment: null })
      } else {
        setError(message)
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <Panel title={`Rate ${providerName ?? 'your provider'}`} icon="bi-star">
      <form noValidate onSubmit={submit} className="d-flex flex-column gap-3">
        <RatingInput value={rating} onChange={setRating} disabled={sending} />
        <div>
          <label htmlFor="review-comment" className="form-label">
            Comment <span className="text-muted-hm">(optional)</span>
          </label>
          <textarea
            id="review-comment"
            className="form-control"
            rows={3}
            maxLength={COMMENT_MAX}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="Was the provider on time and polite?"
            dir="auto"
          />
          <div className="form-text text-end">
            {comment.length}/{COMMENT_MAX}
          </div>
        </div>
        {error && (
          <div className="alert alert-danger small mb-0" role="alert">
            {error}
          </div>
        )}
        <LoadingButton type="submit" loading={sending} loadingText="Sending…">
          Send review
        </LoadingButton>
      </form>
    </Panel>
  )
}
