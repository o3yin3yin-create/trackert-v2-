"use client";
import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { LogOut, User as UserIcon, Loader2, ShieldCheck, X } from 'lucide-react';
import AvatarIcon from './AvatarIcon';

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '114149572420-bdvcf3ocfbk9dqmk23pmhrm7ksk0asq2.apps.googleusercontent.com';

const AuthContext = createContext({
  isLoaded: false,
  isSignedIn: false,
  user: null,
  isSigningIn: false,
  signInWithGoogle: () => {},
  signOut: async () => {},
  token: null,
});

export function AuthProvider({ children }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const isGsiLoadedRef = useRef(false);

  // 1. Initial local state restoration (Zero-latency instant load)
  useEffect(() => {
    let localUser = null;
    let localToken = null;
    try {
      const storedUser = localStorage.getItem('bokra_session_user');
      if (storedUser) localUser = JSON.parse(storedUser);
      localToken = localStorage.getItem('bokra_desktop_token') || localStorage.getItem('bokra_cached_clerk_token');
    } catch (_) {}

    if (localUser && localUser.id) {
      setUser(localUser);
      setToken(localToken);
      setIsLoaded(true);
    }

    // Background session verification with server
    // Offline or flaky network must never sign the user out or block the UI: bounded timeout, and only
    // a real 200 response saying authenticated:false clears the cached session.
    const signal = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined;
    fetch('/api/auth/me', { signal })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (!data) return;
        if (data.authenticated && data.user) {
          setUser(data.user);
          try {
            localStorage.setItem('bokra_session_user', JSON.stringify(data.user));
            if (data.user.avatar && !localStorage.getItem('daybase_avatar_v1')) {
              localStorage.setItem('daybase_avatar_v1', data.user.avatar);
            }
          } catch (_) {}
        } else if (localUser && data.authenticated === false) {
          // Server says unauthenticated
          setUser(null);
          setToken(null);
          try {
            localStorage.removeItem('bokra_session_user');
            localStorage.removeItem('bokra_desktop_token');
            localStorage.removeItem('bokra_cached_clerk_token');
          } catch (_) {}
        }
      })
      .catch(() => {})
      .finally(() => {
        setIsLoaded(true);
      });
  }, []);

  // 2. Authenticate with Google ID token received from GIS
  const handleGoogleCredential = useCallback(async (credential) => {
    if (!credential) return;
    setIsSigningIn(true);
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.user) {
        setUser(data.user);
        setToken(data.token);

        try {
          localStorage.setItem('bokra_session_user', JSON.stringify(data.user));
          const avatarVal = data.user.avatar || data.user.imageUrl;
          if (avatarVal) {
            localStorage.setItem('daybase_avatar_v1', avatarVal);
          }
          if (data.token) {
            localStorage.setItem('bokra_desktop_token', data.token);
            localStorage.setItem('bokra_cached_clerk_token', data.token);
          }
        } catch (_) {}

        // If on /sign-in, navigate to home
        if (typeof window !== 'undefined' && window.location.pathname.startsWith('/sign-in')) {
          window.location.href = '/';
        }
      } else {
        alert(data.error || 'Google sign-in failed');
      }
    } catch (err) {
      console.error('[auth] Google sign-in failed:', err);
      alert('Unable to connect to sign-in service, please try again.');
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  // 3. Load Google Identity Services (GIS) script
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const initGsi = () => {
      if (!window.google?.accounts?.id) return;
      isGsiLoadedRef.current = true;

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response) => {
          if (response?.credential) {
            handleGoogleCredential(response.credential);
          }
        },
        auto_select: false,
        cancel_on_tap_outside: true,
      });
    };

    if (window.google?.accounts?.id) {
      initGsi();
    } else {
      const existingScript = document.getElementById('google-gsi-script');
      if (!existingScript) {
        const script = document.createElement('script');
        script.id = 'google-gsi-script';
        script.src = 'https://accounts.google.com/gsi/client?hl=en';
        script.async = true;
        script.defer = true;
        script.onload = initGsi;
        document.head.appendChild(script);
      }
    }
  }, [handleGoogleCredential]);

  // 4. Trigger Google Sign-In prompt
  const signInWithGoogle = useCallback(() => {
    if (typeof window === 'undefined') return;

    if (window.google?.accounts?.id) {
      try {
        window.google.accounts.id.prompt((notification) => {
          if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
            // Prompt was dismissed or blocked; redirect to /sign-in
            if (window.location.pathname !== '/sign-in') {
              window.location.href = '/sign-in';
            }
          }
        });
        return;
      } catch (e) {
        console.warn('[auth] GSI prompt error:', e);
      }
    }

    // Fallback: Navigate to /sign-in page
    if (window.location.pathname !== '/sign-in') {
      window.location.href = '/sign-in';
    }
  }, []);

  // 5. Sign out
  const signOut = useCallback(async (options) => {
    try {
      await fetch('/api/auth/logout', { 
        method: 'POST',
        credentials: 'include',
      }).catch(() => {});
      if (window.google?.accounts?.id) {
        window.google.accounts.id.disableAutoSelect();
      }
    } catch (_) {}

    try {
      if (typeof window !== 'undefined') {
        localStorage.clear();
        sessionStorage.clear();
        document.cookie.split(";").forEach((c) => {
          document.cookie = c.replace(/^ +/, "").replace(/=.*/, "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/");
        });
        if (window.indexedDB) {
          try {
            window.indexedDB.deleteDatabase('bokra_offline_db');
          } catch (_) {}
        }
        if ('caches' in window) {
          try {
            caches.keys().then(keys => keys.filter(k => !k.startsWith('bokra-cache-') && k !== 'bokra-ambient-v1').forEach(k => caches.delete(k)));
          } catch (_) {}
        }
      }
    } catch (_) {}

    setUser(null);
    setToken(null);
    if (typeof window !== 'undefined') {
      const target = options?.redirectUrl || '/sign-in';
      window.location.replace(target);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        isLoaded,
        isSignedIn: Boolean(user?.id),
        user,
        token,
        isSigningIn,
        signInWithGoogle,
        signOut,
        handleGoogleCredential,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export { AuthProvider as ClerkProvider };

export function useUser() {
  const { isLoaded, isSignedIn, user } = useContext(AuthContext);
  return { isLoaded, isSignedIn, user };
}

export function useAuth() {
  const { isLoaded, isSignedIn, user, token } = useContext(AuthContext);
  const getToken = useCallback(async () => {
    return token || (typeof window !== 'undefined' ? localStorage.getItem('bokra_desktop_token') : null);
  }, [token]);

  return {
    isLoaded,
    isSignedIn,
    userId: user?.id || null,
    getToken,
  };
}

export function useClerk() {
  const { signOut, signInWithGoogle } = useContext(AuthContext);
  return {
    signOut,
    openSignIn: signInWithGoogle,
  };
}

export function Show({ when, fallback = null, children }) {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) {
    if (when === 'signed-out') return children;
    return fallback;
  }
  if (when === 'signed-in' && isSignedIn) return children;
  if (when === 'signed-out' && !isSignedIn) return children;
  return fallback;
}

export function SignInButton({ children, mode, ...props }) {
  const { signInWithGoogle, isSigningIn } = useContext(AuthContext);

  if (children) {
    return React.cloneElement(children, {
      onClick: (e) => {
        if (children.props?.onClick) children.props.onClick(e);
        signInWithGoogle();
      },
    });
  }

  return (
    <button
      type="button"
      onClick={signInWithGoogle}
      disabled={isSigningIn}
      className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white text-black text-sm font-medium hover:bg-white/90 active:scale-95 transition-all shadow-sm cursor-pointer disabled:opacity-50"
      {...props}
    >
      {isSigningIn ? <Loader2 className="w-4 h-4 animate-spin text-black" /> : <GoogleIcon className="w-4 h-4" />}
      <span>{isSigningIn ? 'Loading...' : 'Sign In'}</span>
    </button>
  );
}

export function SignUpButton(props) {
  return <SignInButton {...props} />;
}

function UserAvatarDisplay({ user, size = 18 }) {
  const [localAvatar, setLocalAvatar] = useState(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('daybase_avatar_v1');
      return (stored && stored !== 'user') ? stored : null;
    }
    return null;
  });

  useEffect(() => {
    function handleAvatarUpdate(e) {
      const updated = e?.detail?.avatar || (typeof window !== 'undefined' ? localStorage.getItem('daybase_avatar_v1') : null);
      if (updated) {
        setLocalAvatar(updated);
      }
    }
    window.addEventListener('bokra-avatar-updated', handleAvatarUpdate);
    window.addEventListener('storage', handleAvatarUpdate);
    return () => {
      window.removeEventListener('bokra-avatar-updated', handleAvatarUpdate);
      window.removeEventListener('storage', handleAvatarUpdate);
    };
  }, []);

  const effectiveAvatar = (localAvatar && localAvatar !== 'user')
    ? localAvatar
    : (user?.avatar || user?.imageUrl || localAvatar || 'user');

  const isImage = typeof effectiveAvatar === 'string' && (
    effectiveAvatar.startsWith('data:image/') ||
    effectiveAvatar.startsWith('http://') ||
    effectiveAvatar.startsWith('https://') ||
    effectiveAvatar.startsWith('/')
  );

  return (
    <div className="w-full h-full flex items-center justify-center text-white overflow-hidden rounded-full">
      <AvatarIcon 
        name={effectiveAvatar} 
        size={isImage ? undefined : size} 
        className={isImage ? "w-full h-full object-cover" : "text-white"} 
      />
    </div>
  );
}

