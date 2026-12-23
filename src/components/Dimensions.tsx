import { useId, useState } from "react";
import "../styles/dimensions.css";

function Dimension({ value, label }: { value: number; label: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);

  return (
    <span
      className="dimension-tip"
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") setOpen(false);
      }}
    >
      <button
        type="button"
        aria-describedby={id}
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          e.currentTarget.focus();
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
      >
        {value}
      </button>
      <span id={id} role="tooltip" hidden={!open}>
        {label}
      </span>
    </span>
  );
}

export default function Dimensions({
  rows,
  columns,
  rowLabel = "Input sequence length",
  columnLabel = "Embedding dimension",
}: {
  rows: number;
  columns: number;
  rowLabel?: string;
  columnLabel?: string;
}) {
  return (
    <span className="flow-shape">
      <Dimension value={rows} label={rowLabel} />
      ×
      <Dimension value={columns} label={columnLabel} />
    </span>
  );
}
