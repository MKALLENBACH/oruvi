"use client";
import { Sun, Moon, Monitor } from "lucide-react";
import { useEffect, useState } from "react";
export function Theme() {
  const [mode, setMode] = useState("auto");
  useEffect(() => {
    try {
      setMode(localStorage.getItem("oruvi-theme") || "auto");
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = mode;
  }, [mode]);
  return (
    <div role="group" aria-label="Tema" className="theme">
      {(
        [
          ["light", "Claro", Sun],
          ["dark", "Escuro", Moon],
          ["auto", "Automático", Monitor],
        ] as const
      ).map(([value, title, Icon]) => (
        <button
          key={value}
          type="button"
          title={title}
          aria-label={title}
          aria-pressed={mode === value}
          onClick={() => {
            setMode(value);
            try {
              localStorage.setItem("oruvi-theme", value);
            } catch {}
          }}
        >
          <Icon />
        </button>
      ))}
    </div>
  );
}
