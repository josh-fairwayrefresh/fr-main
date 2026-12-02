import React, { useEffect, useState } from 'react';
import { Download, QrCode, X } from 'lucide-react';
import { adminRequest, downloadBlob } from './adminApi';

export default function DrivingRangeProvisioning({ user, apiBaseUrl, customer, course, close }) {
  const [register, setRegister] = useState(null);
  const [bayCount, setBayCount] = useState('');
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const endpoint = `/api/v1/admin/customers/${encodeURIComponent(customer.customer_id)}/courses/${encodeURIComponent(course.course_id)}/qr-bays`;

  async function load(signal) {
    setLoading(true);
    setError('');
    try {
      const result = await adminRequest(user, apiBaseUrl, endpoint, { signal });
      if (!signal?.aborted) {
        setRegister(result);
        setBayCount(result.bay_count ? String(result.bay_count) : '');
      }
    } catch (reason) {
      if (!signal?.aborted) setError(reason.message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [user, apiBaseUrl, endpoint]);

  async function provision(event) {
    event.preventDefault();
    const count = Number(bayCount);
    if (!Number.isInteger(count) || count < 1 || count > register.max_bay_count) {
      setError(`Enter a whole number from 1 to ${register.max_bay_count}.`);
      return;
    }
    setPending(true);
    setError('');
    setStatus('');
    try {
      const result = await adminRequest(user, apiBaseUrl, endpoint, {
        method: 'POST',
        body: { bay_count: count },
      });
      setRegister(result);
      setBayCount(String(result.bay_count));
      setStatus(`${result.bay_count} bays registered with permanent A/B QR identities.`);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setPending(false);
    }
  }

  async function downloadSigns() {
    setPending(true);
    setError('');
    setStatus('');
    try {
      const pdf = await adminRequest(user, apiBaseUrl, `${endpoint}/signs.pdf`, { responseType: 'blob' });
      downloadBlob(pdf, `driving-range-${course.course_id}-signs.pdf`);
      setStatus('Printable QR signs downloaded from the current bay register.');
    } catch (reason) {
      setError(reason.message);
    } finally {
      setPending(false);
    }
  }

  return <div className="a-overlay" onMouseDown={(event) => {
    if (event.target === event.currentTarget) close();
  }}>
    <div className="a-modal a-qr-modal" role="dialog" aria-modal="true" aria-labelledby="qr-title">
      <header><div><p>DRIVING RANGE PROVISIONING</p><h2 id="qr-title">{course.course_name}</h2></div>
        <button className="a-icon" type="button" onClick={close} aria-label="Close QR bay provisioning"><X size={20} /></button>
      </header>
      <p className="a-modal-context">{customer.customer_name} · {course.course_id}</p>
      {loading && <p role="status">Loading the authoritative bay register…</p>}
      {!loading && error && <p className="a-notice a-error" role="alert">{error} <button type="button" onClick={() => void load()}>Retry</button></p>}
      {!loading && !error && register && register.bay_count === 0 && <form className="a-form" onSubmit={provision}>
        <label>Number of bays<input
          aria-label="Number of bays"
          type="number"
          min="1"
          max={register.max_bay_count}
          step="1"
          required
          value={bayCount}
          disabled={pending || !register.service_suspended}
          onChange={(event) => setBayCount(event.target.value)}
        /></label>
        <small>Enter a whole number from 1 to {register.max_bay_count} bays. This creates permanent A/B identities for every bay. The count is fixed when the register is first established.</small>
        {!register.service_suspended && <p className="a-notice a-error">Suspend this Driving Range service through its existing operator control before registering QR bays.</p>}
        <button className="a-primary" type="submit" disabled={pending || !register.service_suspended}>
          <QrCode size={16} />{pending ? 'Registering…' : 'Register bays'}
        </button>
      </form>}
      {!loading && !error && register?.bay_count > 0 && <section className="a-qr-register">
        <p><strong>{register.bay_count} bays registered</strong> · {register.bays.length} permanent QR identities</p>
        <p>Bay identities are sourced from this Customer and Course register. Existing QR URLs are unchanged.</p>
        <button className="a-primary" type="button" onClick={downloadSigns} disabled={pending}>
          <Download size={16} />{pending ? 'Preparing…' : 'Download printable QR signs'}
        </button>
      </section>}
      {status && <p className="a-notice a-success" role="status">{status}</p>}
      <p className="a-qr-note">Signs use the Customer logo or Customer-name fallback. Exporting signs does not activate service or record physical sign placement.</p>
      <div className="a-modal-actions"><button type="button" onClick={close}>Close</button></div>
    </div>
  </div>;
}
