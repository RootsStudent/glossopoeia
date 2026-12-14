'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { DashCourse, DashLearning } from '@/lib/dashboard/types';
import { liveStreak } from '@/lib/dashboard/summarize';
import { studioUrl } from '@/lib/studio';
import { Icon } from '@/components/icons';
import { useMounted } from './shared';

const GOAL = 'gp.learn.goal';
export const courseKey = (c: DashCourse) => c.projectId + '|' + c.lang;
export const lessonHref = (c: DashCourse, id: string) => studioUrl(c.projectId) + '#/lesson/' + encodeURIComponent(c.lang) + '/' + encodeURIComponent(id);
export const courseHref = (c: DashCourse) => studioUrl(c.projectId) + '#/learn?lang=' + encodeURIComponent(c.lang);
export const doneOf = (c: DashCourse) => c.lessons.filter(l => l.best != null).length;

/** The course the person chose to finish, kept in this browser. */
export function useGoal(courses: DashCourse[]) {
  const [goal, setGoalS] = useState<string | null>(null);
  useEffect(() => { try { setGoalS(localStorage.getItem(GOAL)); } catch {} }, []);
  const setGoal = (k: string | null) => { setGoalS(k); try { if (k) localStorage.setItem(GOAL, k); else localStorage.removeItem(GOAL); } catch {} };
  return { goal: courses.find(c => courseKey(c) === goal) ?? null, setGoal };
}

/* Lessons are built in the studio from a language's own dictionary, so any language can be learned:
   one you are making, or one you are documenting. This panel only reports what is there. */
