import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  BookOpenCheck,
  Check,
  ChevronDown,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  LoaderCircle,
  Pencil,
  Plus,
  Printer,
  Search,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { aggregateFor, gradeFor, rankStudents, scoreSummary } from './grade';
import {
  DEFAULT_SETTINGS,
  SUBJECTS,
  type Gender,
  type SchoolSettings,
  type ScoreSheet,
  type Student,
  type Subject,
} from './types';

type Page = 'dashboard' | 'students' | 'master' | 'analysis' | 'reports' | 'settings';

const navigation: { id: Page; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'master', label: 'Master sheet', icon: ClipboardList },
  { id: 'analysis', label: 'Exam analysis', icon: BarChart3 },
  { id: 'reports', label: 'Report cards', icon: BookOpenCheck },
];

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed (${response.status}).`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

function App() {
  const [page, setPage] = useState<Page>('dashboard');
  const [students, setStudents] = useState<Student[]>([]);
  const [scores, setScores] = useState<ScoreSheet>({});
  const [settings, setSettings] = useState<SchoolSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedReportId, setSelectedReportId] = useState<number | null>(null);
  const [modalStudent, setModalStudent] = useState<Student | null | undefined>(undefined);

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [studentData, scoreData, settingData] = await Promise.all([
        api<Student[]>('/api/students'),
        api<ScoreSheet>('/api/results'),
        api<SchoolSettings>('/api/settings'),
      ]);
      setStudents(studentData);
      setScores(scoreData);
      setSettings(settingData);
      setSelectedReportId((current) => current ?? studentData[0]?.id ?? null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load school data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(''), 2800);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const ranked = useMemo(() => rankStudents(students, scores), [students, scores]);
  const allEnteredScores = Object.values(scores).flatMap((record) => Object.values(record));
  const overallAverage = allEnteredScores.length
    ? allEnteredScores.reduce((sum, score) => sum + score, 0) / allEnteredScores.length
    : 0;
  const subjectStats = SUBJECTS.map((subject) => {
    const marks = students
      .map((student) => scores[student.id]?.[subject])
      .filter((score): score is number => typeof score === 'number');
    return {
      subject,
      average: marks.length ? marks.reduce((sum, score) => sum + score, 0) / marks.length : 0,
      entered: marks.length,
      pass: marks.filter((score) => score >= 50).length,
      fail: marks.filter((score) => score < 50).length,
    };
  });
  const passRate = allEnteredScores.length
    ? Math.round((allEnteredScores.filter((score) => score >= 50).length / allEnteredScores.length) * 100)
    : 0;
  const belowAverage = ranked.filter((item) => item.enteredCount > 0 && item.average < 50);
  const selectedStudent = students.find((student) => student.id === selectedReportId) ?? null;

  async function saveStudent(data: { fullName: string; gender: Gender; program: string }, id?: number) {
    try {
      if (id) {
        await api(`/api/students/${id}`, { method: 'PUT', body: JSON.stringify(data) });
        setStudents((current) => current.map((student) =>
          student.id === id ? { ...student, ...data } : student,
        ));
        setNotice('Student details updated.');
      } else {
        const student = await api<Student>('/api/students', { method: 'POST', body: JSON.stringify(data) });
        setStudents((current) => [...current, student].sort((a, b) => a.fullName.localeCompare(b.fullName)));
        setSelectedReportId((current) => current ?? student.id);
        setNotice('Student registered successfully.');
      }
      setModalStudent(undefined);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save student.');
    }
  }

  async function deleteStudent(student: Student) {
    if (!window.confirm(`Delete ${student.fullName} and their examination scores?`)) return;
    try {
      await api(`/api/students/${student.id}`, { method: 'DELETE' });
      setStudents((current) => current.filter((entry) => entry.id !== student.id));
      setScores((current) => {
        const next = { ...current };
        delete next[student.id];
        return next;
      });
      if (selectedReportId === student.id) {
        setSelectedReportId(students.find((entry) => entry.id !== student.id)?.id ?? null);
      }
      setNotice('Student and their scores deleted.');
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Unable to delete student.');
    }
  }

  function updateScore(studentId: number, subject: Subject, rawValue: string) {
    const score = rawValue === '' ? undefined : Number(rawValue);
    setScores((current) => {
      const studentScores = { ...(current[studentId] ?? {}) };
      if (score === undefined) delete studentScores[subject];
      else studentScores[subject] = score;
      return { ...current, [studentId]: studentScores };
    });
  }

  async function persistScores(studentId: number) {
    try {
      await api(`/api/results/${studentId}`, {
        method: 'PUT',
        body: JSON.stringify({ scores: scores[studentId] ?? {} }),
      });
      setNotice('Score sheet saved.');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save score sheet.');
    }
  }

  async function saveSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await api('/api/settings', { method: 'PUT', body: JSON.stringify(settings) });
      setNotice('School settings saved.');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save school settings.');
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark"><GraduationCap size={22} strokeWidth={2.2} /></div>
          <div><strong>mockly</strong><span>EXAM DESK</span></div>
        </div>
        <div className="school-switch">
          <div className="school-avatar"><GraduationCap size={19} /></div>
          <div className="school-switch-copy">
            <span>YOUR SCHOOL</span>
            <strong>{settings.schoolName || 'School workspace'}</strong>
          </div>
          <ChevronDown size={15} />
        </div>
        <div className="nav-label">WORKSPACE</div>
        <nav className="main-nav" aria-label="Main navigation">
          {navigation.map(({ id, label, icon: Icon }) => (
            <button key={id} className={`nav-item ${page === id ? 'active' : ''}`} onClick={() => setPage(id)}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
              {id === 'students' && <span className="nav-count">{students.length}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button className={`nav-item ${page === 'settings' ? 'active' : ''}`} onClick={() => setPage('settings')}>
            <Settings size={18} strokeWidth={1.8} /><span>School settings</span>
          </button>
          <div className="sidebar-help">
            <div className="help-icon"><Sparkles size={16} /></div>
            <strong>Ready for results?</strong>
            <span>Add your learners and scores to get started.</span>
            <button onClick={() => setModalStudent(null)}><Plus size={14} /> Add a student</button>
          </div>
          <div className="user-profile">
            <div className="user-avatar">AD</div>
            <div><strong>School admin</strong><span>Administrator</span></div>
            <span className="online-dot" />
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{pageTitle(page)}</strong></div>
          <div className="topbar-right">
            <span className="exam-pill"><span /> {settings.mockType} {settings.mockNumber ? `· No. ${settings.mockNumber}` : ''}</span>
            <button className="icon-button settings-shortcut" aria-label="School settings" onClick={() => setPage('settings')}><Settings size={17} /></button>
            <div className="top-avatar">AD</div>
          </div>
        </header>

        <div className="page-wrap">
          {error && <div className="alert alert-error"><ShieldAlert size={17} /><span>{error}</span><button aria-label="Dismiss error" onClick={() => setError('')}><X size={15} /></button></div>}
          {loading ? (
            <div className="loading-state"><LoaderCircle className="spin" size={25} /><span>Loading your school workspace…</span></div>
          ) : (
            <>
              {page === 'dashboard' && <Dashboard
                settings={settings} students={students} ranked={ranked} subjectStats={subjectStats}
                overallAverage={overallAverage} passRate={passRate} belowAverage={belowAverage}
                onPage={setPage} onReport={(id) => { setSelectedReportId(id); setPage('reports'); }}
              />}
              {page === 'students' && <StudentsPage
                students={students} onAdd={() => setModalStudent(null)}
                onEdit={(student) => setModalStudent(student)} onDelete={deleteStudent}
              />}
              {page === 'master' && <MasterSheet
                students={students} scores={scores} onScoreChange={updateScore} onSave={persistScores}
                onAdd={() => setModalStudent(null)}
              />}
              {page === 'analysis' && <AnalysisPage
                students={students} ranked={ranked} subjectStats={subjectStats}
                passRate={passRate} onReport={(id) => { setSelectedReportId(id); setPage('reports'); }}
              />}
              {page === 'reports' && <ReportPage
                students={students} scores={scores} settings={settings} selectedStudent={selectedStudent}
                selectedId={selectedReportId} onSelect={setSelectedReportId}
              />}
              {page === 'settings' && <SettingsPage settings={settings} onChange={setSettings} onSave={saveSettings} />}
            </>
          )}
        </div>
      </main>

      {modalStudent !== undefined && <StudentModal
        student={modalStudent} onClose={() => setModalStudent(undefined)} onSave={saveStudent}
      />}
      {notice && <div className="toast"><span className="toast-check"><Check size={14} /></span>{notice}</div>}
    </div>
  );
}

function pageTitle(page: Page) {
  return ({
    dashboard: 'Overview',
    students: 'Students',
    master: 'Master sheet',
    analysis: 'Exam analysis',
    reports: 'Report cards',
    settings: 'School settings',
  })[page];
}

type RankedStudent = ReturnType<typeof rankStudents>[number];
type SubjectStat = { subject: Subject; average: number; entered: number; pass: number; fail: number };

function PageHeading({ eyebrow, title, description, action }: {
  eyebrow?: string; title: string; description: string; action?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action && <div className="heading-action">{action}</div>}
    </div>
  );
}

function Dashboard({ settings, students, ranked, subjectStats, overallAverage, passRate, belowAverage, onPage, onReport }: {
  settings: SchoolSettings; students: Student[]; ranked: RankedStudent[]; subjectStats: SubjectStat[];
  overallAverage: number; passRate: number; belowAverage: RankedStudent[];
  onPage: (page: Page) => void; onReport: (id: number) => void;
}) {
  const hasScores = subjectStats.some((item) => item.entered);
  return (
    <>
      <PageHeading eyebrow={`${settings.mockType.toUpperCase()} ${settings.mockNumber ? `· MOCK ${settings.mockNumber}` : ''}`}
        title={`Good day${settings.schoolName ? `, ${settings.schoolName}` : ''} 👋`}
        description="Here’s how your learners are performing in this examination."
        action={<button className="button button-dark" onClick={() => onPage('master')}><Plus size={16} /> Enter scores</button>}
      />
      <div className="stat-grid">
        <StatCard label="Total students" value={students.length.toLocaleString()} note="Registered in Form 3" icon={Users} tint="mint" />
        <StatCard label="Overall average" value={hasScores ? `${overallAverage.toFixed(1)}%` : '—'} note={hasScores ? 'Across entered subject scores' : 'Enter scores to see average'} icon={BarChart3} tint="lavender" />
        <StatCard label="Subject pass rate" value={hasScores ? `${passRate}%` : '—'} note="Scores of 50% and above" icon={ArrowUpRight} tint="peach" />
        <StatCard label="Below 50% average" value={belowAverage.length.toString()} note="Learners needing support" icon={ShieldAlert} tint="blue" />
      </div>
      <div className="dashboard-grid">
        <section className="panel subject-panel">
          <PanelHeading title="Subject performance" subtitle="Average score across all entered results" action={<button className="text-button" onClick={() => onPage('analysis')}>Full analysis <ArrowUpRight size={14} /></button>} />
          {hasScores ? <SubjectBarChart stats={subjectStats} /> : <EmptyState title="No scores yet" text="Add student scores to see subject performance." />}
        </section>
        <section className="panel ranking-panel">
          <PanelHeading title="Top performers" subtitle="Ranked by total marks" action={<button className="text-button" onClick={() => onPage('analysis')}>View all <ArrowUpRight size={14} /></button>} />
          {ranked.length ? <div className="leader-list">
            {ranked.slice(0, 5).map((item, index) => (
              <button className="leader-row" key={item.student.id} onClick={() => onReport(item.student.id)}>
                <span className={`rank-badge rank-${index + 1}`}>{String(index + 1).padStart(2, '0')}</span>
                <span className="student-avatar">{initials(item.student.fullName)}</span>
                <span className="leader-details"><strong>{item.student.fullName}</strong><span>{item.student.program}</span></span>
                <span className="leader-score"><strong>{item.total}</strong><span>marks</span></span>
              </button>
            ))}
          </div> : <EmptyState title="Your leaderboard is waiting" text="Once scores are in, your top learners will appear here." />}
        </section>
      </div>
      <section className="panel needs-attention">
        <PanelHeading title="Needs a little extra support" subtitle="Learners with an average below 50%" action={<button className="text-button" onClick={() => onPage('analysis')}>See analysis <ArrowUpRight size={14} /></button>} />
        {belowAverage.length ? <div className="attention-list">
          {belowAverage.slice(0, 4).map((item) => (
            <div className="attention-row" key={item.student.id}>
              <span className="student-avatar avatar-warm">{initials(item.student.fullName)}</span>
              <span className="leader-details"><strong>{item.student.fullName}</strong><span>{item.student.studentId} · {item.student.program}</span></span>
              <span className="score-warning">{item.average.toFixed(1)}% average <ArrowDownRight size={14} /></span>
              <button className="icon-button small-icon" aria-label={`View ${item.student.fullName}'s report`} onClick={() => onReport(item.student.id)}><ArrowUpRight size={15} /></button>
            </div>
          ))}
        </div> : <EmptyState title={hasScores ? 'Everyone is above 50%' : 'No learners to flag'} text={hasScores ? 'Great work — no learner is currently below the threshold.' : 'Learners below 50% will be highlighted here.'} />}
      </section>
      <div className="footer-note"><span className="status-dot" /> All examination data is saved to your school workspace</div>
    </>
  );
}

