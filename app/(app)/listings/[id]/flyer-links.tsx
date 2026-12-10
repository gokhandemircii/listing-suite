/**
 * The printed one-pager, in two shapes.
 *
 * Built on request rather than stored: it draws from the listing, the copy and
 * the brand kit, and any of the three can change between now and the next time
 * the agent prints one.
 */
export function FlyerLinks({
  listingId,
  photoCount,
}: {
  listingId: string;
  /**
   * Said out loud, because the flyer is built on request and the agent only
   * finds out by opening the PDF. A listing with no photograph still produces
   * a flyer — correctly, it is the listing that is thin, not the renderer —
   * but a sheet with a blank where the picture belongs reads as a broken
   * download rather than as an empty listing.
   */
  photoCount: number;
}) {
  const templates = [
    {
      id: "photo",
      title: "Fotoğraf ağırlıklı",
      hint: "Üstte büyük bir fotoğraf. Gezdirme sırasında elden vermek için.",
    },
    {
      id: "detail",
      title: "Detay ağırlıklı",
      hint: "Açıklamaya ve özelliklere daha çok yer. Masada bırakmak için.",
    },
  ] as const;

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="ui-section-title">Broşür</h2>
        <p className="ui-sub mt-1.5 max-w-prose">
          A4 boyutunda PDF, marka renkleriniz ve yazı tipinizle.
        </p>
      </div>

      {photoCount === 0 && (
        <p className="ui-notice text-sm">
          Bu ilana henüz fotoğraf eklenmedi, bu yüzden broşürde görsel çıkmaz.
          Fotoğraf yüklerseniz ilki broşürün üstüne basılır.
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {templates.map((template) => (
          <div
            key={template.id}
            className="ui-panel flex flex-col gap-2"
          >
            <h3 className="text-sm font-medium">{template.title}</h3>
            <p className="text-xs text-ink-faint">
              {template.hint}
            </p>
            <a
              href={`/api/export/flyer?listing=${listingId}&template=${template.id}`}
              className="btn btn-sm mt-2 self-start"
            >
              PDF indir
            </a>
          </div>
        ))}
      </div>
    </section>
  );
}
