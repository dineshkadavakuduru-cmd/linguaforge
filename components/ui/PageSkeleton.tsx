export function PageSkeleton({ label = "Loading your page" }: { label?: string }) {
  return (
    <div className="mx-auto w-full max-w-page px-4 py-10 sm:px-6 lg:px-8" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div className="h-8 w-40 animate-pulse rounded-sm bg-elevated" />
      <div className="mt-6 h-40 animate-pulse rounded-lg bg-elevated" />
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="h-28 animate-pulse rounded-lg bg-elevated" />
        <div className="h-28 animate-pulse rounded-lg bg-elevated" />
      </div>
    </div>
  );
}

export function ErrorState({ title, message, action }: { title: string; message: string; action?: React.ReactNode }) {
  return (
    <div className="mx-auto my-16 max-w-prose rounded-lg bg-surface p-8">
      <h1 className="font-display text-3xl font-semibold">{title}</h1>
      <p className="mt-3 text-base leading-7 text-muted">{message}</p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}
