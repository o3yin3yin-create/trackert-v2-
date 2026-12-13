'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BarChart2,
  BookOpen,
  Cake,
  CalendarCheck2,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Info,
  Loader2,
  Lock,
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
import { isBirthdayCapsuleLocked } from './BirthdayCapsuleModal';

const ACCORDION_EASE = [0.22, 1, 0.36, 1];

function CollapsibleCategory({
  icon: Icon,
  customIcon,
  title,
  subtitle,
  count,
  isOpen,
  onToggle,
  children,
}) {
  return (
    <div className="rounded-2xl bg-[#0B0B0D] border border-white/[0.08] overflow-hidden transition-colors">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          {customIcon ? (
            customIcon
          ) : (
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
                isOpen
                  ? 'bg-white text-black border-white'
                  : 'bg-white/[0.06] text-white/80 border-white/[0.08]'
              }`}
            >
              <Icon size={16} strokeWidth={1.7} />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-white truncate">{title}</span>
              {typeof count === 'number' && (
                <span className="text-[10px] font-mono text-white/40 px-1.5 py-0.5 rounded-md bg-white/[0.05] tabular-nums shrink-0">
                  {count}
                </span>
              )}
            </div>
            {subtitle && (
              <div className="text-xs text-white/45 truncate mt-0.5">{subtitle}</div>
            )}
          </div>
        </div>

        <ChevronDown
          size={16}
          strokeWidth={1.8}
          className={`text-white/45 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-white' : 'rotate-0'
          }`}
        />
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: ACCORDION_EASE }}
            className="overflow-hidden"
          >
            <div className="border-t border-white/[0.07]">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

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
  appVersion,
  birthdayCapsule,
  birthdayDaysLeft,
  appLinkCopied,
  isClearingCache,
  cacheClearedSuccess,
  onSignOut,
  onAuthAction,
  onResetLocalData,
  onDisconnectSpotify,
  onOpenInstallGuide,
  onOpenTour,
  onShareApp,
  onClearCache,
  onVersionTap,
  onDismissForLink,
}) {
  const [openCategory, setOpenCategory] = useState(null);

  if (!isOpen) return null;

  const toggleCategory = (id) => {
    setOpenCategory((prev) => (prev === id ? null : id));
  };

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
              <p className="text-xs text-white/45 mt-0.5">Tap any category to expand</p>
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

          <div className="flex flex-col gap-3 pb-8">
            {/* Group 1: Account */}
            <CollapsibleCategory
              icon={User}
              customIcon={
                isSignedIn && user ? (
                  <div className="w-9 h-9 rounded-xl bg-white/[0.06] border border-white/[0.12] flex items-center justify-center shrink-0 overflow-hidden">
                    <AvatarIcon
                      name={isMounted ? avatar : 'user'}
                      size={
                        avatar && (avatar.startsWith('data:') || avatar.startsWith('http'))
                          ? undefined
                          : 18
                      }
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : undefined
              }
              title={
                isSignedIn && user
                  ? user.fullName || user.firstName || tEn('settingsAccount')
                  : tEn('settingsAccount')
              }
              subtitle={
                isSignedIn && user
                  ? user.primaryEmailAddress?.emailAddress || 'Profile, avatar & sign out'
                  : 'Sign in or manage guest data'
              }
              isOpen={openCategory === 'account'}
              onToggle={() => toggleCategory('account')}
            >
              {isSignedIn && user ? (
                <div className="divide-y divide-white/[0.07]">
                  <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs text-white/55 truncate">
                        {user.primaryEmailAddress?.emailAddress || 'bokra companion'}
                      </span>
                      {isAdmin && (
                        <span className="px-1.5 py-0.5 rounded-md bg-white/[0.08] border border-white/[0.14] text-[10px] font-mono text-white/75 shrink-0">
                          dev
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onPushNav('avatar')}
                      className="px-3 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-white transition-colors shrink-0 cursor-pointer"
                    >
                      {tEn('edit')} Avatar
                    </button>
                  </div>

                  <MonochromeRow
                    icon={User}
                    title="Your profile"
                    subtitle="Photo, wake-up time, evening wrap-up & goals"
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
                <div className="p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-white truncate">
                        {tEn('signInTitle')}
                      </div>
                      <div className="text-xs text-white/45 truncate">{tEn('signInDesc')}</div>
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
            </CollapsibleCategory>

            {/* Group 2: Preferences */}
            <CollapsibleCategory
              icon={Palette}
              title={tEn('settingsPreferences')}
              subtitle={
                hasSpotifyAccess || isSpotifyConnected
                  ? 'Appearance, Spotify & push notifications'
                  : 'Appearance & push notifications'
              }
              count={hasSpotifyAccess || isSpotifyConnected ? 3 : 2}
              isOpen={openCategory === 'preferences'}
              onToggle={() => toggleCategory('preferences')}
            >
              <div className="divide-y divide-white/[0.07]">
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

                <div className="p-3">
                  <PushNotificationsCard
                    lang="en"
                    isSignedIn={Boolean(isSignedIn && user)}
                    onAuthRequired={() => {
                      onDismissForLink();
                      onAuthAction();
                    }}
                  />
                </div>
              </div>
            </CollapsibleCategory>

            {/* Group 3: Activity & Privacy */}
            <CollapsibleCategory
              icon={BarChart2}
              title={tEn('settingsActivity')}
              subtitle="Analytics, Close today, birthday promise & privacy"
              count={6}
              isOpen={openCategory === 'activity'}
              onToggle={() => toggleCategory('activity')}
            >
              <div className="divide-y divide-white/[0.07]">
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
                  icon={Cake}
                  title="Birthday promise"
                  subtitle={
                    isBirthdayCapsuleLocked(birthdayCapsule)
                      ? typeof birthdayDaysLeft === 'number'
                        ? `Locked · opens in ${birthdayDaysLeft}d`
                        : 'Locked until your next birthday'
                      : birthdayCapsule?.promise
                      ? birthdayDaysLeft === 0
                        ? 'Unlocks today · open Birthday Pass'
                        : 'Unsealed · write a new promise for next year'
                      : 'Write a time-locked promise for next year'
                  }
                  disabled={isBirthdayCapsuleLocked(birthdayCapsule)}
                  trailing={
                    isBirthdayCapsuleLocked(birthdayCapsule) ? (
                      <Lock size={14} strokeWidth={1.7} className="text-white/35" />
                    ) : undefined
                  }
                  onClick={() => {
                    if (isBirthdayCapsuleLocked(birthdayCapsule)) return;
                    onPushNav('birthdayCapsule');
                  }}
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
            </CollapsibleCategory>

            {/* Group 4: App & Support */}
            <CollapsibleCategory
              icon={Download}
              title={tEn('settingsAppSupport')}
              subtitle="Install guide, quick tour, share & cache"
              count={isAdmin ? 6 : 5}
              isOpen={openCategory === 'app'}
              onToggle={() => toggleCategory('app')}
            >
              <div className="divide-y divide-white/[0.07]">
                <MonochromeRow
                  icon={Download}
                  title="How to install"
                  subtitle="Install bokra on iOS, Android, Mac & Windows"
                  onClick={onOpenInstallGuide}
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
            </CollapsibleCategory>

            {/* Group 5: About */}
            <CollapsibleCategory
              icon={Info}
              title={tEn('settingsAbout')}
              subtitle="About bokra, terms, security & contact"
              count={3}
              isOpen={openCategory === 'about'}
              onToggle={() => toggleCategory('about')}
            >
              <div className="divide-y divide-white/[0.07]">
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
                <div className="p-3 grid grid-cols-3 gap-2">
                  <a
                    href="https://www.instagram.com/bokraap"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3 rounded-xl bg-black hover:bg-white/[0.06] border border-white/[0.08] flex flex-col items-center gap-1 transition-colors"
                  >
                    <ExternalLink size={14} strokeWidth={1.6} className="text-white/60" />
                    <span className="text-[11px] font-medium text-white/75 text-center">
                      {tEn('officialInstagram')}
                    </span>
                    <span className="text-[10px] font-mono text-white/35">@bokraap</span>
                  </a>
                  <a
                    href="mailto:bokra.support@gmail.com"
                    className="p-3 rounded-xl bg-black hover:bg-white/[0.06] border border-white/[0.08] flex flex-col items-center gap-1 transition-colors"
                  >
                    <Mail size={14} strokeWidth={1.6} className="text-white/60" />
                    <span className="text-[11px] font-medium text-white/75 text-center">
                      {tEn('supportEmail')}
                    </span>
                    <span className="text-[10px] font-mono text-white/35 truncate w-full text-center">
                      bokra.support
                    </span>
                  </a>
                  <a
                    href="https://www.instagram.com/zein_4am"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3 rounded-xl bg-black hover:bg-white/[0.06] border border-white/[0.08] flex flex-col items-center gap-1 transition-colors"
                  >
                    <User size={14} strokeWidth={1.6} className="text-white/60" />
                    <span className="text-[11px] font-medium text-white/75 text-center">
                      {tEn('creatorProfile')}
                    </span>
                    <span className="text-[10px] font-mono text-white/35">@zein_4am</span>
                  </a>
                </div>
              </div>
            </CollapsibleCategory>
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
                href="https://www.instagram.com/zein_4am"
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