export function UserButton({ afterSignOutUrl = '/', appearance = {} }) {
  const { user, signOut } = useContext(AuthContext);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  if (!user) return null;

  return (
    <div className="relative inline-flex items-center justify-center" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-9 h-9 rounded-full overflow-hidden border border-white/15 hover:border-white/40 transition-all flex items-center justify-center bg-white/[0.06] hover:bg-white/15 text-white font-medium text-xs focus:outline-none cursor-pointer active:scale-95 shadow-sm p-0"
        aria-label="User profile"
      >
        <UserAvatarDisplay user={user} size={18} />
      </button>

      {isOpen && (
        <div 
          className="absolute right-0 mt-2 w-64 rounded-2xl bg-zinc-950/95 border border-white/10 shadow-2xl backdrop-blur-xl py-2 z-50 text-white animate-in fade-in zoom-in-95 duration-150"
          style={{ direction: 'ltr' }}
        >
          <div className="px-4 py-3 border-b border-white/10 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full overflow-hidden bg-zinc-800 border border-white/20 flex-shrink-0 flex items-center justify-center font-bold text-sm p-0">
              <UserAvatarDisplay user={user} size={22} />
            </div>
            <div className="overflow-hidden text-left">
              <p className="text-sm font-semibold truncate text-white">{user.fullName}</p>
              <p className="text-xs text-white/50 truncate font-mono">{user.primaryEmailAddress?.emailAddress || user.email}</p>
            </div>
          </div>

          <div className="p-1">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                signOut();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-xl transition-colors cursor-pointer"
            >
              <LogOut size={16} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function SignIn({ onClose, embedded = false }) {
  const { isSignedIn, isSigningIn, signInWithGoogle } = useContext(AuthContext);
  const buttonWrapperRef = useRef(null);
  const buttonContainerRef = useRef(null);
  const [isRendered, setIsRendered] = useState(false);

  useEffect(() => {
    if (isSignedIn && typeof window !== 'undefined') {
      window.location.href = '/';
    }
  }, [isSignedIn]);

  // Render official Google button matched to inner card width (260–400px)
  useEffect(() => {
    let active = true;
    let lastRenderedWidth = 0;
    let resizeTimer = null;

    const renderBtn = (force = false) => {
      if (window.google?.accounts?.id && buttonContainerRef.current) {
        const measured = buttonWrapperRef.current?.clientWidth || 340;
        const btnWidth = Math.min(400, Math.max(260, Math.floor(measured)));
        if (!force && Math.abs(btnWidth - lastRenderedWidth) < 8) return;
        lastRenderedWidth = btnWidth;
        buttonContainerRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(buttonContainerRef.current, {
          theme: 'outline',
          size: 'large',
          type: 'standard',
          shape: 'pill',
          text: 'continue_with',
          width: btnWidth,
          logo_alignment: 'left',
          locale: 'en',
        });
        if (active) setIsRendered(true);
      }
    };

    let pollInterval = null;
    if (window.google?.accounts?.id) {
      renderBtn(true);
    } else {
      pollInterval = setInterval(() => {
        if (window.google?.accounts?.id) {
          clearInterval(pollInterval);
          pollInterval = null;
          renderBtn(true);
        }
      }, 120);
    }

    let observer = null;
    if (typeof ResizeObserver !== 'undefined' && buttonWrapperRef.current) {
      observer = new ResizeObserver(() => {
        if (resizeTimer) clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => renderBtn(false), 120);
      });
      observer.observe(buttonWrapperRef.current);
    }

    return () => {
      active = false;
      if (pollInterval) clearInterval(pollInterval);
      if (resizeTimer) clearTimeout(resizeTimer);
      if (observer) observer.disconnect();
    };
  }, []);

  return (
    <div
      className={`w-full ${
        embedded ? 'max-w-full' : 'max-w-[400px]'
      } mx-auto rounded-3xl bg-[#0d0d0f] border border-white/10 select-none relative overflow-hidden p-5 sm:p-6`}
    >
      {/* Optional Close Button */}
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-white/40 hover:text-white p-2 rounded-full hover:bg-white/10 transition-colors cursor-pointer active:scale-90 z-10"
          aria-label="Close"
        >
          <X size={18} strokeWidth={2} />
        </button>
      )}

      {/* Top Status & Identity Row */}
      <div className="flex items-center justify-between gap-3 pb-4 mb-4 border-b border-white/[0.08]">
        <div className="flex items-center gap-3 min-w-0 text-left">
          {!embedded && (
            <div className="w-9 h-9 rounded-xl bg-white/[0.06] border border-white/10 flex items-center justify-center shrink-0">
              <img
                src="/logo-transparent.webp"
                alt="bokra"
                className="h-5 w-auto object-contain select-none"
              />
            </div>
          )}
          <div className="min-w-0">
            <h2 className="text-base font-bold text-white tracking-tight leading-snug">
              Get Started
            </h2>
            <p className="text-[11px] text-white/45 truncate">
              One-click Google workspace access
            </p>
          </div>
        </div>

        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/10 text-[10px] font-mono text-white/65 shrink-0">
          Cloud Sync
        </span>
      </div>

      {/* Quick Capability Chips */}
      <div className="grid grid-cols-2 gap-2.5 mb-4">
        <div className="px-3 py-2.5 rounded-2xl bg-black border border-white/[0.08] flex items-center justify-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5 text-white/70 shrink-0" />
          <span className="text-[11px] text-white/70 font-medium truncate">Encrypted Backup</span>
        </div>
        <div className="px-3 py-2.5 rounded-2xl bg-black border border-white/[0.08] flex items-center justify-center gap-2">
          <UserIcon className="w-3.5 h-3.5 text-white/70 shrink-0" />
          <span className="text-[11px] text-white/70 font-medium truncate">Multi-Device Sync</span>
        </div>
      </div>

      {/* High-Contrast Pill Google Button Container */}
      <div ref={buttonWrapperRef} className="w-full flex justify-center py-0.5 min-h-[44px]">
        <div
          ref={buttonContainerRef}
          className={`w-full flex justify-center items-center rounded-full overflow-hidden ${!isRendered ? 'hidden' : ''}`}
          style={{ borderRadius: '9999px', overflow: 'hidden', minHeight: '44px' }}
        />
        {!isRendered && (
          <button
            type="button"
            onClick={signInWithGoogle}
            disabled={isSigningIn}
            className="w-full h-[44px] rounded-full bg-white hover:bg-white/90 text-black font-bold text-xs flex items-center justify-center gap-2.5 transition-colors active:scale-[0.99] cursor-pointer"
          >
            {isSigningIn ? (
              <Loader2 className="w-4 h-4 animate-spin text-black" />
            ) : (
              <GoogleIcon className="w-4 h-4" />
            )}
            <span>Continue with Google</span>
          </button>
        )}
      </div>

      {/* Minimal Terms Footer */}
      <p className="mt-4 pt-3 border-t border-white/[0.08] text-[10px] text-white/40 text-center leading-relaxed text-balance">
        By continuing, you agree to our Terms of Service &amp; Privacy Policy.
      </p>
    </div>
  );
}

export function SignUp(props) {
  return <SignIn {...props} />;
}

function GoogleIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );
}
