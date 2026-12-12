import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const PRESET_MOODS = [
  { emoji: '⚡', text: 'Shipping' },
  { emoji: '🎨', text: 'Designing' },
  { emoji: '🎧', text: 'Deep Focus' },
  { emoji: '☕', text: 'Coffee Break' },
  { emoji: '📸', text: 'Exploring' },
  { emoji: '🔥', text: 'In the Zone' },
];

export default function MoodPicker() {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const selectMood = async (emoji, text) => {
    setSaving(true);
    try {
      const { data } = await api.patch('/users/mood', { emoji, text });
      setUser((prev) => (prev ? { ...prev, mood: data.mood } : prev));
      setOpen(false);
      showToast(text ? `Vibe set to ${emoji} ${text}` : 'Vibe cleared', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ position: 'relative' }}>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={() => setOpen((p) => !p)}
        title="Set your live vibe status"
      >
        {user?.mood?.text ? (
          <span>
            {user.mood.emoji} {user.mood.text}
          </span>
        ) : (
          <>
            <Sparkles size={14} color="var(--accent)" />
            <span>Set Vibe</span>
          </>
        )}
      </button>

      {open && (
        <div
          className="card animate-in"
          style={{
            position: 'absolute',
            top: '115%',
            right: 0,
            width: 240,
            padding: 12,
            zIndex: 30,
            background: 'var(--bg-elevated)',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 8,
            }}
          >
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
              Your Live Vibe
            </span>
            {user?.mood?.text && (
              <button
                type="button"
                className="btn-ghost"
                style={{ padding: 2, fontSize: '0.75rem' }}
                onClick={() => selectMood('', '')}
                disabled={saving}
              >
                <X size={13} /> Clear
              </button>
            )}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {PRESET_MOODS.map((m) => (
              <button
                key={m.text}
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ fontSize: '0.78rem', padding: '5px 9px' }}
                onClick={() => selectMood(m.emoji, m.text)}
                disabled={saving}
              >
                {m.emoji} {m.text}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
