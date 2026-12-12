import type { ReactNode } from "react";
import { SheetBar } from "@/components/sheet";

export type MotionStudy = {
  id: string;
  label: string;
  title: string;
  description: string;
  preview: ReactNode;
};

export function MotionGallery({
  id,
  label,
  studies,
  action,
}: {
  id: string;
  label: string;
  studies: MotionStudy[];
  action?: ReactNode;
}) {
  const heading = `${id}-heading`;
  return (
    <section aria-labelledby={heading} className="scroll-mt-6" id={id}>
      <SheetBar
        action={action}
        id={heading}
        label={label}
        meta={`${studies.length} studies · Respects reduced motion`}
      />
      {studies.map((study) => (
        <article
          aria-labelledby={`${study.id}-title`}
          className="sheet-row sheet-cols scroll-mt-6"
          id={study.id}
          key={study.id}
        >
          <div className="sheet-cell flex flex-col items-start justify-center gap-3">
            <p className="mono-label">{study.label}</p>
            <h3
              className="mt-3 text-2xl leading-tight"
              id={`${study.id}-title`}
            >
              {study.title}
            </h3>
            <p className="max-w-[44ch] text-pretty text-muted-foreground">
              {study.description}
            </p>
          </div>
          <div className="flex min-w-0 flex-col justify-end">
            {study.preview}
          </div>
        </article>
      ))}
    </section>
  );
}
