"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { 
  Users, Plus, X, Search, Check, Copy, Share2, 
  Shield, AlertCircle, Loader2, ChevronLeft, ChevronRight,
  Music, Plane, Clock, MoreHorizontal, ShieldAlert, Trash2, Lock,
  Pin, CalendarDays, Eye, Timer, BookOpen, Cake
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { translations } from '@/lib/translations';
import AvatarIcon from '@/components/AvatarIcon';
import { PRESENCE_PRESETS, DEMO_FRIENDS, getSafeTrackArt } from '@/lib/friendsPresets';

export default function FriendsModal({ 
  isOpen, 
  onClose, 
  initialSelectedFriend = null,
  myUsername = '', 
  myName = '',
  myAvatar = 'user',
  lang = 'en', 
  themeColor = '#FF9F0A',
  pinnedFriendUsername: propPinnedUsername,
  onTogglePinFriend,
  onJoinSession,
  onOpenFriendSchedule,
  onOpenStudyGroup,
  isAdmin = false,
  onOpenSignIn,
}) {
  const isRtl = lang === 'ar';
  const t = useCallback((k) => translations[lang]?.[k] || translations.en[k] || k, [lang]);

  // Views: 'main' | 'add' | 'privacy'
  const [view, setView] = useState('main');
  
  // Data State
  const [isAuthError, setIsAuthError] = useState(false);
  const [friends, setFriends] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem('daybase_friends_cache');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (_) {}
    }
    return [];
  });
  const [loading, setLoading] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem('daybase_friends_cache');
        if (cached && JSON.parse(cached)?.length > 0) return false;
      } catch (_) {}
    }
    return true;
  });
  const [error, setError] = useState(null);
  const [incoming, setIncoming] = useState([]);
  const [outgoing, setOutgoing] = useState([]);
  const [blocked, setBlocked] = useState([]);

  // Pinned Friend State (synced with localStorage & window event)
  const [pinnedFriendUsername, setPinnedFriendUsername] = useState(() => {
    if (propPinnedUsername !== undefined) return propPinnedUsername;
    if (typeof window !== 'undefined') {
      return localStorage.getItem('daybase_pinned_friend_username') || '';
    }
    return '';
  });

  useEffect(() => {
    if (propPinnedUsername !== undefined) {
      setPinnedFriendUsername(propPinnedUsername);
    }
  }, [propPinnedUsername]);

  const handleTogglePin = (targetUsername, targetName) => {
    if (!targetUsername) return;
    const isCurrentlyPinned = (pinnedFriendUsername || '').toLowerCase() === targetUsername.toLowerCase();
    const nextPinned = isCurrentlyPinned ? '' : targetUsername;
    setPinnedFriendUsername(nextPinned);
    if (typeof window !== 'undefined') {
      if (nextPinned) {
        localStorage.setItem('daybase_pinned_friend_username', nextPinned);
      } else {
        localStorage.removeItem('daybase_pinned_friend_username');
      }
      window.dispatchEvent(new CustomEvent('daybase_pinned_friend_changed', { detail: nextPinned }));
    }
    if (onTogglePinFriend) {
      onTogglePinFriend(targetUsername);
    }
    if (isCurrentlyPinned) {
      showToast('Unpinned. Home widget will show active friends.');
    } else {
      showToast(`Pinned ${targetName || targetUsername} to home screen`);
    }
  };

  // Selected friend for presence bottom sheet
  const [selectedFriend, setSelectedFriend] = useState(initialSelectedFriend);
  const [showManageSheet, setShowManageSheet] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [sharingScheduleLoading, setSharingScheduleLoading] = useState(false);
  const [nudgingFriendUser, setNudgingFriendUser] = useState(null);

  const handleToggleShareScheduleWithFriend = async (targetUsername, currentlyShared) => {
    if (!targetUsername || sharingScheduleLoading) return;
    setSharingScheduleLoading(true);
    const nextAction = currentlyShared ? 'unshare' : 'share';
    try {
      const res = await apiFetch('/api/friends/schedule/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetUsername, action: nextAction }),
      });
      if (res.ok) {
        showToast(nextAction === 'share' ? (isRtl ? 'تمت مشاركة جدولك بنجاح' : 'Schedule shared successfully') : (isRtl ? 'تم إلغاء مشاركة الجدول' : 'Schedule unshared'));
        setSelectedFriend(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            user: {
              ...prev.user,
              iSharedScheduleWithThem: nextAction === 'share'
            }
          };
        });
        setFriends(prev => prev.map(f => {
          if (f.user?.username?.toLowerCase() === targetUsername.toLowerCase()) {
            return {
              ...f,
              user: {
                ...f.user,
                iSharedScheduleWithThem: nextAction === 'share'
              }
            };
          }
          return f;
        }));
      } else {
        showToast('Action failed');
      }
    } catch (_) {
      showToast('Network error, please try again.');
    } finally {
      setSharingScheduleLoading(false);
    }
  };

  // Search state in Add Friend view
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState(null);
  const [searchError, setSearchError] = useState(null);
  const [searchPerformed, setSearchPerformed] = useState(false);

  // Refs to prevent duplicate fetches, infinite loops, and flickering across re-renders
  const lastQueryRef = useRef('');
  const searchCacheRef = useRef({});
  const [requestSending, setRequestSending] = useState(false);

  // In-list filter state
  const [listFilter, setListFilter] = useState('');

  // Privacy switches state
  const [ghostMode, setGhostMode] = useState(false);
  const [privacySettings, setPrivacySettings] = useState({
    focusSessions: true,
    focusFlights: true,
    scheduledHabits: true,
    spotify: false,
    habits: true,
  });

  // Load saved privacy settings on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const savedGhost = localStorage.getItem('bokra_privacy_ghost');
        if (savedGhost !== null) setGhostMode(savedGhost === 'true');
        const savedSettings = localStorage.getItem('bokra_privacy_settings');
        if (savedSettings) {
          const parsed = JSON.parse(savedSettings);
          setPrivacySettings((prev) => ({ ...prev, ...parsed }));
        }
      } catch (_) {}
    }

    apiFetch('/api/user/privacy')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.privacySettings && typeof data.privacySettings === 'object') {
          const s = data.privacySettings;
          if (typeof s.ghostMode === 'boolean') setGhostMode(s.ghostMode);
          setPrivacySettings({
            focusSessions: s.focusSessions !== false,
            focusFlights: s.focusFlights !== false,
            scheduledHabits: s.scheduledHabits !== false && s.lectures !== false,
            spotify: s.spotify !== false,
            habits: s.habits !== false,
          });
        }
      })
      .catch(() => {});
  }, []);

  const savePrivacy = (newGhost, newSettings) => {
    const payload = {
      ghostMode: newGhost,
      ...newSettings,
      lectures: newSettings.scheduledHabits,
    };
    if (typeof window !== 'undefined') {
      localStorage.setItem('bokra_privacy_ghost', String(newGhost));
      localStorage.setItem('bokra_privacy_settings', JSON.stringify(newSettings));
    }
    apiFetch('/api/user/privacy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {});
  };

  // Copied username indicator
  const [copied, setCopied] = useState(false);

  // Lock background body scroll while Friends modal is open
  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    const originalTouchAction = document.body.style.touchAction;
    document.body.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';
    return () => {
      document.body.style.overflow = originalOverflow;
      document.body.style.touchAction = originalTouchAction;
    };
  }, [isOpen]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2500);
  };

  // Fetch Friends Data
  const loadFriends = useCallback(async (isManualRetry = false) => {
    try {
      if (isManualRetry) {
        setLoading(true);
      }
      setError(null);
      setIsAuthError(false);
      const res = await apiFetch('/api/friends', { timeoutMs: 15000 });
      if (res.status === 401) {
        setIsAuthError(true);
        setError(isRtl ? 'انتهت صلاحية جلسة تسجيل الدخول. يرجى تسجيل الدخول مجدداً.' : 'Session expired. Please sign in again.');
        return;
      }
      if (!res.ok) {
        throw new Error(`Failed to load friends (${res.status})`);
      }
      const data = await res.json();
      const newFriends = Array.isArray(data.friends) ? data.friends : [];
      setFriends(newFriends);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('daybase_friends_cache', JSON.stringify(newFriends));
        } catch (_) {}
      }
      setIncoming(Array.isArray(data.incoming) ? data.incoming : []);
      setOutgoing(Array.isArray(data.outgoing) ? data.outgoing : []);
      setBlocked(Array.isArray(data.blocked) ? data.blocked : []);
    } catch (err) {
      console.warn('[Friends API Load Error]:', err);
      setIsAuthError(false);
      setError(isRtl ? 'تعذر تحميل قائمة الأصدقاء. تحقق من الاتصال بالإنترنت.' : 'Unable to load friends. Please check your connection.');
    } finally {
      setLoading(false);
    }
  }, [isRtl]);

  const wasOpenRef = useRef(false);

  // Initialize modal state ONCE when opening
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      loadFriends();
      setView('main');
      setSelectedFriend(initialSelectedFriend || null);
      setShowManageSheet(false);
      setSearchQuery('');
      setSearchResult(null);
      setSearchPerformed(false);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, initialSelectedFriend, loadFriends]);

  // Guaranteed failsafe timer: Never allow skeleton loading to hang more than 2.5s
  useEffect(() => {
    if (!isOpen) return;
    const failsafe = setTimeout(() => {
      setLoading(false);
    }, 2500);
    return () => clearTimeout(failsafe);
  }, [isOpen]);

  // Debounced search effect with cache and duplicate suppression
  useEffect(() => {
    if (view !== 'add') {
      lastQueryRef.current = '';
      return;
    }

    const clean = searchQuery.trim().toLowerCase().replace(/^@/, '');
    if (clean.length < 3) {
      lastQueryRef.current = '';
      setSearchResult(null);
      setSearchPerformed(false);
      setSearchError(null);
      setSearching(false);
      return;
    }

    if (clean === lastQueryRef.current) {
      return;
    }

    if (searchCacheRef.current[clean]) {
      lastQueryRef.current = clean;
      setSearchResult(searchCacheRef.current[clean]);
      setSearchPerformed(true);
      setSearchError(null);
      setSearching(false);
      return;
    }

    const timer = setTimeout(async () => {
      if (clean === lastQueryRef.current) return;

      // Check online status before attempting search
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setSearchError(isRtl ? 'لا يوجد اتصال بالإنترنت.' : 'No internet connection.');
        setSearchResult(null);
        setSearchPerformed(true);
        setSearching(false);
        return;
      }

      setSearching(true);
      setSearchError(null);
      const searchAbort = new AbortController();
      const searchTimeout = setTimeout(() => searchAbort.abort(), 15000);
      try {
        const res = await apiFetch(`/api/friends/search?username=${encodeURIComponent(clean)}`, {
          signal: searchAbort.signal,
          timeoutMs: 15000,
        });
        clearTimeout(searchTimeout);
        if (res.status === 429) {
          setSearchError(translations[lang]?.tooManyRequests || translations.en?.tooManyRequests || 'Too many requests. Please wait a moment.');
          setSearchResult(null);
          setSearchPerformed(true);
          return;
        }
        if (res.status === 401) {
          setSearchError(isRtl ? 'انتهت صلاحية جلسة تسجيل الدخول. يرجى تسجيل الدخول مجدداً.' : 'Session expired. Please sign in again.');
          setSearchResult(null);
          setSearchPerformed(true);
          return;
        }
        if (!res.ok) {
          throw new Error('Search failed with status ' + res.status);
        }
        const data = await res.json();
        searchCacheRef.current[clean] = data;
        lastQueryRef.current = clean;
        setSearchResult(data);
        setSearchPerformed(true);
      } catch (err) {
        clearTimeout(searchTimeout);
        if (err?.name === 'AbortError') {
          setSearchError(isRtl ? 'انتهت مهلة البحث. حاول مجدداً.' : 'Search timed out. Please try again.');
        } else {
          setSearchError(isRtl ? 'تعذر البحث. تحقق من الاتصال بالإنترنت.' : 'Search failed. Check your connection.');
        }
        setSearchResult(null);
        setSearchPerformed(true);
      } finally {
        setSearching(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [searchQuery, view, lang]);

  // Assign presence: use real presence from API, or fallback to demo friends if 0 friends
  const friendsWithPresence = useMemo(() => {
    if (friends.length === 0 && incoming.length === 0 && outgoing.length === 0) {
      return DEMO_FRIENDS;
    }
    return friends.map((f) => {
      const friendName = f.user?.name || f.user?.username || 'Friend';
      const initial = (friendName[0] || 'F').toUpperCase();
      const presence = f.presence || {
        kind: 'idle',
        tag: 'Idle',
        line: 'Idle · not active',
        right: 'Now',
        status: 'Not active',
        label: 'IDLE',
        big: 'Active just now',
        bigSize: 28,
        sub: 'No activity right now',
        pct: 0,
        hasBar: false,
        barL: '',
        barR: '',
        hasChips: false,
        chips: [],
        hasDots: false,
        dots: [],
        action: 'Ask to study',
        together: '0h',
        hasMusicBadge: false,
        hasSec: false,
      };

      return {
        ...f,
        initial,
        displayName: friendName,
        presence,
      };
    });
  }, [friends, incoming, outgoing]);

  // Keep selectedFriend in sync with live presence updates
  useEffect(() => {
    if (!selectedFriend) return;
    const updated = friendsWithPresence.find((f) => 
      (f.friendshipId && f.friendshipId === selectedFriend.friendshipId) ||
      ((f.user?.username || f.displayName) === (selectedFriend.user?.username || selectedFriend.displayName))
    );
    if (updated && JSON.stringify(updated.presence) !== JSON.stringify(selectedFriend.presence)) {
      setSelectedFriend(updated);
    }
  }, [friendsWithPresence, selectedFriend]);

  // Live polling for friends presence while modal is open (every 10s)
  // With online check + abort controller to avoid hanging on desktop
  useEffect(() => {
    if (!isOpen) return;
    let abortCtrl = null;
    const poll = async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      try {
        abortCtrl = new AbortController();
        const timeout = setTimeout(() => abortCtrl.abort(), 5000);
        const res = await apiFetch('/api/friends', { signal: abortCtrl.signal, timeoutMs: 5000 });
        clearTimeout(timeout);
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.friends)) setFriends(data.friends);
        if (Array.isArray(data.incoming)) setIncoming(data.incoming);
        if (Array.isArray(data.outgoing)) setOutgoing(data.outgoing);
      } catch (e) {
        // silently ignore network/abort errors during polling
      }
    };
    const interval = setInterval(poll, 10000);
    return () => {
      clearInterval(interval);
      if (abortCtrl) abortCtrl.abort();
    };
  }, [isOpen]);

  // Count active friends
  const activeFriendsCount = useMemo(() => {
    return friendsWithPresence.filter((f) => f.presence.kind === 'focus' || f.presence.kind === 'flight' || f.presence.kind === 'music' || f.presence.kind === 'lecture').length;
  }, [friendsWithPresence]);

  // Close handler for presence bottom sheet
  const handleCloseSelectedSheet = () => {
    setSelectedFriend(null);
    setShowManageSheet(false);
    if (initialSelectedFriend) {
      onClose();
    }
  };

  // Action: Accept / Decline Request (Optimistic)
  const handleRespond = async (friendshipId, action) => {
    const prevIncoming = [...incoming];
    const prevFriends = [...friends];

    const targetItem = incoming.find((i) => i.friendshipId === friendshipId);
    if (!targetItem) return;

    setIncoming((prev) => prev.filter((i) => i.friendshipId !== friendshipId));
    if (action === 'accept') {
      setFriends((prev) => [targetItem, ...prev]);
    }

    try {
      const res = await apiFetch('/api/friends/respond', {
        method: 'POST',
        body: JSON.stringify({ friendshipId, action }),
      });
      if (!res.ok) {
        throw new Error('Action failed');
      }
    } catch (err) {
      setIncoming(prevIncoming);
      setFriends(prevFriends);
      showToast('Action failed. Rolling back.');
    }
  };

  // Action: Send Friend Request
  const handleSendRequest = async (username) => {
    if (!username || requestSending) return;
    setRequestSending(true);
    try {
      const res = await apiFetch('/api/friends/request', {
        method: 'POST',
        body: JSON.stringify({ username }),
      });
      const data = await res.json();

      if (res.status === 429) {
        showToast(t('tooManyRequests'));
        return;
      }
      if (!res.ok) {
        showToast(data.error === 'not_available' ? t('userNotFound') : 'Could not send request');
        return;
      }

      if (data.result === 'sent') {
        showToast('Friend request sent!');
        setSearchResult((prev) => prev ? { ...prev, relation: 'pending_sent' } : prev);
        loadFriends();
      } else if (data.result === 'accepted') {
        showToast('Friend request accepted!');
        setSearchResult((prev) => prev ? { ...prev, relation: 'friends' } : prev);
        loadFriends();
      } else if (data.result === 'already_sent') {
        showToast('Request already sent.');
      } else if (data.result === 'already_friends') {
        showToast(t('alreadyFriends'));
      }
    } catch (err) {
      showToast('Network error, please try again.');
    } finally {
      setRequestSending(false);
    }
  };

  // Action: Remove / Block / Unblock Friend
  const handleRemoveOrBlock = async (friendshipId, action) => {
    const prevFriends = [...friends];
    const prevBlocked = [...blocked];

    const target = friends.find((f) => f.friendshipId === friendshipId) || selectedFriend;
    const realFriendshipId = friendshipId || target?.friendshipId;

    if (action === 'remove' || action === 'block') {
      setFriends((prev) => prev.filter((f) => f.friendshipId !== realFriendshipId));
      if (action === 'block' && target) {
        setBlocked((prev) => [target, ...prev]);
      }
      setSelectedFriend(null);
      setShowManageSheet(false);

      // If removed/blocked friend was pinned to home screen, unpin them
      const targetUname = target?.user?.username || target?.displayName;
      if (targetUname && (pinnedFriendUsername || '').toLowerCase() === targetUname.toLowerCase()) {
        handleTogglePin(targetUname, target?.displayName);
      }

      if (initialSelectedFriend) {
        onClose();
      }
    } else if (action === 'unblock') {
      setBlocked((prev) => prev.filter((b) => b.friendshipId !== realFriendshipId));
    }

    try {
      if (!realFriendshipId || String(realFriendshipId).startsWith('demo_')) {
        showToast(action === 'block' ? (isRtl ? 'تم حظر المستخدم' : 'User blocked') : (isRtl ? 'تم حذف الصديق' : 'Friend removed'));
        return;
      }

      const res = await apiFetch('/api/friends/remove', {
        method: 'POST',
        body: JSON.stringify({ friendshipId: realFriendshipId, action }),
      });
      if (!res.ok) throw new Error('Action failed');
      showToast(action === 'block' ? (isRtl ? 'تم حظر المستخدم' : 'User blocked') : action === 'unblock' ? (isRtl ? 'تم إلغاء الحظر' : 'User unblocked') : (isRtl ? 'تم حذف الصديق' : 'Friend removed'));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('daybase_friends_refresh'));
      }
    } catch (err) {
      setFriends(prevFriends);
      setBlocked(prevBlocked);
      showToast(isRtl ? 'فشلت العملية، يرجى المحاولة لاحقاً' : 'Action failed. Rolling back.');
    }
  };

  // Copy Username
  const handleCopyUsername = () => {
    if (!myUsername) return;
    navigator.clipboard.writeText(`@${myUsername}`);
    setCopied(true);
    showToast(t('copied'));
    setTimeout(() => setCopied(false), 2000);
  };

  // Share Invite Link
  const handleShare = async () => {
    const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/?ref=${myUsername}` : '';
    const shareData = {
      title: 'bokra companion',
      text: `Add me on bokra: @${myUsername}`,
      url: shareUrl,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (_) {}
    } else {
      navigator.clipboard.writeText(shareUrl || `@${myUsername}`);
      showToast(t('copied'));
    }
  };

  if (!isOpen) return null;

  // Filtered friends list
  const cleanFilter = listFilter.trim().toLowerCase().replace(/^@/, '');
  const filteredFriends = friendsWithPresence.filter((f) => {
    if (!cleanFilter) return true;
    const u = (f.user?.username || '').toLowerCase();
    const n = (f.displayName || '').toLowerCase();
    return u.includes(cleanFilter) || n.includes(cleanFilter);
  });

  const isEmpty = friends.length === 0 && incoming.length === 0;

  // Helper for ring style
  const getRingStyle = (kind, pct) => {
    if (kind === 'idle') {
      return { border: '2px solid #2a2a2a' };
    }
    if (kind === 'lecture' || kind === 'habit') {
      return { border: '2px solid #ffffff' };
    }
    return {
      background: `conic-gradient(#ffffff 0 ${pct}%, #3a3a3a 0)`,
      padding: '2px',
    };
  };

  // EXACT WHITE BOTTOM SHEET COMPONENT (As provided in user's design reference)
  const renderWhitePresenceSheet = () => {
    if (!selectedFriend) return null;

    const friendName = selectedFriend.displayName || selectedFriend.user?.name || selectedFriend.user?.username || 'Friend';
    const isCurrentFriendPinned = (pinnedFriendUsername || '').toLowerCase() === (selectedFriend.user?.username || friendName || '').toLowerCase();
    const presence = selectedFriend.presence || {
      kind: 'idle',
      tag: 'Idle',
      line: 'Idle · not active',
      right: 'Now',
      status: 'Not active',
      label: 'IDLE',
      big: 'Active just now',
      bigSize: 28,
      sub: 'No activity right now',
      pct: 0,
      hasBar: false,
      barL: '',
      barR: '',
      hasChips: false,
      chips: [],
      hasDots: false,
      dots: [],
      action: 'Ask to study',
      together: '0h',
      hasMusicBadge: false,
      hasSec: false,
      hasMultiple: false,
      activities: []
    };

    return (
      <div 
        className="relative z-10 w-full max-w-md mx-auto bg-white text-[#0a0a0a] rounded-t-[32px] p-5 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)+2rem)] flex flex-col gap-4 shadow-2xl animate-in slide-in-from-bottom duration-200 max-h-[90vh] overflow-y-auto overscroll-y-contain"
        style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
      >
        {/* Top Handle */}
        <div className="w-[44px] h-[5px] rounded-[3px] bg-[#d4d4d4] self-center mb-1 shrink-0" />

        {/* Friend Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-full bg-[#0a0a0a] text-white flex items-center justify-center font-bold text-[20px] uppercase shrink-0 overflow-hidden">
              <AvatarIcon name={selectedFriend.user?.avatar || 'user'} size={24} className="text-white" />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[20px] font-bold tracking-tight text-[#0a0a0a] truncate leading-tight">
                  {friendName}
                </span>
                {(selectedFriend.user?.isAdmin || ['omar', 'helbawy', 'omarelhelbawy'].includes(String(selectedFriend.user?.username || '').toLowerCase())) && (
                  <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-400 text-black border border-amber-500/50 shrink-0 ml-0.5" title="Verified">
                    <Check size={10} strokeWidth={3.5} />
                  </span>
                )}
                {selectedFriend.user?.isBirthdayToday && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E5C890]/30 text-[#111113] border border-[#D4B274]/50 text-[10px] font-mono font-bold shrink-0">
                    <Cake size={10} strokeWidth={2.2} />
                    <span>Birthday</span>
                  </span>
                )}
              </div>
              <span className="text-[13px] text-[#525252] truncate leading-tight mt-0.5">
                {presence.status}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Manage trigger (Pin, Share Schedule, remove / block) */}
            <button
              type="button"
              onClick={() => setShowManageSheet(!showManageSheet)}
              className={`w-9 h-9 rounded-full flex items-center justify-center active:scale-90 transition-all cursor-pointer ${
                showManageSheet ? 'bg-black text-white' : 'bg-[#f0f0f0] hover:bg-[#e4e4e7] text-[#0a0a0a]'
              }`}
              title="Options"
            >
              <MoreHorizontal size={18} />
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={handleCloseSelectedSheet}
              className="w-9 h-9 rounded-full bg-[#f0f0f0] hover:bg-[#e4e4e7] flex items-center justify-center text-[#0a0a0a] active:scale-90 transition-all cursor-pointer font-bold"
              aria-label="Close"
            >
              <X size={16} strokeWidth={2.5} />
            </button>
          </div>
        </div>

        {/* Management Tray (Revealed on click of ...) */}
        {showManageSheet && (
          <div className="bg-[#f7f7f8] rounded-2xl p-4 flex flex-col gap-3 border border-black/5 animate-in fade-in zoom-in-95 duration-150">
            <span className="text-[10px] font-bold tracking-widest text-[#525252] uppercase">
              {isRtl ? 'إدارة الصداقة' : 'MANAGE FRIENDSHIP'}
            </span>
            <div className="flex flex-col divide-y divide-black/10">
              {/* Pin / Unpin from Home Screen */}
              <button
                type="button"
                onClick={() => {
                  handleTogglePin(selectedFriend.user?.username, selectedFriend.displayName);
                  setShowManageSheet(false);
                }}
                className="py-2.5 text-start flex items-center justify-between text-black hover:text-black/70 cursor-pointer"
              >
                <div className="flex flex-col">
                  <span className="text-sm font-bold">
                    {isCurrentFriendPinned 
                      ? (isRtl ? 'إلغاء التثبيت من الشاشة الرئيسية' : 'Unpin from Home Screen') 
                      : (isRtl ? 'تثبيت في الشاشة الرئيسية' : 'Pin to Home Screen')}
                  </span>
                  <span className="text-[11px] text-[#71717a]">
                    {isCurrentFriendPinned
                      ? (isRtl ? 'ستعود أداة الشاشة الرئيسية لعرض الأصدقاء النشطين تلقائياً' : 'Home widget will switch to auto-showing active friends')
                      : (isRtl ? 'إبقاء هذا الصديق ثابتاً في أداة الشاشة الرئيسية' : 'Keep this friend fixed on your home screen widget')}
                  </span>
                </div>
                <Pin size={16} className={`shrink-0 ${isCurrentFriendPinned ? 'text-black fill-current' : 'text-[#71717a]'}`} />
              </button>

              {/* View Friend's Weekly Schedule (If shared with me) */}
              {selectedFriend.user?.hasSharedScheduleWithMe && (
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenFriendSchedule) {
                      onOpenFriendSchedule({
                        name: friendName,
                        avatar: selectedFriend.user?.avatar,
                        habits: selectedFriend.user?.weeklySchedule || []
                      });
                      handleCloseSelectedSheet();
                    }
                  }}
                  className="py-2.5 text-start flex items-center justify-between text-black hover:text-black/70 cursor-pointer"
                >
                  <div className="flex flex-col">
                    <span className="text-sm font-bold text-black">
                      {isRtl ? 'عرض جدول أسبوعه بالكامل' : 'View Full Weekly Schedule'}
                    </span>
                    <span className="text-[11px] text-[#71717a]">
                      {Array.isArray(selectedFriend.user?.weeklySchedule) && selectedFriend.user.weeklySchedule.length > 0
                        ? (isRtl ? `${selectedFriend.user.weeklySchedule.length} حصص وعادات مسجلة` : `${selectedFriend.user.weeklySchedule.length} entries registered`)
                        : (isRtl ? 'تصفح جدول وروتين هذا الصديق' : 'Browse their weekly routine')}
                    </span>
                  </div>
                  <CalendarDays size={16} className="text-[#0a0a0a] shrink-0" />
                </button>
              )}

              {/* Share My Schedule with this friend */}
              {selectedFriend.user?.username && (
                <button
                  type="button"
                  disabled={sharingScheduleLoading}
                  onClick={() => {
                    handleToggleShareScheduleWithFriend(
                      selectedFriend.user?.username,
                      Boolean(selectedFriend.user?.iSharedScheduleWithThem)
                    );
                    setShowManageSheet(false);
                  }}
                  className="py-2.5 text-start flex items-center justify-between text-black hover:text-black/70 cursor-pointer"
                >
                  <div className="flex flex-col">
                    <span className={`text-sm font-bold ${selectedFriend.user?.iSharedScheduleWithThem ? 'text-red-600' : 'text-black'}`}>
                      {selectedFriend.user?.iSharedScheduleWithThem
                        ? (isRtl ? 'إيقاف مشاركة جدولي معه' : 'Stop Sharing My Schedule')
                        : (isRtl ? 'مشاركة جدولي معه' : 'Share My Schedule')}
                    </span>
                    <span className="text-[11px] text-[#71717a]">
                      {selectedFriend.user?.iSharedScheduleWithThem
                        ? (isRtl ? 'إلغاء الوصول ومنعه من رؤية جدول أسبوعك' : 'Revoke their access to your weekly routine')
                        : (isRtl ? 'السماح لهذا الصديق بمشاهدة جدول أسبوعك' : 'Allow this friend to view your weekly routine')}
                    </span>
                  </div>
                  {selectedFriend.user?.iSharedScheduleWithThem ? (
                    <X size={16} className="text-red-500 shrink-0" strokeWidth={2.5} />
                  ) : (
                    <Share2 size={16} className="text-[#71717a] shrink-0" />
                  )}
                </button>
              )}

              {/* Remove Friend */}
              <button
                type="button"
                onClick={() => handleRemoveOrBlock(selectedFriend.friendshipId, 'remove')}
                className="py-2.5 text-start flex items-center justify-between text-black hover:text-black/70 cursor-pointer"
              >
                <div className="flex flex-col">
                  <span className="text-sm font-bold">{t('removeFriend')}</span>
                  <span className="text-[11px] text-[#71717a]">{t('removeFriendDesc')}</span>
                </div>
                <Trash2 size={16} className="text-[#71717a] shrink-0" />
              </button>

              {/* Block Friend */}
              <button
                type="button"
                onClick={() => handleRemoveOrBlock(selectedFriend.friendshipId, 'block')}
                className="py-2.5 text-start flex items-center justify-between text-red-600 hover:text-red-700 cursor-pointer"
              >
                <div className="flex flex-col">
                  <span className="text-sm font-bold">{t('block')}</span>
                  <span className="text-[11px] text-[#71717a]">{t('blockDesc')}</span>
                </div>
                <ShieldAlert size={16} className="text-red-500 shrink-0" />
              </button>
            </div>
          </div>
        )}

        {/* Activity Cards: Multi-Activity or Single */}
        {presence.hasMultiple && Array.isArray(presence.activities) && presence.activities.length > 1 ? (
          <div className="flex flex-col gap-3">
            {presence.activities.map((act, actIdx) => {
              if (!act) return null;
              const actKind = act.kind || 'focus';
              const actLabel = act.label ? String(act.label) : '';
              const actRight = act.right ? String(act.right) : '';
              const actBig = act.big ? String(act.big) : '';
              const actSub = act.sub ? String(act.sub) : '';
              const actBigSize = Number(act.bigSize) || 36;
              const actPct = Number.isFinite(Number(act.pct)) ? Math.max(0, Math.min(100, Number(act.pct))) : 0;
              const actBarL = act.barL ? String(act.barL) : '';
              const actBarR = act.barR ? String(act.barR) : '';
              const actChips = Array.isArray(act.chips) ? act.chips.filter(Boolean) : [];
              const actDots = Array.isArray(act.dots) ? act.dots : [];

              return (
                <div key={act.id || actIdx} className="bg-[#f5f5f5] rounded-[24px] p-4 sm:p-5 flex flex-col gap-2.5 border border-black/5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-bold tracking-[2px] text-[#525252] uppercase flex items-center gap-1.5">
                      {actKind === 'focus' && <Timer size={13} className="text-[#0a0a0a]" />}
                      {(actKind === 'lecture' || actKind === 'scheduled') && <BookOpen size={13} className="text-[#0a0a0a]" />}
                      {actKind === 'flight' && <Plane size={13} className="text-[#0a0a0a]" />}
                      {actKind === 'music' && <Music size={13} className="text-[#0a0a0a]" />}
                      <span>{actLabel}</span>
                    </span>
                    <span className="font-mono text-[11px] font-bold text-[#0a0a0a] bg-black/5 px-2 py-0.5 rounded-md">
                      {actRight}
                    </span>
                  </div>

                  {/* Big Title */}
                  <div className="flex items-center gap-3">
                    {actKind === 'music' && (act.art || act.secArt) && (
                      <div className="w-12 h-12 rounded-[14px] overflow-hidden shadow-sm shrink-0 border border-black/10">
                        <img 
                          src={getSafeTrackArt(act.art || act.secArt)} 
                          alt={actBig || 'Album'} 
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                          onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        />
                      </div>
                    )}
                    <div className="flex flex-col min-w-0">
                      <span 
                        className="font-extrabold tracking-tight text-[#0a0a0a] leading-tight select-text truncate"
                        style={{ fontSize: `${actKind === 'focus' ? Math.min(actBigSize, 32) : Math.min(actBigSize, 22)}px` }}
                      >
                        {actBig}
                      </span>
                      <span className="text-[13px] text-[#525252] mt-0.5 truncate">
                        {actSub}
                      </span>
                    </div>
                  </div>

                  {/* Progress Bar (if hasBar) */}
                  {act.hasBar && (
                    <div className="flex flex-col gap-1.5 pt-1">
                      <div className="h-2 rounded-[4px] bg-[#d4d4d4] overflow-hidden">
                        <div 
                          className="h-full rounded-[4px] bg-[#0a0a0a] transition-all duration-500" 
                          style={{ width: `${actPct}%` }}
                        />
                      </div>
                      <div className="flex justify-between font-mono text-[11px] font-bold text-[#404040]">
                        <span>{actBarL}</span>
                        <span>{actBarR}</span>
                      </div>
                    </div>
                  )}

                  {/* Chips (e.g. Lecture) */}
                  {act.hasChips && actChips.length > 0 && (
                    <div className="flex gap-1.5 flex-wrap pt-1">
                      {actChips.map((chip, cIdx) => (
                        <span 
                          key={cIdx}
                          className="font-mono text-[11px] font-bold bg-white text-[#0a0a0a] rounded-[8px] px-2 py-1 shadow-sm border border-black/5"
                        >
                          {String(chip)}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Dots Indicator (e.g. Cycles) */}
                  {act.hasDots && actDots.length > 0 && (
                    <div className="flex gap-1.5 pt-1">
                      {actDots.map((dot, dIdx) => (
                        <span 
                          key={dIdx}
                          className="w-2.5 h-2.5 rounded-full transition-colors"
                          style={{ backgroundColor: dot ? '#0a0a0a' : '#c4c4c4' }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-[#f5f5f5] rounded-[24px] p-5 flex flex-col gap-2.5">
            <span className="font-mono text-[11px] font-bold tracking-[2px] text-[#525252] uppercase">
              {presence.label}
            </span>

            {/* Big Title */}
            <div className="flex items-center gap-3">
              {presence.kind === 'music' && (presence.art || presence.secArt) && (
                <div className="w-14 h-14 rounded-[14px] overflow-hidden shadow-md shrink-0 border border-black/10">
                  <img 
                    src={getSafeTrackArt(presence.art || presence.secArt)} 
                    alt={presence.big || 'Album'} 
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                </div>
              )}
              <div className="flex flex-col min-w-0">
                <span 
                  className="font-extrabold tracking-tight text-[#0a0a0a] leading-tight select-text truncate"
                  style={{ fontSize: `${presence.kind === 'focus' ? Math.min(presence.bigSize || 56, 34) : Math.min(presence.bigSize || 36, 22)}px` }}
                >
                  {presence.big}
                </span>
                <span className="text-[14px] text-[#525252] mt-0.5 truncate">
                  {presence.sub}
                </span>
              </div>
            </div>

            {/* Progress Bar (if hasBar) */}
            {presence.hasBar && (
              <div className="flex flex-col gap-2 pt-1">
                <div className="h-2 rounded-[4px] bg-[#d4d4d4] overflow-hidden">
                  <div 
                    className="h-full rounded-[4px] bg-[#0a0a0a] transition-all duration-500" 
                    style={{ width: `${Number.isFinite(Number(presence.pct)) ? presence.pct : 0}%` }}
                  />
                </div>
                <div className="flex justify-between font-mono text-[12px] font-bold text-[#404040]">
                  <span>{presence.barL}</span>
                  <span>{presence.barR}</span>
                </div>
              </div>
            )}

            {/* Chips (e.g. Lecture) */}
            {presence.hasChips && Array.isArray(presence.chips) && presence.chips.length > 0 && (
              <div className="flex gap-2 flex-wrap pt-1">
                {presence.chips.map((chip, idx) => (
                  <span 
                    key={idx}
                    className="font-mono text-[12px] font-bold bg-white text-[#0a0a0a] rounded-[10px] px-2.5 py-1.5 shadow-sm"
                  >
                    {String(chip)}
                  </span>
                ))}
              </div>
            )}

            {/* Dots Indicator (e.g. Cycles or Habits) */}
            {presence.hasDots && Array.isArray(presence.dots) && presence.dots.length > 0 && (
              <div className="flex gap-2 pt-1">
                {presence.dots.map((dot, idx) => (
                  <span 
                    key={idx}
                    className="w-3 h-3 rounded-full transition-colors"
                    style={{ backgroundColor: dot ? '#0a0a0a' : '#c4c4c4' }}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Shared Weekly Schedule Link (Flat borderless row, zero capsule/box) */}
        {selectedFriend.user?.hasSharedScheduleWithMe && (
          <button
            type="button"
            onClick={() => {
              if (onOpenFriendSchedule) {
                onOpenFriendSchedule({
                  name: friendName,
                  avatar: selectedFriend.user?.avatar,
                  habits: selectedFriend.user?.weeklySchedule || []
                });
                handleCloseSelectedSheet();
              }
            }}
            className="w-full px-1 py-1 flex items-center justify-between text-start text-[#404040] hover:text-[#0a0a0a] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <CalendarDays size={15} className="text-[#0a0a0a] shrink-0" />
              <span className="text-[13px] font-semibold leading-tight">
                {isRtl ? 'الجدول الأسبوعي' : 'Weekly Schedule'}
              </span>
              {Array.isArray(selectedFriend.user?.weeklySchedule) && selectedFriend.user.weeklySchedule.length > 0 && (
                <span className="text-[12px] text-[#71717a]">
                  · {selectedFriend.user.weeklySchedule.length}
                </span>
              )}
            </div>
            <ChevronRight size={15} className={`text-[#71717a] shrink-0 ${isRtl ? 'rotate-180' : ''}`} />
          </button>
        )}

        {/* Secondary Section (e.g. Spotify Track card) */}
        {presence.hasSec && Boolean(presence.secTitle) && (!presence.hasMultiple || !presence.activities?.some(a => a?.kind === 'music')) && (
          <div className="flex items-center gap-3 border-2 border-[#e5e5e5] rounded-[20px] p-2.5 px-3">
            <div className="w-11 h-11 rounded-[12px] bg-[#0a0a0a] text-white flex items-center justify-center shrink-0 overflow-hidden relative border border-black/10">
              {presence.secArt ? (
                <img 
                  src={getSafeTrackArt(presence.secArt)} 
                  alt={presence.secTitle || 'Spotify'} 
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                />
              ) : (
                <Music size={18} />
              )}
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <span className="text-[14px] font-bold text-[#0a0a0a] truncate leading-tight">
                {presence.secTitle}
              </span>
              <span className="text-[12px] text-[#525252] truncate leading-tight">
                {presence.secSub}
              </span>
              <div className="h-1 rounded-full bg-[#d4d4d4] overflow-hidden mt-0.5">
                <div 
                  className="h-full rounded-full bg-[#0a0a0a]"
                  style={{ width: `${Number.isFinite(Number(presence.secPct)) ? presence.secPct : 0}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => showToast(`Listening along to ${presence.secTitle}...`)}
              className="h-9 px-3.5 rounded-full bg-[#f0f0f0] hover:bg-[#e4e4e7] font-bold text-[13px] text-[#0a0a0a] transition-all cursor-pointer active:scale-95 shrink-0"
            >
              Listen along
            </button>
          </div>
        )}

        {/* Birthday Wish Banner (when today is this friend's birthday) */}
        {selectedFriend.user?.isBirthdayToday && (
          <button
            type="button"
            disabled={nudgingFriendUser === selectedFriend.user?.username}
            onClick={() => {
              const targetUser = selectedFriend.user?.username;
              if (targetUser) {
                setNudgingFriendUser(targetUser);
                setTimeout(() => setNudgingFriendUser(null), 3000);
                apiFetch('/api/friends/nudge', {
                  method: 'POST',
                  body: JSON.stringify({ username: targetUser, type: 'birthday' })
                }).catch(() => {});
              }
              showToast(`Sent Birthday wishes to ${friendName}!`);
            }}
            className="w-full py-3.5 px-4 rounded-2xl bg-[#E5C890] hover:bg-[#dec080] text-[#111113] font-bold text-sm flex items-center justify-center gap-2 transition-colors active:scale-[0.98] cursor-pointer disabled:opacity-50"
          >
            <Cake size={16} strokeWidth={2.2} />
            <span>{nudgingFriendUser === selectedFriend.user?.username ? 'Birthday wish sent!' : `Wish ${friendName} Happy Birthday`}</span>
          </button>
        )}

        {/* Main Action Buttons */}
        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            disabled={nudgingFriendUser === selectedFriend.user?.username}
            onClick={() => {
              const targetUser = selectedFriend.user?.username;

              if (targetUser) {
                setNudgingFriendUser(targetUser);
                setTimeout(() => setNudgingFriendUser(null), 3000);
                apiFetch('/api/friends/nudge', {
                  method: 'POST',
                  body: JSON.stringify({ 
                    username: targetUser, 
                    type: presence?.kind === 'habit' ? 'cheer' : 'study' 
                  })
                }).catch(() => {});
              }

              if (onJoinSession) {
                onJoinSession({
                  friendName: friendName,
                  friendUsername: selectedFriend.user?.username,
                  presence: presence,
                  sessionData: presence?.sessionData
                });
                onClose();
              } else {
                showToast(`${presence?.action || 'Activity'} with ${friendName}!`);
              }
            }}
            className="flex-1 h-[54px] rounded-full bg-[#0a0a0a] text-white font-bold text-[16px] flex items-center justify-center active:scale-[0.98] hover:bg-black/90 transition-all cursor-pointer shadow-lg disabled:opacity-50"
          >
            {nudgingFriendUser === selectedFriend.user?.username ? (isRtl ? 'تم الإرسال' : 'Sent!') : (presence?.action || 'Ask to study')}
          </button>
          <button
            type="button"
            disabled={nudgingFriendUser === selectedFriend.user?.username}
            onClick={() => {
              const targetUser = selectedFriend.user?.username;
              if (targetUser) {
                setNudgingFriendUser(targetUser);
                setTimeout(() => setNudgingFriendUser(null), 3000);
                apiFetch('/api/friends/nudge', {
                  method: 'POST',
                  body: JSON.stringify({ username: targetUser, type: 'nudge' })
                }).catch(() => {});
              }
              showToast(`Nudge sent to ${friendName}!`);
            }}
            className="w-[110px] h-[54px] rounded-full border-2 border-[#0a0a0a] text-[#0a0a0a] font-bold text-[16px] flex items-center justify-center active:scale-[0.98] hover:bg-black/5 transition-all cursor-pointer disabled:opacity-50"
          >
            {nudgingFriendUser === selectedFriend.user?.username ? (isRtl ? 'تم' : 'Sent') : 'Nudge'}
          </button>
        </div>

        {/* Together this week footer */}
        <span className="text-[13px] text-[#525252] text-center select-none pt-0.5">
          Together this week: {presence?.together || '0h'}
        </span>
      </div>
    );
  };

  // IF OPENED DIRECTLY FOR A SPECIFIC FRIEND'S STATUS (e.g. from the home screen widget):
  // Render ONLY the white presence sheet and backdrop over the home screen
  if (initialSelectedFriend && selectedFriend) {
    return (
      <div 
        dir={isRtl ? 'rtl' : 'ltr'} 
        className="fixed inset-0 z-[10030] flex flex-col justify-end font-sans select-none"
      >
        {/* Toast banner */}
        {toastMessage && (
          <div className="fixed top-6 z-[10040] left-1/2 -translate-x-1/2 bg-white text-black px-4 py-2 rounded-full font-bold text-xs shadow-2xl animate-in fade-in slide-in-from-top-4 duration-150">
            {toastMessage}
          </div>
        )}

        {/* Backdrop */}
        <div
          onClick={handleCloseSelectedSheet}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 cursor-pointer"
        />

        {/* The White Presence Sheet */}
        {renderWhitePresenceSheet()}
      </div>
    );
  }

  // OTHERWISE: FULL FRIENDS TAB
  return (
    <div 
      dir={isRtl ? 'rtl' : 'ltr'} 
      className="fixed inset-0 z-[10005] bg-black overflow-y-auto overscroll-y-contain font-sans"
      style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
    >
      {/* Toast banner */}
      {toastMessage && (
        <div className="fixed top-6 z-[10040] left-1/2 -translate-x-1/2 bg-white text-black px-4 py-2 rounded-full font-bold text-xs shadow-2xl animate-in fade-in slide-in-from-top-4 duration-150">
          {toastMessage}
        </div>
      )}

      {/* Main Container */}
      <div className="w-full max-w-md min-h-full mx-auto px-5 pt-[calc(env(safe-area-inset-top,0px)+2rem)] sm:pt-[calc(env(safe-area-inset-top,0px)+2.5rem)] pb-[calc(env(safe-area-inset-bottom,0px)+3rem)] flex flex-col justify-between relative">
        
        {/* ========================================================= */}
        {/* VIEW 1: MAIN FRIENDS LIST & PRESENCE STORY BAR            */}
        {/* ========================================================= */}
        {view === 'main' && (
          <div className="flex-1 flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0"
                  aria-label="Back"
                >
                  <ChevronLeft size={19} className={isRtl ? 'rotate-180' : ''} />
                </button>
                <div className="flex items-center gap-2 min-w-0">
                  <h1 className="text-[26px] sm:text-3xl font-black tracking-tight text-white truncate">
                    {t('friendsTitle')}
                  </h1>
                  {!isEmpty && (
                    <span className="text-[9px] font-bold tracking-wider text-[#b3b3b3] bg-[#171717] rounded-full px-2 py-0.5 uppercase shrink-0">
                      {activeFriendsCount} ACTIVE
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {onOpenStudyGroup && (
                  <button
                    type="button"
                    onClick={onOpenStudyGroup}
                    className="h-9 px-3 rounded-full border border-white/[0.16] text-white/85 hover:bg-white hover:text-black text-[11.5px] font-medium flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer shrink-0"
                    aria-label="Study Rooms"
                  >
                    <Users size={13} />
                    <span>Rooms</span>
                  </button>
                )}
                {/* Add Friend Button */}
                <button
                  type="button"
                  onClick={() => setView('add')}
                  className="w-9 h-9 rounded-full bg-white text-black flex items-center justify-center font-bold hover:bg-white/90 shadow-lg active:scale-95 transition-all cursor-pointer shrink-0"
                  title={t('addFriendTitle')}
                  aria-label={t('addFriendTitle')}
                >
                  <Plus size={20} strokeWidth={2.8} />
                </button>
              </div>
            </div>

            {/* Top Horizontal Presence Avatar Bar (Story Ring Bar) */}
            {loading ? (
              <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-3 mb-3 -mx-2 px-2 animate-pulse">
                {[1, 2, 3, 4, 5].map((idx) => (
                  <div key={idx} className="flex flex-col items-center gap-1.5 shrink-0">
                    <div className="w-[58px] h-[58px] rounded-full bg-white/[0.06] border border-white/5" />
                    <div className="w-10 h-2 bg-white/[0.05] rounded-full" />
                  </div>
                ))}
              </div>
            ) : !isEmpty && friendsWithPresence.length > 0 && (
              <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-3 mb-3 -mx-2 px-2">
                {friendsWithPresence.map((f) => {
                  const ring = getRingStyle(f.presence.kind, f.presence.pct);
                  return (
                    <button
                      key={`story-${f.friendshipId}`}
                      type="button"
                      onClick={() => {
                        setSelectedFriend(f);
                        setShowManageSheet(false);
                      }}
                      className="flex flex-col items-center gap-1.5 shrink-0 w-[52px] cursor-pointer group active:scale-95 transition-transform"
                    >
                      <div 
                        className="relative w-[50px] h-[50px] rounded-full flex items-center justify-center shrink-0"
                        style={ring}
                      >
                        <div className="w-full h-full rounded-full bg-[#1a1a1a] flex items-center justify-center text-white font-bold text-base overflow-hidden">
                          <AvatarIcon name={f.user?.avatar || 'user'} size={22} className="text-white" />
                        </div>
                        {f.presence.hasMusicBadge && (
                          <span className="absolute -bottom-0.5 -right-0.5 w-[18px] h-[18px] rounded-full bg-white border-2 border-black flex items-center justify-center text-black shadow-md">
                            <Music size={9} strokeWidth={3} />
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-bold tracking-wider text-[#b3b3b3] group-hover:text-white transition-colors truncate max-w-full text-center">
                        {f.presence.tag}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* In-list Search Filter */}
            {!isEmpty && (
              <div className="relative flex items-center mb-5">
                <span className="absolute left-4 text-white/30 font-mono text-sm font-bold pointer-events-none select-none">
                  @
                </span>
                <input
                  type="text"
                  value={listFilter}
                  onChange={(e) => setListFilter(e.target.value)}
                  placeholder={t('searchUsername')}
                  className="w-full bg-[#121214] border border-white/10 focus:border-white/30 pl-9 pr-4 py-3 rounded-2xl text-white text-sm outline-none transition-all placeholder:text-white/30 font-medium"
                />
                {listFilter && (
                  <button
                    type="button"
                    onClick={() => setListFilter('')}
                    className="absolute right-3 w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-white/40 hover:text-white cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            )}

            {/* Loading State: Sleek Skeleton Rows */}
            {loading ? (
              <div className="flex-1 flex flex-col gap-3 py-1 animate-pulse">
                {[1, 2, 3, 4, 5].map((idx) => (
                  <div
                    key={idx}
                    className="bg-[#0d0d0d] border border-white/5 rounded-[22px] px-3.5 py-3 h-[76px] flex items-center justify-between select-none"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-[48px] h-[48px] rounded-full bg-white/[0.06] shrink-0" />
                      <div className="flex flex-col gap-2 min-w-0 flex-1 pr-2">
                        <div className="h-4 w-28 bg-white/[0.08] rounded-md" />
                        <div className="h-3 w-40 bg-white/[0.04] rounded-md" />
                      </div>
                    </div>
                    <div className="h-4 w-12 bg-white/[0.05] rounded-md shrink-0" />
                  </div>
                ))}
              </div>
            ) : error && isEmpty ? (
              /* ERROR STATE: Failed to fetch with retry or login button */
              <div className="flex-1 flex flex-col items-center justify-center text-center my-auto py-8">
                <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-4">
                  <AlertCircle size={28} />
                </div>
                <p className="text-sm text-white/80 max-w-xs mb-5 font-medium leading-relaxed">{error}</p>
                {isAuthError ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenSignIn) onOpenSignIn();
                      else if (typeof window !== 'undefined') {
                        window.dispatchEvent(new CustomEvent('bokra-open-auth'));
                      }
                    }}
                    className="px-6 py-2.5 rounded-full bg-white text-black text-xs font-black shadow-lg hover:bg-white/90 active:scale-95 transition-all cursor-pointer"
                  >
                    {isRtl ? 'تسجيل الدخول' : 'Sign In'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => loadFriends(true)}
                    className="px-5 py-2.5 rounded-full bg-white text-black text-xs font-black shadow-lg hover:bg-white/90 active:scale-95 transition-all cursor-pointer"
                  >
                    {isRtl ? 'إعادة المحاولة' : 'Try Again'}
                  </button>
                )}
              </div>
            ) : isEmpty ? (
              /* EMPTY STATE: Study is better together */
              <div className="flex-1 flex flex-col items-center justify-center text-center my-auto py-6">
                <div className="relative w-48 h-48 rounded-full border border-white/10 flex items-center justify-center my-4">
                  <div className="w-32 h-32 rounded-full border border-white/15 flex items-center justify-center">
                    <button
                      type="button"
                      onClick={() => setView('add')}
                      className="w-16 h-16 rounded-full bg-white text-black flex items-center justify-center shadow-2xl active:scale-95 transition-transform cursor-pointer"
                    >
                      <Plus size={28} strokeWidth={2.8} />
                    </button>
                  </div>
                </div>

                <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight mb-2">
                  {t('studyTogetherTitle')}
                </h2>
                <p className="text-xs sm:text-sm text-white/50 max-w-xs leading-relaxed mb-7">
                  {t('studyTogetherDesc')}
                </p>

                <div className="w-full flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={() => setView('add')}
                    className="w-full py-4 rounded-full bg-white text-black font-bold text-sm shadow-xl hover:bg-white/90 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    {t('addByUsername')}
                  </button>
                  <button
                    type="button"
                    onClick={handleShare}
                    className="w-full py-4 rounded-full border border-white/20 text-white font-bold text-sm hover:bg-white/5 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    {t('shareInviteLink')}
                  </button>
                </div>
              </div>
            ) : (
              /* POPULATED LIST */
              <div className="flex-1 flex flex-col gap-5">
                {/* Requests Section */}
                {incoming.length > 0 && (
                  <div className="flex flex-col gap-2.5">
                    <span className="text-[10px] font-bold tracking-widest text-white/40 uppercase px-1">
                      {t('requests')} · {incoming.length}
                    </span>
                    {incoming.map((item) => (
                      <div 
                        key={item.friendshipId}
                        className="bg-white text-black rounded-3xl p-3.5 flex items-center justify-between shadow-2xl animate-in fade-in duration-150"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-full bg-black text-white flex items-center justify-center shrink-0 overflow-hidden">
                            <AvatarIcon name={item.user?.avatar || 'user'} size={22} className="text-white" />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-bold text-black text-base truncate leading-tight">
                              {item.user?.name || item.user?.username}
                            </span>
                            <span className="text-black/50 text-xs font-mono truncate leading-tight mt-0.5">
                              @{item.user?.username}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleRespond(item.friendshipId, 'accept')}
                            className="bg-black text-white px-4 py-2 rounded-full text-xs font-bold hover:bg-black/90 active:scale-95 transition-all cursor-pointer"
                          >
                            {t('accept')}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRespond(item.friendshipId, 'decline')}
                            className="w-8 h-8 rounded-full border border-black/15 flex items-center justify-center text-black/70 hover:text-black active:scale-90 transition-all cursor-pointer"
                            aria-label={t('decline')}
                          >
                            <X size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Friends Section */}
                <div className="flex flex-col gap-2.5">
                  <span className="text-[10px] font-bold tracking-widest text-white/40 uppercase px-1">
                    {t('friendsTitle')} · {filteredFriends.length}
                  </span>

                  {filteredFriends.length === 0 ? (
                    <div className="py-12 text-center text-white/30 text-xs">
                      No friends found matching &ldquo;{listFilter}&rdquo;
                    </div>
                  ) : (
                    filteredFriends.map((f) => {
                      const ring = getRingStyle(f.presence.kind, f.presence.pct);
                      return (
                        <div
                          key={f.friendshipId}
                          onClick={() => {
                            setSelectedFriend(f);
                            setShowManageSheet(false);
                          }}
                          className="bg-[#0d0d0d] hover:bg-white/[0.04] border border-[#2a2a2a] rounded-[22px] px-3.5 py-3 h-[76px] flex items-center justify-between cursor-pointer active:scale-[0.99] transition-all select-none"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            {/* Avatar with Ring */}
                            <div 
                              className="relative w-[48px] h-[48px] rounded-full flex items-center justify-center shrink-0"
                              style={ring}
                            >
                              <div className="w-full h-full rounded-full bg-[#1a1a1a] text-white flex items-center justify-center font-bold text-base uppercase overflow-hidden">
                                <AvatarIcon name={f.user?.avatar || 'user'} size={22} className="text-white" />
                              </div>
                              {f.presence.hasMusicBadge && (
                                <span className="absolute -bottom-0.5 -right-0.5 w-[18px] h-[18px] rounded-full bg-white border-2 border-[#0d0d0d] flex items-center justify-center text-black shadow-md">
                                  <Music size={9} strokeWidth={3} />
                                </span>
                              )}
                            </div>

                            <div className="flex flex-col min-w-0 flex-1 pr-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-bold text-white text-[16px] truncate leading-tight">
                                  {f.displayName}
                                </span>
                                {(f.user?.isAdmin || ['omar', 'helbawy', 'omarelhelbawy'].includes(String(f.user?.username || '').toLowerCase())) && (
                                  <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 shrink-0 ml-0.5" title="Verified">
                                    <Check size={8} strokeWidth={3.5} />
                                  </span>
                                )}
                                {f.user?.isBirthdayToday && (
                                  <span
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#E5C890]/15 text-[#E5C890] border border-[#E5C890]/35 text-[9px] font-mono font-bold shrink-0"
                                    title="Birthday today"
                                  >
                                    <Cake size={9} strokeWidth={2.2} />
                                    <span>Birthday</span>
                                  </span>
                                )}
                                {pinnedFriendUsername && (pinnedFriendUsername.toLowerCase() === (f.user?.username || f.displayName || '').toLowerCase()) && (
                                  <Pin size={12} className="text-white/50 fill-white/20 shrink-0" title="Pinned to Home" />
                                )}
                              </div>
                              <span className="text-[#b3b3b3] text-[13px] truncate leading-tight mt-0.5">
                                {f.presence.line}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0 pl-1">
                            {f.user?.hasSharedScheduleWithMe && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (onOpenFriendSchedule) {
                                    onOpenFriendSchedule({
                                      name: f.displayName,
                                      avatar: f.user?.avatar,
                                      habits: f.user?.weeklySchedule || []
                                    });
                                  }
                                }}
                                className="p-1 text-white/45 hover:text-white transition-colors cursor-pointer active:scale-90"
                                title={isRtl ? 'عرض جدول الأسبوع' : 'View Weekly Schedule'}
                              >
                                <CalendarDays size={15} />
                              </button>
                            )}
                            <span className="font-mono text-[14px] font-bold text-white">
                              {f.presence.right}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Bottom Card: Your Username (Distinguished for Creator / Developer) */}
            {myUsername && (
              <div className={`mt-8 rounded-3xl p-3.5 sm:p-4 flex items-center justify-between gap-3 shadow-2xl transition-all ${
                isAdmin 
                  ? 'bg-[#12100b] border border-amber-500/30' 
                  : 'bg-[#0c0c0e] border border-white/10'
              }`}>
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-base uppercase shrink-0 overflow-hidden ${
                    isAdmin 
                      ? 'bg-[#1c1810] text-amber-300 border border-amber-500/40' 
                      : 'bg-black text-white border border-white/15'
                  }`}>
                    <AvatarIcon name={myAvatar || 'user'} size={20} className={isAdmin ? 'text-amber-300' : 'text-white'} />
                  </div>
                  <div className="flex flex-col min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-sm font-bold font-mono text-white truncate">
                        @{myUsername}
                      </span>
                      {isAdmin && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-400 border border-amber-500/30 text-[9px] font-mono font-bold tracking-wider uppercase shrink-0">
                          DEV
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-mono truncate text-white/40 mt-0.5">
                      {isAdmin ? (isRtl ? 'المطور' : 'Developer') : t('yourUsername')}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyUsername}
                    className="px-3 py-1.5 rounded-full border border-white/20 text-white font-bold text-xs hover:bg-white/10 active:scale-95 transition-all cursor-pointer flex items-center gap-1"
                  >
                    {copied ? <Check size={12} className="text-green-400" /> : <Copy size={12} />}
                    <span>{t('copy')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleShare}
                    className="px-3 py-1.5 rounded-full bg-white text-black font-bold text-xs hover:bg-white/90 active:scale-95 transition-all cursor-pointer flex items-center gap-1"
                  >
                    <Share2 size={12} />
                    <span>{t('share')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* VIEW 2: ADD FRIEND SCREEN                                 */}
        {/* ========================================================= */}
        {view === 'add' && (
          <div className="flex-1 flex flex-col justify-between animate-in fade-in slide-in-from-right-4 duration-200">
            <div>
              {/* Header */}
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                  {t('addFriendTitle')}
                </h2>
                <button
                  type="button"
                  onClick={() => setView('main')}
                  className="text-sm font-bold text-white/60 hover:text-white transition-colors cursor-pointer"
                >
                  {t('cancel')}
                </button>
              </div>

              {/* Exact-match Search Input */}
              <div className="relative flex items-center mb-6">
                <span className="absolute left-4 text-white/30 font-mono text-base font-bold pointer-events-none select-none">
                  @
                </span>
                <input
                  type="text"
                  autoFocus
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="username"
                  className="w-full bg-[#0c0c0e] border border-white/15 focus:border-white/40 pl-9 pr-10 py-3.5 rounded-2xl text-white text-base font-mono font-bold outline-none transition-all placeholder:text-white/20"
                />
                {searching ? (
                  <div className="absolute right-4 flex items-center justify-center">
                    <span className="w-2.5 h-2.5 rounded-full bg-white/40 animate-ping" />
                  </div>
                ) : searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3.5 w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-white/40 hover:text-white cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                ) : null}
              </div>

              {/* Skeleton Searching Result Card */}
              {searching && (
                <div className="bg-[#121214] border border-white/10 rounded-3xl p-4 flex items-center justify-between animate-pulse mb-6 select-none">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-white/[0.08]" />
                    <div className="flex flex-col gap-2">
                      <div className="w-28 h-4 bg-white/[0.08] rounded-md" />
                      <div className="w-36 h-3 bg-white/[0.04] rounded-md" />
                    </div>
                  </div>
                  <div className="w-20 h-9 bg-white/[0.08] rounded-full" />
                </div>
              )}

              {/* Result States */}
              {searchPerformed && !searching && (
                <div className="flex flex-col gap-4">
                  {searchResult?.user ? (
                    <div className="flex flex-col gap-2">
                      <span className="text-[10px] font-bold tracking-widest text-white/40 uppercase px-1">
                        RESULT
                      </span>
                      <div className="bg-white text-black rounded-3xl p-4 flex items-center justify-between shadow-2xl">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-full bg-black text-white flex items-center justify-center shrink-0 overflow-hidden">
                            <AvatarIcon name={searchResult.user.avatar || 'user'} size={22} className="text-white" />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-bold text-black text-base truncate leading-tight">
                              {searchResult.user.name || searchResult.user.username}
                            </span>
                            <span className="text-black/50 text-xs font-mono truncate leading-tight mt-0.5">
                              @{searchResult.user.username}
                            </span>
                          </div>
                        </div>

                        {/* Status Button */}
                        <div className="shrink-0">
                          {searchResult.relation === 'friends' ? (
                            <span className="px-4 py-2 rounded-full bg-black/10 text-black/70 font-bold text-xs select-none">
                              {t('alreadyFriends')}
                            </span>
                          ) : searchResult.relation === 'pending_sent' ? (
                            <span className="px-4 py-2 rounded-full bg-black/10 text-black/40 font-bold text-xs select-none">
                              {t('requested')}
                            </span>
                          ) : searchResult.relation === 'pending_received' ? (
                            <button
                              type="button"
                              onClick={() => handleRespond(searchResult.friendshipId, 'accept')}
                              className="px-4 py-2 rounded-full bg-black text-white font-bold text-xs hover:bg-black/90 active:scale-95 transition-all cursor-pointer"
                            >
                              {t('accept')}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={requestSending}
                              onClick={() => handleSendRequest(searchResult.user.username)}
                              className="px-5 py-2 rounded-full bg-black text-white font-bold text-xs hover:bg-black/90 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                            >
                              {requestSending ? 'Sending...' : t('add')}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* NOT FOUND OR ERROR STATE */
                    <div className="bg-[#0c0c0e] border border-white/10 rounded-2xl p-4 flex flex-col items-center gap-3 text-white/60 text-xs sm:text-sm text-center leading-relaxed">
                      <span>{searchError || t('userNotFound')}</span>
                      {searchError && (searchError.includes('Session') || searchError.includes('الجلسة') || searchError.includes('تسجيل الدخول')) && (
                        <button
                          type="button"
                          onClick={() => {
                            if (onOpenSignIn) onOpenSignIn();
                            else if (typeof window !== 'undefined') {
                              window.dispatchEvent(new CustomEvent('bokra-open-auth'));
                            }
                          }}
                          className="px-5 py-2 rounded-full bg-white text-black text-xs font-bold hover:bg-white/90 active:scale-95 transition-all cursor-pointer shadow-md mt-1"
                        >
                          {isRtl ? 'تسجيل الدخول الآن' : 'Sign In Now'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Card: Your Username */}
            {myUsername && (
              <div className="bg-[#0c0c0e] border border-white/10 rounded-3xl p-4 flex items-center justify-between shadow-2xl mt-8">
                <div className="flex flex-col min-w-0">
                  <span className="text-[10px] font-bold tracking-widest text-white/40 uppercase">
                    {t('yourUsername')}
                  </span>
                  <span className="text-base font-black font-mono text-white truncate mt-0.5">
                    @{myUsername}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyUsername}
                    className="px-3.5 py-2 rounded-full border border-white/20 text-white font-bold text-xs hover:bg-white/10 active:scale-95 transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    {copied ? <Check size={12} className="text-green-400" /> : <Copy size={12} />}
                    <span>{t('copy')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleShare}
                    className="px-3.5 py-2 rounded-full bg-white text-black font-bold text-xs hover:bg-white/90 active:scale-95 transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <Share2 size={12} />
                    <span>{t('share')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* VIEW 3: PRIVACY SCREEN                                    */}
        {/* ========================================================= */}
        {view === 'privacy' && (
          <div className="flex-1 flex flex-col justify-between animate-in fade-in slide-in-from-right-4 duration-200">
            <div className="flex flex-col gap-6">
              {/* Header */}
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                  {t('privacy')}
                </h2>
                <button
                  type="button"
                  onClick={() => setView('main')}
                  className="text-sm font-bold text-white/60 hover:text-white transition-colors cursor-pointer"
                >
                  {t('done')}
                </button>
              </div>

              {/* Ghost Mode Card */}
              <div className="bg-white text-black rounded-3xl p-4 flex items-center justify-between shadow-2xl">
                <div className="flex flex-col pr-4">
                  <span className="text-base font-bold text-black leading-tight">
                    {t('ghostMode')}
                  </span>
                  <span className="text-xs text-black/50 leading-relaxed mt-1">
                    {t('ghostModeDesc')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !ghostMode;
                    setGhostMode(next);
                    savePrivacy(next, privacySettings);
                  }}
                  className={`w-12 h-7 rounded-full p-1 transition-colors duration-200 cursor-pointer shrink-0 ${
                    ghostMode ? 'bg-black' : 'bg-black/20'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-200 ${
                      ghostMode ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Share with Friends Card */}
              <div className="flex flex-col gap-2">
                <span className="text-[10px] font-bold tracking-widest text-white/40 uppercase px-1">
                  {t('shareWithFriends')}
                </span>
                <div className="bg-white text-black rounded-3xl p-4 divide-y divide-black/10 shadow-2xl flex flex-col">
                  {[
                    { key: 'focusSessions', label: t('focusSessions'), desc: t('focusSessionsDesc') },
                    { key: 'focusFlights', label: t('focusFlights'), desc: t('focusFlightsDesc') },
                    { key: 'scheduledHabits', label: t('scheduledHabits'), desc: t('scheduledHabitsDesc') },
                    { key: 'spotify', label: t('spotify'), desc: t('spotifyDesc') },
                    { key: 'habits', label: t('habits'), desc: t('habitsDesc') },
                  ].map((item) => {
                    const active = privacySettings[item.key];
                    return (
                      <div key={item.key} className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between">
                        <div className="flex flex-col pr-4">
                          <span className="text-sm font-bold text-black leading-tight">
                            {item.label}
                          </span>
                          <span className="text-[11px] text-black/50 leading-tight mt-0.5">
                            {item.desc}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const next = { ...privacySettings, [item.key]: !active };
                            if (item.key === 'scheduledHabits') next.lectures = next.scheduledHabits;
                            setPrivacySettings(next);
                            savePrivacy(ghostMode, next);
                          }}
                          className={`w-12 h-7 rounded-full p-1 transition-colors duration-200 cursor-pointer shrink-0 ${
                            active ? 'bg-black' : 'bg-black/20'
                          }`}
                        >
                          <div
                            className={`w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-200 ${
                              active ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
                <span className="text-[11px] text-white/40 px-1 mt-1">
                  {t('privacyNote')}
                </span>
              </div>

              {/* Blocked List Section */}
              {blocked.length > 0 && (
                <div className="flex flex-col gap-2 mt-2">
                  <span className="text-[10px] font-bold tracking-widest text-white/40 uppercase px-1">
                    {t('blocked')} · {blocked.length}
                  </span>
                  {blocked.map((item) => (
                    <div
                      key={item.friendshipId}
                      className="bg-[#0c0c0e] border border-white/10 rounded-2xl p-3.5 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center shrink-0 overflow-hidden">
                          <AvatarIcon name={item.user?.avatar || 'user'} size={20} className="text-white" />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="font-bold text-white text-sm truncate leading-tight">
                            {item.user?.name || item.user?.username}
                          </span>
                          <span className="text-white/40 text-xs font-mono truncate leading-tight mt-0.5">
                            @{item.user?.username}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveOrBlock(item.friendshipId, 'unblock')}
                        className="px-4 py-1.5 rounded-full border border-white/20 text-white font-bold text-xs hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                      >
                        {t('unblock')}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

      </div>

      {/* ========================================================= */}
      {/* RICH WHITE BOTTOM SHEET: FRIEND PRESENCE & ACTIVITY       */}
      {/* (Rendered when clicked from inside the full friends list) */}
      {/* ========================================================= */}
      {selectedFriend && (
        <div className="fixed inset-0 z-[10030] flex flex-col justify-end">
          {/* Backdrop */}
          <div
            onClick={handleCloseSelectedSheet}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 cursor-pointer"
          />

          {/* The White Presence Sheet */}
          {renderWhitePresenceSheet()}
        </div>
      )}
    </div>
  );
}
