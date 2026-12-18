import { useTranslation } from "react-i18next";
import type { TwinField, TwinValues } from "@/lib/digital-twin/contracts";

/** Render only text. Preserve null, zero, empty list, empty string and original item order distinctly. */
export function TwinValue({ value }: { value: TwinValues[TwinField] }) {
  const { t } = useTranslation();
  if (value === null)
    return <span className="text-muted-foreground">{t("digitalTwinNative.notProvided")}</span>;
  if (Array.isArray(value))
    return value.length ? (
      <ul className="list-disc space-y-1 pl-5">
        {value.map((item, index) => (
          <li key={index} className="whitespace-pre-wrap [overflow-wrap:anywhere]">
            {item === "" ? t("digitalTwinNative.originalEmpty") : item}
          </li>
        ))}
      </ul>
    ) : (
      <span>{t("digitalTwinNative.emptyList")}</span>
    );
  return (
    <span className="whitespace-pre-wrap [overflow-wrap:anywhere]">
      {value === "" ? t("digitalTwinNative.originalEmpty") : String(value)}
    </span>
  );
}
