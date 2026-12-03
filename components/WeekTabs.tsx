"use client";

import { ReactNode, useEffect, useState } from "react";
import Icon, { IconName } from "./Icon";

export type WeekTab = {
  id: string;
  label: string;
  icon: IconName;
  content: ReactNode;
};

// Week page: the sections (This week, Books, Homework, Extra Credit,
// Resources) as a column of buttons beside one open section. Only the chosen
// section's content shows; the others stay as buttons. All sections stay
// rendered (just hidden), so a teacher's half-finished edit isn't lost when
// switching. The open section is kept in the URL (#homework) so links and
// the back button work.
export default function WeekTabs({ tabs }: { tabs: WeekTab[] }) {
  const [activeId, setActiveId] = useState(tabs[0]?.id);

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
    setActiveId(id);
    window.history.replaceState(null, "", `#${id}`);
    // On phones the buttons sit above the content: bring the content into view.
    if (window.matchMedia("(max-width: 900px)").matches) {
      document.getElementById(`week-panel-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <section className="weekTabs">
      <nav className="weekTabButtons" aria-label="Sections of this week">
        {tabs.map((tab) => {
          const active = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              className={`weekTabButton weekTab-${tab.id}${active ? " isActive" : ""}`}
              aria-pressed={active}
              aria-controls={`week-panel-${tab.id}`}
              onClick={() => choose(tab.id)}
            >
              <span className="weekTabIcon"><Icon name={tab.icon} size={30} /></span>
              <span className="weekTabLabel">{tab.label}</span>
              <span className="weekTabArrow" aria-hidden="true">→</span>
            </button>
          );
        })}
      </nav>

      <div className="weekTabPanels">
        {tabs.map((tab) => (
          <div
            key={tab.id}
            id={`week-panel-${tab.id}`}
            className="weekTabPanel"
            hidden={tab.id !== activeId}
          >
            {tab.content}
          </div>
        ))}
      </div>
    </section>
  );
}
