import { useState, type FormEvent } from 'react';
import { useStore } from '@/store';
import { Panel } from './Panel';
import { TabStrip } from './TabStrip';
import { Field, fieldControlClass } from './Field';
import styles from './IdentityPanel.module.css';

/** 6x6 placeholder pixel avatar. 0 = background, 1 = face, 2 = eye, 3 = mouth. */
// prettier-ignore
const AVATAR_GRID = [
  0, 1, 1, 1, 1, 0,
  1, 1, 1, 1, 1, 1,
  1, 2, 1, 1, 2, 1,
  1, 1, 1, 1, 1, 1,
  1, 3, 3, 3, 3, 1,
  0, 1, 1, 1, 1, 0,
];

export function IdentityPanel() {
  const identityTab = useStore((s) => s.identityTab);
  const setIdentityTab = useStore((s) => s.setIdentityTab);
  const session = useStore((s) => s.session);
  const auth = useStore((s) => s.auth);
  const repoBlocks = useStore((s) => s.repoBlocks);
  const lastRev = useStore((s) => s.lastRev);
  const signInOAuth = useStore((s) => s.signInOAuth);
  const signInAppPassword = useStore((s) => s.signInAppPassword);
  const signOutSession = useStore((s) => s.signOutSession);

  const [handleInput, setHandleInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!handleInput.trim() || auth.loading) return;
    const password = passwordInput;
    setPasswordInput('');
    if (password) {
      void signInAppPassword(handleInput, password);
    } else {
      void signInOAuth(handleInput);
    }
  };

  return (
    <Panel column="left" title="Identity & Session" icon="checkerboard" bodyPadding={0}>
      <TabStrip
        column="left"
        tabs={[
          { id: 'session', label: 'Session' },
          { id: 'signin', label: 'Sign in' },
        ]}
        active={identityTab}
        onChange={setIdentityTab}
      />
      <div className={styles.body}>
        <div className={styles.session}>
          <span className={styles.avatar} aria-hidden="true">
            {session?.avatar ? (
              <img src={session.avatar} alt="" className={styles.avatarImage} />
            ) : (
              AVATAR_GRID.map((cell, i) => <span key={i} data-cell={cell} />)
            )}
          </span>
          {session ? (
            <div className={styles.identity}>
              <div className={styles.handle}>@{session.handle}</div>
              <div className={styles.did}>{session.did}</div>
              <div className={styles.pdsLine}>
                <span className={styles.pdsLabel}>PDS</span> {session.pds}
              </div>
            </div>
          ) : (
            <div className={styles.identity}>
              <div className={styles.notSignedIn}>{auth.loading ? 'Signing in…' : 'Not signed in'}</div>
            </div>
          )}
        </div>

        {session && (
          <button type="button" className={styles.signOutButton} onClick={() => void signOutSession()}>
            Sign out
          </button>
        )}

        <div className={styles.divider} />

        {session ? (
          <>
            <div className={styles.statRow}>
              <span className={styles.statLabel}>Repo size</span>
              <span className={styles.statValue}>
                {repoBlocks !== undefined ? `${repoBlocks.toLocaleString()} blocks` : '—'}
              </span>
            </div>
            <div className={styles.statRow}>
              <span className={styles.statLabel}>Last commit</span>
              <span className={styles.statValue}>{lastRev ? `rev ${lastRev}` : '—'}</span>
            </div>
          </>
        ) : (
          <div className={styles.notSignedIn}>Sign in to see repo size and recent activity.</div>
        )}

        <div className={styles.divider} />

        <div className={styles.signInCaption}>Sign in with your handle</div>
        <form className={styles.signInFields} onSubmit={handleSubmit}>
          <Field column="left" label="Handle" htmlFor="signin-handle">
            <input
              id="signin-handle"
              className={fieldControlClass('mono')}
              placeholder="handle.bsky.social"
              autoComplete="username"
              value={handleInput}
              onChange={(e) => setHandleInput(e.target.value)}
            />
          </Field>
          <Field column="left" label="App password" htmlFor="signin-password">
            <input
              id="signin-password"
              type="password"
              className={fieldControlClass('mono')}
              placeholder="app password"
              autoComplete="current-password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
            />
          </Field>
          {auth.error && <div className={styles.errorText}>{auth.error}</div>}
          <div className={styles.signInRow}>
            <button type="submit" className={styles.authenticate} disabled={auth.loading}>
              {auth.loading ? 'Authenticating…' : 'Authenticate'}
            </button>
            <span className={styles.signInNote}>OAuth via PDS resolver</span>
          </div>
        </form>
      </div>
    </Panel>
  );
}
