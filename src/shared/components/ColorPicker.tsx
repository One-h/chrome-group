import { Check } from "lucide-react";
import { useId } from "react";
import { GROUP_COLORS } from "../constants";
import { colorLabel, translate } from "../i18n";
import type { GroupColor, Locale } from "../types";

export function ColorPicker({
  locale,
  value,
  onChange,
}: {
  locale: Locale;
  value: GroupColor;
  onChange: (color: GroupColor) => void;
}) {
  const name = useId();
  return (
    <div
      className="swatches"
      role="radiogroup"
      aria-label={translate(locale, "groupColor")}
    >
      {GROUP_COLORS.map((color) => (
        <label key={color} data-color={color} title={colorLabel(locale, color)}>
          <input
            type="radio"
            name={name}
            checked={value === color}
            aria-label={colorLabel(locale, color)}
            onChange={() => onChange(color)}
          />
          <span>{value === color && <Check size={15} strokeWidth={3} />}</span>
        </label>
      ))}
    </div>
  );
}
