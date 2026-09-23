/**
 * The printed one-pager, in two shapes.
 *
 * Built on request rather than stored: it draws from the listing, the copy and
 * the brand kit, and any of the three can change between now and the next time
 * the agent prints one.
 */
export function FlyerLinks({ listingId }: { listingId: string }) {
  const templates = [
    {
      id: "photo",
      title: "Photo-led",
      hint: "A large photograph up top. For handing out at a viewing.",
    },
    {
      id: "detail",
      title: "Detail-led",
      hint: "More room for the description and the features. For leaving on a table.",
    },
  ] as const;

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="text-sm font-semibold">Flyer</h2>
        <p className="mt-1 text-xs text-black/60 dark:text-white/50">
          A4 PDF, in your brand colours and typeface.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {templates.map((template) => (
          <div
            key={template.id}
            className="flex flex-col gap-2 rounded-md border border-black/10 p-4 dark:border-white/15"
          >
            <h3 className="text-sm font-medium">{template.title}</h3>
            <p className="text-xs text-black/60 dark:text-white/50">
              {template.hint}
            </p>
            <a
              href={`/api/export/flyer?listing=${listingId}&template=${template.id}`}
              className="mt-1 self-start rounded-md border border-black/15 px-3 py-1.5 text-xs hover:border-black/40 dark:border-white/20 dark:hover:border-white/50"
            >
              Download PDF
            </a>
          </div>
        ))}
      </div>
    </section>
  );
}
