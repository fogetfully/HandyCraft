import type { PostType } from "../api/types";
import "./PostTypeFilter.css";

type PostTypeFilterProps = {
  value: PostType | "";
  onChange: (value: PostType | "") => void;
};

const options: Array<{ value: PostType | ""; label: string }> = [
  { value: "", label: "Все типы" },
  { value: "idea", label: "Идеи" },
  { value: "order", label: "Заказы" },
  { value: "product", label: "Товары" },
];

export default function PostTypeFilter({
  value,
  onChange,
}: PostTypeFilterProps) {
  return (
    <div className="post-type-filter" role="group" aria-label="Тип публикации">
      {options.map((option) => {
        const isSelected = value === option.value;

        return (
          <button
            key={option.value || "all"}
            className={`post-type-filter__button${isSelected ? " post-type-filter__button--selected" : ""}`}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
