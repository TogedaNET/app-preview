import { Button } from "~/components/ui/Button";
import { EmptyState } from "~/components/ui/EmptyState";
import { FeedCardSkeleton } from "./FeedCardSkeleton";

/**
 * How every feed lays its cards out: one column on a phone, as iOS has it, then as many columns of
 * at least 19rem as fit. iOS has one column at every size, which on a desktop would leave a card's
 * square photo 600 px across and two thirds of the window empty; from 768 px up this gives two.
 */
const CLASS_NAME = "grid grid-cols-1 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(19rem,1fr))]";

export const FeedGrid = {
  className: CLASS_NAME,
  /** Three cards' worth of shape while the first page loads. */
  Skeleton: () => (
    <div className={CLASS_NAME}>
      {[0, 1, 2].map((i) => (
        <FeedCardSkeleton key={i} />
      ))}
    </div>
  ),
};

/** The first page did not load. iOS's copy, verbatim; its button says Refresh. */
export function FeedProblem({ onRetry }: { onRetry: () => void }) {
  return (
    <EmptyState
      emoji="👀"
      title="Couldn't load the feed"
      message="Oops! There seems to be a problem with your internet connection, and the content couldn’t load. Please check your connection and click 'Refresh' to try again."
      action={
        <Button variant="primary" onClick={onRetry}>
          Refresh
        </Button>
      }
    />
  );
}
