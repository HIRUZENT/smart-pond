"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import {
  assignPondAction,
  removePondAssignmentAction,
  type PondAdminState,
} from "@/app/(protected)/ponds/actions";

type ManagerOption = {
  id: string;
  name: string;
  loginId: string;
};

type PondMemberOption = ManagerOption & {
  isActive: boolean;
};

type Props = {
  pondId: string;
  availableManagers: ManagerOption[];
  activeManagerCount: number;
  members: PondMemberOption[];
};

const initialState: PondAdminState = {
  error: null,
  success: null,
};

function AssignButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="h-10 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {pending ? "Menyimpan..." : "Tugaskan Pengelola"}
    </button>
  );
}

export function PondMembersManager({
  pondId,
  availableManagers,
  activeManagerCount,
  members,
}: Props) {
  const [state, assignAction] = useActionState(
    assignPondAction,
    initialState
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h2 className="font-bold text-slate-900">Pengelola Kolam</h2>
          <p className="mt-1 text-sm text-slate-500">
            Tugaskan akun Pengelola aktif agar dapat dipilih pada pencatatan
            aktivitas kolam ini.
          </p>
        </div>
        <Link
          href="/users"
          className="text-sm font-semibold text-blue-700 hover:underline"
        >
          Manajemen akun
        </Link>
      </div>

      {state.error && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {state.error}
        </p>
      )}
      {state.success && (
        <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">
          {state.success}
        </p>
      )}

      {availableManagers.length > 0 ? (
        <form action={assignAction} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input type="hidden" name="pondId" value={pondId} />
          <select
            name="userId"
            required
            defaultValue=""
            className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            <option value="" disabled>
              Pilih akun Pengelola
            </option>
            {availableManagers.map((manager) => (
              <option key={manager.id} value={manager.id}>
                {manager.name} · {manager.loginId}
              </option>
            ))}
          </select>
          <AssignButton />
        </form>
      ) : (
        <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          {activeManagerCount === 0
            ? "Belum ada akun Pengelola aktif. Aktifkan atau buat akun melalui Manajemen akun."
            : "Semua akun Pengelola aktif sudah ditugaskan ke kolam ini."}
        </p>
      )}

      {members.length === 0 ? (
        <p className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-500">
          Belum ada Pengelola yang ditugaskan ke kolam ini.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
          {members.map((member) => (
            <li
              key={member.id}
              className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
            >
              <div>
                <p className="text-sm font-semibold text-slate-800">
                  {member.name}
                  {!member.isActive && (
                    <span className="ml-2 font-normal text-amber-700">
                      Akun nonaktif
                    </span>
                  )}
                </p>
                <p className="text-xs text-slate-500">{member.loginId}</p>
              </div>
              <form
                action={removePondAssignmentAction}
                onSubmit={(event) => {
                  if (!window.confirm(`Hapus penugasan ${member.name} dari kolam ini?`)) {
                    event.preventDefault();
                  }
                }}
              >
                <input type="hidden" name="pondId" value={pondId} />
                <input type="hidden" name="userId" value={member.id} />
                <button
                  type="submit"
                  className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                >
                  Hapus penugasan
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
