import { useState } from 'react';
import { Link } from '../lib/router';
import { getNepaliLangAttr, SITE_COPY } from '../lib/i18n';
import { buttonVariants } from './ui/button';
import { RevealGridItem, RevealSection } from './MotionPrimitives';
import { SECTION_H2_CLASS } from './SectionHeading';

type WhyCardItem = (typeof SITE_COPY)['en' | 'ne']['home']['whyCards'][number];

interface CardDetails {
  imageSrc: string;
  imageAltEn: string;
  imageAltNe: string;
  linkTo: string;
  linkLabelEn: string;
  linkLabelNe: string;
  highlightsEn: [string, string];
  highlightsNe: [string, string];
  imageSide: 'right' | 'left';
}

const CARD_DETAILS: Record<string, CardDetails> = {
  'free-everyone': {
    imageSrc: '/src/assets/images/why_nepal_free_access_1798563182712.webp',
    imageAltEn:
      'Nepali professionals in Kathmandu walking beside a carved brick archway and Himalayan peaks',
    imageAltNe:
      'काठमाडौंको कलात्मक इँटाको प्रवेशद्वार र हिमाली पृष्ठभूमिसँगै अघि बढ्दै गरेका नेपाली पेशेवरहरू',
    linkTo: '/jobs',
    linkLabelEn: 'Explore open jobs',
    linkLabelNe: 'खुला रोजगारी हेर्नुहोस्',
    highlightsEn: [
      'Zero recruitment or agent fees for job seekers',
      'Full job and tender details unlocked for everyone',
    ],
    highlightsNe: [
      'कामदारलाई कुनै एजेन्ट वा दर्ता शुल्क नलाग्ने',
      'सबै रोजगारी र व्यवसाय सूचना निःशुल्क हेर्न मिल्ने',
    ],
    imageSide: 'right',
  },
  'no-login': {
    imageSrc: '/src/assets/images/why_nepal_direct_apply_1798563184285.webp',
    imageAltEn:
      'Nepali job seeker browsing vacancies on a mobile phone by Phewa Lake and Annapurna peaks',
    imageAltNe:
      'पोखराको फेवाताल र अन्नपूर्ण हिमशृङ्खलाको दृश्यमा मोबाइलबाट सिधै रोजगारी हेर्दै नेपाली युवा',
    linkTo: '/jobs',
    linkLabelEn: 'Browse without sign-up',
    linkLabelNe: 'लगइन बिना खोज्नुहोस्',
    highlightsEn: [
      'Apply directly via official email, portal, or call',
      'Lightweight pages built for mobile networks across Nepal',
    ],
    highlightsNe: [
      'कम्पनीको इमेल, वेबसाइट वा फोनबाट सिधै आवेदन',
      'नेपालभरका मोबाइल नेटवर्कमा छिटो र सहज रूपमा चल्ने',
    ],
    imageSide: 'right',
  },
  'free-cv': {
    imageSrc: '/src/assets/images/why_nepal_cv_builder_1798563183595.webp',
    imageAltEn:
      'Nepali graduate crafting a CV by a carved wooden window overlooking a stupa and Himalayas',
    imageAltNe:
      'परम्परागत काष्ठ झ्याल, स्तूप र हिमालको दृश्यछेउ बसेर ल्यापटपमा बायोडाटा तयार पार्दै नेपाली स्नातक',
    linkTo: '/resume-builder',
    linkLabelEn: 'Open free CV builder',
    linkLabelNe: 'निःशुल्क बायोडाटा बनाउनुहोस्',
    highlightsEn: [
      'Includes Nepal Lok Sewa and modern professional layouts',
      'Instant PDF and Word download stored privately in-browser',
    ],
    highlightsNe: [
      'नेपाल लोक सेवा र आधुनिक पेशेवर बायोडाटा ढाँचा उपलब्ध',
      'PDF र Word डाउनलोड सुविधा, विवरण ब्राउजरमै सुरक्षित',
    ],
    imageSide: 'left',
  },
  'employers-free': {
    imageSrc: '/src/assets/images/why_nepal_hiring_connect_1798563185604.webp',
    imageAltEn:
      'Nepali employer overlooking Kathmandu valley rooftops connecting candidates across Nepal',
    imageAltNe:
      'काठमाडौं उपत्यकाको दृश्यसहित नेपालभरि रोजगारी अवसर जोड्दै गरेकी नेपाली रोजगारदाता',
    linkTo: '/post-job',
    linkLabelEn: 'Post a job free',
    linkLabelNe: 'निःशुल्क विज्ञापन राख्नुहोस्',
    highlightsEn: [
      'Reach candidates across Kathmandu, Pokhara, and all 77 districts',
      'Team review before publishing to keep listings trustworthy',
    ],
    highlightsNe: [
      'काठमाडौं, पोखरा लगायत ७७ वटै जिल्लाका उम्मेदवारसम्म पहुँच',
      'विश्वसनीयताका लागि प्रकाशनअघि टोलीद्वारा समीक्षा गरिने',
    ],
    imageSide: 'left',
  },
};

