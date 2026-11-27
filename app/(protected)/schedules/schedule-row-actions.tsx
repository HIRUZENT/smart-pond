"use client";

import { useState } from "react";
import {
  toggleScheduleAction,
  deleteScheduleAction,
} from "./actions";
import { Trash2 } from "lucide-react";

type Props = {
  id: string;
  isEnabled: boolean;
  pondIsActive: boolean;
  mode: "toggle" | "delete";
  title?: string;
};

export function ScheduleRowActions({
  id,
  isEnabled,
  pondIsActive,
  mode,
  title,
}: Props) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (mode === "toggle") {
    const nextEnabled = !isEnabled;
    const disabled = nextEnabled && !pondIsActive;
    const active = isEnabled && pondIsActive;

    return (
      <form action={toggleScheduleAction} className="flex justify-center">
        <input type="hidden" name="id" value={id} />
        <input
          type="hidden"
          name="enabled"
          value={String(nextEnabled)}
        />
        <button
          type="submit"
          disabled={disabled}
          aria-label={active ? "Nonaktifkan pengingat" : "Aktifkan pengingat"}
          title={
            !pondIsActive
              ? "Kolam nonaktif; pengingat tidak dapat diaktifkan"
              : active
                ? "Nonaktifkan pengingat"
                : "Aktifkan pengingat"
          }
          className={`relative inline-flex h-[17px] w-[34px] items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-300 focus:ring-offset-2 ${
            active ? "bg-[#42d968]" : "bg-[#a3a3a3]"
          } ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
        >
          <span
            className={`h-[13px] w-[13px] rounded-full bg-white shadow-sm transition-transform ${
              active ? "translate-x-[19px]" : "translate-x-[2px]"
            }`}
          />
        </button>
      </form>
    );
  }

  return (
    <>
      <button
        type="button"
        aria-label={`Hapus pengingat ${title ?? ""}`}
        title="Hapus pengingat"
        onClick={() => setConfirmDelete(true)}
        className="inline-flex h-7 w-7 items-center justify-center rounded text-[#596579] transition hover:bg-red-50 hover:text-red-600"
      >
        <Trash2 size={13} />
      </button>

      {confirmDelete && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setConfirmDelete(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby={`delete-title-${id}`}
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
          >
            <div className="flex items-center gap-2 text-red-600">
              <Trash2 size={18} />
              <h2
                id={`delete-title-${id}`}
                className="text-base font-bold text-slate-900"
              >
                Hapus pengingat?
              </h2>
            </div>

            <p className="mt-3 text-sm leading-6 text-slate-600">
              Pengingat <strong>{title}</strong> akan dihapus. Riwayat
              notifikasi yang sudah terbentuk tetap dipertahankan.
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="h-9 rounded-md border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>

              <form action={deleteScheduleAction}>
                <input type="hidden" name="id" value={id} />
                <button
                  type="submit"
                  className="h-9 rounded-md bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700"
                >
                  Ya, hapus
                </button>
              </form>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
