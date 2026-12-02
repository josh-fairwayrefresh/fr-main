import React, { useEffect, useState } from 'react';
import { adminRequest } from './adminApi';

export default function CustomerMenus({ user, apiBaseUrl, customer, editing, onEditingChange }) {
  const [menus, setMenus] = useState([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState(null);
  const path = `/api/v1/admin/customers/${encodeURIComponent(customer.customer_id)}/menus`;
  const courseCount = customer.courses?.length ?? 0;

  async function load(signal) {
    setLoading(true);
    try {
      const result = await adminRequest(user, apiBaseUrl, path, { signal });
      if (!Array.isArray(result.menus)) throw new Error('The menu register could not be verified.');
      if (!signal?.aborted) { setMenus(result.menus); setError(''); }
    } finally { if (!signal?.aborted) setLoading(false); }
  }

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).catch(reason => {
      if (!controller.signal.aborted) setError(reason.message);
    });
    return () => controller.abort();
  }, [user, apiBaseUrl, customer.customer_id, courseCount]);

  useEffect(() => () => { if (preview?.url) URL.revokeObjectURL(preview.url); }, [preview]);

  async function save(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      const { menu_id, name, type, aliases, asset_id } = editing;
      const aliasList = aliases.split('\n').map(value => value.trim()).filter(Boolean);
      if (menu_id && (editing.originalAliases || []).some(alias => !aliasList.includes(alias))) {
        throw new Error('Existing aliases are permanent and cannot be removed.');
      }
      await adminRequest(user, apiBaseUrl, menu_id ? `${path}/${encodeURIComponent(menu_id)}` : path, {
        method: menu_id ? 'PATCH' : 'POST',
        body: { name: name.trim(), ...(menu_id ? {} : { type, ...(type === 'cart' ? { asset_id: asset_id.trim() } : {}) }),
          aliases: aliasList },
      });
      await load();
      onEditingChange(null);
    } catch (reason) { setError(reason.message); }
    finally { setPending(false); }
  }

  async function previewQr(menu) {
    if (preview?.menu_id === menu.menu_id) {
      setPreview(null);
      return;
    }
    setPending(true);
    setError('');
    try {
      const blob = await adminRequest(user, apiBaseUrl,
        `${path}/${encodeURIComponent(menu.menu_id)}/qr?format=png`, { responseType: 'blob' });
      setPreview({ menu_id: menu.menu_id, name: menu.name, url: URL.createObjectURL(blob) });
    } catch (reason) { setError(reason.message); }
    finally { setPending(false); }
  }

  return <section className="a-panel" aria-label={`${customer.customer_name} menus`}>
    <div className="a-section-heading"><div><p>CUSTOMER ASSETS</p><h3>Menus</h3></div>
    </div>
    {error && <p className="a-notice a-error" role="alert">{error} <button type="button" onClick={() => load().catch(reason => setError(reason.message))}>Retry</button></p>}
    {loading && <p role="status">Loading menus…</p>}
    {!loading && menus.length === 0 && !error && <p>No menus configured.</p>}
    {menus.map(menu => {
      const showQr = preview?.menu_id === menu.menu_id;
      return <article className="a-menu-row" key={menu.menu_id}>
        <div className="a-menu-details">
          <div className="a-menu-summary"><strong>{menu.name}</strong><span>{menu.type === 'restaurant' ? 'Restaurant' : 'Cart'}</span><span>{menu.state}</span></div>
          <p className="a-menu-url">{menu.public_url}</p>
          {menu.aliases?.length > 0 && <p className="a-menu-aliases">Aliases: {menu.aliases.join(', ')}</p>}
        </div>
        {menu.state !== 'archived' && <div className="a-actions a-menu-actions">
          <button type="button" disabled={pending} onClick={() => onEditingChange({ ...menu, originalAliases: menu.aliases || [], aliases: (menu.aliases || []).join('\n') })}>Edit</button>
          <button type="button" disabled={pending} aria-expanded={showQr} aria-controls={`menu-qr-${menu.menu_id}`} onClick={() => previewQr(menu)}>View QR Code</button>
        </div>}
        {showQr && <div className="a-menu-qr" id={`menu-qr-${menu.menu_id}`}>
          <img src={preview.url} alt={`QR code for ${preview.name}`} />
          <a href={preview.url} download={`${menu.menu_id}-qr.png`}>Download QR PNG</a>
        </div>}
      </article>;
    })}
    {editing && <form className="a-form" onSubmit={save} aria-label={editing.menu_id ? 'Edit menu' : 'Add menu'}>
      <h4>{editing.menu_id ? 'Edit menu' : 'Add menu'}</h4>
      <label>Name<input value={editing.name} pattern="[a-z0-9]+((_|-)[a-z0-9]+)*" maxLength="64" onChange={event => onEditingChange({ ...editing, name: event.target.value })} required /><small>Use lowercase letters, numbers, underscores or hyphens. This name determines the current public URL.</small></label>
      {!editing.menu_id && <label>Type<select value={editing.type} onChange={event => onEditingChange({ ...editing, type: event.target.value })}><option value="cart">Cart menu</option><option value="restaurant">Restaurant menu</option></select></label>}
      {!editing.menu_id && editing.type === 'cart' && <label>Existing Customer cart inventory asset ID<input value={editing.asset_id} onChange={event => onEditingChange({ ...editing, asset_id: event.target.value })} required /><small>The asset must already belong to this Customer.</small></label>}
      <label>Current public URL<input value={editing.name ? `https://app.fairwayrefresh.com/cartmenus/${customer.customer_id.toLowerCase()}_${editing.name}` : ''} readOnly /><small>Derived from the Customer identity and menu name. Renaming reserves the previous URL as a permanent alias; existing printed QR codes continue to work.</small></label>
      <label>Aliases, one per line<textarea value={editing.aliases} onChange={event => onEditingChange({ ...editing, aliases: event.target.value })} /><small>Existing aliases are permanent; new aliases may be added.</small></label>
      <div className="a-actions"><button type="button" disabled={pending} onClick={() => onEditingChange(null)}>Cancel</button><button type="submit" className="a-primary" disabled={pending}>{pending ? 'Saving…' : 'Save menu'}</button></div>
    </form>}
  </section>;
}