function StatCard({ label, value, note, icon: Icon, tint }: {
  label: string; value: string; note: string; icon: typeof Users; tint: string;
}) {
  return <div className="stat-card">
    <div className="stat-top"><span>{label}</span><span className={`stat-icon ${tint}`}><Icon size={18} /></span></div>
    <strong className="stat-value">{value}</strong><span className="stat-note">{note}</span>
  </div>;
}

function PanelHeading({ title, subtitle, action }: { title: string; subtitle: string; action?: React.ReactNode }) {
  return <div className="panel-heading"><div><h2>{title}</h2><p>{subtitle}</p></div>{action}</div>;
}

function SubjectBarChart({ stats }: { stats: SubjectStat[] }) {
  return <div className="bar-chart">
    <div className="chart-axis"><span>100</span><span>75</span><span>50</span><span>25</span><span>0</span></div>
    <div className="chart-plot">
      {[100, 75, 50, 25, 0].map((line) => <div key={line} className="chart-gridline" style={{ bottom: `${line}%` }} />)}
      <div className="chart-bars">
        {stats.map((item) => <div className="bar-column" key={item.subject} title={`${item.subject}: ${item.entered ? `${item.average.toFixed(1)}%` : 'No scores'}`}>
          <div className="bar-track"><div className={`bar-fill ${item.average < 50 && item.entered ? 'bar-low' : ''}`} style={{ height: `${item.average}%` }} /></div>
          <span>{chartLabel(item.subject)}</span>
        </div>)}
      </div>
    </div>
  </div>;
}

