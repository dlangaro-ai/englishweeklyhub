import Link from "next/link";
import { LibraryLink, Week } from "@/lib/courseData";
import EditableSection from "./EditableSection";
import SummaryCard from "./SummaryCard";
import BonusCard from "./BonusCard";
import PublishToggle from "./PublishToggle";
import InlineTextField from "./InlineTextField";
import BookExtraImage from "./BookExtraImage";
import LibraryCard from "./LibraryCard";
import WeekTabs from "./WeekTabs";

export default function WeekView({
  week,
  isEditor,
  libraryItems = []
}: {
  week: Week;
  isEditor: boolean;
  libraryItems?: LibraryLink[];
}) {
  return (
    <main className="shell weekPageShell">
      <Link href="/weeks" className="backLink">← All weeks</Link>

      <header className="weekHero simpleWeekHero weekPageHero">
        <div>
          <p className="eyebrow">WEEK {week.number}</p>
          <InlineTextField weekNumber={week.number} field="title" value={week.title} isEditor={isEditor} tag="h1" />
          <InlineTextField
            weekNumber={week.number}
            field="unit"
            value={week.unit}
            isEditor={isEditor}
            tag="p"
            className="unitLabel"
          />
          <PublishToggle weekNumber={week.number} published={week.published} isEditor={isEditor} />
        </div>
      </header>

      {/* The sections as buttons; only the chosen one's content shows. */}
      <WeekTabs
        tabs={[
          {
            id: "summary",
            label: "This week",
            icon: "sparkle",
            content: (
              <SummaryCard
                weekNumber={week.number}
                summary={week.summary}
                image={week.summaryImage}
                imageWidth={week.summaryImageWidth}
                imageAlign={week.summaryImageAlign}
                summaryButtons={week.summaryButtons}
                isEditor={isEditor}
              />
            )
          },
          {
            id: "books",
            label: "Books & Pages",
            icon: "books",
            content: (
              <EditableSection
                weekNumber={week.number}
                icon="books"
                label="BOOKS USED"
                heading="Books & Pages"
                field="books"
                anchorId="books"
                imageField="bookImage"
                imageWidthField="bookImageWidth"
                isList={false}
                richText={true}
                maxWords={150}
                value={week.books}
                image={week.bookImage}
                imageWidth={week.bookImageWidth}
                emptyText="No book information added yet."
                isEditor={isEditor}
                cardClassName="infoCardBooks"
                extra={
                  <BookExtraImage
                    weekNumber={week.number}
                    image={week.bookImage2}
                    imageWidth={week.bookImage2Width}
                    isEditor={isEditor}
                  />
                }
              />
            )
          },
          {
            id: "homework",
            label: "Homework",
            icon: "house",
            content: (
              <EditableSection
                weekNumber={week.number}
                icon="house"
                label="HOMEWORK"
                heading="Homework Pages"
                field="homework"
                anchorId="homework"
                imageField="homeworkImage"
                imageWidthField="homeworkImageWidth"
                isList={false}
                richText={true}
                maxWords={150}
                value={week.homework}
                image={week.homeworkImage}
                imageWidth={week.homeworkImageWidth}
                emptyText="No homework this week — enjoy the break!"
                isEditor={isEditor}
                cardClassName="infoCardHomework"
              />
            )
          },
          {
            id: "bonus",
            label: "Extra Credit",
            icon: "gift",
            content: (
              <BonusCard
                weekNumber={week.number}
                text={week.bonusText}
                image={week.bonusImage}
                imageWidth={week.bonusImageWidth}
                activityCount={week.extraActivities.length}
                isEditor={isEditor}
              />
            )
          },
          {
            id: "library",
            label: "Resources & Library",
            icon: "book",
            content: (
              <LibraryCard
                weekNumber={week.number}
                text={week.libraryText}
                image={week.libraryImage}
                imageWidth={week.libraryImageWidth}
                links={week.libraryLinks ?? []}
                resourceIds={week.resourceIds ?? []}
                libraryItems={libraryItems}
                isEditor={isEditor}
              />
            )
          }
        ]}
      />

      <Link href="/" className="homepageButton">
        🏠 Homepage
      </Link>
    </main>
  );
}
