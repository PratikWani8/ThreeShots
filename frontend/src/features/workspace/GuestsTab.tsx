import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { Plus, QrCode, ScanLine, Users, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiRequest, ApiError } from '../../services/api';
import { EventItem, GuestItem } from '../../types';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { MetricCard } from '../../components/ui/MetricCard';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';

export function GuestsTab({ event }: { event: EventItem }) {
  const queryClient = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [qrGuest, setQrGuest] = useState<GuestItem | null>(null);
  const [scanCode, setScanCode] = useState('');
  const [checkInMsg, setCheckInMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null
  );

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [group, setGroup] = useState('General');
  const [dietary, setDietary] = useState('');
  const [accessibility, setAccessibility] = useState('');

  const guestsQuery = useQuery({
    queryKey: ['event', event._id, 'guests'],
    queryFn: () => apiRequest<{ guests: GuestItem[] }>(`/api/events/${event._id}/guests`),
  });

  const addMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/api/events/${event._id}/guests`, {
        method: 'POST',
        body: JSON.stringify({
          name,
          email,
          group,
          dietaryRequirements: dietary,
          accessibilityRequirements: accessibility,
        }),
      }),
    onSuccess: () => {
      setName('');
      setEmail('');
      setDietary('');
      setAccessibility('');
      setShowAdd(false);
      queryClient.invalidateQueries({ queryKey: ['event', event._id, 'guests'] });
    },
  });

  const rsvpMutation = useMutation({
    mutationFn: ({
      guestId,
      rsvpStatus,
    }: {
      guestId: string;
      rsvpStatus: GuestItem['rsvpStatus'];
    }) =>
      apiRequest(`/api/events/${event._id}/guests/${guestId}`, {
        method: 'PATCH',
        body: JSON.stringify({ rsvpStatus }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['event', event._id, 'guests'] }),
  });

  const checkInMutation = useMutation({
    mutationFn: (invitationId: string) =>
      apiRequest<{ message: string }>(`/api/events/${event._id}/guests/check-in`, {
        method: 'POST',
        body: JSON.stringify({ invitationId }),
      }),
    onSuccess: (res) => {
      setCheckInMsg({ tone: 'success', text: res.message });
      setScanCode('');
      queryClient.invalidateQueries({ queryKey: ['event', event._id, 'guests'] });
    },
    onError: (err) => {
      setCheckInMsg({
        tone: 'error',
        text: err instanceof ApiError ? err.message : 'Check-in failed',
      });
    },
  });

  const guests = guestsQuery.data?.guests || [];
  const confirmed = guests.filter((g) => g.rsvpStatus === 'confirmed').length;
  const checkedIn = guests.filter((g) => g.checkInStatus === 'checked_in').length;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-4">
        <MetricCard label="Target Capacity" value={event.guestCount} />
        <MetricCard label="Invited Guests" value={guests.length} />
        <MetricCard label="Confirmed RSVPs" value={confirmed} tone="accent" />
        <MetricCard label="Checked In" value={checkedIn} tone="success" />
      </div>

      {/* QR Check-In Validator Bar */}
      <div className="rounded-md border border-[#252A32] bg-[#13161B] p-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (scanCode.trim()) checkInMutation.mutate(scanCode.trim());
            }}
            className="flex flex-1 items-center gap-2"
          >
            <ScanLine className="h-4 w-4 text-[#8AA4FF]" />
            <input
              aria-label="QR Invitation ID"
              value={scanCode}
              onChange={(e) => setScanCode(e.target.value)}
              placeholder="Scan or paste QR Invitation ID (e.g. TS-DEMO-ANANYA01)"
              className="w-full max-w-md rounded border border-[#252A32] bg-[#08090B] px-3 py-1.5 font-mono text-xs"
            />
            <button
              type="submit"
              disabled={checkInMutation.isPending}
              className="rounded bg-[#55C995] px-3 py-1.5 text-xs font-semibold text-[#08090B]"
            >
              Verify &amp; Check In
            </button>
          </form>

          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 rounded bg-[#8AA4FF] px-3 py-1.5 text-xs font-semibold text-[#08090B]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Guest
          </button>
        </div>

        {checkInMsg && (
          <div
            role={checkInMsg.tone === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={`mt-3 flex items-center gap-2 rounded border px-3 py-2 text-xs ${
              checkInMsg.tone === 'success'
                ? 'border-[#55C995]/30 bg-[#55C995]/10 text-[#55C995]'
                : 'border-[#EF7777]/30 bg-[#EF7777]/10 text-[#EF7777]'
            }`}
          >
            {checkInMsg.tone === 'success' ? (
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{checkInMsg.text}</span>
          </div>
        )}
      </div>

      {guests.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No guests added yet"
          description="Add guests to generate unique QR invitations and track dietary/accessibility requirements."
        />
      ) : (
        <div className="overflow-x-auto rounded-md border border-[#252A32] bg-[#13161B]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#252A32] bg-[#0D0F12] text-[11px] uppercase text-[#8D96A5]">
              <tr>
                <th scope="col" className="px-4 py-2.5">
                  Guest
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Group
                </th>
                <th scope="col" className="px-4 py-2.5">
                  RSVP
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Dietary / Access
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Invitation ID
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Check-In
                </th>
                <th scope="col" className="px-4 py-2.5 text-right">
                  QR
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#252A32]">
              {guests.map((g) => (
                <tr key={g._id}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-[#F5F5F5]">{g.name}</div>
                    <div className="text-[11px] text-[#8D96A5]">{g.email}</div>
                  </td>
                  <td className="px-4 py-3 text-[#9299A4]">{g.group}</td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`RSVP status for ${g.name}`}
                      value={g.rsvpStatus}
                      onChange={(e) =>
                        rsvpMutation.mutate({
                          guestId: g._id,
                          rsvpStatus: e.target.value as GuestItem['rsvpStatus'],
                        })
                      }
                      className="rounded border border-[#252A32] bg-[#08090B] px-2 py-1 text-xs"
                    >
                      <option value="invited">invited</option>
                      <option value="confirmed">confirmed</option>
                      <option value="pending">pending</option>
                      <option value="declined">declined</option>
                    </select>
                  </td>
                  <td className="px-4 py-3 text-[11px] text-[#9299A4]">
                    {[g.dietaryRequirements, g.accessibilityRequirements]
                      .filter(Boolean)
                      .join(' · ') || 'None'}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#8AA4FF]">
                    {g.invitationId}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      label={g.checkInStatus === 'checked_in' ? 'Checked In' : 'Pending'}
                      tone={g.checkInStatus === 'checked_in' ? 'success' : 'neutral'}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setQrGuest(g)}
                      className="inline-flex items-center gap-1 rounded border border-[#252A32] bg-[#191D23] px-2 py-1 text-[11px] hover:border-[#8AA4FF]"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      Pass
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Guest Modal */}
      <Modal open={showAdd} onClose={() => setShowAdd(false)} labelledBy="add-guest-title">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addMutation.mutate();
          }}
          className="space-y-3"
        >
          <h3 id="add-guest-title" className="text-sm font-semibold">
            Register Guest
          </h3>
          <input
            aria-label="Guest full name"
            required
            placeholder="Full name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded border border-[#252A32] bg-[#08090B] px-3 py-2"
          />
          <input
            aria-label="Guest email address"
            type="email"
            required
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded border border-[#252A32] bg-[#08090B] px-3 py-2"
          />
          <input
            aria-label="Guest group"
            placeholder="Group (VIP, Speakers, General, Crew)"
            value={group}
            onChange={(e) => setGroup(e.target.value)}
            className="w-full rounded border border-[#252A32] bg-[#08090B] px-3 py-2"
          />
          <input
            aria-label="Dietary requirements"
            placeholder="Dietary requirements"
            value={dietary}
            onChange={(e) => setDietary(e.target.value)}
            className="w-full rounded border border-[#252A32] bg-[#08090B] px-3 py-2"
          />
          <input
            aria-label="Accessibility requirements"
            placeholder="Accessibility requirements"
            value={accessibility}
            onChange={(e) => setAccessibility(e.target.value)}
            className="w-full rounded border border-[#252A32] bg-[#08090B] px-3 py-2"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded border border-[#252A32] px-3 py-1.5 text-[#9299A4]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={addMutation.isPending}
              className="rounded bg-[#8AA4FF] px-4 py-1.5 font-semibold text-[#08090B]"
            >
              Create Invitation
            </button>
          </div>
        </form>
      </Modal>

      {/* QR Pass Modal */}
      <Modal
        open={Boolean(qrGuest)}
        onClose={() => setQrGuest(null)}
        labelledBy="qr-pass-title"
        maxWidthClass="max-w-xs"
      >
        {qrGuest && (
          <div className="text-center">
            <h3 id="qr-pass-title" className="text-sm font-semibold text-[#F5F5F5]">
              {qrGuest.name}
            </h3>
            <div className="mt-0.5 text-[#9299A4]">{event.name}</div>
            <div className="my-4 inline-block rounded bg-white p-3">
              <QRCodeSVG
                value={qrGuest.invitationId}
                size={160}
                role="img"
                aria-label={`QR invitation code for ${qrGuest.name}: ${qrGuest.invitationId}`}
              />
            </div>
            <div className="font-mono text-xs text-[#8AA4FF]">{qrGuest.invitationId}</div>
            <div className="mt-4 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  checkInMutation.mutate(qrGuest.invitationId);
                  setQrGuest(null);
                }}
                className="rounded bg-[#55C995] px-3 py-1.5 font-semibold text-[#08090B]"
              >
                Check In Now
              </button>
              <button
                type="button"
                onClick={() => setQrGuest(null)}
                className="rounded border border-[#252A32] px-3 py-1.5 text-[#9299A4]"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
