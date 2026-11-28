"use client";

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { motion } from 'framer-motion';
import { sfx } from '@/utils/sound';
import {
  LayoutDashboard,
  Gamepad2,
  Settings,
  LogOut,
  Crosshair,
  Database,
  Users,
  Trophy,
  Activity,
  Zap,
} from 'lucide-react';
import { auth } from '@/lib/firebase/config';

export function Navigation() {
  const pathname = usePathname();
  const { appUser } = useAuth();

  if (!appUser) return null;

  // Hide global HUD/bar on full-screen Empire Map & Battle pages
  if (pathname.startsWith('/student/empire')) return null;

  // Hide bottom bar on active mini-game / exam pages so it never overlaps game controls on mobile
  const isInsideActiveGame =
    pathname.startsWith('/student/play/') && pathname !== '/student/play';

  const handleLogout = async () => {
    sfx.click();
    await auth.signOut();
  };

  const playHover = () => sfx.hover();
  const playClick = () => sfx.click();

  // --------------------------------------------------------
  // GAME HUD (STUDENT)
  // --------------------------------------------------------
  if (appUser.role === 'student') {
    const studentLinks = [
      { href: '/student', icon: LayoutDashboard, label: 'Hub', fullLabel: 'Player Hub' },
      { href: '/student/play', icon: Gamepad2, label: 'Missions', fullLabel: 'Missions' },
      { href: '/student/learn', icon: Database, label: 'Codex', fullLabel: 'Codex' },
      { href: '/student/leaderboard', icon: Trophy, label: 'Ranks', fullLabel: 'Rankings' },
      { href: '/student/profile', icon: Settings, label: 'Gear', fullLabel: 'Gear' },
    ];

    return (
      <>
        {/* Top HUD — compact on mobile, z-30 so modals (z-50) always render above */}
        <header className="fixed top-0 left-0 right-0 h-14 md:h-16 z-30 px-4 md:px-6 flex justify-between items-center bg-slate-950/85 backdrop-blur-xl border-b border-slate-800/80">
          <Link
            href="/student"
            onClick={playClick}
            className="text-primary font-bold tracking-widest text-glow flex items-center gap-2 select-none text-sm md:text-base"
          >
            <Crosshair className="w-4 h-4 md:w-5 md:h-5 animate-pulse shrink-0" />
            <span>VET_VIRUS_OS</span>
            <span className="text-slate-500 text-xs hidden sm:inline">v1.0</span>
          </Link>
          <button
            onClick={handleLogout}
            onMouseEnter={playHover}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-danger font-bold hover:text-red-400 hover:bg-danger/10 transition-colors text-xs md:text-sm"
          >
            <LogOut className="w-4 h-4" />
            <span>ABORT</span>
          </button>
        </header>

        {/* Bottom Navigation Bar — docked edge-to-edge on mobile, floating pill on desktop */}
        {!isInsideActiveGame && (
          <nav
            aria-label="Student Navigation"
            className="fixed bottom-0 left-0 right-0 md:bottom-4 md:left-1/2 md:right-auto md:-translate-x-1/2 z-30 md:w-auto md:min-w-[460px] md:max-w-lg"
          >
            <div className="bg-slate-950/95 md:bg-slate-900/90 backdrop-blur-xl border-t border-slate-800/90 md:border md:border-primary/35 md:rounded-2xl md:shadow-[0_10px_35px_rgba(0,0,0,0.65)] pb-safe">
              <div className="grid grid-cols-5 items-center h-16 md:h-[68px] px-1 md:px-3">
                {studentLinks.map((link) => {
                  const isActive =
                    link.href === '/student'
                      ? pathname === '/student'
                      : pathname === link.href || pathname.startsWith(`${link.href}/`);
                  const Icon = link.icon;

                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={playClick}
                      onMouseEnter={playHover}
                      className="relative flex flex-col items-center justify-center h-full min-w-0 px-1 group focus:outline-none"
                    >
                      {/* Active Top Indicator Pill */}
                      {isActive && (
                        <motion.span
                          layoutId="studentNavIndicator"
                          className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]"
                          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                        />
                      )}

                      <div
                        className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-2.5 rounded-xl transition-colors duration-200 ${
                          isActive
                            ? 'text-cyan-400 bg-cyan-500/10'
                            : 'text-slate-400 group-hover:text-slate-100'
                        }`}
                      >
                        <Icon
                          className={`w-5 h-5 transition-transform duration-200 ${
                            isActive ? 'scale-105' : 'group-hover:scale-105'
                          }`}
                        />
                        <span className="text-[10px] font-bold tracking-wide leading-none truncate max-w-full">
                          {link.label}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          </nav>
        )}
      </>
    );
  }

  // --------------------------------------------------------
  // INSTRUCTOR SIDEBAR (Classic Dashboard)
  // --------------------------------------------------------
  const instructorLinks = [
    { href: '/instructor', icon: LayoutDashboard, label: 'Overview', shortLabel: 'Home' },
    { href: '/instructor/games', icon: Gamepad2, label: 'Game Content', shortLabel: 'Games' },
    { href: '/instructor/viruses', icon: Database, label: 'Virus Database', shortLabel: 'Viruses' },
    { href: '/instructor/students', icon: Users, label: 'Student Progress', shortLabel: 'Students' },
    { href: '/instructor/live', icon: Activity, label: 'Live Arena', shortLabel: 'Live' },
    { href: '/instructor/recalc', icon: Zap, label: 'Recalculate Levels', shortLabel: 'Levels' },
  ];

  return (
    <>
      {/* Desktop Sidebar */}
      <div className="hidden md:flex flex-col w-64 h-screen fixed top-0 left-0 glass border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="p-6">
          <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-secondary">
            VetVirus GO
          </h1>
          <p className="text-xs text-slate-500 mt-1 uppercase font-semibold">Instructor Panel</p>
        </div>

        <nav className="flex-1 px-4 space-y-2 mt-4">
          {instructorLinks.map((link) => {
            const isActive =
              link.href === '/instructor'
                ? pathname === '/instructor'
                : pathname === link.href || pathname.startsWith(`${link.href}/`);
            const Icon = link.icon;

            return (
              <Link key={link.href} href={link.href}>
                <div
                  className={`flex items-center px-4 py-3 rounded-xl transition-all duration-300 ${
                    isActive
                      ? 'bg-primary text-white shadow-lg shadow-primary/30'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <Icon className="w-5 h-5 mr-3" />
                  <span className="font-medium">{link.label}</span>
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 mt-auto">
          <button
            onClick={handleLogout}
            className="flex items-center w-full px-4 py-3 text-danger hover:bg-danger/10 rounded-xl transition-colors font-medium"
          >
            <LogOut className="w-5 h-5 mr-3" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Mobile Bottom Tab for Instructor — 6 equal columns, concise labels, zero overlap */}
      <nav
        aria-label="Instructor Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 bg-slate-950/95 backdrop-blur-xl border-t border-slate-800/90 z-30 pb-safe"
      >
        <div className="grid grid-cols-6 items-center h-16 px-1">
          {instructorLinks.map((link) => {
            const isActive =
              link.href === '/instructor'
                ? pathname === '/instructor'
                : pathname === link.href || pathname.startsWith(`${link.href}/`);
            const Icon = link.icon;

            return (
              <Link
                key={link.href}
                href={link.href}
                className="relative flex flex-col items-center justify-center h-full min-w-0 px-0.5"
              >
                {isActive && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-0.5 rounded-full bg-primary" />
                )}
                <div
                  className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1.5 rounded-xl w-full transition-colors ${
                    isActive ? 'text-primary bg-primary/10' : 'text-slate-400'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="text-[9px] font-semibold leading-none truncate max-w-full">
                    {link.shortLabel}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