function StudentsPage({ students, onAdd, onEdit, onDelete }: {
  students: Student[]; onAdd: () => void; onEdit: (student: Student) => void; onDelete: (student: Student) => void;
}) {
  const [search, setSearch] = useState('');
  const [gender, setGender] = useState('');
  const [program, setProgram] = useState('');
  const programs = [...new Set(students.map((student) => student.program))].sort();
  const filtered = students.filter((student) =>
    `${student.fullName} ${student.studentId} ${student.program}`.toLowerCase().includes(search.toLowerCase()) &&
    (!gender || student.gender === gender) && (!program || student.program === program),
  );
  return <>
    <PageHeading eyebrow="LEARNER DIRECTORY" title="Students" description="Manage your Form 3 learners and their programme details."
      action={<button className="button button-dark" onClick={onAdd}><Plus size={16} /> Register student</button>} />
    <div className="toolbar">
      <label className="search-field"><Search size={17} /><input placeholder="Search name or student ID…" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <label className="filter-field"><SlidersHorizontal size={15} /><select aria-label="Filter by gender" value={gender} onChange={(event) => setGender(event.target.value)}><option value="">All genders</option><option>Female</option><option>Male</option><option>Other</option></select></label>
      <label className="filter-field"><select aria-label="Filter by programme" value={program} onChange={(event) => setProgram(event.target.value)}><option value="">All programmes</option>{programs.map((option) => <option key={option}>{option}</option>)}</select></label>
      <span className="result-count">{filtered.length} learner{filtered.length === 1 ? '' : 's'}</span>
    </div>
    <section className="panel table-panel">
      {filtered.length ? <div className="table-scroll"><table className="data-table student-table">
        <thead><tr><th>STUDENT</th><th>STUDENT ID</th><th>GENDER</th><th>CLASS</th><th>PROGRAMME</th><th className="action-col">ACTIONS</th></tr></thead>
        <tbody>{filtered.map((student) => <tr key={student.id}>
          <td><div className="table-person"><span className="student-avatar">{initials(student.fullName)}</span><strong>{student.fullName}</strong></div></td>
          <td className="muted-cell">{student.studentId}</td><td><span className="gender-tag">{student.gender}</span></td>
          <td><span className="class-tag">{student.className}</span></td><td>{student.program}</td>
          <td><div className="row-actions"><button className="icon-button small-icon" aria-label={`Edit ${student.fullName}`} onClick={() => onEdit(student)}><Pencil size={15} /></button><button className="icon-button small-icon danger-icon" aria-label={`Delete ${student.fullName}`} onClick={() => onDelete(student)}><Trash2 size={15} /></button></div></td>
        </tr>)}</tbody>
      </table></div> : <EmptyState title={students.length ? 'No matching learners' : 'Your register is empty'} text={students.length ? 'Try adjusting your search or filters.' : 'Register your first learner to begin managing examination results.'} />}
    </section>
    <div className="footer-note"><span className="status-dot" /> Student records are stored securely in your school database</div>
  </>;
}

