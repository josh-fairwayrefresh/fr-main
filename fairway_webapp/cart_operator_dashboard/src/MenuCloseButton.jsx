import React from 'react';
import { X } from 'lucide-react';
import './menu-close.css';

export default function MenuCloseButton({ label, onClick, buttonRef, className = '' }) {
  return <button
    className={`menu-close-button ${className}`.trim()}
    type="button"
    ref={buttonRef}
    onClick={onClick}
    aria-label={label}
  >
    <X size={30} strokeWidth={2.5} />
  </button>;
}
