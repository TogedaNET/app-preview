import { Icon } from "~/components/ui/Icon";
import { tagClasses } from "~/components/ui/Tag";
import type { CardTag } from "../logic/tags";

/** The chips under a feed card (iOS PostTags, ClubCellTags): they wrap rather than scroll sideways. */
export function CardTags({ tags }: { tags: readonly CardTag[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5 px-3 pb-3">
      {tags.map((tag) => (
        <li key={`${tag.icon}-${tag.label}`} className={tagClasses()}>
          <Icon name={tag.icon} className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
          {tag.label}
        </li>
      ))}
    </ul>
  );
}
