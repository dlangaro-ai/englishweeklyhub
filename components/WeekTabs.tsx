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

  function choose(id: string, button: HTMLButtonElement) {
    setActiveId(id);
    window.history.replaceState(null, "", `#${id}`);
    // On phones each section opens right under its own button. Opening one
    // closes the one above, which can shift the page, so bring the tapped
    // button (with its section under it) back to the top of the screen.
    if (window.matchMedia("(max-width: 900px)").matches) {
      requestAnimationFrame(() => {
        const top = button.getBoundingClientRect().top;
        const navHeight = parseFloat(getComputedStyle(button).scrollMarginTop || "0");
        if (top < navHeight || top > window.innerHeight * 0.4) {
          button.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    }
  }

  return (
    <section className="weekTabs">
      <nav className="weekTabButtons" aria-label="Sections of this week">
        {tabs.map((tab, index) => {
          const active = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              className={`weekTabButton weekTab-${tab.id}${active ? " isActive" : ""}`}
              aria-expanded={active}
              aria-controls={`week-panel-${tab.id}`}
              style={{ order: index * 2 }}
              onClick={(event) => choose(tab.id, event.currentTarget)}
            >
              <span className="weekTabIcon"><Icon name={tab.icon} size={30} /></span>
              <span className="weekTabLabel">{tab.label}</span>
              <span className="weekTabArrow" aria-hidden="true">{active ? "▾" : "→"}</span>
            </button>
          );
        })}
      </nav>

      <div className="weekTabPanels">
        {/* On phones these slot in under their buttons (see the CSS "order"). */}
        {tabs.map((tab, index) => (
          <div
            key={tab.id}
            id={`week-panel-${tab.id}`}
            className={`weekTabPanel weekTab-${tab.id}`}
            style={{ order: index * 2 + 1 }}
            hidden={tab.id !== activeId}
          >
            {tab.content}
          </div>
        ))}
      </div>
    </section>
  );
}
