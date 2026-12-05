import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { adminRequest } from './adminApi';
import {
  buildDeviceTree, bytesToBase64, groupSelection, toggleDevices, formatWindow,
} from './otaModel.mjs';

const PROGRAMMING_BRIDGE = 'http://127.0.0.1:8765';

function SelectionCheckbox({ label, ids, selected, onToggle, disabled }) {
  const ref = useRef(null);
  const state = groupSelection(ids, selected);
  useEffect(() => { if (ref.current) ref.current.indeterminate = state.partial; }, [state.partial]);
  return <label className="a-ota-check">
    <input ref={ref} type="checkbox" checked={state.all} disabled={disabled || ids.length === 0}
      onChange={() => onToggle(ids, !state.all)} />
    <span>{label}</span>
  </label>;
}

function DeviceTree({ nodes, selected, onToggle, disabled }) {
  return <ul className="a-ota-tree">
    {nodes.map((node) => <li key={node.id}>
      {node.device ? <div>
        <SelectionCheckbox label={node.label} ids={node.device.eligible ? [node.id] : []}
          selected={selected} onToggle={onToggle} disabled={disabled || !node.device.eligible} />
        {!node.device.eligible && <small>{node.device.reason}</small>}
        {node.device.eligible && node.device.current_assignment_id && <small>
          Current target: {node.device.last_result?.release_id}. A new confirmed assignment supersedes this target.
        </small>}
        {node.device.eligible && node.device.assignment_notice && <small>{node.device.assignment_notice}</small>}
      </div> : <details open>
        <summary>{node.label}</summary>
        <SelectionCheckbox label={`Select ${node.label}`} ids={node.ids} selected={selected}
          onToggle={onToggle} disabled={disabled} />
        <DeviceTree nodes={node.children} selected={selected} onToggle={onToggle} disabled={disabled} />
      </details>}
    </li>)}
  </ul>;
}

