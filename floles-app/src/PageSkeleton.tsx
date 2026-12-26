import { ImageSkeleton } from "./SkeletonImage";

export function GallerySkeleton() {
  return (
    <div className="gallery gallery-skeleton" role="status" aria-label="Bilder werden geladen">
      <span className="skeleton-image"><ImageSkeleton /></span>
    </div>
  );
}

function TextSkeleton() {
  return (
    <div className="skeleton-copy" aria-hidden="true">
      <ImageSkeleton />
      <ImageSkeleton />
      <ImageSkeleton />
      <ImageSkeleton />
      <ImageSkeleton />
    </div>
  );
}

export function PageSkeleton({ route }: { route: string }) {
  const [section, id] = route.split("/").filter(Boolean);
  if (section === "journal" && id) {
    return (
      <div className="entry-skeleton" role="status" aria-label="Eintrag wird geladen">
        <div className="detail-top"><ImageSkeleton /></div>
        <div className="entry-detail">
          <GallerySkeleton />
          <TextSkeleton />
        </div>
      </div>
    );
  }
  if (section === "journal")
    return <div role="status" aria-label="Journal wird geladen"><JournalSkeleton /></div>;
  if (section === "rezepte" && !id) {
    return (
      <div className="recipe-grid recipe-skeleton" role="status" aria-label="Rezepte werden geladen">
        {Array.from({ length: 8 }, (_, index) => (
          <div className="recipe-card" key={index}>
            <div className="food-art"><ImageSkeleton /></div>
            <div className="recipe-copy"><ImageSkeleton /><ImageSkeleton /></div>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="settings-page" role="status" aria-label="Seite wird geladen">
      <TextSkeleton />
      <div className="settings-card"><TextSkeleton /></div>
    </div>
  );
}

function JournalSkeleton() {
  return (
    <div className="journal-skeleton">
      <div className="entry-grid" aria-hidden="true">
        {Array.from({ length: 10 }, (_, index) => (
          <div className="entry-card" key={index}>
            <span className="entry-thumbnail"><ImageSkeleton /></span>
            <div className="entry-card-copy">
              <ImageSkeleton />
              <ImageSkeleton />
              <ImageSkeleton />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
