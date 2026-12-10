import { getTranslations } from "next-intl/server";

import { StampGrid } from "@/components/card-preview/stamp-grid";
import { cardColors } from "@/lib/colors";
import type { PublicCard } from "@/lib/data/public-card";
import { trustedLogoUrl } from "@/lib/merchant/logo-url";

function Logo({ card, className }: { card: PublicCard; className: string }) {
  const logoUrl = trustedLogoUrl(card.logo_url);
  const { background, foreground } = cardColors(card.brand_color);
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-2xl bg-white text-xl font-bold shadow-sm ${className}`}
      style={logoUrl ? undefined : { backgroundColor: background, color: foreground }}
    >
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo from our own storage, any size
        <img src={logoUrl} alt="" className="size-full object-contain" />
      ) : (
        card.name.charAt(0).toUpperCase()
      )}
    </span>
  );
}

/** Small line at the top once the customer has their card: logo + business name. */
export function BusinessLine({ card }: { card: PublicCard }) {
  return (
    <div className="flex items-center justify-center gap-3">
      <Logo card={card} className="size-10" />
      <span className="truncate text-lg font-bold">
        <bdi>{card.name}</bdi>
      </span>
    </div>
  );
}

/** Big colored welcome block: who the business is and what the reward is. */
export async function BusinessHero({ card }: { card: PublicCard }) {
  const tCard = await getTranslations("CardPreview");
  const tCategories = await getTranslations("Categories");
  const { background, foreground } = cardColors(card.brand_color);
  const total = card.stamps_required ?? 10;
  const category = tCategories.has(card.category as never) ? tCategories(card.category as never) : null;

  return (
    <section
      className="relative overflow-hidden rounded-[28px] p-6 shadow-xl shadow-black/15"
      style={{ backgroundColor: background, color: foreground }}
      data-testid="business-hero"
    >
      <div className="flex items-center gap-4">
        <Logo card={card} className="size-16" />
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold" data-testid="business-name">
            <bdi>{card.name}</bdi>
          </h1>
          <p className="truncate text-sm opacity-80">
            {[category, card.city].filter(Boolean).map((part, index) => (
              <span key={index}>
                {index > 0 && " · "}
                <bdi>{part}</bdi>
              </span>
            ))}
          </p>
        </div>
      </div>

      {card.card_title && (
        <p className="mt-5 mb-2 text-sm font-medium opacity-85">
          <bdi>{card.card_title}</bdi>
        </p>
      )}
      <StampGrid total={total} filled={0} brandColor={background} textColor={foreground} />
      {card.reward_text && (
        <p className="mt-4 text-lg font-bold break-words" data-testid="business-reward">
          🎁{" "}
          {tCard.rich("rewardRule", {
            count: total,
            reward: card.reward_text,
            bdi: (chunks) => <bdi>{chunks}</bdi>,
          })}
        </p>
      )}
    </section>
  );
}