export default function OtaManagement({
  user, apiBaseUrl, provisioningCredential = null, onProvisioningComplete = () => {},
}) {
  const [releases, setReleases] = useState([]);
  const [fleet, setFleet] = useState({ customers: [], devices: [] });
  const [selected, setSelected] = useState(new Set());
  const [releaseId, setReleaseId] = useState('');
  const [review, setReview] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [deliveryMode, setDeliveryMode] = useState('ota');
  const [bridgeReady, setBridgeReady] = useState(false);
  const [programmingJob, setProgrammingJob] = useState(null);
  const generation = useRef(0);

  async function refresh() {
    const request = ++generation.current;
    setBusy(true);
    setError('');
    setReview(null);
    setConfirmed(false);
    try {
      const [releaseResult, fleetResult] = await Promise.all([
        adminRequest(user, apiBaseUrl, '/api/v1/admin/ota/releases'),
        adminRequest(user, apiBaseUrl, '/api/v1/admin/ota/fleet'),
      ]);
      if (request !== generation.current) return;
      setReleases(releaseResult.releases);
      setFleet(fleetResult);
      if (provisioningCredential?.device_id) {
        setSelected(new Set([provisioningCredential.device_id]));
        setDeliveryMode('hardwired');
        const initialRelease = releaseResult.releases.find(
          (item) => item.assignable && item.programming_compatibility
        );
        if (initialRelease) setReleaseId(initialRelease.release_id);
      } else {
        setSelected(new Set());
      }
      setLoaded(true);
    } catch (failure) {
      if (request === generation.current) { setError(failure.message); setLoaded(false); }
    } finally {
      if (request === generation.current) setBusy(false);
    }
  }
  useEffect(() => {
    refresh();
    let active = true;
    fetch(`${PROGRAMMING_BRIDGE}/v1/status`, { cache: 'no-store' })
      .then((response) => response.ok ? response.json() : null)
      .then((result) => { if (active) setBridgeReady(result?.ready === true && result.version === 1); })
      .catch(() => { if (active) setBridgeReady(false); });
    return () => { active = false; generation.current++; };
  }, [user, apiBaseUrl, provisioningCredential]);

  function changeSelection(ids, enabled) {
    setSelected((current) => toggleDevices(current, ids, enabled));
    setReview(null);
    setConfirmed(false);
    setNotice('');
    setProgrammingJob(null);
  }

  async function prepare() {
    setBusy(true);
    setError('');
    setReview(null);
    setConfirmed(false);
    try {
      setReview(await adminRequest(user, apiBaseUrl, '/api/v1/admin/ota/assignment-reviews', {
        method: 'POST', body: { release_id: releaseId, device_ids: [...selected].sort() },
      }));
    } catch (failure) {
      setError(failure.message);
    } finally { setBusy(false); }
  }

  async function authorize() {
    setBusy(true);
    setError('');
    try {
      const result = await adminRequest(user, apiBaseUrl,
        `/api/v1/admin/ota/assignment-reviews/${review.review_id}/confirm`, { method: 'POST', body: {} });
      setNotice(`${result.assignments.length} exact device assignment(s) authorized. Installation is not yet confirmed.`);
      await refresh();
    } catch (failure) {
      setError(failure.message);
      setReview(null);
      setConfirmed(false);
    } finally { setBusy(false); }
  }

  async function programSelectedDevice() {
    if (!release || selected.size !== 1 || !bridgeReady) return;
    const deviceId = [...selected][0];
    const initialInstall = provisioningCredential?.device_id === deviceId;
    setBusy(true);
    setError('');
    setNotice('');
    setProgrammingJob({ phase: 'preparing', message: 'Retrieving the exact approved artifact.' });
    let acceptedJob = false;
    try {
      const artifact = await adminRequest(
        user, apiBaseUrl,
        `/api/v1/admin/ota/releases/${encodeURIComponent(release.release_id)}/physical-artifact`,
        { responseType: 'firmware' }
      );
      if (artifact.releaseId !== release.release_id || artifact.sha256 !== release.sha256
          || artifact.programmingCompatibility !== release.programming_compatibility
          || artifact.signingFingerprint !== release.provenance?.signing_fingerprint) {
        throw new Error('Artifact metadata does not match the selected approved release.');
      }
      const response = await fetch(`${PROGRAMMING_BRIDGE}/v1/program`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          device_id: deviceId,
          release_id: release.release_id,
          version_string: release.version_string,
          sha256: artifact.sha256,
          signing_fingerprint: artifact.signingFingerprint,
          programming_compatibility: artifact.programmingCompatibility,
          artifact_base64: bytesToBase64(artifact.bytes),
          mode: initialInstall ? 'initialize' : 'update',
          ...(initialInstall ? {
            one_time_credential: provisioningCredential.one_time_credential,
          } : {}),
        }),
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => ({}));
        throw new Error(failure.message || failure.error || 'The local programming service rejected the request.');
      }
      const { job_id: jobId } = await response.json();
      if (typeof jobId !== 'string') throw new Error('The local programming service returned no job identity.');
      acceptedJob = true;
      for (let attempt = 0; attempt < 600; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        const statusResponse = await fetch(`${PROGRAMMING_BRIDGE}/v1/jobs/${encodeURIComponent(jobId)}`, {
          cache: 'no-store',
        });
        if (!statusResponse.ok) {
          throw new Error('Programming outcome is unavailable. The Device may be partially programmed.');
        }
        const job = await statusResponse.json();
        setProgrammingJob(job);
        if (job.outcome === 'succeeded') {
          setNotice(`${deviceId}: ${release.release_id} programmed and read-back verified. `
            + 'Authenticated running-firmware confirmation will appear in Device Update Status.');
          if (initialInstall) onProvisioningComplete();
          await refresh();
          return;
        }
        if (job.outcome === 'failed') {
          setError(job.message || 'Hardwired programming failed.');
          return;
        }
      }
      setError('Programming is still running or its outcome is unknown. '
        + 'The Device may be partially programmed.');
    } catch (failure) {
      setError(acceptedJob
        ? `${failure.message} Authenticated firmware confirmation will appear in Device Update Status when reported.`
        : failure.message);
    } finally { setBusy(false); }
  }

  const available = releases.filter((release) => release.assignable && release.release_id !== 'OTA-0.1');
  const release = available.find((item) => item.release_id === releaseId);
  const tree = buildDeviceTree(fleet);
  const selectedDevice = selected.size === 1
    ? fleet.devices.find((device) => device.device_id === [...selected][0]) : null;
  const activeOtaAssignment = selectedDevice?.current_assignment_id;
  return <section className="a-view" aria-labelledby="ota-title">
    <div className="a-heading">
      <div><p>FLEET MANAGEMENT</p><h2 id="ota-title">Firmware Updates</h2></div>
      <button className="a-icon" type="button" onClick={refresh} disabled={busy} aria-label="Refresh firmware updates"><RefreshCw size={18} /></button>
    </div>
    {error && <div className="a-notice a-error" role="alert">{error}</div>}
    {notice && <div className="a-notice a-success" role="status">{notice}</div>}
    {!loaded && <p role="status">{busy ? 'Loading firmware and devices...' : 'Firmware and devices are unavailable. Use Refresh to retry.'}</p>}
    <div className="a-ota-columns">
      <section className="a-panel a-form" aria-labelledby="ota-release-title">
        <h3 id="ota-release-title">Approved Firmware</h3>
        <fieldset className="a-ota-delivery" disabled={busy || !loaded}>
          <legend>Delivery method</legend>
          <label><input type="radio" name="firmware-delivery" value="ota"
            checked={deliveryMode === 'ota'} onChange={() => setDeliveryMode('ota')} /> OTA</label>
          <label><input type="radio" name="firmware-delivery" value="hardwired"
            checked={deliveryMode === 'hardwired'} onChange={() => setDeliveryMode('hardwired')} /> Hardwired</label>
        </fieldset>
        <label>Available firmware updates
          <select value={releaseId} disabled={busy || !loaded} onChange={(event) => {
            setReleaseId(event.target.value); setSelected(new Set()); setReview(null); setConfirmed(false);
            setProgrammingJob(null);
          }}>
            <option value="">Select an approved release</option>
            {available.map((item) => <option key={item.release_id} value={item.release_id}>{item.release_id} - {item.version_string}</option>)}
          </select>
        </label>
        {release && <div><strong>{release.release_id} - {release.version_string}</strong>
          <p>{release.notes || 'No description supplied.'}</p>
          <p>Approved and published</p>
        </div>}
        {loaded && available.length === 0 && <p>No published firmware currently satisfies all release-approval requirements.</p>}
        {deliveryMode === 'ota' && <><p>Routine updates become eligible at the next 12:30 AM in each device&apos;s local time zone.
          Installation occurs only when the device subsequently checks autonomously.</p>
        <p>A newly commissioned OTA 0.1 device checks only once, 900 seconds after its first normal boot, and never again.
          Assign its first update before that check; its review shows this one-time exception, not a nightly installation promise.</p>
        <p>You may assign a new approved target regardless of current firmware or earlier assignments.
          Confirming supersedes the prior target and preserves its history; it does not interrupt an image already installing.</p>
        <p>Inventory and Maintenance use headquarters time: America/Los_Angeles (Pacific, including daylight saving time).</p></>}
        {deliveryMode === 'hardwired' && <div>
          <p>Hardwired programming uses the exact approved artifact and preserves protected identity during routine updates.
            Initial installation is available only from a new Device&apos;s one-time Provision Device result.</p>
          <p>{bridgeReady ? 'Local programming service ready.' : 'Local programming service unavailable. One-time workstation setup is required.'}</p>
        </div>}
      </section>
      <section className="a-panel" aria-labelledby="ota-device-title">
        <h3 id="ota-device-title">Select Devices</h3>
        <p>{selected.size} selected. Group selection includes only currently eligible devices.
          Authorization records exact IDs, not future group membership.</p>
        <DeviceTree nodes={tree} selected={selected} onToggle={changeSelection} disabled={busy || !loaded} />
      </section>
    </div>
    {deliveryMode === 'ota' && <section className="a-panel" aria-labelledby="ota-review-title">
      <h3 id="ota-review-title">Review and Authorize</h3>
      <p>{release ? `${release.release_id} - ${release.version_string}` : 'Select an approved release'}; {selected.size} device(s).</p>
      {selected.size > 0 && <p className="a-ota-ids">{[...selected].sort().join(', ')}</p>}
      <button type="button" className="a-primary" onClick={prepare}
        disabled={busy || !loaded || !release || selected.size === 0 || selected.size > (fleet.max_selection || 50)}>Review exact assignments</button>
      {selected.size > (fleet.max_selection || 50) && <p role="alert">Authorize at most {fleet.max_selection || 50} devices per review.</p>}
      {review && <div className="a-ota-review">
        <p><strong>{review.release_id}</strong> - {review.devices.length} exact devices.
          Review expires {formatWindow(review.expires_at, 'UTC')}.</p>
        <ul>{review.devices.map((device) => <li key={device.device_id}>
          <strong>{device.device_id}</strong> - {device.state === 'deployed'
            ? `${device.customer_name} / ${device.course_name}` : device.state === 'maintenance' ? 'Maintenance' : 'Inventory'}
          <p>Last confirmed running: {device.confirmed_firmware_version || 'Unknown'}. New target: {review.release_id}.</p>
          {device.current_assignment_id && <p>Supersedes {device.last_result.release_id}
            {' '}({device.last_result.state}); earlier delivery and installation evidence will be retained.</p>}
          <p>{device.schedule === 'bootstrap_900_seconds'
            ? 'One-time bootstrap schedule: eligible immediately for the existing 900-second check. Whether it remains pending is unknown.'
            : `Next local window: ${formatWindow(device.next_window, device.timezone)}`}</p>
          {device.bootstrap_check_observed && <p>A one-time check was previously reported.
            This assignment does not restart the device timer or create another check; delivery requires a subsequent autonomous check.</p>}
        </li>)}</ul>
        <label className="a-ota-confirm"><input type="checkbox" checked={confirmed} disabled={busy}
          onChange={(event) => setConfirmed(event.target.checked)} />I authorize this release for exactly the devices and windows listed above, superseding any listed prior targets.</label>
        <button type="button" className="a-primary" onClick={authorize} disabled={busy || !confirmed}>Confirm assignments</button>
      </div>}
    </section>}
    {deliveryMode === 'hardwired' && <section className="a-panel" aria-labelledby="physical-programming-title">
      <h3 id="physical-programming-title">Hardwired Programming</h3>
      <p>{selected.size === 1 ? `Selected Device: ${[...selected][0]}. Connect only that Device's debugger.` :
        'Select exactly one Device.'} The connected Feather must match the selected Device.</p>
      {activeOtaAssignment && <p role="status">
        An OTA assignment remains active and unchanged; physical programming does not cancel or alter it.
      </p>}
      {programmingJob && <p role="status">{programmingJob.message}</p>}
      <button type="button" className="a-primary" onClick={programSelectedDevice}
        disabled={busy || !loaded || !bridgeReady || !release || selected.size !== 1}>
        {busy ? 'Programming…' : 'Program selected Device'}
      </button>
    </section>}
    <section className="a-panel" aria-labelledby="ota-status-title">
      <h3 id="ota-status-title">Device Update Status</h3>
      <p>Refresh for current evidence. Publication, assignment, and download are not proof of installation.
        Confirmed versions are authenticated device reports, not independent boot attestation.</p>
      <div className="a-ota-list">{fleet.devices.map((device) => <article key={device.device_id}>
        <div><strong>{device.device_id}</strong><span>{device.state === 'deployed'
          ? `${device.customer_name || device.customer_id} / ${device.course_name || device.course_id}`
          : device.state === 'maintenance' ? 'Maintenance' : device.state === 'in_inventory' ? 'Inventory' : 'Classification unresolved'}</span>
          <small>Confirmed firmware: {device.confirmed_firmware_version || 'Unknown'}</small>
          <small>Pending release: {device.pending?.release_id || 'None recorded'}</small>
          <small>Next window: {device.pending?.schedule === 'bootstrap_900_seconds' || device.schedule === 'bootstrap_900_seconds'
            ? 'One-time commissioning check; pending time unknown'
            : formatWindow(device.pending?.not_before || device.next_window, device.pending?.timezone || device.timezone)}</small>
          <small>Last check-in: {formatWindow(device.last_check_at, device.timezone)}</small>
          <small>Last reported result: {device.last_result?.state || 'Unknown'}{device.last_result?.error_code ? ` (error ${device.last_result.error_code})` : ''}</small>
          <small>Image offered: {formatWindow(device.last_result?.offered_at, device.timezone)}; download requested (not completion): {formatWindow(device.last_result?.artifact_requested_at, device.timezone)}</small>
          {Object.entries(device.last_result?.reported_at || {}).map(([state, at]) => <small key={state}>{state}: {formatWindow(at, device.timezone)}</small>)}
          {device.reason && <small>{device.reason}</small>}
          {device.assignment_notice && <small>{device.assignment_notice}</small>}
        </div>
      </article>)}</div>
    </section>
  </section>;
}
