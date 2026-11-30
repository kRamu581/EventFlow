import React, { useState, useEffect, useCallback } from 'react';
import { EventResponse, CreateEventRequest, UpdateEventRequest } from '../types';
import { eventService, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  Calendar,
  Users,
  Plus,
  Edit2,
  Trash2,
  Loader2,
  AlertCircle,
  X,
  ExternalLink,
  Layers,
  CheckCircle2,
  Clock
} from 'lucide-react';
import { Link } from 'react-router-dom';

export const OrganizerDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [events, setEvents] = useState<EventResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Create Event Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState<CreateEventRequest>({
    title: '',
    description: '',
    venue: '',
    startTime: '',
    endTime: '',
    capacity: 100,
  });
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Edit Event Modal State
  const [editingEvent, setEditingEvent] = useState<EventResponse | null>(null);
  const [editForm, setEditForm] = useState<UpdateEventRequest>({});
  const [isEditing, setIsEditing] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Delete Event State
  const [deletingEvent, setDeletingEvent] = useState<EventResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchOrganizerEvents = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      // Get all events and filter by current organizer ID
      const page = await eventService.getEvents(0, 100);
      const myEvents = page.content.filter((e) => e.organizer.id === user?.id);
      setEvents(myEvents);
    } catch (err) {
      setErrorMessage(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchOrganizerEvents();
  }, [fetchOrganizerEvents]);

  // Aggregate Inventory Metrics
  const totalEvents = events.length;
  const totalCapacity = events.reduce((sum, e) => sum + e.inventory.capacity, 0);
  const totalBooked = events.reduce((sum, e) => sum + e.inventory.bookedSeats, 0);
  const totalHeld = events.reduce((sum, e) => sum + e.inventory.heldSeats, 0);
  const totalAvailable = events.reduce((sum, e) => sum + e.inventory.availableSeats, 0);

  // 1. Create Event Handler
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    if (new Date(createForm.endTime) <= new Date(createForm.startTime)) {
      setCreateError('End time must be after start time');
      return;
    }

    setIsCreating(true);
    try {
      // Format to ISO string for backend
      const payload: CreateEventRequest = {
        ...createForm,
        startTime: new Date(createForm.startTime).toISOString(),
        endTime: new Date(createForm.endTime).toISOString(),
        capacity: Number(createForm.capacity),
      };

      await eventService.createEvent(payload);
      showToast('Event created successfully with initial inventory!', 'success');
      setShowCreateModal(false);
      setCreateForm({
        title: '',
        description: '',
        venue: '',
        startTime: '',
        endTime: '',
        capacity: 100,
      });
      await fetchOrganizerEvents();
    } catch (err) {
      setCreateError(getErrorMessage(err));
    } finally {
      setIsCreating(false);
    }
  };

  // 2. Open Edit Modal
  const openEditModal = (event: EventResponse) => {
    setEditingEvent(event);
    setEditForm({
      title: event.title,
      description: event.description,
      venue: event.venue,
      startTime: event.startTime.slice(0, 16),
      endTime: event.endTime.slice(0, 16),
      capacity: event.inventory.capacity,
    });
    setEditError(null);
  };

  // 3. Edit Event Handler
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEvent) return;

    setEditError(null);
    setIsEditing(true);

    try {
      const payload: UpdateEventRequest = {
        ...editForm,
        startTime: editForm.startTime ? new Date(editForm.startTime).toISOString() : undefined,
        endTime: editForm.endTime ? new Date(editForm.endTime).toISOString() : undefined,
        capacity: editForm.capacity ? Number(editForm.capacity) : undefined,
      };

      await eventService.updateEvent(editingEvent.id, payload);
      showToast('Event updated successfully.', 'success');
      setEditingEvent(null);
      await fetchOrganizerEvents();
    } catch (err) {
      setEditError(getErrorMessage(err));
    } finally {
      setIsEditing(false);
    }
  };

  // 4. Delete Event Handler
  const handleDeleteEvent = async () => {
    if (!deletingEvent) return;

    setIsDeleting(true);
    try {
      await eventService.deleteEvent(deletingEvent.id);
      showToast('Event deleted successfully.', 'info');
      setDeletingEvent(null);
      await fetchOrganizerEvents();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const formatDate = (isoString: string) => {
    const d = new Date(isoString);
    return d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8 pb-6 border-b border-gray-200">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[11px] font-bold tracking-widest text-[#E11D48] uppercase bg-rose-50 px-2.5 py-0.5 rounded border border-rose-100">
              Organizer Workspace
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">Organizer Dashboard</h1>
          <p className="text-gray-500 text-sm mt-1">
            Create events, monitor seat inventory reconciliation, and manage bookings with atomic concurrency
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-gray-900 hover:bg-black text-white rounded-lg text-sm font-medium shadow-sm transition-all self-start md:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4 text-[#E11D48]" />
          <span>Create New Event</span>
        </button>
      </div>

      {/* Aggregate Metrics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-2xs">
          <div className="flex items-center justify-between text-gray-500 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Total Events</span>
            <Layers className="w-4 h-4 text-gray-700" />
          </div>
          <div className="text-2xl font-bold text-gray-900">{totalEvents}</div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-2xs">
          <div className="flex items-center justify-between text-gray-500 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Total Seats</span>
            <Users className="w-4 h-4 text-gray-700" />
          </div>
          <div className="text-2xl font-bold text-gray-900">{totalCapacity}</div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-emerald-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-emerald-700 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Available</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          </div>
          <div className="text-2xl font-bold text-emerald-600">{totalAvailable}</div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-amber-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-amber-700 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600">Held (TTL)</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-amber-600">{totalHeld}</div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-indigo-200/80 shadow-2xs col-span-2 md:col-span-1">
          <div className="flex items-center justify-between text-indigo-700 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">Confirmed</span>
            <CheckCircle2 className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-indigo-600">{totalBooked}</div>
        </div>
      </div>

      {/* Events Table / List */}
      {isLoading && (
        <div className="min-h-[300px] flex flex-col items-center justify-center gap-3 bg-white border border-gray-200 rounded-xl">
          <Loader2 className="w-7 h-7 animate-spin text-[#E11D48]" />
          <p className="text-sm font-medium text-gray-500">Loading your organizer portfolio...</p>
        </div>
      )}

      {!isLoading && errorMessage && (
        <div className="p-8 bg-white border border-rose-200 rounded-xl text-center max-w-lg mx-auto shadow-2xs">
          <AlertCircle className="w-10 h-10 text-[#E11D48] mx-auto mb-2" />
          <h3 className="text-base font-bold text-gray-900 mb-1">Failed to load events</h3>
          <p className="text-sm text-gray-500 mb-4">{errorMessage}</p>
          <button
            onClick={fetchOrganizerEvents}
            className="px-4 py-2 bg-gray-900 hover:bg-black text-white rounded-lg text-sm font-medium cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {!isLoading && !errorMessage && events.length === 0 && (
        <div className="p-12 text-center bg-white border border-gray-200 rounded-xl max-w-md mx-auto shadow-2xs">
          <Calendar className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-gray-900 mb-1">No Events Created Yet</h3>
          <p className="text-sm text-gray-500 mb-6">
            Get started by creating your first event. Seat inventory will be initialized automatically.
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-gray-900 hover:bg-black text-white rounded-lg text-sm font-medium shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#E11D48]" />
            <span>Create Event</span>
          </button>
        </div>
      )}

      {!isLoading && !errorMessage && events.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-600">
              <thead className="bg-[#F8FAFC] border-b border-gray-200 text-xs font-semibold uppercase text-gray-500 tracking-wider">
                <tr>
                  <th className="px-6 py-4">Event Details</th>
                  <th className="px-6 py-4">Schedule & Venue</th>
                  <th className="px-6 py-4 text-center">Capacity</th>
                  <th className="px-6 py-4 text-center">Available</th>
                  <th className="px-6 py-4 text-center">Held</th>
                  <th className="px-6 py-4 text-center">Booked</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {events.map((event) => {
                  const hasReservations = event.inventory.heldSeats > 0 || event.inventory.bookedSeats > 0;

                  return (
                    <tr key={event.id} className="hover:bg-gray-50/60 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-gray-900 text-sm">{event.title}</div>
                        <div className="text-xs text-gray-400 line-clamp-1 max-w-xs">{event.description}</div>
                      </td>

                      <td className="px-6 py-4 text-xs space-y-0.5">
                        <div className="font-medium text-gray-800">{formatDate(event.startTime)}</div>
                        <div className="text-gray-500">{event.venue}</div>
                      </td>

                      <td className="px-6 py-4 text-center font-bold text-gray-800">
                        {event.inventory.capacity}
                      </td>

                      <td className="px-6 py-4 text-center">
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {event.inventory.availableSeats}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-center">
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          {event.inventory.heldSeats}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-center">
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {event.inventory.bookedSeats}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            to={`/events/${event.id}`}
                            className="p-1.5 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
                            title="View Public Page"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Link>
                          <button
                            onClick={() => openEditModal(event)}
                            className="p-1.5 text-gray-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors cursor-pointer"
                            title="Edit Event"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeletingEvent(event)}
                            className={`p-1.5 rounded-lg transition-colors ${
                              hasReservations
                                ? 'text-gray-300 cursor-not-allowed'
                                : 'text-gray-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer'
                            }`}
                            title={hasReservations ? 'Cannot delete event with active holds or bookings' : 'Delete Event'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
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

      {/* CREATE EVENT MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-gray-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-4">
              <h3 className="text-lg font-bold text-gray-900">Create New Event</h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#E11D48]" />
                <span>{createError}</span>
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
                  Event Title
                </label>
                <input
                  type="text"
                  required
                  value={createForm.title}
                  onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                  placeholder="e.g. Snovasys Tech Conclave 2026"
                  className="w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-gray-900 focus:ring-1 focus:ring-gray-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  required
                  rows={3}
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  placeholder="Detailed agenda and description of the event..."
                  className="w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-gray-900 focus:ring-1 focus:ring-gray-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
                  Venue / Location
                </label>
                <input
                  type="text"
                  required
                  value={createForm.venue}
                  onChange={(e) => setCreateForm({ ...createForm, venue: e.target.value })}
                  placeholder="e.g. Grand Auditorium, Cyber City"
                  className="w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-gray-900 focus:ring-1 focus:ring-gray-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
                    Start Time
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={createForm.startTime}
                    onChange={(e) => setCreateForm({ ...createForm, startTime: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:border-gray-900 focus:ring-1 focus:ring-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
                    End Time
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={createForm.endTime}
                    onChange={(e) => setCreateForm({ ...createForm, endTime: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:border-gray-900 focus:ring-1 focus:ring-gray-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
                  Total Seat Capacity
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={createForm.capacity}
                  onChange={(e) => setCreateForm({ ...createForm, capacity: parseInt(e.target.value) || 1 })}
                  className="w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-gray-900 focus:ring-1 focus:ring-gray-900"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="flex items-center gap-2 px-5 py-2 bg-gray-900 hover:bg-black text-white rounded-lg text-sm font-medium shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {isCreating && <Loader2 className="w-4 h-4 animate-spin text-[#E11D48]" />}
                  <span>Publish Event</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT EVENT MODAL */}
      {editingEvent && (
        <div className="fixed inset-0 z-50 bg-gray-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-4">
              <h3 className="text-lg font-bold text-gray-900">Edit Event #{editingEvent.id}</h3>
              <button
                onClick={() => setEditingEvent(null)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#E11D48]" />
                <span>{editError}</span>
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  value={editForm.title || ''}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  className="w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-gray-900 focus:ring-1 focus:ring-gray-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={editForm.description || ''}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className="w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-gray-900 focus:ring-1 focus:ring-gray-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
                  Venue
                </label>
                <input
                  type="text"
                  value={editForm.venue || ''}
                  onChange={(e) => setEditForm({ ...editForm, venue: e.target.value })}
                  className="w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-gray-900 focus:ring-1 focus:ring-gray-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1">
                  Capacity (Min {editingEvent.inventory.heldSeats + editingEvent.inventory.bookedSeats})
                </label>
                <input
                  type="number"
                  min={editingEvent.inventory.heldSeats + editingEvent.inventory.bookedSeats}
                  value={editForm.capacity || ''}
                  onChange={(e) => setEditForm({ ...editForm, capacity: parseInt(e.target.value) || 0 })}
                  className="w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-gray-900 focus:ring-1 focus:ring-gray-900"
                />
                <p className="text-[11px] text-gray-500 mt-1">
                  Capacity cannot be reduced below current reservations ({editingEvent.inventory.heldSeats + editingEvent.inventory.bookedSeats}).
                </p>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setEditingEvent(null)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isEditing}
                  className="flex items-center gap-2 px-5 py-2 bg-gray-900 hover:bg-black text-white rounded-lg text-sm font-medium shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {isEditing && <Loader2 className="w-4 h-4 animate-spin text-[#E11D48]" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE EVENT CONFIRMATION DIALOG */}
      <ConfirmDialog
        isOpen={!!deletingEvent}
        title="Delete Event?"
        message={`Are you sure you want to permanently delete '${deletingEvent?.title}'? This action cannot be undone.`}
        confirmText="Delete Event"
        cancelText="Cancel"
        isDangerous={true}
        isLoading={isDeleting}
        onConfirm={handleDeleteEvent}
        onCancel={() => setDeletingEvent(null)}
      />
    </div>
  );
};