function MasterSheet({ students, scores, onScoreChange, onSave, onAdd }: {
  students: Student[]; scores: ScoreSheet;
  onScoreChange: (id: number, subject: Subject, value: string) => void; onSave: (id: number) => void; onAdd: () => void;
}) {
  return <>
    <PageHeading eyebrow="MOCK EXAMINATION" title="Master sheet" description="Enter scores from 0–100. Totals, averages, grades and aggregates update automatically."
      action={<span className="saved-indicator"><span className="status-dot" /> Auto-save on cell exit</span>} />
    <div className="master-info"><div className="master-info-icon"><ClipboardList size={18} /></div><div><strong>Score entry for Form 3</strong><span>Scores are saved when you leave a cell. WAEC grade 1 is the highest; 9 is the lowest.</span></div><span className="subject-count">{SUBJECTS.length} subjects</span></div>
    <section className="panel table-panel master-panel">
      {!students.length ? <EmptyState title="No learners to assess" text="Register students before entering their examination results." action={<button className="button button-dark" onClick={onAdd}><Plus size={15} /> Register student</button>} /> :
        <div className="table-scroll master-scroll"><table className="data-table master-table">
          <thead><tr><th className="sticky-student">STUDENT</th>{SUBJECTS.map((subject) => <th key={subject} title={subject}>{chartLabel(subject).toUpperCase()}</th>)}<th>TOTAL</th><th>AVERAGE</th><th>GRADE</th><th>AGG.</th></tr></thead>
          <tbody>{students.map((student) => {
            const studentScores = scores[student.id] ?? {};
            const summary = scoreSummary(studentScores);
            return <tr key={student.id}>
              <td className="sticky-student"><div className="sheet-name"><strong>{student.fullName}</strong><span>{student.studentId}</span></div></td>
              {SUBJECTS.map((subject) => <td key={subject}><input aria-label={`${student.fullName} ${subject} score`} className="score-input" type="number" min="0" max="100" step="1" value={studentScores[subject] ?? ''} onChange={(event) => onScoreChange(student.id, subject, event.target.value)} onBlur={() => onSave(student.id)} placeholder="—" /></td>)}
              <td className="summary-cell">{summary.enteredCount ? summary.total : '—'}</td>
              <td className="summary-cell">{summary.enteredCount ? `${summary.average.toFixed(1)}%` : '—'}</td>
              <td><span className={`grade-chip ${summary.overallGrade && summary.overallGrade <= 6 ? 'grade-pass' : ''}`}>{summary.overallGrade ?? '—'}</span></td>
              <td className="summary-cell">{aggregateFor(studentScores) ?? '—'}</td>
            </tr>;
          })}</tbody>
        </table></div>}
    </section>
    <div className="master-legend"><span><i className="legend-green" /> Grade 1–6: pass</span><span><i className="legend-amber" /> Grade 7–9: needs support</span><span>Aggregate = 4 core grades + best 2 elective grades</span></div>
  </>;
}

