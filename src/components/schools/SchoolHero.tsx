interface SchoolHeroProps {
  badge: string;
  title?: string | null;
  message?: string | null;
  defaultMessage: string;
  imageUrl?: string | null;
}

/**
 * Shared public school Hero Banner.
 * Layout / styling is the Updates page hero (design source of truth).
 */
export const SchoolHero = ({ badge, title, message, defaultMessage, imageUrl }: SchoolHeroProps) => {
  const heroTitle = title?.trim();
  const heroMessage = message?.trim() || defaultMessage;

  return (
    <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0b1f4a] via-[#0e2a63] to-[#123680] text-white">
      <div className="relative grid grid-cols-1 md:grid-cols-[1.3fr_1fr] items-center">
        <div className="p-5 sm:p-8 md:p-10 z-10">
          <span className="inline-block px-3 py-1 rounded-full bg-amber-400/95 text-[11px] sm:text-xs font-semibold text-slate-900">
            {badge}
          </span>
          {heroTitle && (
            <h1 className="mt-3 text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">
              {heroTitle}
            </h1>
          )}
          <p className="mt-2 sm:mt-3 text-sm sm:text-base text-white/85 max-w-xl leading-relaxed">
            {heroMessage}
          </p>
        </div>
        <div className="relative h-40 sm:h-52 md:h-64 md:min-h-full">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt=""
              className="absolute inset-0 h-full w-full object-cover [mask-image:radial-gradient(ellipse_at_right,black_60%,transparent_100%)]"
            />
          ) : (
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_right,#1e3a8a_0%,transparent_70%)]" />
          )}
          <div className="absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#0b1f4a] to-transparent md:block hidden" />
        </div>
      </div>
    </section>
  );
};

export default SchoolHero;
