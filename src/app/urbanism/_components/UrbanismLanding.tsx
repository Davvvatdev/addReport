'use client';

import { useState } from 'react';
import {
  COMMUNITY_CIRCLES,
  SAMPLE_STUDIO_THREADS,
  STUDIO_WORKFLOW_STEPS,
  type MembershipPayload,
} from '../_data/communityData';
import {
  CircleDiagram,
  CompassIcon,
  TopographicLines,
} from './UrbanIllustrations';
import { CommunityModal } from './CommunityModal';

export function UrbanismLanding() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCircleId, setSelectedCircleId] = useState<string>(COMMUNITY_CIRCLES[0].id);
  const [submission, setSubmission] = useState<MembershipPayload | null>(null);
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [activeThreadId, setActiveThreadId] = useState<string>(SAMPLE_STUDIO_THREADS[0].id);

  function openModal(circleId?: string) {
    if (circleId) {
      setSelectedCircleId(circleId);
    }
    setIsModalOpen(true);
  }

  const registeredCircle = submission
    ? COMMUNITY_CIRCLES.find((c) => c.id === submission.circleId)
    : null;

  const visibleCircles =
    activeFilter === 'all'
      ? COMMUNITY_CIRCLES
      : COMMUNITY_CIRCLES.filter((c) => c.id === activeFilter);

  const activeThread =
    SAMPLE_STUDIO_THREADS.find((item) => item.id === activeThreadId) || SAMPLE_STUDIO_THREADS[0];

  const filters = [
    { id: 'all', label: 'همه حلقه‌ها (۴)' },
    ...COMMUNITY_CIRCLES.map((c) => ({ id: c.id, label: c.category })),
  ];

  return (
    <div className="ut-urbanism-shell">
      <a href="#ut-main-content" className="ut-skip-link">
        پرش به محتوای اصلی
      </a>

      {/* Header */}
      <header className="ut-header">
        <div className="ut-topbar">
          <div className="ut-container ut-topbar__inner">
            <span className="ut-topbar__crumb">
              <CompassIcon />
              <span>پردیس هنرهای زیبا • دانشکده شهرسازی دانشگاه تهران</span>
            </span>
            <span className="ut-topbar__coords" dir="ltr">
              35.7016° N, 51.3955° E — ENGHELAB AVE
            </span>
          </div>
        </div>

        <div className="ut-container ut-header__inner">
          <a className="ut-brand" href="#ut-top">
            <span className="ut-brand__seal">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="ut-brand__logo"
                src="/urbanism/ut-logo.svg"
                alt="نشان دانشگاه تهران"
                width={38}
                height={38}
              />
            </span>
            <span className="ut-brand__text">
              <span className="ut-brand__title">استودیو و کامیونیتی شهرسازی</span>
              <span className="ut-brand__sub">دانشجویان دانشگاه تهران • UT Urbanism</span>
            </span>
          </a>

          <nav className="ut-nav" aria-label="ناوبری صفحه کامیونیتی شهرسازی">
            <a href="#ut-circles" className="ut-nav__link">
              حلقه‌های تخصصی
            </a>
            <a href="#ut-studio-board" className="ut-nav__link">
              مسیر و تابلو آتلیه
            </a>
            <a href="#ut-footer" className="ut-nav__link">
              ارتباط
            </a>
          </nav>

          <div>
            <button
              type="button"
              className="ut-btn ut-btn--header"
              onClick={() => openModal()}
            >
              <span className="ut-btn__dot" aria-hidden="true" />
              <span>{submission ? 'مشاهده / ثبت کارت جدید' : 'عضویت در کامیونیتی'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="ut-main-content">
        {/* Hero */}
        <section className="ut-hero" id="ut-top">
          <div className="ut-container">
            <div className="ut-hero__sheet ut-corner-frame">
              <TopographicLines />
              <div className="ut-hero__grid">
                <div className="ut-hero__content">
                  <div className="ut-hero__eyebrow-row">
                    <span className="ut-hero__eyebrow">
                      <span className="ut-hero__eyebrow-dot" aria-hidden="true" />
                      <span>شیت معرفی • دانشکده شهرسازی دانشگاه تهران</span>
                    </span>
                    <span className="ut-mono-tag" dir="ltr">
                      SHEET // UT-UP-00
                    </span>
                  </div>

                  <h1 className="ut-hero__title">
                    فضای هم‌فکری آتلیه، نقشه و تجربه شهری{' '}
                    <span className="ut-hero__title-accent">دانشجویان شهرسازی دانشگاه تهران</span>
                  </h1>

                  <p className="ut-hero__subtitle">
                    از کرکسیون پروژه‌های طراحی و برنامه‌ریزی شهری و اشتراک جزوه‌های دانشکده تا
                    تبادل لایه‌های GIS و گشت‌های میدانی محله‌های تهران؛ حلقه تخصصی خودتان را انتخاب
                    کنید و به شبکه هم‌رشته‌ای‌ها بپیوندید.
                  </p>

                  {submission && (
                    <div className="ut-member-banner" role="status" aria-live="polite">
                      <div className="ut-member-banner__header">
                        <span className="ut-member-banner__badge">✓ کارت عضویت ثبت شد</span>
                        <span className="ut-mono-tag" dir="ltr">
                          {registeredCircle ? registeredCircle.code : 'UT-MEMBER'}
                        </span>
                      </div>
                      <div className="ut-member-banner__main">
                        <strong className="ut-member-banner__name">
                          {`${submission.fullName} — ${submission.trackLabel}${
                            submission.entryYear ? ` (ورودی ${submission.entryYear})` : ''
                          }`}
                        </strong>
                        <span className="ut-member-banner__meta">
                          {`حلقه منتخب: ${submission.circleTitle} • ارتباط: `}
                          <span dir="ltr" className="ut-mono-inline">
                            {submission.contact}
                          </span>
                        </span>
                        {submission.tools.length > 0 && (
                          <div className="ut-member-banner__tools">
                            {submission.tools.map((tool) => (
                              <span key={tool} className="ut-mini-pill">
                                {tool}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="ut-hero__actions">
                    <button
                      type="button"
                      className="ut-btn ut-btn--primary ut-btn--lg"
                      onClick={() => openModal()}
                    >
                      <span>باز کردن مودال استودیویی عضویت</span>
                      <span aria-hidden="true">←</span>
                    </button>
                    <a href="#ut-circles" className="ut-btn ut-btn--secondary ut-btn--lg">
                      مرور ۴ حلقه تخصصی
                    </a>
                  </div>

                  <div className="ut-hero__quick-circles" aria-label="دسترسی سریع به حلقه‌ها">
                    <span className="ut-hero__quick-label">ورود مستقیم به حلقه:</span>
                    <div className="ut-hero__quick-list">
                      {COMMUNITY_CIRCLES.map((circle) => (
                        <button
                          key={circle.id}
                          type="button"
                          className="ut-quick-pill"
                          onClick={() => openModal(circle.id)}
                        >
                          <span className="ut-quick-pill__code" dir="ltr">
                            {circle.code}
                          </span>
                          <span>{circle.shortLabel}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="ut-hero__visual">
                  <figure className="ut-hero__frame">
                    <div className="ut-hero__frame-topbar" dir="ltr">
                      <span>PLATE 01 // SARDAR-E DANESHGAH</span>
                      <span>SCALE 1:500</span>
                    </div>
                    <div className="ut-hero__image-wrap">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        className="ut-hero__image"
                        src="/urbanism/ut-main-gate.jpg"
                        alt="نمای سردر اصلی دانشگاه تهران در خیابان انقلاب"
                        width={640}
                        height={400}
                      />
                      <div className="ut-hero__image-grid-overlay" aria-hidden="true" />
                    </div>
                    <figcaption className="ut-hero__caption">
                      <div className="ut-hero__caption-brand">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          className="ut-hero__caption-logo"
                          src="/urbanism/ut-logo.svg"
                          alt=""
                          aria-hidden="true"
                          width={28}
                          height={28}
                        />
                        <div className="ut-hero__caption-text">
                          <strong>سردر دانشگاه تهران • پردیس هنرهای زیبا</strong>
                          <span>کامیونیتی دانشجویی برنامه‌ریزی و طراحی شهری</span>
                        </div>
                      </div>
                      <span className="ut-hero__caption-coord" dir="ltr">
                        TEHRAN // DISTRICT 06
                      </span>
                    </figcaption>
                  </figure>

                  <div className="ut-hero__specs" aria-label="مشخصات ساختاری کامیونیتی">
                    <div className="ut-spec-cell">
                      <span className="ut-spec-cell__value">۵ گرایش</span>
                      <span className="ut-spec-cell__label">کارشناسی، ارشد و دکتری</span>
                    </div>
                    <div className="ut-spec-cell">
                      <span className="ut-spec-cell__value">۴ حلقه</span>
                      <span className="ut-spec-cell__label">آتلیه، جزوه، GIS و میدانی</span>
                    </div>
                    <div className="ut-spec-cell">
                      <span className="ut-spec-cell__value">۶ محور ابزاری</span>
                      <span className="ut-spec-cell__label">کد، GIS، سه‌بعدی و پژوهش</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Circles Bento Grid */}
        <section className="ut-section" id="ut-circles">
          <div className="ut-container">
            <div className="ut-section__header">
              <div className="ut-section__heading-group">
                <span className="ut-section__eyebrow" dir="ltr">
                  01 // STUDIO CIRCLES
                </span>
                <h2 className="ut-section__title">حلقه‌ها و کارگاه‌های کامیونیتی شهرسازی</h2>
                <p className="ut-section__hint">
                  هر شیت نماینده یکی از محورهای همکاری دانشجویی است؛ با کلیک روی هر کارت، مودال
                  استودیویی عضویت روی همان حلقه باز می‌شود.
                </p>
              </div>

              <div className="ut-filter-bar" role="toolbar" aria-label="فیلتر بخش‌های کامیونیتی">
                {filters.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`ut-filter-chip${activeFilter === item.id ? ' is-active' : ''}`}
                    aria-pressed={activeFilter === item.id}
                    onClick={() => setActiveFilter(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="ut-bento-grid">
              {visibleCircles.map((circle) => {
                const extraClass =
                  visibleCircles.length === 1
                    ? ' ut-sheet-card--single'
                    : activeFilter === 'all' && circle.featured
                      ? ' ut-sheet-card--featured'
                      : '';
                return (
                  <article key={circle.id} className={`ut-sheet-card${extraClass}`}>
                    <div className="ut-sheet-card__top">
                      <span className="ut-sheet-card__tag">{circle.category}</span>
                      <span className="ut-sheet-card__code" dir="ltr">
                        {`SHEET // ${circle.code}`}
                      </span>
                    </div>
                    <div className="ut-sheet-card__art">
                      <CircleDiagram circleId={circle.id} />
                    </div>
                    <div className="ut-sheet-card__body">
                      <h3 className="ut-sheet-card__title">{circle.title}</h3>
                      <p className="ut-sheet-card__desc">{circle.description}</p>
                      <ul
                        className="ut-sheet-card__topics"
                        aria-label="محورهای کلیدی این حلقه"
                      >
                        {circle.topics.map((topic) => (
                          <li key={topic} className="ut-topic-pill">
                            {topic}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="ut-sheet-card__footer">
                      <span className="ut-sheet-card__hint">انتخاب مستقیم در فرم عضویت</span>
                      <button
                        type="button"
                        className="ut-btn ut-btn--sheet"
                        onClick={() => openModal(circle.id)}
                      >
                        <span>پیوستن به این حلقه</span>
                        <span aria-hidden="true">←</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Studio Workflow & Sample Pin-up Board */}
        <section className="ut-studio-band" id="ut-studio-board">
          <div className="ut-container ut-studio-band__inner">
            <div className="ut-workflow-block">
              <span className="ut-studio-band__eyebrow" dir="ltr">
                02 // STUDIO WORKFLOW
              </span>
              <h2 className="ut-studio-band__title">مسیر سه‌مرحله‌ای حضور در کامیونیتی</h2>
              <div className="ut-workflow-steps">
                {STUDIO_WORKFLOW_STEPS.map((item) => (
                  <div key={item.code} className="ut-workflow-step">
                    <div className="ut-workflow-step__header">
                      <span className="ut-workflow-step__num">{item.step}</span>
                      <span className="ut-workflow-step__code" dir="ltr">
                        {item.code}
                      </span>
                    </div>
                    <h3 className="ut-workflow-step__title">{item.title}</h3>
                    <p className="ut-workflow-step__desc">{item.description}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="ut-board-showcase">
              <div className="ut-board-showcase__header">
                <div>
                  <span className="ut-studio-band__eyebrow" dir="ltr">
                    03 // SAMPLE STUDIO PIN-UP
                  </span>
                  <h2 className="ut-studio-band__title">پیش‌نمایش تابلو موضوعات هم‌فکری</h2>
                </div>
                <p className="ut-board-showcase__hint">
                  نمونه‌ای از جنس مباحث آتلیه‌ای، فنی و میدانی که در حلقه‌های دانشجویی دنبال
                  می‌شود.
                </p>
              </div>

              <div className="ut-board-showcase__grid">
                <div
                  className="ut-board-tabs"
                  role="tablist"
                  aria-label="نمونه پرونده‌های هم‌فکری استودیو"
                >
                  {SAMPLE_STUDIO_THREADS.map((thread) => {
                    const isSelected = thread.id === activeThread.id;
                    return (
                      <button
                        key={thread.id}
                        type="button"
                        role="tab"
                        id={`ut-tab-${thread.id}`}
                        aria-selected={isSelected}
                        aria-controls={`ut-panel-${thread.id}`}
                        className={`ut-board-tab${isSelected ? ' is-active' : ''}`}
                        onClick={() => setActiveThreadId(thread.id)}
                      >
                        <span className="ut-board-tab__code" dir="ltr">
                          {thread.code}
                        </span>
                        <span className="ut-board-tab__info">
                          <strong>{thread.tag}</strong>
                          <span>{thread.title}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <div
                    role="tabpanel"
                    id={`ut-panel-${activeThread.id}`}
                    aria-labelledby={`ut-tab-${activeThread.id}`}
                    className="ut-board-panel"
                  >
                    <div className="ut-board-panel__meta">
                      <span className="ut-board-panel__sample-badge">
                        نمونه نمایشی موضوعات حلقه
                      </span>
                      <span className="ut-board-panel__code" dir="ltr">
                        {`REF // ${activeThread.code}`}
                      </span>
                    </div>
                    <h3 className="ut-board-panel__title">{activeThread.title}</h3>
                    <p className="ut-board-panel__summary">{activeThread.summary}</p>
                    <div className="ut-board-panel__deliverable">
                      <span className="ut-board-panel__deliverable-label">خروجی هم‌فکری:</span>
                      <span>{activeThread.deliverable}</span>
                    </div>
                    <div className="ut-board-panel__actions">
                      <button
                        type="button"
                        className="ut-btn ut-btn--primary"
                        onClick={() => openModal(activeThread.circleId)}
                      >
                        <span>عضویت برای مشارکت در این محور</span>
                        <span aria-hidden="true">←</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="ut-footer" id="ut-footer">
        <div className="ut-container ut-footer__inner">
          <div className="ut-footer__brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="ut-footer__logo"
              src="/urbanism/ut-logo.svg"
              alt="نشان دانشگاه تهران"
              width={36}
              height={36}
            />
            <div className="ut-footer__text">
              <strong>کامیونیتی دانشجویان شهرسازی — دانشگاه تهران</strong>
              <span>
                شبکه مستقل دانشجویی هم‌فکری آتلیه، منابع درسی، نقشه و تجربه شهری در پردیس هنرهای
                زیبا
              </span>
            </div>
          </div>

          <div className="ut-footer__actions">
            <button
              type="button"
              className="ut-btn ut-btn--footer"
              onClick={() => openModal()}
            >
              فرم عضویت دانشجویی
            </button>
            <div className="ut-footer__contact">
              <span className="ut-footer__contact-label">تلگرام هماهنگی:</span>
              <a
                className="ut-footer__link"
                href="https://t.me/sothesom"
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
              >
                sothesom
              </a>
            </div>
          </div>
        </div>
      </footer>

      {isModalOpen && (
        <CommunityModal
          initialCircleId={selectedCircleId}
          onClose={() => setIsModalOpen(false)}
          onSubmit={(payload) => setSubmission(payload)}
        />
      )}
    </div>
  );
}
