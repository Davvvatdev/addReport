'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  COMMUNITY_CIRCLES,
  DEGREE_TRACKS,
  EMAIL_REGEX,
  QUICK_GOALS,
  TELEGRAM_REGEX,
  URBAN_TOOLS,
  validateMembershipForm,
  type MembershipPayload,
  type ValidationErrors,
} from '../_data/communityData';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

interface CommunityModalProps {
  initialCircleId: string;
  onClose: () => void;
  onSubmit: (payload: MembershipPayload) => void;
}

export function CommunityModal({
  initialCircleId,
  onClose,
  onSubmit,
}: CommunityModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedCircleId, setSelectedCircleId] = useState<string>(() =>
    COMMUNITY_CIRCLES.some((c) => c.id === initialCircleId)
      ? initialCircleId
      : COMMUNITY_CIRCLES[0].id
  );
  const [fullName, setFullName] = useState('');
  const [trackId, setTrackId] = useState(DEGREE_TRACKS[0].id);
  const [entryYear, setEntryYear] = useState('');
  const [contact, setContact] = useState('');
  const [selectedTools, setSelectedTools] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [lastSubmitted, setLastSubmitted] = useState<MembershipPayload | null>(null);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const contactInputRef = useRef<HTMLInputElement | null>(null);
  const firstToolRef = useRef<HTMLInputElement | null>(null);
  const closeSuccessBtnRef = useRef<HTMLButtonElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    returnFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.requestAnimationFrame(() => {
      nameInputRef.current?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((item) => !item.hasAttribute('hidden') && item.offsetParent !== null);

        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      returnFocusRef.current?.focus();
    };
  }, [onClose]);

  const activeCircle =
    COMMUNITY_CIRCLES.find((c) => c.id === selectedCircleId) || COMMUNITY_CIRCLES[0];
  const activeTrack = DEGREE_TRACKS.find((t) => t.id === trackId) || DEGREE_TRACKS[0];
  const trimmedContact = contact.trim();

  let detectorLabel = 'ایمیل دانشگاهی یا @تلگرام';
  let detectorClass = 'ut-detector';
  if (trimmedContact) {
    if (EMAIL_REGEX.test(trimmedContact)) {
      detectorLabel = '✓ ایمیل معتبر';
      detectorClass = 'ut-detector is-valid';
    } else if (TELEGRAM_REGEX.test(trimmedContact)) {
      detectorLabel = '✓ آیدی تلگرام معتبر';
      detectorClass = 'ut-detector is-valid';
    } else {
      detectorLabel = 'در حال تکمیل...';
      detectorClass = 'ut-detector is-pending';
    }
  }

  function runStepOneValidation(): boolean {
    const result = validateMembershipForm({
      fullName,
      contact,
      trackId,
      circleId: selectedCircleId,
    });
    setErrors(result.errors);
    if (!result.valid) {
      window.requestAnimationFrame(() => {
        if (result.errors.fullName) nameInputRef.current?.focus();
        else if (result.errors.contact) contactInputRef.current?.focus();
      });
      return false;
    }
    return true;
  }

  function goToStepTwo() {
    if (runStepOneValidation()) {
      setStep(2);
      window.requestAnimationFrame(() => {
        firstToolRef.current?.focus();
      });
    }
  }

  function toggleTool(toolLabel: string) {
    setSelectedTools((prev) =>
      prev.includes(toolLabel) ? prev.filter((item) => item !== toolLabel) : [...prev, toolLabel]
    );
  }

  function appendQuickGoal(goalText: string) {
    setNote((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return goalText;
      if (trimmed.includes(goalText)) return prev;
      return `${trimmed} • ${goalText}`;
    });
  }

  function resetAllFields() {
    setFullName('');
    setTrackId(DEGREE_TRACKS[0].id);
    setEntryYear('');
    setContact('');
    setSelectedTools([]);
    setNote('');
    setErrors({});
    setStep(1);
    window.requestAnimationFrame(() => {
      nameInputRef.current?.focus();
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!runStepOneValidation()) {
      setStep(1);
      return;
    }

    const payload: MembershipPayload = {
      fullName: fullName.trim(),
      contact: contact.trim(),
      trackId,
      trackLabel: activeTrack.label,
      entryYear: entryYear.trim(),
      circleId: selectedCircleId,
      circleTitle: activeCircle.title,
      tools: selectedTools,
      note: note.trim(),
    };

    setLastSubmitted(payload);
    onSubmit(payload);
    setStep(3);
    window.requestAnimationFrame(() => {
      closeSuccessBtnRef.current?.focus();
    });
  }

  const stepBadgeText =
    step === 1
      ? 'گام ۱ از ۲ • مشخصات و حلقه'
      : step === 2
        ? 'گام ۲ از ۲ • مهارت‌ها و ثبت نهایی'
        : '✓ کارت عضویت صادر شد';

  return (
    <div
      className="ut-modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="ut-modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ut-urban-modal-title"
        aria-describedby="ut-urban-modal-desc"
      >
        <aside className="ut-modal-aside" aria-label="پیش‌نمایش کارت عضویت">
          <div className="ut-modal-aside__hero">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="ut-modal-aside__img"
              src="/urbanism/ut-main-gate.jpg"
              alt="سردر دانشگاه تهران"
            />
            <div className="ut-modal-aside__scrim" aria-hidden="true" />
            <div className="ut-modal-aside__brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="ut-modal-aside__logo"
                src="/urbanism/ut-logo.svg"
                alt="نشان دانشگاه تهران"
                width={44}
                height={44}
              />
              <div>
                <span className="ut-modal-aside__eyebrow">دانشکده شهرسازی • دانشگاه تهران</span>
                <strong className="ut-modal-aside__org">پردیس هنرهای زیبا</strong>
              </div>
            </div>
          </div>

          <div className="ut-modal-aside__pass-wrap">
            <div className="ut-studio-pass">
              <div className="ut-studio-pass__top">
                <span className="ut-studio-pass__label">کارت استودیویی عضو</span>
                <span className="ut-studio-pass__code" dir="ltr">
                  {`UT // ${activeCircle.code}`}
                </span>
              </div>
              <div
                className={`ut-studio-pass__name${fullName.trim() ? '' : ' is-placeholder'}`}
              >
                {fullName.trim() || 'نام و نام خانوادگی دانشجو'}
              </div>
              <div className="ut-studio-pass__track">
                {entryYear.trim()
                  ? `${activeTrack.label} • ورودی ${entryYear.trim()}`
                  : activeTrack.label}
              </div>
              <div className="ut-studio-pass__divider" />
              <div className="ut-studio-pass__meta-block">
                <span className="ut-studio-pass__meta-key">حلقه منتخب</span>
                <div className="ut-studio-pass__circle">
                  {`${activeCircle.category} — ${activeCircle.shortLabel}`}
                </div>
              </div>
              <div className="ut-studio-pass__meta-block">
                <span className="ut-studio-pass__meta-key">راه ارتباطی</span>
                <div className="ut-studio-pass__contact" dir="ltr">
                  {trimmedContact || '@telegram_id / ut.ac.ir'}
                </div>
              </div>
              <div className="ut-studio-pass__tools">
                {selectedTools.length > 0 ? (
                  <>
                    {selectedTools.slice(0, 4).map((tool) => (
                      <span key={tool} className="ut-studio-pass__chip">
                        {tool}
                      </span>
                    ))}
                    {selectedTools.length > 4 && (
                      <span className="ut-studio-pass__chip">{`+${selectedTools.length - 4}`}</span>
                    )}
                  </>
                ) : (
                  <span className="ut-studio-pass__empty-tools">
                    ابزارهای تخصصی در گام ۲ ثبت می‌شوند
                  </span>
                )}
              </div>
            </div>

            <div className="ut-modal-aside__footer">
              <span className="ut-aside-step-badge">{stepBadgeText}</span>
              <span className="ut-modal-aside__coord" dir="ltr">
                UT // URBANISM
              </span>
            </div>
          </div>
        </aside>

        <div className="ut-modal-main">
          <div className="ut-modal-main__header">
            <div className="ut-modal-main__titles">
              <h2 className="ut-modal__title" id="ut-urban-modal-title">
                عضویت در کامیونیتی شهرسازی
              </h2>
              <p className="ut-modal__intro" id="ut-urban-modal-desc">
                حلقه هم‌فکری خود را انتخاب کنید تا کارت استودیویی عضویت شما صادر شود.
              </p>
            </div>
            <button
              type="button"
              className="ut-modal__close"
              aria-label="بستن مودال"
              onClick={onClose}
            >
              ×
            </button>
          </div>

          {step !== 3 && (
            <div className="ut-stepper" role="group" aria-label="مراحل تکمیل فرم عضویت">
              <button
                type="button"
                className={`ut-stepper__item${step === 1 ? ' is-active' : ' is-done'}`}
                onClick={() => setStep(1)}
              >
                <span className="ut-stepper__num">۱</span>
                <span>مشخصات و حلقه</span>
              </button>
              <span className="ut-stepper__line" aria-hidden="true" />
              <button
                type="button"
                className={`ut-stepper__item${step === 2 ? ' is-active' : ''}`}
                onClick={goToStepTwo}
              >
                <span className="ut-stepper__num">۲</span>
                <span>مهارت‌ها و ثبت</span>
              </button>
            </div>
          )}

          {step !== 3 ? (
            <form className="ut-modal-form" noValidate onSubmit={handleSubmit}>
              {step === 1 && (
                <div className="ut-step-pane">
                  <fieldset className="ut-fieldset">
                    <legend className="ut-form-field__label">انتخاب حلقه تخصصی کامیونیتی</legend>
                    <div className="ut-circle-tiles-grid">
                      {COMMUNITY_CIRCLES.map((circle) => {
                        const isSelected = circle.id === selectedCircleId;
                        return (
                          <label
                            key={circle.id}
                            className={`ut-circle-tile${isSelected ? ' is-selected' : ''}`}
                          >
                            <input
                              type="radio"
                              name="circleId"
                              value={circle.id}
                              checked={isSelected}
                              onChange={() => setSelectedCircleId(circle.id)}
                            />
                            <span className="ut-circle-tile__box">
                              <span className="ut-circle-tile__top">
                                <span className="ut-circle-tile__cat">{circle.category}</span>
                                <span className="ut-circle-tile__code" dir="ltr">
                                  {circle.code}
                                </span>
                              </span>
                              <span className="ut-circle-tile__name">{circle.shortLabel}</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>

                  <div className="ut-form-field">
                    <label className="ut-form-field__label" htmlFor="ut-member-name">
                      نام و نام خانوادگی *
                    </label>
                    <input
                      ref={nameInputRef}
                      id="ut-member-name"
                      name="fullName"
                      type="text"
                      className="ut-input"
                      placeholder="مثلاً پرهام رضایی"
                      autoComplete="name"
                      value={fullName}
                      aria-invalid={errors.fullName ? 'true' : undefined}
                      aria-describedby={errors.fullName ? 'ut-member-name-error' : undefined}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (errors.fullName) {
                          setErrors((prev) => ({ ...prev, fullName: undefined }));
                        }
                      }}
                    />
                    {errors.fullName && (
                      <p id="ut-member-name-error" className="ut-field-error">
                        {errors.fullName}
                      </p>
                    )}
                  </div>

                  <div className="ut-form-row">
                    <div className="ut-form-field">
                      <label className="ut-form-field__label" htmlFor="ut-member-track">
                        مقطع و گرایش *
                      </label>
                      <select
                        id="ut-member-track"
                        name="trackId"
                        className="ut-select"
                        value={trackId}
                        onChange={(e) => setTrackId(e.target.value)}
                      >
                        {DEGREE_TRACKS.map((track) => (
                          <option key={track.id} value={track.id}>
                            {track.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="ut-form-field">
                      <label className="ut-form-field__label" htmlFor="ut-member-entry-year">
                        سال ورودی <span className="ut-form-field__hint">(اختیاری)</span>
                      </label>
                      <input
                        id="ut-member-entry-year"
                        name="entryYear"
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        className="ut-input"
                        placeholder="مثلاً ۱۴۰۲"
                        value={entryYear}
                        onChange={(e) => setEntryYear(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="ut-form-field">
                    <div className="ut-form-field__label-row">
                      <label className="ut-form-field__label" htmlFor="ut-member-contact">
                        ایمیل دانشگاه تهران یا آیدی تلگرام *
                      </label>
                      <span className={detectorClass}>{detectorLabel}</span>
                    </div>
                    <input
                      ref={contactInputRef}
                      id="ut-member-contact"
                      name="contact"
                      type="text"
                      dir="ltr"
                      className="ut-input ut-input--ltr"
                      placeholder="name@ut.ac.ir  |  @telegram_id"
                      value={contact}
                      aria-invalid={errors.contact ? 'true' : undefined}
                      aria-describedby={errors.contact ? 'ut-member-contact-error' : undefined}
                      onChange={(e) => {
                        setContact(e.target.value);
                        if (errors.contact) {
                          setErrors((prev) => ({ ...prev, contact: undefined }));
                        }
                      }}
                    />
                    {errors.contact && (
                      <p id="ut-member-contact-error" className="ut-field-error">
                        {errors.contact}
                      </p>
                    )}
                  </div>

                  <div className="ut-modal__footer">
                    <button type="button" className="ut-btn ut-btn--ghost" onClick={onClose}>
                      انصراف
                    </button>
                    <button
                      type="button"
                      className="ut-btn ut-btn--primary"
                      onClick={goToStepTwo}
                    >
                      <span>ادامه به انتخاب مهارت‌ها</span>
                      <span aria-hidden="true">←</span>
                    </button>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="ut-step-pane">
                  <fieldset className="ut-fieldset">
                    <div className="ut-form-field__label-row">
                      <legend className="ut-form-field__label">ابزارها و مهارت‌های شهری</legend>
                      <span
                        className={`ut-field-counter${selectedTools.length > 0 ? ' has-items' : ''}`}
                      >
                        {selectedTools.length === 0
                          ? 'اختیاری'
                          : `${selectedTools.length.toLocaleString('fa-IR')} مهارت انتخاب شد`}
                      </span>
                    </div>
                    <div className="ut-interest-chips">
                      {URBAN_TOOLS.map((tool, index) => (
                        <label key={tool.id} className="ut-chip-option">
                          <input
                            ref={index === 0 ? firstToolRef : undefined}
                            type="checkbox"
                            name="tools"
                            value={tool.label}
                            checked={selectedTools.includes(tool.label)}
                            onChange={() => toggleTool(tool.label)}
                          />
                          <span className="ut-chip-option__pill">
                            <span className="ut-chip-option__check" aria-hidden="true">
                              ✓
                            </span>
                            <span>{tool.label}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <div className="ut-form-field">
                    <label className="ut-form-field__label" htmlFor="ut-member-note">
                      هدف از عضویت و موضوع مورد علاقه{' '}
                      <span className="ut-form-field__hint">(اختیاری)</span>
                    </label>
                    <div className="ut-goal-prompts">
                      {QUICK_GOALS.map((goal) => (
                        <button
                          key={goal}
                          type="button"
                          className="ut-goal-prompt-btn"
                          onClick={() => appendQuickGoal(goal)}
                        >
                          {`+ ${goal}`}
                        </button>
                      ))}
                    </div>
                    <textarea
                      id="ut-member-note"
                      name="note"
                      className="ut-textarea"
                      placeholder="مثلاً دنبال هم‌تیمی برای آتلیه طراحی شهری، تبادل لایه‌های GIS یا شرکت در گشت شهری هستم..."
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                  </div>

                  <div className="ut-modal__footer ut-modal__footer--split">
                    <button
                      type="button"
                      className="ut-btn ut-btn--secondary"
                      onClick={() => {
                        setStep(1);
                        window.requestAnimationFrame(() => nameInputRef.current?.focus());
                      }}
                    >
                      <span aria-hidden="true">→</span>
                      <span>مرحله قبل</span>
                    </button>
                    <button type="submit" className="ut-btn ut-btn--primary">
                      ثبت نهایی و صدور کارت عضویت
                    </button>
                  </div>
                </div>
              )}
            </form>
          ) : (
            <div className="ut-modal-success" role="status" aria-live="polite">
              <div className="ut-modal-success__icon" aria-hidden="true">
                ✓
              </div>
              <span className="ut-modal-success__eyebrow">ثبت استودیویی کامل شد</span>
              <h3 className="ut-modal-success__title">
                کارت عضویت شما در کامیونیتی شهرسازی صادر شد
              </h3>
              <p className="ut-modal-success__desc">
                {lastSubmitted
                  ? `درخواست عضویت «${lastSubmitted.fullName}» در بخش «${lastSubmitted.circleTitle}» ثبت شد و خلاصه کارت عضویت در بالای صفحه نیز قرار گرفت.`
                  : 'درخواست عضویت شما ثبت شد.'}
              </p>
              <div className="ut-modal-success__actions">
                <button
                  type="button"
                  className="ut-btn ut-btn--secondary"
                  onClick={resetAllFields}
                >
                  ثبت عضویت جدید
                </button>
                <button
                  ref={closeSuccessBtnRef}
                  type="button"
                  className="ut-btn ut-btn--primary"
                  onClick={onClose}
                >
                  بستن و مشاهده در صفحه
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
