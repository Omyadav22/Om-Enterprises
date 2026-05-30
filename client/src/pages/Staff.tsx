import { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, X, UserCog, ChevronLeft, ChevronRight, Trash2, Pencil, Check } from 'lucide-react';
import {
  getStaff,
  addStaff,
  deleteStaff,
  getStaffMonthlyRecords,
  saveStaffDayEntry,
  type Staff,
  type StaffMonthlyRecord,
  type StaffAttendanceStatus,
} from '../lib/db';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

type CellDraft = {
  attendance: StaffAttendanceStatus | null;
  amount: string;
};

function formatYearMonth(year: number, monthIndex: number) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

function daysInMonth(year: number, monthIndex: number) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

const cellKey = (staffId: string, day: number) => `${staffId}_${day}`;

export default function StaffPage() {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [monthIndex, setMonthIndex] = useState(today.getMonth());
  const yearMonth = formatYearMonth(year, monthIndex);
  const totalDays = daysInMonth(year, monthIndex);
  const todayDay =
    today.getFullYear() === year && today.getMonth() === monthIndex
      ? today.getDate()
      : null;

  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [monthlyRecords, setMonthlyRecords] = useState<StaffMonthlyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingCell, setSavingCell] = useState<string | null>(null);

  const [editingCells, setEditingCells] = useState<Set<string>>(() => new Set());
  const [drafts, setDrafts] = useState<Record<string, CellDraft>>({});

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({ name: '', phone: '', role: '' });

  const recordByStaffId = useMemo(() => {
    const map: Record<string, StaffMonthlyRecord> = {};
    monthlyRecords.forEach(r => { map[r.staffId] = r; });
    return map;
  }, [monthlyRecords]);

  const dayColumns = useMemo(
    () => Array.from({ length: totalDays }, (_, i) => i + 1),
    [totalDays]
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [staff, records] = await Promise.all([
        getStaff(),
        getStaffMonthlyRecords(yearMonth),
      ]);
      setStaffList(staff);
      setMonthlyRecords(records);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [yearMonth]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    setEditingCells(new Set());
    setDrafts({});
  }, [yearMonth]);

  const shiftMonth = (delta: number) => {
    const d = new Date(year, monthIndex + delta, 1);
    setYear(d.getFullYear());
    setMonthIndex(d.getMonth());
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;
    try {
      await addStaff(formData);
      setIsModalOpen(false);
      setFormData({ name: '', phone: '', role: '' });
      await load();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteStaff = async (id: string, name: string) => {
    if (!confirm(`Remove ${name} and all their attendance records?`)) return;
    try {
      await deleteStaff(id);
      await load();
    } catch (err) {
      console.error(err);
    }
  };

  const getSavedAttendance = (staffId: string, day: number): StaffAttendanceStatus | null => {
    const rec = recordByStaffId[staffId];
    return rec?.attendance?.[String(day)] || null;
  };

  const getSavedAmount = (staffId: string, day: number): number => {
    const rec = recordByStaffId[staffId];
    return rec?.amounts?.[String(day)] ?? 0;
  };

  const isDaySaved = (staffId: string, day: number) => {
    const att = getSavedAttendance(staffId, day);
    const amt = getSavedAmount(staffId, day);
    return att !== null || amt > 0;
  };

  const isDayLocked = (staffId: string, day: number) =>
    isDaySaved(staffId, day) && !editingCells.has(cellKey(staffId, day));

  const getCellDraft = (staffId: string, day: number): CellDraft => {
    const key = cellKey(staffId, day);
    if (drafts[key]) return drafts[key];
    const att = getSavedAttendance(staffId, day);
    const amt = getSavedAmount(staffId, day);
    return {
      attendance: att,
      amount: amt > 0 ? String(amt) : '',
    };
  };

  const updateDraft = (staffId: string, day: number, patch: Partial<CellDraft>) => {
    const key = cellKey(staffId, day);
    setDrafts(prev => {
      const base: CellDraft = prev[key] ?? {
        attendance: getSavedAttendance(staffId, day),
        amount: (() => {
          const a = getSavedAmount(staffId, day);
          return a > 0 ? String(a) : '';
        })(),
      };
      return { ...prev, [key]: { ...base, ...patch } };
    });
  };

  const setDraftAttendance = (staffId: string, day: number, status: StaffAttendanceStatus) => {
    const current = getCellDraft(staffId, day);
    updateDraft(staffId, day, {
      attendance: current.attendance === status ? null : status,
    });
  };

  const startEdit = (staffId: string, day: number) => {
    const key = cellKey(staffId, day);
    setEditingCells(prev => new Set(prev).add(key));
    setDrafts(prev => ({
      ...prev,
      [key]: {
        attendance: getSavedAttendance(staffId, day),
        amount: (() => {
          const a = getSavedAmount(staffId, day);
          return a > 0 ? String(a) : '';
        })(),
      },
    }));
  };

  const cancelEdit = (staffId: string, day: number) => {
    const key = cellKey(staffId, day);
    setEditingCells(prev => {
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
    setDrafts(prev => {
      const { [key]: _, ...rest } = prev;
      return rest;
    });
  };

  const handleSaveDay = async (staffId: string, day: number) => {
    const key = cellKey(staffId, day);
    const draft = getCellDraft(staffId, day);

    if (!draft.attendance) {
      alert('Please mark Present (P) or Absent (A) before saving.');
      return;
    }

    const amount =
      draft.amount.trim() === '' ? null : Number(draft.amount);
    if (amount !== null && (Number.isNaN(amount) || amount < 0)) {
      alert('Please enter a valid amount.');
      return;
    }

    setSavingCell(key);
    try {
      await saveStaffDayEntry(staffId, yearMonth, day, draft.attendance, amount);
      setEditingCells(prev => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
      setDrafts(prev => {
        const { [key]: _, ...rest } = prev;
        return rest;
      });
      await load();
    } catch (err) {
      console.error(err);
      alert('Failed to save. Please try again.');
    } finally {
      setSavingCell(null);
    }
  };

  const monthTotals = (staffId: string) => {
    const rec = recordByStaffId[staffId];
    let present = 0;
    let absent = 0;
    let totalAmount = 0;
    dayColumns.forEach(day => {
      const att = rec?.attendance?.[String(day)];
      if (att === 'present') present += 1;
      if (att === 'absent') absent += 1;
      totalAmount += rec?.amounts?.[String(day)] || 0;
    });
    return { present, absent, totalAmount };
  };

  if (loading && staffList.length === 0) {
    return (
      <div className="p-8 flex justify-center">
        <div className="animate-spin h-8 w-8 border-4 border-emerald-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap justify-between items-start gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <UserCog className="text-emerald-500" /> Staff
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Mark P/A and amount, then Save. Use Edit to change a saved day.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg flex items-center shadow-sm transition-colors"
        >
          <Plus size={20} className="mr-2" /> Add Staff
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm">
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          className="p-2 rounded-lg border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700"
          aria-label="Previous month"
        >
          <ChevronLeft size={20} />
        </button>
        <div className="text-lg font-bold text-slate-800 dark:text-slate-100 min-w-[180px] text-center">
          {MONTH_NAMES[monthIndex]} {year}
        </div>
        <button
          type="button"
          onClick={() => shiftMonth(1)}
          className="p-2 rounded-lg border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700"
          aria-label="Next month"
        >
          <ChevronRight size={20} />
        </button>
        <button
          type="button"
          onClick={() => {
            setYear(today.getFullYear());
            setMonthIndex(today.getMonth());
          }}
          className="ml-auto text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
        >
          Go to current month
        </button>
      </div>

      <div className="flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="w-6 h-6 rounded bg-emerald-500 text-white font-bold flex items-center justify-center text-[10px]">P</span>
          Present
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-6 h-6 rounded bg-red-500 text-white font-bold flex items-center justify-center text-[10px]">A</span>
          Absent
        </span>
        <span className="flex items-center gap-1.5">
          <Check size={12} className="text-emerald-600" /> Save — locks the day
        </span>
        <span className="flex items-center gap-1.5">
          <Pencil size={12} className="text-blue-600" /> Edit — change a saved day
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-amber-400 ring-2 ring-amber-400/50" />
          Today
        </span>
      </div>

      {staffList.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-12 text-center text-slate-500">
          No staff added yet. Click &quot;Add Staff&quot; to start tracking attendance.
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse min-w-[900px]">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-900/80">
                  <th className="sticky left-0 z-20 bg-slate-100 dark:bg-slate-900 min-w-[140px] px-3 py-2 text-left font-semibold text-slate-700 dark:text-slate-200 border-b border-r border-slate-200 dark:border-slate-700">
                    Staff
                  </th>
                  {dayColumns.map(day => (
                    <th
                      key={day}
                      className={`px-1 py-2 text-center font-semibold border-b border-slate-200 dark:border-slate-700 min-w-[72px] ${
                        day === todayDay
                          ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {day}
                    </th>
                  ))}
                  <th className="sticky right-0 z-20 bg-slate-100 dark:bg-slate-900 px-3 py-2 text-center font-semibold text-slate-700 dark:text-slate-200 border-b border-l border-slate-200 dark:border-slate-700 min-w-[100px]">
                    Month total
                  </th>
                </tr>
              </thead>
              <tbody>
                {staffList.map(member => {
                  const totals = monthTotals(member.id);
                  return (
                    <tr key={member.id} className="border-b border-slate-100 dark:border-slate-700/80 hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                      <td className="sticky left-0 z-10 bg-white dark:bg-slate-800 px-3 py-2 border-r border-slate-200 dark:border-slate-700">
                        <div className="font-semibold text-slate-800 dark:text-slate-100 text-sm truncate max-w-[130px]">
                          {member.name}
                        </div>
                        {member.role && (
                          <div className="text-[10px] text-slate-500 truncate">{member.role}</div>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteStaff(member.id, member.name)}
                          className="mt-1 text-[10px] text-red-500 hover:text-red-700 flex items-center gap-0.5"
                        >
                          <Trash2 size={10} /> Remove
                        </button>
                      </td>
                      {dayColumns.map(day => {
                        const key = cellKey(member.id, day);
                        const locked = isDayLocked(member.id, day);
                        const draft = getCellDraft(member.id, day);
                        const savedAtt = getSavedAttendance(member.id, day);
                        const savedAmt = getSavedAmount(member.id, day);
                        const isToday = day === todayDay;
                        const busy = savingCell === key;
                        const showCancel = isDaySaved(member.id, day);

                        return (
                          <td
                            key={day}
                            className={`px-0.5 py-1 align-top ${
                              isToday ? 'bg-amber-50/80 dark:bg-amber-900/20 ring-1 ring-inset ring-amber-300/50' : ''
                            }`}
                          >
                            {locked ? (
                              <div className={`flex flex-col items-center gap-1 py-0.5 ${busy ? 'opacity-50' : ''}`}>
                                <span
                                  className={`w-7 h-7 rounded text-[11px] font-bold flex items-center justify-center ${
                                    savedAtt === 'present'
                                      ? 'bg-emerald-500 text-white'
                                      : savedAtt === 'absent'
                                        ? 'bg-red-500 text-white'
                                        : 'bg-slate-200 dark:bg-slate-600 text-slate-500'
                                  }`}
                                >
                                  {savedAtt === 'present' ? 'P' : savedAtt === 'absent' ? 'A' : '—'}
                                </span>
                                {savedAmt > 0 && (
                                  <span className="text-[10px] font-semibold text-slate-700 dark:text-slate-200">
                                    ₹{savedAmt.toLocaleString()}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => startEdit(member.id, day)}
                                  disabled={busy}
                                  className="flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800"
                                >
                                  <Pencil size={9} /> Edit
                                </button>
                              </div>
                            ) : (
                              <div className={`flex flex-col gap-0.5 items-center py-0.5 ${busy ? 'opacity-50 pointer-events-none' : ''}`}>
                                <div className="flex gap-0.5">
                                  <button
                                    type="button"
                                    title="Present"
                                    onClick={() => setDraftAttendance(member.id, day, 'present')}
                                    className={`w-6 h-6 rounded text-[10px] font-bold transition-colors ${
                                      draft.attendance === 'present'
                                        ? 'bg-emerald-500 text-white'
                                        : 'bg-slate-100 dark:bg-slate-700 text-slate-500 hover:bg-emerald-100'
                                    }`}
                                  >
                                    P
                                  </button>
                                  <button
                                    type="button"
                                    title="Absent"
                                    onClick={() => setDraftAttendance(member.id, day, 'absent')}
                                    className={`w-6 h-6 rounded text-[10px] font-bold transition-colors ${
                                      draft.attendance === 'absent'
                                        ? 'bg-red-500 text-white'
                                        : 'bg-slate-100 dark:bg-slate-700 text-slate-500 hover:bg-red-100'
                                    }`}
                                  >
                                    A
                                  </button>
                                </div>
                                <input
                                  type="number"
                                  min={0}
                                  placeholder="₹"
                                  value={draft.amount}
                                  onChange={e => updateDraft(member.id, day, { amount: e.target.value })}
                                  className="w-12 h-6 text-center text-[10px] border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-700 dark:text-white outline-none focus:ring-1 focus:ring-emerald-500"
                                />
                                <div className="flex gap-0.5 flex-wrap justify-center">
                                  <button
                                    type="button"
                                    onClick={() => handleSaveDay(member.id, day)}
                                    disabled={busy}
                                    className="flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
                                  >
                                    <Check size={9} /> Save
                                  </button>
                                  {showCancel && (
                                    <button
                                      type="button"
                                      onClick={() => cancelEdit(member.id, day)}
                                      disabled={busy}
                                      className="px-1.5 py-0.5 rounded text-[9px] font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-600"
                                    >
                                      Cancel
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </td>
                        );
                      })}
                      <td className="sticky right-0 z-10 bg-white dark:bg-slate-800 px-2 py-2 text-center border-l border-slate-200 dark:border-slate-700">
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                          P: {totals.present}
                        </div>
                        <div className="text-[10px] text-red-500 font-semibold">A: {totals.absent}</div>
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                          ₹{totals.totalAmount.toLocaleString()}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">Add Staff</h2>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={22} />
              </button>
            </div>
            <form onSubmit={handleAddStaff} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Name *</label>
                <input
                  required
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg dark:bg-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Phone</label>
                <input
                  value={formData.phone}
                  onChange={e => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg dark:bg-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Role</label>
                <input
                  value={formData.role}
                  onChange={e => setFormData({ ...formData, role: e.target.value })}
                  placeholder="e.g. Sales, Helper"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg dark:bg-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 rounded-xl transition-colors"
              >
                Save Staff
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
