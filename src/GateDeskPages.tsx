import { useEffect, useState, type FormEvent } from 'react';
import { Badge, Button, Card, CardContent, Input, PageHeader, Spinner } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';

type GroupEntry = {
  inviteId: number;
  title: string;
  eventDate: string | null;
  status: string;
  hostName: string | null;
  flatNumber: string | null;
  totalGuests: number;
  checkedInCount: number;
  guests: { id: number; name: string; vehicleNumber: string | null; checkedIn: boolean }[];
};

type TowerVisitor = {
  id: number;
  visitorName: string;
  flatNumber: string | null;
  vehicleNumber: string | null;
};

type AmenityBooking = {
  id: number;
  bookingNumber: string;
  resourceName: string | null;
  bookedBy: string | null;
  flatNumber: string | null;
  date: string;
  startTime: string;
  endTime: string;
  guests: number | null;
  status: string;
  paymentStatus: string | null;
  mayEnter: boolean;
  holdReason: string | null;
};

const groupPath = '/visitors/group-invites';
const bookingPath = '/resource-booking/bookings/gate';

function message(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

function Feedback({ error, notice }: { error: string; notice: string }) {
  return <>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
  </>;
}

function Restricted({ title, permission }: { title: string; permission: string }) {
  return <Card><CardContent className="p-6">
    <PageHeader title={title} description={`Your account needs ${permission} permission for this workflow.`} />
  </CardContent></Card>;
}

export function GroupArrivalsPage({ allowed }: { allowed: boolean }) {
  if (!allowed) return <Restricted title="Group arrivals" permission="Manage Gate" />;
  return <GroupArrivals />;
}

function GroupArrivals() {
  const [code, setCode] = useState('');
  const [group, setGroup] = useState<GroupEntry | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!code.trim()) return;
    setBusy(true);
    setGroup(null);
    setError('');
    setNotice('');
    try {
      setGroup(await api.get<GroupEntry>(`${groupPath}/gate/${encodeURIComponent(code.trim())}`));
    } catch (cause) {
      setError(message(cause, 'Could not find the group invitation.'));
    } finally {
      setBusy(false);
    }
  }

  async function admit(guestId: number) {
    if (!group || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      setGroup(await api.put<GroupEntry>(`${groupPath}/${group.inviteId}/guests/${guestId}/check-in`, {}));
      setNotice('Guest checked in.');
    } catch (cause) {
      setError(message(cause, 'Could not check in the guest. Look up the group again.'));
      setGroup(null);
    } finally {
      setBusy(false);
    }
  }

  return <div className="space-y-5">
    <PageHeader title="Group arrivals" description="Find a group invitation and check in individual guests." />
    <Feedback error={error} notice={notice} />
    <Card><CardContent className="p-5">
      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => void lookup(event)}>
        <label className="min-w-48 flex-1 space-y-1 text-sm">Group code
          <Input value={code} disabled={busy} required onChange={(event) => {
            setCode(event.target.value);
            setGroup(null);
            setError('');
            setNotice('');
          }} />
        </label>
        <Button type="submit" disabled={busy || !code.trim()}>{busy ? 'Working…' : 'Look up'}</Button>
      </form>
    </CardContent></Card>
    {group && <Card><CardContent className="space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold">{group.title}</h2>
          <p className="text-sm text-slate-600">{[group.hostName, group.flatNumber, group.eventDate].filter(Boolean).join(' · ')}</p>
          <p className="text-sm">{group.checkedInCount} of {group.totalGuests} arrived</p>
        </div>
        <Badge variant={group.status === 'ACTIVE' ? 'success' : 'warning'}>{group.status}</Badge>
      </div>
      {group.guests.length === 0 && <p className="text-sm text-slate-500">No guests on this invitation.</p>}
      {group.guests.map((guest) => <div key={guest.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
        <div><p className="font-medium">{guest.name}</p>{guest.vehicleNumber && <p className="text-sm text-slate-600">{guest.vehicleNumber}</p>}</div>
        {guest.checkedIn ? <Badge variant="success">Checked in</Badge> :
          <Button size="sm" disabled={busy || group.status !== 'ACTIVE'} onClick={() => void admit(guest.id)}>Check in</Button>}
      </div>)}
    </CardContent></Card>}
  </div>;
}