function AnalysisPage({ students, ranked, subjectStats, passRate, onReport }: {
  students: Student[]; ranked: RankedStudent[]; subjectStats: SubjectStat[];
  passRate: number; onReport: (id: number) => void;
}) {
  const [tab, setTab] = useState<'ranking' | 'subjects'>('ranking');
  return <>
    <PageHeading eyebrow="RESULTS & INSIGHTS" title="Exam analysis" description="Class rankings, subject strengths and the areas where learners need support." />
    <div className="analysis-kpis">
      <div className="analysis-kpi"><span>Class size</span><strong>{students.length}</strong><small>registered learners</small></div>
      <div className="analysis-kpi"><span>Class pass rate</span><strong>{subjectStats.some((item) => item.entered) ? `${passRate}%` : '—'}</strong><small>of all entered scores</small></div>
      <div className="analysis-kpi"><span>Subjects assessed</span><strong>{subjectStats.filter((item) => item.entered).length}<small className="kpi-total"> / {SUBJECTS.length}</small></strong><small>with at least one score</small></div>
    </div>
    <section className="panel analysis-subject-panel">
      <PanelHeading title="Subject performance" subtitle="Average mark and pass/fail distribution for each subject" />
      <div className="analysis-chart-wrap"><SubjectBarChart stats={subjectStats} /></div>
      <div className="subject-performance-list">
        {subjectStats.map((item) => {
          const denominator = item.pass + item.fail;
          const pct = denominator ? Math.round((item.pass / denominator) * 100) : 0;
          return <div className="subject-performance-row" key={item.subject}>
            <span className="subject-name">{item.subject}</span><strong>{item.entered ? `${item.average.toFixed(1)}%` : '—'}</strong>
            <div className="pass-track"><span style={{ width: `${pct}%` }} /></div>
            <span className={`pass-label ${denominator && pct < 50 ? 'fail-label' : ''}`}>{denominator ? `${pct}% pass` : 'No scores'}</span>
            <span className="subject-count-small">{item.pass} pass · {item.fail} fail</span>
          </div>;
        })}
      </div>
    </section>
    <section className="panel ranking-full-panel">
      <div className="panel-heading analysis-tabs-heading">
        <div><h2>Class ranking</h2><p>Position is based on total score across entered subjects.</p></div>
        <div className="tab-switch"><button className={tab === 'ranking' ? 'selected' : ''} onClick={() => setTab('ranking')}>Top 10</button><button className={tab === 'subjects' ? 'selected' : ''} onClick={() => setTab('subjects')}>All learners</button></div>
      </div>
      {ranked.length ? <div className="table-scroll"><table className="data-table rank-table">
        <thead><tr><th>POSITION</th><th>LEARNER</th><th>PROGRAMME</th><th>TOTAL MARKS</th><th>AVERAGE</th><th>AGGREGATE</th><th>BEST SUBJECT</th><th>NEEDS SUPPORT</th><th></th></tr></thead>
        <tbody>{(tab === 'ranking' ? ranked.slice(0, 10) : ranked).map((item, index) => {
          const entered = SUBJECTS.map((subject) => ({ subject, score: item.scores[subject] })).filter((entry): entry is { subject: Subject; score: number } => typeof entry.score === 'number');
          const ordered = [...entered].sort((a, b) => b.score - a.score);
          const best = ordered[0];
          const weakest = ordered.at(-1);
          return <tr key={item.student.id}>
            <td><span className={`rank-badge rank-${index + 1}`}>{String(index + 1).padStart(2, '0')}</span></td>
            <td><div className="table-person"><span className="student-avatar">{initials(item.student.fullName)}</span><strong>{item.student.fullName}</strong></div></td>
            <td>{item.student.program}</td><td className="bold-cell">{item.total || '—'}</td><td>{item.enteredCount ? `${item.average.toFixed(1)}%` : '—'}</td>
            <td>{aggregateFor(item.scores) ?? '—'}</td><td>{best ? <span className="best-tag">{best.subject} · {best.score}</span> : '—'}</td>
            <td>{weakest ? <span className={`weak-tag ${weakest.score < 50 ? 'weak' : ''}`}>{weakest.subject} · {weakest.score}</span> : '—'}</td>
            <td><button className="text-button" onClick={() => onReport(item.student.id)}>Report <ArrowUpRight size={13} /></button></td>
          </tr>;
        })}</tbody>
      </table></div> : <EmptyState title="No class results yet" text="Enter scores to see learner rankings and individual strengths." />}
    </section>
  </>;
}

