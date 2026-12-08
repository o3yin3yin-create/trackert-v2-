'use client';

import React from 'react';
import {
  BarChart2,
  BookOpen,
  CalendarCheck2,
  Check,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Info,
  Loader2,
  LogOut,
  Mail,
  Palette,
  Radio,
  RotateCcw,
  Share2,
  Shield,
  ShieldAlert,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react';
import AvatarIcon from './AvatarIcon';
import PushNotificationsCard from './PushNotificationsCard';

function MonochromeRow({
  icon: Icon,
  iconClassName = '',
  title,
  subtitle,
  meta,
  trailing,
  onClick,
  href,
  danger = false,
  disabled = false,
}) {
  const inner = (
    <>
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
            danger
              ? 'bg-white/[0.05] text-red-400/90'
              : 'bg-white/[0.05] text-white/70'
          }`}
        >
          <Icon size={16} strokeWidth={1.6} className={iconClassName} />
        </div>
        <div className="min-w-0">
          <div
            className={`text-sm font-medium truncate ${
              danger ? 'text-red-400/90' : 'text-white'
            }`}
          >
            {title}
          </div>
          {subtitle && (
            <div className="text-xs text-white/45 truncate mt-0.5">{subtitle}</div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 pl-2">
        {meta && <span className="text-xs font-mono text-white/45">{meta}</span>}
        {trailing !== undefined ? (
          trailing
        ) : (
          <ChevronRight size={15} strokeWidth={1.6} className="text-white/35" />
        )}
      </div>
    </>
  );

  const rowClasses =
    'w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed';

  if (href) {
    return (
      <a href={href} onClick={onClick} className={rowClasses}>
        {inner}
      </a>
    );
  }

  return (
    <button type="button" onClick={onClick} disabled={disabled} className={rowClasses}>
      {inner}
    </button>
  );
}

const SettingsModal = React.memo(function SettingsModal({
  isOpen,
  onClose,
  onPushNav,
  tEn,
  isSignedIn,
  user,
  isMounted,
  avatar,
  isAdmin,
  themeColor,
  hasSpotifyAccess,
  isSpotifyConnected,
  updateInfo,
  appVersion,
  appLinkCopied,
  isClearingCache,
  cacheClearedSuccess,
  onSignOut,
  onAuthAction,
  onResetLocalData,
  onDisconnectSpotify,
  onCheckUpdates,
  onOpenTour,
  onShareApp,
  onClearCache,
  onVersionTap,
  onDismissForLink,
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[10000] bg-black overflow-y-auto text-white animate-in fade-in duration-150">
      <div className="min-h-screen w-full max-w-lg mx-auto px-5 pt-[calc(env(safe-area-inset-top,0px)+2rem)] sm:pt-[calc(env(safe-area-inset-top,0px)+2.5rem)] pb-[calc(env(safe-area-inset-bottom,0px)+2.5rem)] flex flex-col justify-between">
        <div>
          {/* Clean Monochrome Header */}
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/[0.08]">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-white">
                {tEn('settings')}
              </h2>
              <p className="text-xs text-white/45 mt-0.5">Account, rhythm and preferences</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] flex items-center justify-center text-white/65 hover:text-white transition-colors cursor-pointer"
              aria-label={tEn('done')}
            >
              <X size={16} strokeWidth={1.75} />
            </button>
          </div>

          <div className="flex flex-col gap-6 pb-8">
            {/* Group 1: Account */}
            <div className="flex flex-col gap-2">
              <span className="text-xs text-white/45 px-1">{tEn('settingsAccount')}</span>
              {isSignedIn && user ? (
                <div className="rounded-2xl bg-[#0B0B0D] border border-white/[0.08] divide-y divide-white/[0.07] overflow-hidden">
                  <div className="p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-white/[0.06] border border-white/[0.10] flex items-center justify-center shrink-0 overflow-hidden">
                        <AvatarIcon
                          name={isMounted ? avatar : 'user'}
                          size={
                            avatar && (avatar.startsWith('data:') || avatar.startsWith('http'))
                              ? undefined
                              : 20
                          }
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm font-semibold text-white truncate">
                            {user.fullName || user.firstName || 'Explorer'}
                          </span>
                          {isAdmin && (
                            <span className="px-1.5 py-0.5 rounded-md bg-white/[0.08] border border-white/[0.14] text-[10px] font-mono text-white/75 shrink-0">
                              dev
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-white/45 truncate mt-0.5">
                          {user.primaryEmailAddress?.emailAddress || 'bokra companion'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onPushNav('avatar')}
                      className="px-3 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-white transition-colors shrink-0 cursor-pointer"
                    >
                      {tEn('edit')}
                    </button>
                  </div>

                  <MonochromeRow
                    icon={User}
                    title="Your profile"
                    subtitle="Photo, wake-up time, birthday and goals"
                    onClick={() => onPushNav('profile')}
                  />
                  <MonochromeRow
                    danger
                    icon={LogOut}
                    title={tEn('signOut')}
                    onClick={onSignOut}
                    trailing={null}
                  />
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-[#0B0B0D] border border-white/[0.08] flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-white/[0.06] text-white/80 flex items-center justify-center shrink-0">
                        <User size={17} strokeWidth={1.6} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white truncate">
                          {tEn('signInTitle')}
                        </div>
                        <div className="text-xs text-white/45 truncate">{tEn('signInDesc')}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onDismissForLink();
                        onAuthAction();
                      }}
                      className="px-4 py-2 rounded-xl bg-white text-black text-xs font-semibold hover:bg-white/90 transition-colors cursor-pointer shrink-0"
                    >
                      {tEn('signIn')}
                    </button>
                  </div>
                  <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-xs">
                    <span className="text-white/40">{tEn('guestMode')}</span>
                    <button
                      type="button"
                      onClick={onResetLocalData}
                      className="text-white/45 hover:text-red-400 underline underline-offset-2 transition-colors cursor-pointer"
                    >
                      {tEn('resetLocalData')}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Group 2: Preferences */}
            <div className="flex flex-col gap-2">
              <span className="text-xs text-white/45 px-1">{tEn('settingsPreferences')}</span>
              <div className="rounded-2xl bg-[#0B0B0D] border border-white/[0.08] divide-y divide-white/[0.07] overflow-hidden">
                <MonochromeRow
                  icon={Palette}
                  title={tEn('appearance')}
                  subtitle={tEn('appearanceDesc')}
                  onClick={() => onPushNav('appearance')}
                  trailing={
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full border border-white/30"
                        style={{ backgroundColor: themeColor }}
                      />
                      <ChevronRight size={15} strokeWidth={1.6} className="text-white/35" />
                    </div>
                  }
                />

                {(hasSpotifyAccess || isSpotifyConnected) && (
                  <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          isSpotifyConnected
                            ? 'bg-white text-black'
                            : 'bg-white/[0.05] text-white/70'
                        }`}
                      >
                        <Radio size={16} strokeWidth={1.7} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white truncate">
                          {tEn('spotify')}
                        </div>
                        <div className="text-xs text-white/45 truncate mt-0.5">
                          {isSpotifyConnected
                            ? tEn('spotifyLinked')
                            : hasSpotifyAccess
                              ? tEn('spotifySync')
                              : tEn('spotifyBeta')}
                        </div>
                      </div>
                    </div>

                    {isSpotifyConnected ? (
                      <button
                        type="button"
                        onClick={onDisconnectSpotify}
                        className="px-3 py-1.5 rounded-xl text-xs font-medium bg-white/[0.08] hover:bg-red-500/20 text-white/75 hover:text-red-400 transition-colors cursor-pointer shrink-0"
                      >
                        {tEn('disconnect')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (!hasSpotifyAccess) {
                            onPushNav('spotifyInvite');
                          } else {
                            const loginUrl =
                              typeof window !== 'undefined' &&
                              (window.__TAURI_INTERNALS__ || window.location.protocol === 'tauri:')
                                ? 'https://bokra101.vercel.app/api/spotify/login'
                                : '/api/spotify/login';
                            window.location.href = loginUrl;
                          }
                        }}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-white text-black hover:bg-white/90 transition-colors cursor-pointer shrink-0"
                      >
                        {tEn('connect')}
                      </button>
                    )}
                  </div>
                )}
              </div>

              <PushNotificationsCard
                lang="en"
                isSignedIn={Boolean(isSignedIn && user)}
                onAuthRequired={() => {
                  onDismissForLink();
                  onAuthAction();
                }}
              />
            </div>

            {/* Group 3: Activity & Privacy */}
            <div className="flex flex-col gap-2">
              <span className="text-xs text-white/45 px-1">{tEn('settingsActivity')}</span>
              <div className="rounded-2xl bg-[#0B0B0D] border border-white/[0.08] divide-y divide-white/[0.07] overflow-hidden">
                <MonochromeRow
                  icon={BarChart2}
                  title={tEn('analytics')}
                  subtitle="91-day dot matrix, streaks and focus trends"
                  onClick={() => onPushNav('analytics')}
                />
                <MonochromeRow
                  icon={CalendarCheck2}
                  title="Close today"
                  subtitle="Review day, carry tasks and plan bokra"
                  onClick={() => onPushNav('planBokra')}
                />
                <MonochromeRow
                  icon={Users}
                  title={tEn('friendsTitle')}
                  subtitle={tEn('friendsDesc')}
                  onClick={() => onPushNav('friends')}
                />
                <MonochromeRow
                  icon={Shield}
                  title={tEn('privacy')}
                  subtitle="Ghost mode and sharing controls"
                  onClick={() => onPushNav('privacy')}
                />
                <MonochromeRow
                  icon={ShieldAlert}
                  title={tEn('emergencyCards')}
                  subtitle={tEn('emergencyCardsDesc')}
                  onClick={() => onPushNav('cards')}
                />
              </div>
            </div>

            {/* Group 4: App & Support */}
            <div className="flex flex-col gap-2">
              <span className="text-xs text-white/45 px-1">{tEn('settingsAppSupport')}</span>
              <div className="rounded-2xl bg-[#0B0B0D] border border-white/[0.08] divide-y divide-white/[0.07] overflow-hidden">
                <MonochromeRow
                  icon={RotateCcw}
                  iconClassName={updateInfo.isChecking ? 'animate-spin' : ''}
                  title={tEn('checkUpdates')}
                  subtitle={
                    updateInfo.hasUpdate
                      ? `${tEn('newVersionAvailable')} v${updateInfo.latestVersion}`
                      : tEn('updateDesc')
                  }
                  meta={updateInfo.hasUpdate ? undefined : `v${appVersion}`}
                  onClick={() => {
                    onPushNav('update');
                    onCheckUpdates();
                  }}
                  trailing={
                    updateInfo.hasUpdate ? (
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-white text-black text-[10px] font-mono font-semibold">
                          Update
                        </span>
                        <ChevronRight size={15} strokeWidth={1.6} className="text-white/50" />
                      </div>
                    ) : undefined
                  }
                />
                <MonochromeRow
                  icon={Sparkles}
                  title="Quick interactive tour"
                  subtitle="How to add habits, daily tasks and use modals"
                  onClick={onOpenTour}
                />
                <MonochromeRow
                  icon={BookOpen}
                  title={tEn('howToUse')}
                  subtitle={tEn('howToUseDesc')}
                  href="/guide"
                  onClick={onDismissForLink}
                />
                <MonochromeRow
                  icon={Download}
                  title={tEn('downloadApps')}
                  subtitle={tEn('downloadAppsDesc')}
                  href="/download"
                  onClick={onDismissForLink}
                />
                <MonochromeRow
                  icon={appLinkCopied ? Check : Share2}
                  title={appLinkCopied ? tEn('linkCopied') : tEn('shareApp')}
                  subtitle={tEn('shareAppDesc')}
                  onClick={onShareApp}
                  trailing={
                    appLinkCopied ? (
                      <span className="text-xs font-mono text-white/80">Copied</span>
                    ) : undefined
                  }
                />
                <MonochromeRow
                  icon={isClearingCache ? Loader2 : RotateCcw}
                  iconClassName={isClearingCache ? 'animate-spin' : ''}
                  title={cacheClearedSuccess ? tEn('cacheCleared') : tEn('clearCache')}
                  subtitle={tEn('clearCacheDesc')}
                  onClick={onClearCache}
                  disabled={isClearingCache}
                  trailing={
                    cacheClearedSuccess ? (
                      <Check size={16} strokeWidth={2} className="text-white" />
                    ) : undefined
                  }
                />
                {isAdmin && (
                  <MonochromeRow
                    icon={Users}
                    title={tEn('adminDashboard')}
                    onClick={() => onPushNav('admin')}
                  />
                )}
              </div>
            </div>

            {/* Group 5: About */}
            <div className="flex flex-col gap-2">
              <span className="text-xs text-white/45 px-1">{tEn('settingsAbout')}</span>
              <div className="rounded-2xl bg-[#0B0B0D] border border-white/[0.08] divide-y divide-white/[0.07] overflow-hidden">
                <MonochromeRow
                  icon={Info}
                  title={tEn('aboutApp')}
                  subtitle={tEn('aboutAppDesc')}
                  href="/about"
                  onClick={onDismissForLink}
                />
                <MonochromeRow
                  icon={FileText}
                  title={tEn('terms')}
                  subtitle={tEn('termsDesc')}
                  href="/terms"
                  onClick={onDismissForLink}
                />
                <MonochromeRow
                  icon={Shield}
                  title={tEn('securityPrivacy')}
                  subtitle={tEn('securityDesc')}
                  href="/security"
                  onClick={onDismissForLink}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 mt-1">
                <a
                  href="https://www.instagram.com/bokra.101?cplk=MTdsaGE0M3pwejMxeQ%3D%3D&utm_source=qr"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3 rounded-2xl bg-[#0B0B0D] hover:bg-white/[0.06] border border-white/[0.08] flex flex-col items-center gap-1 transition-colors"
                >
                  <ExternalLink size={15} strokeWidth={1.6} className="text-white/60" />
                  <span className="text-[11px] font-medium text-white/75 text-center">
                    {tEn('officialInstagram')}
                  </span>
                  <span className="text-[10px] font-mono text-white/35">@bokra.101</span>
                </a>
                <a
                  href="mailto:bokra.support@gmail.com"
                  className="p-3 rounded-2xl bg-[#0B0B0D] hover:bg-white/[0.06] border border-white/[0.08] flex flex-col items-center gap-1 transition-colors"
                >
                  <Mail size={15} strokeWidth={1.6} className="text-white/60" />
                  <span className="text-[11px] font-medium text-white/75 text-center">
                    {tEn('supportEmail')}
                  </span>
                  <span className="text-[10px] font-mono text-white/35 truncate w-full text-center">
                    bokra.support
                  </span>
                </a>
                <a
                  href="https://www.instagram.com/jj3_xx?igsh=MWVkaGI5ZjNsb3Nreg%3D%3D&utm_source=qr"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3 rounded-2xl bg-[#0B0B0D] hover:bg-white/[0.06] border border-white/[0.08] flex flex-col items-center gap-1 transition-colors"
                >
                  <User size={15} strokeWidth={1.6} className="text-white/60" />
                  <span className="text-[11px] font-medium text-white/75 text-center">
                    {tEn('creatorProfile')}
                  </span>
                  <span className="text-[10px] font-mono text-white/35">@jj3_xx</span>
                </a>
              </div>
            </div>
          </div>

          {/* Creator Signature & 5-Tap Dominoes Easter Egg */}
          <div className="flex flex-col justify-center items-center gap-2 py-4">
            <button
              type="button"
              onClick={onVersionTap}
              className="appearance-none bg-transparent border-0 px-4 py-2 -my-2 text-[11px] font-mono text-white/35 select-none cursor-default touch-manipulation focus:outline-none"
            >
              bokra · v{appVersion}
            </button>
            <span className="text-[11px] select-none text-center text-white/40">
              {tEn('creatorSignature')}{' '}
              <a
                href="https://www.instagram.com/jj3_xx?igsh=MWVkaGI5ZjNsb3Nreg%3D%3D&utm_source=qr"
                target="_blank"
                rel="noopener noreferrer"
                className="text-white/75 hover:text-white underline decoration-dashed underline-offset-4 font-medium transition-colors"
              >
                6afra
              </a>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});

export default SettingsModal;
