"use client";

import { useEffect, useRef, useState } from "react";
import { useContent } from "@/components/Content";
import { EMAIL_COPY_EVENT, emailAddress, gmailUrl } from "@/lib/contact";

const SHOW_MS = 10_000;

/** Copies the email address on request, says so, and offers two ways to start writing. */
export default function EmailNotice() {
  const { mail: t, ui } = useContent();
  // `n` remounts the panel on every copy, which replays its entrance.
  const [notice, setNotice] = useState<{ email: string; copied: boolean; n: number } | null>(null);
  const timer = useRef(0);

  const hold = () => window.clearTimeout(timer.current);
  const release = () => {
    hold();
    timer.current = window.setTimeout(() => setNotice(null), SHOW_MS);
  };

  useEffect(() => {
    let alive = true;
    const onCopy = async () => {
      const email = emailAddress();
      // Rejects without permission; undefined on http.
      const copied = navigator.clipboard
        ? await navigator.clipboard.writeText(email).then(
            () => true,
            () => false,
          )
        : false;
      if (!alive) return;
      setNotice((prev) => ({ email, copied, n: (prev?.n ?? 0) + 1 }));
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setNotice(null), SHOW_MS);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setNotice(null);
    window.addEventListener(EMAIL_COPY_EVENT, onCopy);
    window.addEventListener("keydown", onKey);
    return () => {
      alive = false;
      window.clearTimeout(timer.current);
      window.removeEventListener(EMAIL_COPY_EVENT, onCopy);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const tone = notice?.copied ? "border-signal text-signal-hot" : "border-neon text-neon-hot";
  const link = "underline decoration-neon underline-offset-4 transition-colors hover:text-neon-hot";

  return (
    <>
      <p role="status" className="sr-only">
        {notice && `${notice.copied ? t.copied : t.manual} ${notice.email}`}
      </p>
      {notice && (
        <div
          key={notice.n}
          data-tracking-ui
          onMouseEnter={hold}
          onMouseLeave={release}
          onFocus={hold}
          onBlur={release}
          className="email-notice fixed inset-x-4 bottom-16 z-[54] mx-auto max-w-[420px]"
        >
          <div className={`chamfer border bg-panel p-4 ${tone}`}>
            <div className="flex items-start justify-between gap-4">
              <p className="flex items-center gap-2.5 font-mono text-sm">
                <span aria-hidden="true" className="pipe-pop">
                  {notice.copied ? "✓" : "!"}
                </span>
                {notice.copied ? t.copied : t.manual}
              </p>
              <button type="button" onClick={() => setNotice(null)} className="font-mono text-[12px] text-neon-hot hover:text-paper">
                {ui.close}
              </button>
            </div>
            <p className="mt-2 select-all break-all text-lg text-paper">{notice.email}</p>
            <p className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[15px] text-paper">
              <a href={gmailUrl(notice.email)} target="_blank" rel="noopener noreferrer" className={link}>
                {t.gmail}
              </a>
              <a href={`mailto:${notice.email}`} className={link}>
                {t.app}
              </a>
            </p>
          </div>
        </div>
      )}
    </>
  );
}