function NepalArtworkFrame({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-primary-line/70 dark:border-white/10 bg-[#F6F8FC] dark:bg-[#0F172A] ${className}`}
    >
      {failed ? (
        <svg
          viewBox="0 0 320 240"
          aria-hidden="true"
          className="h-full w-full bg-gradient-to-b from-[#EAF2FF] to-[#DCE6FA] dark:from-[#142347] dark:to-[#0F172A]"
        >
          <path
            d="M0 190 L75 110 L130 150 L205 72 L270 135 L320 105 V240 H0 Z"
            className="fill-[#B6C8EF] dark:fill-[#263761]"
          />
          <path
            d="M205 72 L182 98 L198 94 L207 104 L218 91 L232 99 Z"
            className="fill-white/90 dark:fill-[#8FA6D8]"
          />
        </svg>
      ) : (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover object-center transition-transform duration-300 ease-out motion-reduce:transition-none group-hover:scale-[1.03] dark:brightness-[0.95] dark:contrast-[1.03]"
        />
      )}
    </div>
  );
}

export function WhyJobsGharSection({
  lang,
  copy,
}: {
  lang: 'en' | 'ne';
  copy: (typeof SITE_COPY)['en' | 'ne']['home'];
}) {
  return (
    <section
      key="why"
      className="relative overflow-hidden border-t border-primary-line"
    >
      {/* Subtle Nepal Himalayan skyline backdrop */}
      <svg
        viewBox="0 0 1440 160"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-x-0 bottom-0 w-full h-24 sm:h-32 opacity-[0.38] dark:opacity-[0.18]"
      >
        <path
          d="M0 140 L140 86 L225 116 L360 36 L448 98 L530 72 L670 128 L830 82 L940 112 L1095 28 L1200 94 L1310 62 L1440 108 V160 H0 Z"
          className="fill-[#E7EFFC] dark:fill-[#162242]"
        />
        <path
          d="M0 148 C320 118 680 156 1040 130 C1240 116 1360 124 1440 136 V160 H0 Z"
          className="fill-[#DCE7FA] dark:fill-[#121D38]"
        />
      </svg>

      <div className="relative z-10 page-container py-10 sm:py-14">
        {/* Asymmetric Editorial Header */}
        <RevealSection className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-end">
          <div className="lg:col-span-7">
            <p
              lang={getNepaliLangAttr(copy.whyEyebrow, lang)}
              className={`text-xs font-semibold text-primary-text uppercase ${
                lang === 'ne' ? 'leading-[1.45] tracking-normal' : 'tracking-[0.12em]'
              }`}
            >
              {copy.whyEyebrow}
            </p>
            <h2
              lang={getNepaliLangAttr(copy.whyTitle, lang)}
              className={`${SECTION_H2_CLASS} text-navy mt-1.5 text-balance ${
                lang === 'ne' ? 'leading-[1.4] tracking-normal' : ''
              }`}
            >
              {copy.whyTitle}
            </h2>
            <span aria-hidden="true" className="flex items-center gap-1 mt-2">
              <span className="h-[2.5px] w-7 rounded-full bg-primary" />
              <span className="h-[2.5px] w-2 rounded-full bg-accent" />
            </span>
          </div>

          <p
            lang={getNepaliLangAttr(copy.whyIntro, lang)}
            className={`lg:col-span-5 text-sm sm:text-[15px] text-muted ${
              lang === 'ne' ? 'leading-[1.65] tracking-normal' : 'leading-relaxed'
            }`}
          >
            {copy.whyIntro}
          </p>
        </RevealSection>

        {/* 2x2 Balanced Editorial Showcase Cards (Information-first + Compact Nepal Artwork) */}
        <div className="mt-7 sm:mt-9 grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 items-stretch">
          {copy.whyCards.map((card: WhyCardItem, idx: number) => {
            const details = CARD_DETAILS[card.id] || CARD_DETAILS['free-everyone'];
            const altText = lang === 'ne' ? details.imageAltNe : details.imageAltEn;
            const linkLabel = lang === 'ne' ? details.linkLabelNe : details.linkLabelEn;
            const highlights = lang === 'ne' ? details.highlightsNe : details.highlightsEn;
            const imageLeft = details.imageSide === 'left';

            return (
              <RevealGridItem key={card.id} index={idx} className="h-full">
                <article className="group glass-card rounded-2xl overflow-hidden h-full grid grid-cols-1 sm:grid-cols-12 items-stretch transition-shadow duration-200 hover:shadow-[0_14px_34px_-14px_rgba(0,56,168,0.16)] dark:hover:shadow-[0_16px_36px_-14px_rgba(0,0,0,0.65)]">
                  {/* Text & Information Column (~60% width on sm+) */}
                  <div
                    className={`sm:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4 ${
                      imageLeft ? 'order-2 sm:order-2' : 'order-2 sm:order-1'
                    }`}
                  >
                    <div className="space-y-3">
                      <h3
                        lang={getNepaliLangAttr(card.title, lang)}
                        className={`font-heading text-base sm:text-[18px] font-bold text-navy ${
                          lang === 'ne'
                            ? 'font-nepali leading-[1.45] tracking-normal'
                            : 'leading-snug'
                        }`}
                      >
                        {card.title}
                      </h3>

                      <p
                        lang={getNepaliLangAttr(card.description, lang)}
                        className={`text-sm text-ink/85 dark:text-muted ${
                          lang === 'ne' ? 'leading-[1.6] tracking-normal' : 'leading-relaxed'
                        }`}
                      >
                        {card.description}
                      </p>

                      <ul className="pt-1 space-y-1.5 border-t border-primary-line/70">
                        {highlights.map((point) => (
                          <li
                            key={point}
                            lang={getNepaliLangAttr(point, lang)}
                            className={`text-[13px] text-muted pl-4 relative before:content-[''] before:absolute before:left-0 before:top-[0.7em] before:w-2 before:h-[1.5px] before:bg-primary/60 dark:before:bg-[#7EB6FF]/70 ${
                              lang === 'ne' ? 'leading-[1.55] tracking-normal' : 'leading-snug'
                            }`}
                          >
                            {point}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-2.5 border-t border-primary-line">
                      <Link
                        to={details.linkTo}
                        className="inline-flex items-center gap-1.5 min-h-[44px] py-2 -my-2 text-sm font-semibold text-primary-text hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 rounded-sm"
                      >
                        <span lang={getNepaliLangAttr(linkLabel, lang)}>{linkLabel}</span>
                        <span
                          aria-hidden="true"
                          className="transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
                        >
                          →
                        </span>
                      </Link>
                    </div>
                  </div>

                  {/* Compact Framed Nepal Illustration Column (~40% width on sm+) */}
                  <div
                    className={`sm:col-span-5 p-3 sm:p-3.5 flex items-stretch ${
                      imageLeft
                        ? 'sm:pr-0 order-1 sm:order-1'
                        : 'sm:pl-0 order-1 sm:order-2'
                    }`}
                  >
                    <NepalArtworkFrame
                      src={details.imageSrc}
                      alt={altText}
                      className="w-full aspect-[16/10] max-h-[175px] sm:max-h-none sm:aspect-auto sm:h-full sm:min-h-[210px]"
                    />
                  </div>
                </article>
              </RevealGridItem>
            );
          })}
        </div>

        {/* Action Bar */}
        <RevealSection className="mt-7 sm:mt-9 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-start gap-3">
          <Link
            to="/jobs"
            className={buttonVariants({
              variant: 'primary',
              className: 'w-full sm:w-auto',
            })}
          >
            <span>{copy.whyBrowseJobsCta}</span>
          </Link>
          <Link
            to="/resume-builder"
            className={buttonVariants({
              variant: 'secondary',
              className: 'w-full sm:w-auto',
            })}
          >
            <span>{copy.whyBuildCvCta}</span>
          </Link>
          <Link
            to="/post-job"
            className={buttonVariants({
              variant: 'secondary',
              className: 'w-full sm:w-auto',
            })}
          >
            <span>{copy.whyPostJobCta}</span>
          </Link>
        </RevealSection>
      </div>
    </section>
  );
}
