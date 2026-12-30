import { PennyWingsMark } from '@/shared/ui/PennyWingsMark'

// The bounce and pulse loops stop under `prefers-reduced-motion: reduce`
// through the global override in `src/index.css`.
export function PageLoader() {
  return (
    <main
      className="initial-loader bg-paper"
      aria-label="Loading PennyWings"
    >
      <PennyWingsMark className="initial-loader__mark" />
      <div className="initial-loader__dots">
        <span className="initial-loader__dot initial-loader__dot--one" />
        <span className="initial-loader__dot initial-loader__dot--two" />
        <span className="initial-loader__dot initial-loader__dot--three" />
      </div>
    </main>
  )
}