export function LearningPanel({ learning }: { learning: DashLearning }) {
  const mounted = useMounted();
  const { courses } = learning;
  const { goal } = useGoal(courses);
  const total = courses.reduce((s, c) => s + c.lessons.length, 0), done = courses.reduce((s, c) => s + doneOf(c), 0);
  const streak = mounted ? liveStreak(learning.streak, learning.lastStudied) : 0;
  const order = useMemo(() => [...courses].sort((a, b) => (doneOf(b) > 0 ? 1 : 0) - (doneOf(a) > 0 ? 1 : 0) || doneOf(b) / b.lessons.length - doneOf(a) / a.lessons.length), [courses]);
  const next = order.map(c => ({ c, l: c.lessons.find(l => l.best == null) })).filter(x => x.l).slice(0, 3);

  return (
    <section className="d-sec d-learn" aria-labelledby="h-learn">
      <div className="d-sec-h"><h2 id="h-learn">Learning</h2><Link href="/learn" className="d-more">Learning Center<Icon name="arrow" /></Link></div>
      {courses.length === 0 ? (
        <p className="d-quiet">No lessons yet. Lessons are made from a language’s dictionary (in the studio, under Lessons), so you can study a language you are building or one you are documenting.</p>
      ) : (
        <>
          <dl className="d-lstats">
            <div><dt>Days in a row</dt><dd>{mounted ? streak : '–'}</dd></div>
            <div><dt>Lessons done</dt><dd>{done}<small> / {total}</small></dd></div>
            <div><dt>Courses</dt><dd>{courses.length}</dd></div>
          </dl>
          {goal && (
            <p className="d-goal"><Icon name="check" />Goal: finish <b>{goal.name}</b> · {doneOf(goal)} of {goal.lessons.length} lessons</p>
          )}
          <ul className="d-courses">
            {order.slice(0, 3).map(c => {
              const d = doneOf(c);
              return (
                <li key={courseKey(c)}>
                  <a href={courseHref(c)}>
                    <span className="d-cname">{c.name}</span><span className="d-dim">{d} of {c.lessons.length}</span>
                    <span className="d-bar" role="progressbar" aria-valuemin={0} aria-valuemax={c.lessons.length} aria-valuenow={d} aria-label={`${c.name}: ${d} of ${c.lessons.length} lessons done`}><i style={{ width: `${(d / c.lessons.length) * 100}%` }} /></span>
                  </a>
                </li>
              );
            })}
          </ul>
          {next.length > 0 && (
            <>
              <h3 className="d-sub">Next lessons</h3>
              <ul className="d-next">
                {next.map(({ c, l }) => <li key={courseKey(c) + l!.id}><a href={lessonHref(c, l!.id)}><span>{l!.title}</span><small>{c.name}</small><Icon name="arrow" /></a></li>)}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}

/* The Learning Center page: every course (a language with lessons), every lesson and its best score. */
export function LearningCenter({ learning, languages }: { learning: DashLearning; languages: { projectId: string; id: string; name: string; entries: number; lessons: number }[] }) {
  const mounted = useMounted();
  const { courses } = learning;
  const { goal, setGoal } = useGoal(courses);
  const streak = mounted ? liveStreak(learning.streak, learning.lastStudied) : 0;
  const total = courses.reduce((s, c) => s + c.lessons.length, 0), done = courses.reduce((s, c) => s + doneOf(c), 0);
  const without = languages.filter(l => !l.lessons && l.entries >= 4).slice(0, 6);
  return (
    <>
      <dl className="d-stats three" aria-label="Learning">
        <div><span className="d-statbox"><dt>Days in a row</dt><dd>{mounted ? streak : '–'}</dd><span className="d-stat-sub">{learning.lastStudied ? 'studied on ' + learning.lastStudied : 'no study yet'}</span></span></div>
        <div><span className="d-statbox"><dt>Lessons done</dt><dd>{done}<small> / {total}</small></dd><span className="d-stat-sub">across {courses.length} {courses.length === 1 ? 'course' : 'courses'}</span></span></div>
        <div><span className="d-statbox"><dt>Goal</dt><dd className="d-goal-dd">{goal ? goal.name : '—'}</dd><span className="d-stat-sub">{goal ? `${doneOf(goal)} of ${goal.lessons.length} lessons` : 'choose a course below'}</span></span></div>
      </dl>
      {courses.length === 0 && (
        <div className="d-empty">
          <Icon name="cap" />
          <div><b>No lessons yet</b><p>Lessons are made in the studio from a language’s own dictionary: word and phrase lists with quick exercises. Open a language’s Lessons page to make some, or copy the Examplish starter, which has three.</p></div>
        </div>
      )}
      {courses.map(c => {
        const d = doneOf(c), k = courseKey(c), isGoal = goal && courseKey(goal) === k;
        return (
          <section key={k} className="d-sec d-course" aria-label={c.name}>
            <div className="d-sec-h">
              <h2>{c.name}</h2><span className="d-dim">{c.projectName}</span><span className="d-sp" />
              <button type="button" className={'w-btn sm' + (isGoal ? ' on' : '')} aria-pressed={!!isGoal} onClick={() => setGoal(isGoal ? null : k)}>{isGoal ? 'Current goal' : 'Set as goal'}</button>
              <a href={courseHref(c)} className="w-btn sm">Edit lessons</a>
            </div>
            <span className="d-bar wide" role="progressbar" aria-valuemin={0} aria-valuemax={c.lessons.length} aria-valuenow={d} aria-label={`${d} of ${c.lessons.length} lessons done`}><i style={{ width: `${(d / c.lessons.length) * 100}%` }} /></span>
            <ol className="d-lessons">
              {c.lessons.map((l, i) => (
                <li key={l.id} className={l.best != null ? 'done' : ''}>
                  <span className="d-lnum">{l.best != null ? <Icon name="check" /> : i + 1}</span>
                  <span className="d-ltitle">{l.title}</span>
                  <span className="d-dim">{l.best != null ? `best ${l.best}%` : 'not started'}</span>
                  <a href={lessonHref(c, l.id)} className="w-btn sm">{l.best != null ? 'Practise again' : 'Start'}</a>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
      {without.length > 0 && (
        <section className="d-sec" aria-labelledby="h-without">
          <h2 id="h-without">Languages without lessons</h2>
          <p className="d-quiet">These have enough entries for lessons. The studio can make a first set from the dictionary in one click.</p>
          <ul className="d-next">{without.map(l => <li key={l.projectId + l.id}><a href={studioUrl(l.projectId) + '#/learn?lang=' + encodeURIComponent(l.id)}><span>{l.name}</span><small>{l.entries.toLocaleString()} entries</small><Icon name="arrow" /></a></li>)}</ul>
        </section>
      )}
    </>
  );
}
