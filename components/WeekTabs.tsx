"use client";

import { ReactNode, useEffect, useState } from "react";
import Icon, { IconName } from "./Icon";

export type WeekTab = {
  id: string;
  label: string;
  icon: IconName;
  content: ReactNode;
  // Highlighted button (Extra Credit), with an optional count badge.
  featured?: boolean;
  badge?: number;
};

// Week page: "What's happening this week" (pinned) is always open. The other
// sections (Books, Homework, Extra Credit, Resources) are buttons in a sidebar;
// tapping one opens its content (under "This week" on wide screens, right
// under its own button on phones) and tapping it again closes it.
// Sections stay rendered (just hidden), so a teacher's half-finished edit
// isn't lost when switching. The open section is kept in the URL (#homework)
// so links and the back button work.
export default function WeekTabs({ pinned, tabs }: { pinned: ReactNode; tabs: WeekTab[] }) {
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    function fromHash() {
      const id = window.location.hash.slice(1);
      if (tabs.some((tab) => tab.id === id)) setActiveId(id);
    }
    fromHash();
    window.addEventListener("hashchange", fromHash);
    window.addEventListener("popstate", fromHash);
    return () => {
      window.removeEventListener("hashchange", fromHash);
      window.removeEventListener("popstate", fromHash);
    };
  }, [tabs]);

  function choose(id: string, button: HTMLButtonElement) {
    const next = activeId === id ? null : id;
    setActiveId(next);
    const url = `${window.location.pathname}${window.location.search}${next ? `#${next}` : ""}`;
    window.history.replaceState(null, "", url);
    if (!next) return;

    requestAnimationFrame(() => {
      const isPhone = window.matchMedia("(max-width: 900px)").matches;
      // Phones: the section opens under its button; opening one closes the
      // one above, which can shift the page, so bring the button back up.
      // Wide screens: the section opens under "This week"; scroll to it if
      // it's below the screen.
      const target = isPhone ? button : document.getElementById(`week-panel-${next}`);
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const navHeight = parseFloat(getComputedStyle(target).scrollMarginTop || "0");
      const outOfView = isPhone
        ? rect.top < navHeight || rect.top > window.innerHeight * 0.4
        : rect.top > window.innerHeight * 0.7 || rect.top < navHeight;
      if (outOfView) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  return (
    <section className="weekTabs">
      <nav className="weekTabButtons" aria-label="More for this week">
        {tabs.map((tab, index) => {
          const active = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              className={`weekTabButton weekTab-${tab.id}${active ? " isActive" : ""}${tab.featured ? " isFeatured" : ""}`}
              aria-expanded={active}
              aria-controls={`week-panel-${tab.id}`}
              style={{ order: index * 2 + 1 }}
              onClick={(event) => choose(tab.id, event.currentTarget)}
            >
              <span className="weekTabIcon"><Icon name={tab.icon} size={30} /></span>
              <span className="weekTabLabel">{tab.label}</span>
              {tab.badge ? (
                <span className="weekTabBadge" aria-label={`${tab.badge} ${tab.badge === 1 ? "activity" : "activities"}`}>
                  {tab.badge}
                </span>
              ) : null}
              <span className="weekTabArrow" aria-hidden="true">{active ? "▾" : "→"}</span>
            </button>
          );
        })}
      </nav>

      {/* On phones these slot in under their buttons (see the CSS "order"). */}
      <div className="weekTabPanels">
        <div className="weekTabPinned" style={{ order: 0 }}>{pinned}</div>
        {tabs.map((tab, index) => (
          <div
            key={tab.id}
            id={`week-panel-${tab.id}`}
            className={`weekTabPanel weekTab-${tab.id}`}
            style={{ order: index * 2 + 2 }}
            hidden={tab.id !== activeId}
          >
            {tab.content}
          </div>
        ))}
      </div>
    </section>
  );
}
