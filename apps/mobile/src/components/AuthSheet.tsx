import { useEffect, useState } from 'react';
import { useAccount } from '../account';
import { Button, Field, IconButton } from './ui';
import { AlertIcon, CheckIcon, CloseIcon } from '../icons';

type Mode = 'signin' | 'signup';

export function AuthSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { configured, signIn, signUp } = useAccount();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setInfo(null);
    setBusy(false);
    setPassword('');
    setConfirm('');
  }, [open]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setInfo(null);
    setPassword('');
    setConfirm('');
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setInfo(null);

    const trimmed = email.trim();
    if (!trimmed) {
      setError('Enter your email address.');
      return;
    }
    if (password.length < 6) {
      setError('Use a password with at least 6 characters.');
      return;
    }
    if (mode === 'signup' && password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const result =
        mode === 'signin'
          ? await signIn(trimmed, password)
          : await signUp(trimmed, password);

      if (result.error) {
        setError(result.error);
        return;
      }
      if (result.needsConfirmation) {
        setInfo('Account created. Check your email to confirm it, then sign in.');
        setMode('signin');
        return;
      }
      onClose();
    } catch {
      setError('Something went wrong. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-root" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <button type="button" className="sheet-backdrop" aria-label="Close" onClick={onClose} />
      <div className="auth-panel">
        <div className="auth-head">
          <div>
            <p className="eyebrow">{mode === 'signin' ? 'Welcome back' : 'Cloud sync'}</p>
            <h2 id="auth-title" className="display auth-title">
              {mode === 'signin' ? (
                <>
                  Pick up where you
                  <br />
                  <em>left off.</em>
                </>
              ) : (
                <>
                  Keep your kitchen
                  <br />
                  <em>in sync.</em>
                </>
              )}
            </h2>
          </div>
          <IconButton label="Close" onClick={onClose}>
            <CloseIcon size={20} />
          </IconButton>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Account action">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            className={mode === 'signin' ? 'is-active' : ''}
            onClick={() => switchMode('signin')}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            className={mode === 'signup' ? 'is-active' : ''}
            onClick={() => switchMode('signup')}
          >
            Create account
          </button>
        </div>

        {!configured ? (
          <div className="auth-notice">
            <AlertIcon size={18} />
            <p>
              Cloud sync is not configured in this build. Your preferences still save on this
              device as JSON.
            </p>
          </div>
        ) : (
          <form className="auth-form" onSubmit={submit}>
            <Field
              label="Email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoFocus
            />
            <Field
              label="Password"
              type="password"
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              placeholder="At least 6 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            {mode === 'signup' && (
              <Field
                label="Confirm password"
                type="password"
                autoComplete="new-password"
                placeholder="Repeat your password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
              />
            )}

            {error && (
              <p className="auth-error" role="alert">
                <AlertIcon size={15} /> {error}
              </p>
            )}
            {info && (
              <p className="auth-info" role="status">
                <CheckIcon size={15} /> {info}
              </p>
            )}

            <Button type="submit" className="full-width" disabled={busy}>
              {busy
                ? 'Connecting…'
                : mode === 'signin'
                  ? 'Sign in and sync'
                  : 'Create account'}
            </Button>
          </form>
        )}

        <button type="button" className="text-button" onClick={onClose}>
          Continue offline
        </button>

        <p className="auth-footnote">
          Signing in restores your pantry, diet, taste rules and saved recipes on this phone and
          keeps a copy in the cloud. Your JSON file stays on the device.
        </p>
      </div>
    </div>
  );
}
