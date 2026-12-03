"use client";

import { ReactNode, useEffect, useState } from "react";
import Icon, { IconName } from "./Icon";

export type WeekTab = {
  id: string;
  label: string;
  icon: IconName;
  content: ReactNode;
};

// Week page: "What's happening this week" (pinned) is always open. The other
// sections (Books, Homework, Extra Credit, Resources) are buttons in a sidebar;
// tapping one opens its content under "This week" and tapping it again
// closes it. On phones the buttons become a narrow icon column beside it.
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
    // Arriving with a section in the link (e.g. /week/3#homework from the
    // homepage): open it and scroll to it once the page has settled.
    const initial = window.location.hash.slice(1);
    if (tabs.some((tab) => tab.id === initial)) {
      setActiveId(initial);
      window.setTimeout(() => {
        document.getElementById(`week-panel-${initial}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 150);
    }
    window.addEventListener("hashchange", fromHash);
    window.addEventListener("popstate", fromHash);
    return () => {
      window.removeEventListener("hashchange", fromHash);
      window.removeEventListener("popstate", fromHash);
    };
  }, [tabs]);

  // Links to a section of this same week (e.g. a "Homework" button under the
  // weekly message pointing at /week/3#homework) would otherwise look for a
  // hidden section and jump to the top of the page. Catch them first, open
  // that section and scroll to it. (Runs before Next.js's own link handling,
  // which skips clicks that are already cancelled.)
  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || (link.target && link.target !== "_self")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname !== window.location.pathname) return;
      const id = url.hash.slice(1);
      if (!tabs.some((tab) => tab.id === id)) return;
      event.preventDefault();
      open(id, true);
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [tabs]);

  function open(id: string | null, alwaysScroll = false) {
    setActiveId(id);
    const url = `${window.location.pathname}${window.location.search}${id ? `#${id}` : ""}`;
    window.history.replaceState(window.history.state, "", url);
    if (!id) return;

    // The section opens below "This week": scroll to it if it's off screen
    // (or always, when it was opened from a link).
    requestAnimationFrame(() => {
      const target = document.getElementById(`week-panel-${id}`);
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const navHeight = parseFloat(getComputedStyle(target).scrollMarginTop || "0");
      if (alwaysScroll || rect.top > window.innerHeight * 0.7 || rect.top < navHeight) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }

  function choose(id: string) {
    open(activeId === id ? null : id);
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
              className={`weekTabButton weekTab-${tab.id}${active ? " isActive" : ""}`}
              aria-expanded={active}
              aria-controls={`week-panel-${tab.id}`}
              style={{ order: index * 2 + 1 }}
              onClick={() => choose(tab.id)}
            >
              <span className="weekTabIcon"><Icon name={tab.icon} size={30} /></span>
              <span className="weekTabLabel">{tab.label}</span>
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
