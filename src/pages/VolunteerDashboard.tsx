import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, MapPin, PackageCheck, Truck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { ApiError, apiRequest } from '../services/apiClient';
import type { TaskStatus, VolunteerAssignment } from '../types/wintercare';

const NEXT_STATUS: Partial<Record<TaskStatus, TaskStatus>> = {
  Accepted: 'Pickup scheduled',
  'Pickup scheduled': 'Picked up',
  'Picked up': 'In transit',
  'In transit': 'Delivered',
};

export function VolunteerDashboard() {
  const { user, token, demoLogin, updateProfile, refreshNotifications } = useAuth();
  const [assignments, setAssignments] = useState<VolunteerAssignment[]>([]);
  const [availability, setAvailability] = useState(user?.availability || 'Weekdays & Evenings');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadTasks = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ assignments: VolunteerAssignment[] }>(
        '/api/volunteers/tasks',
        { token }
      );
      setAssignments(res.assignments);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to fetch volunteer tasks.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      void loadTasks();
    }
  }, [token, loadTasks]);

  const handleAccept = async (id: string) => {
    setError('');
    setFeedback('');
    try {
      await apiRequest(`/api/volunteers/tasks/${id}/accept`, {
        method: 'POST',
        token,
      });
      setFeedback('Pickup task accepted! You can now update pickup and transit milestones.');
      await loadTasks();
      await refreshNotifications();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not accept task.');
    }
  };

  const handleUpdateStatus = async (id: string, taskStatus: TaskStatus) => {
    setError('');
    setFeedback('');
    try {
      await apiRequest(`/api/volunteers/tasks/${id}/status`, {
        method: 'PATCH',
        token,
        body: { taskStatus },
      });
      setFeedback(`Task status updated to "${taskStatus}".`);
      await loadTasks();
      await refreshNotifications();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update task status.');
    }
  };

  const handleSaveAvailability = async () => {
    if (!token) return;
    try {
      await updateProfile({ availability });
      setFeedback('Volunteer availability updated.');
    } catch {
      setError('Could not update availability.');
    }
  };

  const availableTasks = assignments.filter((a) => a.taskStatus === 'Assigned');
  const activeTasks = assignments.filter(
    (a) => a.taskStatus !== 'Assigned' && a.taskStatus !== 'Delivered'
  );
  const completedTasks = assignments.filter((a) => a.taskStatus === 'Delivered');

  return (
    <DashboardLayout
      title="Volunteer Courier Hub"
      subtitle="Accept nearby pickup routes and update real-time delivery milestones."
    >
      {!user || (user.role !== 'volunteer' && user.role !== 'admin') ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden grid md:grid-cols-12">
          <div className="md:col-span-5 min-h-[260px]">
            <img
              src="/src/assets/images/volunteer_winter_delivery_1797488902000.jpg"
              alt="Volunteer carrying warm blankets"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="md:col-span-7 p-8 flex flex-col justify-center">
            <h2 className="text-2xl font-bold text-[#0B1F44]">Be a Volunteer</h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Your time brings warmth to someone's winter. Help with local pickups, support verified
              shelters, and track every delivery handoff.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void demoLogin('volunteer')}
                className="px-5 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold cursor-pointer"
              >
                Activate Demo Volunteer
              </button>
              <Link
                to="/register?role=volunteer"
                className="px-5 py-2.5 rounded-xl border border-slate-200 text-[#0B1F44] text-xs font-semibold hover:bg-slate-50"
              >
                Register as Volunteer
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#EF4444]">
              {error}
            </div>
          )}
          {feedback && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-[#16A36A]">
              {feedback}
            </div>
          )}

          {/* Top Stats & Availability */}
          <div className="grid lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 grid grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
                <p className="text-xs text-slate-500">Available Pickups</p>
                <p className="text-2xl font-extrabold text-[#0B1F44] mt-1 tabular-nums">
                  {availableTasks.length}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
                <p className="text-xs text-slate-500">Active Deliveries</p>
                <p className="text-2xl font-extrabold text-[#3456D1] mt-1 tabular-nums">
                  {activeTasks.length}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
                <p className="text-xs text-slate-500">Completed</p>
                <p className="text-2xl font-extrabold text-[#16A36A] mt-1 tabular-nums">
                  {completedTasks.length}
                </p>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 flex items-center justify-between gap-3">
              <div className="flex-1">
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  My Availability
                </label>
                <select
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  <option value="Weekdays & Evenings">Weekdays & Evenings</option>
                  <option value="Weekends Full Day">Weekends Full Day</option>
                  <option value="Morning Pickups (8am-12pm)">Morning Pickups (8am-12pm)</option>
                  <option value="Flexible / Emergency">Flexible / Emergency</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => void handleSaveAvailability()}
                className="mt-4 px-4 py-2 rounded-xl bg-[#0B1F44] text-white text-xs font-semibold hover:bg-[#143269] cursor-pointer"
              >
                Update
              </button>
            </div>
          </div>

          {/* Available Tasks + Active Tasks */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6">
              <div className="flex items-center gap-2 mb-4">
                <Truck className="w-4 h-4 text-[#3456D1]" />
                <h2 className="text-base font-bold text-[#0B1F44]">Available Pickup Tasks</h2>
              </div>

              {loading ? (
                <p className="text-xs text-slate-500">Loading tasks...</p>
              ) : availableTasks.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No unassigned pickup tasks right now. Confirm an AI match to generate one.
                </p>
              ) : (
                <div className="space-y-3">
                  {availableTasks.map((task) => (
                    <div
                      key={task.assignmentId}
                      className="p-4 rounded-xl bg-[#F4F7FF] border border-slate-200/70 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-[#0B1F44]">
                          {task.quantity}x {task.itemName}
                        </h3>
                        <span className="text-[11px] font-semibold text-[#F59E0B]">
                          {task.taskStatus}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#3456D1] shrink-0" />
                        <span>
                          Pickup: {task.pickupLocation} → Deliver: {task.shelterName}
                        </span>
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleAccept(task.assignmentId)}
                        className="w-full py-2 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold cursor-pointer"
                      >
                        Accept Pickup Task
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-6">
              <div className="flex items-center gap-2 mb-4">
                <PackageCheck className="w-4 h-4 text-[#16A36A]" />
                <h2 className="text-base font-bold text-[#0B1F44]">Active & Completed Tasks</h2>
              </div>

              <div className="space-y-3">
                {[...activeTasks, ...completedTasks].map((task) => {
                  const nextStep = NEXT_STATUS[task.taskStatus];
                  return (
                    <div
                      key={task.assignmentId}
                      className="p-4 rounded-xl border border-slate-200/80 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#0B1F44]">
                          {task.quantity}x {task.itemName}
                        </h3>
                        <span
                          className={`text-[11px] font-semibold ${
                            task.taskStatus === 'Delivered'
                              ? 'text-[#16A36A]'
                              : 'text-[#3456D1]'
                          }`}
                        >
                          {task.taskStatus}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        {task.pickupLocation} → {task.shelterName}
                      </p>

                      <div className="pt-1 flex items-center justify-between gap-2">
                        {nextStep ? (
                          <button
                            type="button"
                            onClick={() => void handleUpdateStatus(task.assignmentId, nextStep)}
                            className="px-3.5 py-2 rounded-xl bg-[#3456D1] hover:bg-[#2947b8] text-white text-xs font-semibold cursor-pointer"
                          >
                            Mark as {nextStep} →
                          </button>
                        ) : (
                          <span className="text-xs font-semibold text-[#16A36A] flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Delivered to Shelter</span>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