function ReportPage({ students, scores, settings, selectedStudent, selectedId, onSelect }: {
  students: Student[]; scores: ScoreSheet; settings: SchoolSettings;
  selectedStudent: Student | null; selectedId: number | null; onSelect: (id: number) => void;
}) {
  const result = selectedStudent ? scores[selectedStudent.id] ?? {} : {};
  const summary = scoreSummary(result);
  const aggregate = aggregateFor(result);
  const scoredSubjects = SUBJECTS.map((subject) => ({ subject, score: result[subject] }))
    .filter((item): item is { subject: Subject; score: number } => typeof item.score === 'number')
    .sort((a, b) => a.score - b.score);
  const best = scoredSubjects.at(-1);
  const weakest = scoredSubjects[0];
  return <>
    <PageHeading eyebrow="PRINT-READY DOCUMENT" title="Student report card" description="Select a learner to preview their official mock examination report."
      action={selectedStudent ? <button className="button button-dark no-print" onClick={() => window.print()}><Printer size={16} /> Print / save PDF</button> : undefined} />
    <div className="report-selector no-print">
      <label htmlFor="report-student">Selected student</label>
      <div className="report-select-wrap"><Search size={16} /><select id="report-student" value={selectedId ?? ''} onChange={(event) => onSelect(Number(event.target.value))}><option value="" disabled>Choose a learner</option>{students.map((student) => <option key={student.id} value={student.id}>{student.fullName} · {student.studentId}</option>)}</select><ChevronDown size={15} /></div>
      <span>{students.length} learner{students.length === 1 ? '' : 's'} available</span>
    </div>
    {!selectedStudent ? <section className="panel report-empty"><EmptyState title="Choose a student" text="Select a learner above to view and print their report card." /></section> :
      <article className="report-card">
        <div className="report-brand-band"><div className="report-brand-icon"><GraduationCap size={22} /></div><div className="report-school-brand"><strong>{settings.schoolName || 'Your School Name'}</strong><span>{settings.address || 'School address'}{settings.academicYear ? ` · ${settings.academicYear}` : ''}</span></div><div className="report-badge">{settings.mockType}<br /><strong>NO. {settings.mockNumber || '1'}</strong></div></div>
        {settings.motto && <div className="report-motto">{settings.motto}</div>}
        <div className="report-title"><span>STUDENT ACADEMIC RECORD</span><h2>Mock Examination Report</h2><p>{settings.extraInfo || 'Confidential student performance report'}</p></div>
        <div className="report-student-details">
          <div><span>FULL NAME</span><strong>{selectedStudent.fullName}</strong></div><div><span>STUDENT ID</span><strong>{selectedStudent.studentId}</strong></div>
          <div><span>CLASS</span><strong>{selectedStudent.className}</strong></div><div><span>PROGRAMME</span><strong>{selectedStudent.program}</strong></div>
          <div><span>GENDER</span><strong>{selectedStudent.gender}</strong></div><div><span>POSITION IN CLASS</span><strong>{rankStudents(students, scores).findIndex((item) => item.student.id === selectedStudent.id) + 1} of {students.length}</strong></div>
        </div>
        <div className="report-section-heading"><h3>Subject results</h3><span>WAEC grading scale · 1 is highest, 9 is lowest</span></div>
        <table className="report-results-table"><thead><tr><th>SUBJECT</th><th>MARK (%)</th><th>GRADE</th><th>REMARK</th></tr></thead>
          <tbody>{SUBJECTS.map((subject) => {
            const score = result[subject];
            const grade = score === undefined ? null : gradeFor(score);
            return <tr key={subject}><td>{subject}</td><td>{score === undefined ? '—' : `${score}%`}</td><td>{grade ?? '—'}</td><td>{grade === null ? 'Not entered' : grade <= 6 ? 'Pass' : 'Needs support'}</td></tr>;
          })}</tbody>
        </table>
        <div className="report-summary">
          <div><span>TOTAL SCORE</span><strong>{summary.enteredCount ? `${summary.total} / ${summary.enteredCount * 100}` : '—'}</strong></div>
          <div><span>AVERAGE</span><strong>{summary.enteredCount ? `${summary.average.toFixed(1)}%` : '—'}</strong></div>
          <div><span>OVERALL GRADE</span><strong>{summary.overallGrade ?? '—'}</strong></div>
          <div className="aggregate-summary"><span>WAEC AGGREGATE</span><strong>{aggregate ?? '—'}</strong><small>Compulsory 4 + best 2 electives</small></div>
        </div>
        <div className="report-highlights"><div><span className="highlight-star">✦</span><span>BEST SUBJECT</span><strong>{best ? `${best.subject} · ${best.score}%` : '—'}</strong></div><div><span className="highlight-down">↓</span><span>NEEDS IMPROVEMENT</span><strong>{weakest ? `${weakest.subject} · ${weakest.score}%` : '—'}</strong></div></div>
        <div className="report-signatures"><div><span>____________________________</span><strong>Class Teacher</strong></div><div><span>____________________________</span><strong>Head of School</strong></div><div><span>____________________________</span><strong>Parent / Guardian</strong></div></div>
        <div className="report-footnote">{settings.schoolName || 'School report'} · {settings.mockType} {settings.mockNumber && `No. ${settings.mockNumber}`} · Generated {new Date().toLocaleDateString()}</div>
      </article>}
  </>;
}