export function TowerArrivalsPage({ allowed }: { allowed: boolean }) {
  if (!allowed) return <Restricted title="Tower arrivals" permission="Manage Gate" />;
  return <TowerArrivals />;
}

function TowerArrivals() {
  const [visitors, setVisitors] = useState<TowerVisitor[]>([]);
  const [filter, setFilter] = useState('');
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loaded, setLoaded] = useState(false);

  async function refresh(prefix = '') {
    setBusy(true);
    setError('');
    setLoaded(false);
    try {
      const query = prefix.trim() ? `?flatPrefix=${encodeURIComponent(prefix.trim())}` : '';
      setVisitors(await api.get<TowerVisitor[]>(`/visitor-passes/awaiting-tower${query}`));
      setLoaded(true);
    } catch (cause) {
      setError(message(cause, 'Could not load visitors awaiting tower arrival.'));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { void refresh(); }, []);

  async function confirm(visitor: TowerVisitor) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.put(`/visitor-passes/${visitor.id}/tower-arrival`, {});
      setVisitors((current) => current.filter((item) => item.id !== visitor.id));
      setNotice(`${visitor.visitorName} confirmed at the tower.`);
    } catch (cause) {
      setError(message(cause, 'Could not confirm tower arrival. Refresh the list.'));
      setLoaded(false);
    } finally {
      setBusy(false);
    }
  }

  return <div className="space-y-5">
    <PageHeader title="Tower arrivals" description="Confirm visitors who have passed the main gate and arrived at their tower." />
    <Feedback error={error} notice={notice} />
    <Card><CardContent className="space-y-4 p-5">
      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); void refresh(filter); }}>
        <label className="min-w-48 flex-1 space-y-1 text-sm">Flat or tower prefix
          <Input value={filter} disabled={busy} placeholder="For example A-" onChange={(event) => { setFilter(event.target.value); setLoaded(false); }} />
        </label>
        <Button type="submit" variant="outline" disabled={busy}>Refresh</Button>
      </form>
      {busy && !loaded ? <Spinner label="Loading visitor arrivals" /> : loaded ? <>
        <h2 className="font-semibold">Awaiting tower arrival ({visitors.length})</h2>
        {visitors.length === 0 && <p className="text-sm text-slate-500">No visitors awaiting arrival.</p>}
        {visitors.map((visitor) => <div key={visitor.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
          <div><p className="font-medium">{visitor.visitorName}</p><p className="text-sm text-slate-600">{[visitor.flatNumber, visitor.vehicleNumber].filter(Boolean).join(' · ')}</p></div>
          <Button size="sm" disabled={busy} onClick={() => void confirm(visitor)}>Confirm arrival</Button>
        </div>)}
      </> : <p className="text-sm text-slate-500">Refresh to load matching arrivals.</p>}
    </CardContent></Card>
  </div>;
}

export function AmenityGatePage({ allowed }: { allowed: boolean }) {
  if (!allowed) return <Restricted title="Amenity gate" permission="Manage Gate or Manage Resources" />;
  return <AmenityGate />;
}

