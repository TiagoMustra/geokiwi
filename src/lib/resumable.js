// A newly shuffled queue is not yet a run. Keep partial list answers in quizzes.
export function resumable(run) {
  return !run?.finished && (run?.answers?.length || run?.foundIds?.length) ? run : null;
}
