export default function Loading() {
  return (
    <div className="animate-fade-up pb-6 pt-6 sm:pt-10">
      <div className="mx-auto w-full max-w-4xl">
        <div className="skeleton h-4 w-32" />
        <div className="skeleton mt-5 h-10 w-3/4 sm:h-14" />
        <div className="skeleton mt-3 h-4 w-full max-w-xl" />
        <div className="skeleton mt-2 h-4 w-2/3 max-w-lg" />
        <div className="card mt-8 overflow-hidden">
          <div className="skeleton h-11 w-full rounded-none" />
          <div className="space-y-2.5 bg-[color:var(--vb-inset)] p-5">
            <div className="skeleton h-3.5 w-full" />
            <div className="skeleton h-3.5 w-11/12" />
            <div className="skeleton h-3.5 w-4/5" />
            <div className="skeleton h-3.5 w-9/12" />
            <div className="skeleton h-3.5 w-2/3" />
          </div>
        </div>
      </div>
    </div>
  );
}