function SettingsPage({ settings, onChange, onSave }: {
  settings: SchoolSettings; onChange: (settings: SchoolSettings) => void;
  onSave: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  const update = (key: keyof SchoolSettings, value: string) => onChange({ ...settings, [key]: value });
  return <>
    <PageHeading eyebrow="SCHOOL PROFILE" title="School settings" description="Personalise your workspace and the school details shown on every report card." />
    <form className="settings-layout" onSubmit={onSave}>
      <section className="panel settings-panel"><div className="settings-section-icon"><GraduationCap size={18} /></div>
        <div className="settings-section-title"><h2>School identity</h2><p>These details appear on report cards and your workspace.</p></div>
        <div className="form-grid">
          <label className="form-field full-field"><span>School name <b>*</b></span><input required value={settings.schoolName} onChange={(event) => update('schoolName', event.target.value)} placeholder="e.g. Greenfield Senior High School" /></label>
          <label className="form-field"><span>Academic year</span><input value={settings.academicYear} onChange={(event) => update('academicYear', event.target.value)} placeholder="e.g. 2025 / 2026" /></label>
          <label className="form-field"><span>School motto</span><input value={settings.motto} onChange={(event) => update('motto', event.target.value)} placeholder="e.g. Knowledge, Integrity, Service" /></label>
          <label className="form-field full-field"><span>School address / contact</span><input value={settings.address} onChange={(event) => update('address', event.target.value)} placeholder="Town, region · Phone or email" /></label>
          <label className="form-field full-field"><span>Additional report information</span><textarea rows={3} value={settings.extraInfo} onChange={(event) => update('extraInfo', event.target.value)} placeholder="Any relevant information to include on the report card" /></label>
        </div>
      </section>
      <section className="panel settings-panel"><div className="settings-section-icon exam-settings-icon"><ClipboardList size={18} /></div>
        <div className="settings-section-title"><h2>Examination details</h2><p>Set the mock details for this examination period.</p></div>
        <div className="form-grid">
          <label className="form-field"><span>Type of mock examination</span><input value={settings.mockType} onChange={(event) => update('mockType', event.target.value)} placeholder="e.g. BECE Preparatory Mock" /></label>
          <label className="form-field"><span>Mock number</span><input value={settings.mockNumber} onChange={(event) => update('mockNumber', event.target.value)} placeholder="e.g. 1" /></label>
        </div>
      </section>
      <div className="settings-save-row"><span><span className="status-dot" /> Your settings are securely saved to the database</span><button className="button button-dark" type="submit"><Check size={16} /> Save settings</button></div>
    </form>
  </>;
}

function StudentModal({ student, onClose, onSave }: {
  student: Student | null; onClose: () => void;
  onSave: (data: { fullName: string; gender: Gender; program: string }, id?: number) => void;
}) {
  const [fullName, setFullName] = useState(student?.fullName ?? '');
  const [gender, setGender] = useState<Gender>(student?.gender ?? 'Female');
  const [program, setProgram] = useState(student?.program ?? '');
  const [submitting, setSubmitting] = useState(false);
  const isEditing = student !== null;
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    await onSave({ fullName, gender, program }, student?.id);
    setSubmitting(false);
  }
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <form className="student-modal" onSubmit={submit}>
      <div className="modal-heading"><div><span className="eyebrow">{isEditing ? 'UPDATE LEARNER' : 'NEW ENROLMENT'}</span><h2>{isEditing ? 'Edit student' : 'Register a student'}</h2><p>{isEditing ? 'Update this student’s register details.' : 'Add a learner to the Form 3 register.'}</p></div><button className="icon-button" type="button" aria-label="Close dialog" onClick={onClose}><X size={18} /></button></div>
      <label className="form-field"><span>Student ID</span><input disabled value={student?.studentId ?? 'Generated automatically'} /></label>
      <label className="form-field"><span>Full name <b>*</b></span><input autoFocus required value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Enter student’s full name" /></label>
      <label className="form-field"><span>Gender <b>*</b></span><select value={gender} onChange={(event) => setGender(event.target.value as Gender)}><option>Female</option><option>Male</option><option>Other</option></select></label>
      <label className="form-field"><span>Class</span><input disabled value="Form 3" /></label>
      <label className="form-field"><span>Programme <b>*</b></span><input required value={program} onChange={(event) => setProgram(event.target.value)} placeholder="e.g. General Science" /></label>
      <div className="modal-footer"><button className="button button-quiet" type="button" onClick={onClose}>Cancel</button><button className="button button-dark" type="submit" disabled={submitting}>{submitting ? <LoaderCircle className="spin" size={15} /> : <Check size={15} />}{isEditing ? 'Save changes' : 'Add student'}</button></div>
    </form>
  </div>;
}

function EmptyState({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return <div className="empty-state"><div className="empty-icon"><BookOpenCheck size={20} /></div><strong>{title}</strong><span>{text}</span>{action}</div>;
}

function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');
}

function chartLabel(subject: string) {
  const labels: Record<string, string> = {
    'Social Studies': 'Social St.',
    'Creative Arts and Design': 'Creative Arts',
    'Career Tech': 'Career Tech',
  };
  return labels[subject] ?? subject;
}

export default App;
