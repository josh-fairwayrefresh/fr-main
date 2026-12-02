import React, { useEffect, useRef, useState } from 'react';
import { adminRequest } from './adminApi';

function readBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('The selected Customer logo could not be read.'));
        return;
      }
      const separator = reader.result.indexOf(',');
      if (separator < 0) {
        reject(new Error('The selected Customer logo could not be read.'));
        return;
      }
      resolve(reader.result.slice(separator + 1));
    };
    reader.onerror = () => reject(new Error('The selected Customer logo could not be read.'));
    reader.readAsDataURL(file);
  });
}

export default function CustomerLogoEditor({ user, apiBaseUrl, customer }) {
  const [logo, setLogo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [status, setStatus] = useState('');
  const [imageError, setImageError] = useState(false);
  const inputRef = useRef(null);
  const endpoint = `/api/v1/admin/customers/${encodeURIComponent(customer.customer_id)}/branding/logo`;

  async function load(signal) {
    setLoading(true);
    setLoadError('');
    try {
      const result = await adminRequest(user, apiBaseUrl, endpoint, { signal });
      if (!signal?.aborted) {
        setLogo(result.logo || null);
        setImageError(false);
      }
    } catch (reason) {
      if (!signal?.aborted) setLoadError(reason.message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [user, apiBaseUrl, customer.customer_id]);

  async function upload(event) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    setPending(true);
    setError('');
    setLoadError('');
    setStatus('');
    try {
      if (file.type !== 'image/png') throw new Error('Choose a PNG image for the Customer logo.');
      const result = await adminRequest(user, apiBaseUrl, endpoint, {
        method: 'POST',
        body: { png_base64: await readBase64(file) },
      });
      setLogo(result.logo || null);
      setImageError(false);
      setStatus('Customer logo saved. Shared Customer menus will use this artwork.');
    } catch (reason) {
      setError(reason.message);
    } finally {
      setPending(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function clear() {
    setPending(true);
    setError('');
    setLoadError('');
    setStatus('');
    try {
      const result = await adminRequest(user, apiBaseUrl, endpoint, { method: 'DELETE' });
      setLogo(result.logo || null);
      setImageError(false);
      setStatus('Customer logo cleared. The Customer-name fallback now applies.');
    } catch (reason) {
      setError(reason.message);
    } finally {
      setPending(false);
    }
  }

  const logoUrl = logo?.logo_url ? new URL(logo.logo_url, apiBaseUrl).toString() : '';

  return <section className="a-logo-editor" aria-label="Customer logo">
    <div><h3>Customer logo</h3><p>Shared menu branding uses this Customer artwork, or the Customer name when no logo is set.</p></div>
    {loading && <p role="status">Loading Customer logo…</p>}
    {!loading && loadError && <p className="a-notice a-error" role="alert">{loadError} <button type="button" onClick={() => void load()}>Retry loading logo</button></p>}
    {!loading && !error && <div className="a-logo-preview">
      {logo && !imageError
        ? <img src={logoUrl} alt={`${customer.customer_name} logo`} onError={() => setImageError(true)} />
        : <span>{customer.customer_name}</span>}
      {!logo && <small>No logo set; the Customer-name fallback is active.</small>}
      {logo && imageError && <small>The current logo could not be previewed; its stored reference is unchanged.</small>}
    </div>}
    {error && <p className="a-notice a-error" role="alert">{error}</p>}
    <label className="a-logo-file">Upload or replace logo<input
      ref={inputRef}
      type="file"
      accept="image/png"
      disabled={loading || pending}
      onChange={upload}
    /></label>
    {logo && <button className="a-logo-clear" type="button" disabled={pending} onClick={clear}>Clear active logo</button>}
    {status && <p className="a-notice a-success" role="status">{status}</p>}
    <small>PNG only. Clearing removes the active reference; previously published immutable logo URLs are retained.</small>
  </section>;
}
