'use client';

import { PageHero } from '@liveworkspace/marketing-site/components/PageHero';
import { buttonClassName, ButtonContent } from '@liveworkspace/ui';
import { SiteSubscription } from '@/components/subscription/SiteSubscription';
import { useSession } from '@/lib/session';
import { Footer } from '../Footer';
import { Header } from '../Header';
import { PricingComparison } from './PricingComparison';
import { PricingFreeFeatures } from './PricingFreeFeatures';
import { PricingHeroArt } from './PricingHeroArt';
import { PricingTiers } from './PricingTiers';

/**
 * The pricing page (liveworkspace/docs/specs/019-subscription/subscription.md "The pricing page"): an illustrated
 * hero holding the three tiers, then every limit side by side in a band of its own. The page's one read of the subscription
 * wraps the header too, so its account menu asks nothing again; a visitor's page asks for the prices alone.
 */
export function PricingPage() {
  const session = useSession();
  return (
    <SiteSubscription account={session.state}>
      <Header />
      <main>
        <PageHero
          eyebrow="Pricing"
          title={
            <>
              {/* Each sentence keeps to its own line where both will not fit on one. */}
              <span className="inline-block">Every App, Free.</span>{' '}
              <span className="inline-block">Pro for the Heavy Lifting.</span>
            </>
          }
          lede="Every app is free to use, Pro raises the limits on features that cost us money to run. Support liveworkspace by subscribing to help keep the service going."
          art={<PricingHeroArt />}
          below={<PricingTiers account={session.state} />}
        >
          <div className="mt-7 flex flex-wrap justify-center gap-3 lg:justify-start">
            <a
              href="#compare"
              className={buttonClassName({
                variant: 'secondary',
                size: 'cta',
                className: 'shadow-sm',
              })}
            >
              <ButtonContent>See Limits</ButtonContent>
            </a>
            <a
              href="#free"
              className={buttonClassName({
                variant: 'secondary',
                size: 'cta',
                className: 'shadow-sm',
              })}
            >
              <ButtonContent>What&rsquo;s Free?</ButtonContent>
            </a>
          </div>
        </PageHero>
        <div className="bg-slate-50/70 dark:bg-slate-900/40">
          <div className="mx-auto max-w-[70rem] px-4 pt-14 pb-20 sm:px-6 sm:pt-16 sm:pb-24">
            <PricingComparison account={session.state} />
            <PricingFreeFeatures />
          </div>
        </div>
      </main>
      <Footer />
    </SiteSubscription>
  );
}