function AmenityGate() {
  const [bookings, setBookings] = useState<AmenityBooking[]>([]);
  const [found, setFound] = useState<AmenityBooking | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function refresh() {
    setBusy(true);
    setLoaded(false);
    setError('');
    setFound(null);
    try {
      setBookings(await api.get<AmenityBooking[]>(`${bookingPath}/today`));
      setLoaded(true);
    } catch (cause) {
      setError(message(cause, 'Could not load amenity bookings.'));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { void refresh(); }, []);

  async function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!code.trim()) return;
    setBusy(true);
    setFound(null);
    setError('');
    setNotice('');
    try {
      const booking = await api.get<AmenityBooking>(`${bookingPath}/${encodeURIComponent(code.trim())}`);
      setFound(booking);
      setBookings((current) => current.map((item) => item.id === booking.id ? booking : item));
    } catch (cause) {
      setError(message(cause, 'Could not find the booking.'));
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(booking: AmenityBooking) {
    const checkout = booking.status === 'CHECKED_IN';
    if (!checkout && !booking.mayEnter) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const action = checkout ? 'check-out' : 'check-in';
      const updated = await api.put<AmenityBooking>(`${bookingPath}/${encodeURIComponent(booking.bookingNumber)}/${action}`, {});
      setFound(updated);
      setBookings((current) => current.flatMap((item) => item.id !== updated.id ? [item] : updated.status === 'CHECKED_OUT' ? [] : [updated]));
      setNotice(checkout ? 'Booking checked out.' : 'Booking checked in.');
    } catch (cause) {
      setError(message(cause, 'Could not update entry status. Refresh or look up the booking again.'));
      setFound(null);
      setLoaded(false);
    } finally {
      setBusy(false);
    }
  }

  function bookingRow(booking: AmenityBooking) {
    return <article key={booking.id} className="flex flex-wrap items-start justify-between gap-3 border-t border-slate-200 pt-3">
      <div className="space-y-1">
        <h3 className="font-medium">{booking.resourceName || 'Resource'} · {booking.bookingNumber}</h3>
        <p className="text-sm text-slate-600">{booking.date} · {booking.startTime.slice(0, 5)}–{booking.endTime.slice(0, 5)}</p>
        <p className="text-sm text-slate-600">{[booking.bookedBy, booking.flatNumber, booking.guests == null ? null : `${booking.guests} guests`].filter(Boolean).join(' · ')}</p>
        <p className="text-sm"><Badge variant={booking.mayEnter || booking.status === 'CHECKED_IN' ? 'success' : 'warning'}>{booking.status.replaceAll('_', ' ')}</Badge>{booking.paymentStatus && <span className="ml-2 text-slate-600">Payment: {booking.paymentStatus.replaceAll('_', ' ')}</span>}</p>
        {booking.holdReason && <p className="text-sm text-amber-800">{booking.holdReason}</p>}
      </div>
      {booking.status === 'CHECKED_IN' ? <Button size="sm" variant="outline" disabled={busy} onClick={() => void changeStatus(booking)}>Check out</Button> :
        <Button size="sm" disabled={busy || !booking.mayEnter} onClick={() => void changeStatus(booking)}>Check in</Button>}
    </article>;
  }

  return <div className="space-y-5">
    <PageHeader title="Amenity gate" description="Verify booking eligibility and record amenity entry and exit." actions={<Button variant="outline" disabled={busy} onClick={() => void refresh()}>Refresh</Button>} />
    <Feedback error={error} notice={notice} />
    <Card><CardContent className="space-y-4 p-5">
      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => void lookup(event)}>
        <label className="min-w-48 flex-1 space-y-1 text-sm">Booking number
          <Input value={code} disabled={busy} required onChange={(event) => { setCode(event.target.value); setFound(null); setNotice(''); }} />
        </label>
        <Button type="submit" disabled={busy || !code.trim()}>Look up</Button>
      </form>
      {found && bookingRow(found)}
    </CardContent></Card>
    <Card><CardContent className="space-y-4 p-5">
      <h2 className="font-semibold">Today's bookings</h2>
      {busy && !loaded ? <Spinner label="Loading bookings" /> : loaded ? <>
        {bookings.length === 0 && <p className="text-sm text-slate-500">No active bookings today.</p>}
        {bookings.filter((booking) => booking.id !== found?.id).map(bookingRow)}
      </> : <p className="text-sm text-slate-500">Refresh to load today's bookings.</p>}
    </CardContent></Card>
  </div>;
}
