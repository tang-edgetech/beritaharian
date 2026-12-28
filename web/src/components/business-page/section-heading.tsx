export function SectionHeading({ id, children, action }: { id: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-gula-900 pb-1 dark:border-santan-200">
      <h2 id={id} className="headline text-2xl sm:text-3xl">
        {children}
      </h2>
      {action}
    </div>
  );
}
