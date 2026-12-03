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
    fromHash();
    window.addEventListener("hashchange", fromHash);
    window.addEventListener("popstate", fromHash);
    return () => {
      window.removeEventListener("hashchange", fromHash);
      window.removeEventListener("popstate", fromHash);
    };
  }, [tabs]);

  function choose(id: string) {
    const next = activeId === id ? null : id;
    setActiveId(next);
    const url = `${window.location.pathname}${window.location.search}${next ? `#${next}` : ""}`;
    window.history.replaceState(null, "", url);
    if (!next) return;

    // The section opens below "This week": scroll to it if it's off screen.
    requestAnimationFrame(() => {
      const target = document.getElementById(`week-panel-${next}`);
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const navHeight = parseFloat(getComputedStyle(target).scrollMarginTop || "0");
      if (rect.top > window.innerHeight * 0.7 || rect.top < navHeight) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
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
